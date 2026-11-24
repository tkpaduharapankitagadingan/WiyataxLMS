import type {
  CfExecutionContext,
  CfScheduledController,
  WorkerEnv,
} from './api/_cfTypes.ts';
import { setGlobalRuntimeEnv } from './api/_runtime.ts';
import { GET as handleHealth } from './api/health.ts';
import { GET as handlePublicV1 } from './api/public-v1.ts';
import { GET as handleSchoolFeed } from './api/school-feed.ts';
import { GET as handleSitemap } from './api/sitemap.ts';
import { GET as handleUptime } from './api/uptime.ts';
import { GET as handleCdnGateway } from './api/cdn-gateway.ts';
import {
  GET as handleCronBackup,
  POST as handleCronBackupPost,
  runCronBackupSnapshot,
} from './api/cron-backup.ts';
import { GET as handleGeminiGet, POST as handleGeminiPost } from './api/gemini/chat.ts';
import {
  DELETE as handleR2Delete,
  GET as handleR2Get,
  POST as handleR2Post,
} from './api/r2-storage.ts';
import {
  GET as handleTenantResolveGet,
  POST as handleTenantResolvePost,
} from './api/tenant-resolve.ts';
import { POST as handleNotifyEmailPost } from './api/notify-email.ts';

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  if (!headers.has('X-Content-Type-Options')) {
    headers.set('X-Content-Type-Options', 'nosniff');
  }
  if (!headers.has('Referrer-Policy')) {
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function handleCorsPreflight(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key',
      'Access-Control-Max-Age': '86400',
    },
  });
}

export default {
  async fetch(
    request: Request,
    env: WorkerEnv,
    _ctx: CfExecutionContext
  ): Promise<Response> {
    setGlobalRuntimeEnv(env);
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    const method = request.method.toUpperCase();

    if (method === 'OPTIONS' && pathname.startsWith('/api/')) {
      return handleCorsPreflight();
    }

    // Convenience public R2 CDN alias: /r2/media/... -> /api/cdn-gateway?r2Key=media/...
    if (pathname.startsWith('/r2/') && method === 'GET') {
      const r2Key = decodeURIComponent(pathname.slice('/r2/'.length));
      const proxiedUrl = new URL(request.url);
      proxiedUrl.pathname = '/api/cdn-gateway';
      proxiedUrl.search = `?r2Key=${encodeURIComponent(r2Key)}`;
      const res = await handleCdnGateway(new Request(proxiedUrl.toString(), request), env);
      return withSecurityHeaders(res);
    }

    if (pathname === '/sitemap.xml' || pathname === '/api/sitemap') {
      if (method !== 'GET') return new Response('Method Not Allowed', { status: 405 });
      return withSecurityHeaders(await handleSitemap(request, env));
    }

    if (pathname === '/api/health') {
      if (method !== 'GET') return Response.json({ error: 'Method Not Allowed' }, { status: 405 });
      return withSecurityHeaders(await handleHealth(request, env));
    }

    if (pathname === '/api/public-v1') {
      if (method !== 'GET') return Response.json({ error: 'Method Not Allowed' }, { status: 405 });
      return withSecurityHeaders(await handlePublicV1(request, env));
    }

    if (pathname === '/api/school-feed') {
      if (method !== 'GET') return Response.json({ error: 'Method Not Allowed' }, { status: 405 });
      return withSecurityHeaders(await handleSchoolFeed(request, env));
    }

    if (pathname === '/api/uptime') {
      if (method !== 'GET') return Response.json({ error: 'Method Not Allowed' }, { status: 405 });
      return withSecurityHeaders(await handleUptime(request, env));
    }

    if (pathname === '/api/cdn-gateway') {
      if (method !== 'GET') return Response.json({ error: 'Method Not Allowed' }, { status: 405 });
      return withSecurityHeaders(await handleCdnGateway(request, env));
    }

    if (pathname === '/api/cron-backup') {
      if (method === 'GET') return withSecurityHeaders(await handleCronBackup(request, env));
      if (method === 'POST') return withSecurityHeaders(await handleCronBackupPost(request, env));
      return Response.json({ error: 'Method Not Allowed' }, { status: 405 });
    }

    if (pathname === '/api/gemini/chat') {
      if (method === 'GET') return withSecurityHeaders(await handleGeminiGet(request, env));
      if (method === 'POST') return withSecurityHeaders(await handleGeminiPost(request, env));
      return Response.json({ error: 'Method Not Allowed' }, { status: 405 });
    }

    if (pathname === '/api/r2-storage') {
      if (method === 'GET') return withSecurityHeaders(await handleR2Get(request, env));
      if (method === 'POST') return withSecurityHeaders(await handleR2Post(request, env));
      if (method === 'DELETE') return withSecurityHeaders(await handleR2Delete(request, env));
      return Response.json({ error: 'Method Not Allowed' }, { status: 405 });
    }

    if (pathname === '/api/tenant-resolve') {
      if (method === 'GET') return withSecurityHeaders(await handleTenantResolveGet(request, env));
      if (method === 'POST') return withSecurityHeaders(await handleTenantResolvePost(request, env));
      return Response.json({ error: 'Method Not Allowed' }, { status: 405 });
    }

    if (pathname === '/api/notify-email') {
      if (method === 'POST') return withSecurityHeaders(await handleNotifyEmailPost(request, env));
      return Response.json({ error: 'Method Not Allowed' }, { status: 405 });
    }

    if (pathname.startsWith('/api/')) {
      return withSecurityHeaders(
        Response.json({ error: `Unknown API route: ${pathname}` }, { status: 404 })
      );
    }

    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      return withSecurityHeaders(assetRes);
    }

    return new Response('Static ASSETS binding not attached.', { status: 500 });
  },

  async scheduled(
    controller: CfScheduledController,
    env: WorkerEnv,
    ctx: CfExecutionContext
  ): Promise<void> {
    setGlobalRuntimeEnv(env);
    ctx.waitUntil(
      runCronBackupSnapshot({
        env,
        mode: 'incremental',
        triggerLabel: `cloudflare-cron:${controller.cron || '0 2 * * *'}`,
      })
    );
  },
};
