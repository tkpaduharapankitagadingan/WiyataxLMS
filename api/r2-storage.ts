import type { WorkerEnv } from './_cfTypes.ts';
import {
  checkAndRecordR2Write,
  checkEdgeRateLimit,
  getR2GuardConfig,
  getR2MonthlyUsageState,
  getRuntimeEnv,
  isSafeR2Key,
  normalizeHostname,
  verifyFirebaseStaffToken,
} from './_runtime.ts';

function sanitizeSegment(raw: string, fallback = 'default'): string {
  const clean = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return clean || fallback;
}

function getEdgeCache(): {
  match: (req: Request | string) => Promise<Response | undefined>;
  put: (req: Request | string, res: Response) => Promise<void>;
} | null {
  try {
    const c = (globalThis as { caches?: { default?: unknown } }).caches?.default;
    if (c && typeof (c as { match?: unknown }).match === 'function') {
      return c as {
        match: (req: Request | string) => Promise<Response | undefined>;
        put: (req: Request | string, res: Response) => Promise<void>;
      };
    }
  } catch {
    // Ignore in Node/browser environments without Cloudflare Edge Cache
  }
  return null;
}

export async function GET(request: Request, env?: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const directKey = url.searchParams.get('key')?.trim() || '';

  if (directKey) {
    if (!isSafeR2Key(directKey)) {
      return Response.json({ error: 'Invalid R2 object key.' }, { status: 400 });
    }
    if (!env?.WIYATAX_R2) {
      return Response.json(
        { error: 'Cloudflare R2 binding (WIYATAX_R2) is not attached in this runtime.' },
        { status: 501 }
      );
    }
    // Backup archives are private to authenticated admins
    if (directKey.startsWith('backups/')) {
      const auth = await verifyFirebaseStaffToken(request, env, ['admin']);
      if (!auth.ok) {
        return Response.json({ error: auth.error }, { status: auth.status });
      }
    } else {
      // Serve public media from Cloudflare Edge Cache first to avoid R2 Class B reads
      const edgeCache = getEdgeCache();
      const cacheKey = new Request(url.toString(), { method: 'GET' });
      if (edgeCache) {
        const cached = await edgeCache.match(cacheKey);
        if (cached) {
          const hitHeaders = new Headers(cached.headers);
          hitHeaders.set('X-R2-Cache', 'HIT');
          return new Response(cached.body, { status: cached.status, headers: hitHeaders });
        }
      }

      const rl = await checkEdgeRateLimit({
        request,
        env,
        bucket: 'r2-read-miss',
        limit: 120,
      });
      if (!rl.allowed) {
        return Response.json(
          { error: 'R2 free-tier read rate limit reached. Please retry shortly.' },
          { status: 429 }
        );
      }
    }

    const obj = await env.WIYATAX_R2.get(directKey);
    if (!obj) {
      return Response.json({ error: 'R2 object not found.' }, { status: 404 });
    }

    const headers = new Headers();
    headers.set('Content-Type', obj.httpMetadata?.contentType || 'application/octet-stream');
    headers.set('ETag', obj.httpEtag);
    headers.set(
      'Cache-Control',
      directKey.startsWith('backups/')
        ? 'no-store'
        : 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400'
    );
    headers.set('X-R2-Cache', directKey.startsWith('backups/') ? 'BYPASS' : 'MISS');

    const response = new Response(obj.body, { status: 200, headers });
    if (!directKey.startsWith('backups/')) {
      const edgeCache = getEdgeCache();
      if (edgeCache) {
        await edgeCache.put(new Request(url.toString(), { method: 'GET' }), response.clone()).catch(() => {});
      }
    }
    return response;
  }

  // Listing R2 objects requires authenticated staff/admin
  const auth = await verifyFirebaseStaffToken(request, env, ['admin', 'teacher', 'staff']);
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }

  const guardConfig = getR2GuardConfig(env);
  const usageState = await getR2MonthlyUsageState(env);

  if (!env?.WIYATAX_R2) {
    return Response.json({
      r2Bound: false,
      objects: [],
      freeTierGuard: {
        enabled: guardConfig.enabled,
        maxStorageBytes: guardConfig.maxStorageBytes,
        maxMonthlyClassA: guardConfig.maxMonthlyClassA,
        maxUploadBytes: guardConfig.maxUploadBytes,
        usage: usageState,
      },
      message:
        'Cloudflare R2 binding (WIYATAX_R2) is only active when running on Cloudflare Workers or `npx wrangler dev`.',
    });
  }

  if (url.searchParams.get('usageOnly') === '1') {
    return Response.json({
      r2Bound: true,
      freeTierGuard: {
        enabled: guardConfig.enabled,
        maxStorageBytes: guardConfig.maxStorageBytes,
        maxMonthlyClassA: guardConfig.maxMonthlyClassA,
        maxUploadBytes: guardConfig.maxUploadBytes,
        usage: usageState,
      },
    });
  }

  const prefixParam = url.searchParams.get('prefix')?.trim() || 'backups/';
  const safePrefix = prefixParam === 'media/' || prefixParam === 'backups/' ? prefixParam : 'backups/';
  if (safePrefix === 'backups/' && auth.role !== 'admin') {
    return Response.json({ error: 'Only admins may inspect backup snapshots.' }, { status: 403 });
  }

  const list = await env.WIYATAX_R2.list({ prefix: safePrefix, limit: 40 });
  return Response.json({
    r2Bound: true,
    prefix: safePrefix,
    freeTierGuard: {
      enabled: guardConfig.enabled,
      maxStorageBytes: guardConfig.maxStorageBytes,
      maxMonthlyClassA: guardConfig.maxMonthlyClassA,
      maxUploadBytes: guardConfig.maxUploadBytes,
      usage: usageState,
    },
    objects: list.objects.map((o) => ({
      key: o.key,
      size: o.size,
      etag: o.etag,
      uploaded: o.uploaded instanceof Date ? o.uploaded.toISOString() : String(o.uploaded),
      customMetadata: o.customMetadata || {},
    })),
  });
}

export async function POST(request: Request, env?: WorkerEnv): Promise<Response> {
  const auth = await verifyFirebaseStaffToken(request, env, ['admin', 'teacher', 'staff']);
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }

  if (!env?.WIYATAX_R2) {
    return Response.json(
      {
        error:
          'Cloudflare R2 binding (WIYATAX_R2) is unavailable in this environment. Run via `npx wrangler dev` or deploy to Cloudflare Workers to upload directly to R2.',
      },
      { status: 501 }
    );
  }

  const guardConfig = getR2GuardConfig(env);
  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  const r2PublicBase = getRuntimeEnv('R2_PUBLIC_BASE_URL', env).replace(/\/+$/, '');
  const reqHost = normalizeHostname(request.headers.get('host')) || 'default';

  // JSON upload path (used for R2 backup snapshots or small structured payloads)
  if (contentType.includes('application/json')) {
    if (auth.role !== 'admin') {
      return Response.json({ error: 'Only administrators may upload R2 backups.' }, { status: 403 });
    }
    const body = (await request.json().catch(() => ({}))) as {
      kind?: string;
      fileName?: string;
      tenantSlug?: string;
      contentBase64?: string;
      jsonPayload?: unknown;
      mimeType?: string;
    };

    const tenantSeg = sanitizeSegment(body.tenantSlug || reqHost, 'default');
    const safeName = sanitizeSegment(
      body.fileName || `backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
      'snapshot.json'
    );
    const keyPrefix = body.kind === 'media' ? 'media' : 'backups';
    const r2Key = `${keyPrefix}/${tenantSeg}/${Date.now()}-${safeName}`;
    if (!isSafeR2Key(r2Key)) {
      return Response.json({ error: 'Invalid generated R2 key.' }, { status: 400 });
    }

    let payloadBytes: Uint8Array;
    if (typeof body.contentBase64 === 'string' && body.contentBase64.length > 0) {
      const bin = atob(body.contentBase64);
      if (bin.length > guardConfig.maxUploadBytes) {
        return Response.json(
          {
            error: `File exceeds ${Math.round(
              guardConfig.maxUploadBytes / (1024 * 1024)
            )} MB R2 upload limit.`,
          },
          { status: 413 }
        );
      }
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
      payloadBytes = arr;
    } else if (body.jsonPayload !== undefined) {
      payloadBytes = new TextEncoder().encode(JSON.stringify(body.jsonPayload, null, 2));
      if (payloadBytes.byteLength > guardConfig.maxUploadBytes) {
        return Response.json(
          {
            error: `Payload exceeds ${Math.round(
              guardConfig.maxUploadBytes / (1024 * 1024)
            )} MB R2 upload limit.`,
          },
          { status: 413 }
        );
      }
    } else {
      return Response.json({ error: 'Missing contentBase64 or jsonPayload.' }, { status: 400 });
    }

    const quotaCheck = await checkAndRecordR2Write({
      env,
      deltaBytes: payloadBytes.byteLength,
      classAInc: 1,
    });
    if (!quotaCheck.allowed) {
      return Response.json(
        { error: quotaCheck.reason, usage: quotaCheck.usage },
        { status: quotaCheck.status }
      );
    }

    const mime = (body.mimeType || 'application/octet-stream').slice(0, 120);
    const putObj = await env.WIYATAX_R2.put(r2Key, payloadBytes.buffer as ArrayBuffer, {
      httpMetadata: { contentType: mime },
      customMetadata: {
        uploadedBy: auth.email,
        kind: keyPrefix,
      },
    });

    const gatewayUrl = `/api/cdn-gateway?r2Key=${encodeURIComponent(r2Key)}`;
    const publicUrl = r2PublicBase ? `${r2PublicBase}/${r2Key}` : gatewayUrl;

    return Response.json({
      ok: true,
      key: r2Key,
      sizeBytes: putObj.size,
      url: gatewayUrl,
      cdnUrl: publicUrl,
      uploadedBy: auth.email,
      usage: quotaCheck.usage,
    });
  }

  // Multipart form upload path (media & downloadable documents)
  if (!contentType.includes('multipart/form-data')) {
    return Response.json(
      { error: 'Expected multipart/form-data or application/json body.' },
      { status: 400 }
    );
  }

  const form = await request.formData();
  const fileEntry = form.get('file');
  if (!fileEntry || typeof fileEntry === 'string') {
    return Response.json({ error: 'Missing uploaded file field.' }, { status: 400 });
  }

  const uploadedFile = fileEntry as File;
  if (uploadedFile.size > guardConfig.maxUploadBytes) {
    return Response.json(
      {
        error: `Uploaded file exceeds ${Math.round(
          guardConfig.maxUploadBytes / (1024 * 1024)
        )} MB R2 free-tier upload limit.`,
      },
      { status: 413 }
    );
  }

  const quotaCheck = await checkAndRecordR2Write({
    env,
    deltaBytes: uploadedFile.size,
    classAInc: 1,
  });
  if (!quotaCheck.allowed) {
    return Response.json(
      { error: quotaCheck.reason, usage: quotaCheck.usage },
      { status: quotaCheck.status }
    );
  }

  const categorySeg = sanitizeSegment(String(form.get('category') || 'general'), 'general');
  const tenantSeg = sanitizeSegment(String(form.get('tenantSlug') || reqHost), 'default');
  const fileNameSeg = sanitizeSegment(uploadedFile.name || 'asset.bin', 'asset.bin');
  const r2Key = `media/${tenantSeg}/${categorySeg}/${Date.now()}-${fileNameSeg}`;

  if (!isSafeR2Key(r2Key)) {
    return Response.json({ error: 'Invalid generated R2 key.' }, { status: 400 });
  }

  const bytes = await uploadedFile.arrayBuffer();
  const mime = (uploadedFile.type || 'application/octet-stream').slice(0, 120);

  const putObj = await env.WIYATAX_R2.put(r2Key, bytes, {
    httpMetadata: {
      contentType: mime,
      cacheControl: 'public, max-age=86400, s-maxage=604800',
    },
    customMetadata: {
      uploadedBy: auth.email,
      category: categorySeg,
      originalName: (uploadedFile.name || fileNameSeg).slice(0, 160),
    },
  });

  const gatewayUrl = `/api/cdn-gateway?r2Key=${encodeURIComponent(r2Key)}`;
  const cdnUrl = r2PublicBase ? `${r2PublicBase}/${r2Key}` : gatewayUrl;

  return Response.json({
    ok: true,
    key: r2Key,
    sizeBytes: putObj.size,
    url: gatewayUrl,
    cdnUrl,
    uploadedBy: auth.email,
    usage: quotaCheck.usage,
  });
}

export async function DELETE(request: Request, env?: WorkerEnv): Promise<Response> {
  const auth = await verifyFirebaseStaffToken(request, env, ['admin', 'staff']);
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }

  if (!env?.WIYATAX_R2) {
    return Response.json({ error: 'Cloudflare R2 binding (WIYATAX_R2) is unavailable.' }, { status: 501 });
  }

  const url = new URL(request.url);
  const key = url.searchParams.get('key')?.trim() || '';
  if (!isSafeR2Key(key)) {
    return Response.json({ error: 'Invalid R2 object key.' }, { status: 400 });
  }
  if (key.startsWith('backups/') && auth.role !== 'admin') {
    return Response.json({ error: 'Only admins may delete R2 backups.' }, { status: 403 });
  }

  const existing = await env.WIYATAX_R2.head(key).catch(() => null);
  await env.WIYATAX_R2.delete(key);

  if (existing && existing.size > 0) {
    await checkAndRecordR2Write({
      env,
      deltaBytes: -existing.size,
      classAInc: 0, // R2 deletes are free!
    }).catch(() => {});
  }

  return Response.json({ ok: true, deletedKey: key });
}
