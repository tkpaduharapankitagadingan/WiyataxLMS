import type { WorkerEnv } from './_cfTypes.ts';
import {
  checkEdgeRateLimit,
  getRuntimeEnv,
  verifyFirebaseUserToken,
} from './_runtime.ts';

interface NotifyEmailPayload {
  recipientEmail?: string;
  recipientName?: string;
  subject?: string;
  title?: string;
  body?: string;
  targetUrl?: string;
  webhookUrl?: string;
  senderLabel?: string;
}

function isSafeHttpsWebhook(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function POST(request: Request, env?: WorkerEnv): Promise<Response> {
  const auth = await verifyFirebaseUserToken(request, env, [
    'admin',
    'teacher',
    'staff',
    'student',
    'parent',
  ]);
  if (!auth.ok) {
    return Response.json(
      { ok: false, emailStatus: 'failed', error: auth.error },
      { status: auth.status }
    );
  }

  const rl = await checkEdgeRateLimit({
    request,
    env,
    bucket: 'notify_email',
    identifier: auth.email,
    limit: 30,
  });
  if (!rl.allowed) {
    return Response.json(
      { ok: false, emailStatus: 'failed', error: 'Rate limit exceeded for email notifications.' },
      { status: 429 }
    );
  }

  let payload: NotifyEmailPayload;
  try {
    payload = (await request.json()) as NotifyEmailPayload;
  } catch {
    return Response.json(
      { ok: false, emailStatus: 'failed', error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const recipientEmail = (payload.recipientEmail || '').trim().toLowerCase();
  const title = (payload.title || '').trim().slice(0, 180);
  const subject = (payload.subject || title || 'Notifikasi WiyataxLMS').trim().slice(0, 180);
  const bodyText = (payload.body || '').trim().slice(0, 2000);
  const targetUrl = (payload.targetUrl || '/class').trim().slice(0, 300);
  const senderLabel = (payload.senderLabel || 'WiyataxLMS Academic Notification')
    .trim()
    .slice(0, 100);
  const webhookUrl = (payload.webhookUrl || '').trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail) || !title || !bodyText) {
    return Response.json(
      {
        ok: false,
        emailStatus: 'failed',
        error: 'recipientEmail, title, and body are required.',
      },
      { status: 400 }
    );
  }

  const resendApiKey = getRuntimeEnv('RESEND_API_KEY', env).trim();
  const resendFrom =
    getRuntimeEnv('RESEND_FROM_EMAIL', env).trim() ||
    `${senderLabel.replace(/[<>"]/g, '')} <onboarding@resend.dev>`;

  if (resendApiKey) {
    try {
      const html = `
        <div style="font-family:Inter,system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;background:#ffffff;color:#0f172a;">
          <p style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#4f46e5;margin:0 0 8px;">${escapeHtml(senderLabel)}</p>
          <h2 style="font-size:20px;line-height:1.3;margin:0 0 12px;color:#0f172a;">${escapeHtml(title)}</h2>
          <p style="font-size:14px;line-height:1.6;color:#334155;margin:0 0 20px;white-space:pre-line;">${escapeHtml(bodyText)}</p>
          <p style="font-size:12px;color:#64748b;border-top:1px solid #f1f5f9;padding-top:12px;margin:0;">
            Rute terkait: <strong>${escapeHtml(targetUrl)}</strong> · Dikirim oleh ${escapeHtml(auth.email)}
          </p>
        </div>
      `;

      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [recipientEmail],
          subject,
          html,
          text: `${title}\n\n${bodyText}\n\nRute: ${targetUrl}`,
        }),
      });

      if (resendRes.ok) {
        const result = (await resendRes.json().catch(() => ({}))) as { id?: string };
        return Response.json({
          ok: true,
          emailStatus: 'sent',
          provider: 'resend',
          messageId: result.id || null,
        });
      }

      const errText = await resendRes.text().catch(() => '');
      return Response.json(
        {
          ok: false,
          emailStatus: 'failed',
          provider: 'resend',
          error: `Resend rejected message (${resendRes.status}): ${errText.slice(0, 180)}`,
        },
        { status: 502 }
      );
    } catch (err) {
      return Response.json(
        {
          ok: false,
          emailStatus: 'failed',
          provider: 'resend',
          error: err instanceof Error ? err.message : 'Resend network failure.',
        },
        { status: 502 }
      );
    }
  }

  if (webhookUrl && isSafeHttpsWebhook(webhookUrl)) {
    try {
      const hookRes = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Wiyatax-Event': 'lms.notification',
        },
        body: JSON.stringify({
          event: 'lms.notification',
          sentBy: auth.email,
          sentByRole: auth.role,
          recipientEmail,
          recipientName: (payload.recipientName || '').slice(0, 100),
          subject,
          title,
          body: bodyText,
          targetUrl,
          timestamp: new Date().toISOString(),
        }),
      });

      if (hookRes.ok) {
        return Response.json({
          ok: true,
          emailStatus: 'queued_webhook',
          provider: 'webhook',
        });
      }
      return Response.json(
        {
          ok: false,
          emailStatus: 'failed',
          provider: 'webhook',
          error: `Webhook endpoint returned HTTP ${hookRes.status}`,
        },
        { status: 502 }
      );
    } catch (err) {
      return Response.json(
        {
          ok: false,
          emailStatus: 'failed',
          provider: 'webhook',
          error: err instanceof Error ? err.message : 'Webhook dispatch failed.',
        },
        { status: 502 }
      );
    }
  }

  return Response.json({
    ok: true,
    emailStatus: 'skipped',
    provider: 'none',
    detail: 'RESEND_API_KEY and optional Webhook URL are not configured; web notification saved.',
  });
}
