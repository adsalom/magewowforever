// Worker de Cloudflare: API de sincronización (KV), preferencias en vivo y assets estáticos
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, service: 'clow-skyborne', version: '2.0' }, { headers: CORS_HEADERS });
    }

    // Subida automática desde el watcher de macOS (protegida con Bearer SYNC_TOKEN)
    if (url.pathname === '/api/sync' && request.method === 'POST') {
      const auth = request.headers.get('Authorization') || '';
      const expected = env.SYNC_TOKEN ? `Bearer ${env.SYNC_TOKEN}` : '';
      if (!expected || auth !== expected) {
        return Response.json({ error: 'No autorizado' }, { status: 401, headers: CORS_HEADERS });
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return Response.json({ error: 'JSON inválido' }, { status: 400, headers: CORS_HEADERS });
      }

      const key = String(body?.k || 'albureos')
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '');
      if (!key || typeof body?.lv !== 'number') {
        return Response.json({ error: 'Falta clave o nivel' }, { status: 400, headers: CORS_HEADERS });
      }

      await env.CLOW_KV.put(`state:${key}`, JSON.stringify(body));
      return Response.json({ ok: true, key, lv: body.lv, savedAt: Date.now() }, { headers: CORS_HEADERS });
    }

    // Lectura del estado del personaje desde el iPad
    if (url.pathname.startsWith('/api/state/') && request.method === 'GET') {
      const key = url.pathname
        .slice('/api/state/'.length)
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '');
      if (!key) {
        return Response.json({ error: 'ID inválido' }, { status: 400, headers: CORS_HEADERS });
      }
      const raw = await env.CLOW_KV.get(`state:${key}`);
      if (!raw) {
        return Response.json({ error: 'No encontrado' }, { status: 404, headers: CORS_HEADERS });
      }
      return new Response(raw, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          ...CORS_HEADERS
        }
      });
    }

    // Preferencias en tiempo real del iPad (misiones omitidas, mazmorras planeadas, notas y zona fija)
    if (url.pathname.startsWith('/api/prefs/')) {
      const key = url.pathname
        .slice('/api/prefs/'.length)
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '');
      if (!key) {
        return Response.json({ error: 'ID inválido' }, { status: 400, headers: CORS_HEADERS });
      }

      if (request.method === 'GET') {
        const raw = await env.CLOW_KV.get(`prefs:${key}`);
        if (!raw) {
          return Response.json(
            { skipped: [], pinnedDungeons: [], manualDone: [], notes: {}, selectedZone: null },
            { headers: { 'Cache-Control': 'no-store', ...CORS_HEADERS } }
          );
        }
        return new Response(raw, {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            ...CORS_HEADERS
          }
        });
      }

      if (request.method === 'POST') {
        let body;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: 'JSON inválido' }, { status: 400, headers: CORS_HEADERS });
        }
        const safePrefs = {
          skipped: Array.isArray(body?.skipped) ? body.skipped.slice(0, 600) : [],
          pinnedDungeons: Array.isArray(body?.pinnedDungeons) ? body.pinnedDungeons.slice(0, 30) : [],
          manualDone: Array.isArray(body?.manualDone) ? body.manualDone.slice(0, 600) : [],
          notes: body?.notes && typeof body.notes === 'object' ? body.notes : {},
          selectedZone: body?.selectedZone ?? null,
          updatedAt: Date.now()
        };
        await env.CLOW_KV.put(`prefs:${key}`, JSON.stringify(safePrefs));
        return Response.json({ ok: true, updatedAt: safePrefs.updatedAt }, { headers: CORS_HEADERS });
      }
    }

    // Resto de rutas: servir la Web App estática + iconos HD
    return env.ASSETS.fetch(request);
  }
};
