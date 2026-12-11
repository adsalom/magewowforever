// Worker de Cloudflare: sirve la API de sincronización (KV) y los assets estáticos de la app
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // CORS limpio para pruebas locales o acceso desde subdominios propios
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization'
        }
      });
    }

    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, service: 'clow-skyborne' });
    }

    // Subida automática desde el watcher de macOS
    if (url.pathname === '/api/sync' && request.method === 'POST') {
      const auth = request.headers.get('Authorization') || '';
      const expected = env.SYNC_TOKEN ? `Bearer ${env.SYNC_TOKEN}` : '';
      if (!expected || auth !== expected) {
        return Response.json({ error: 'No autorizado' }, { status: 401 });
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return Response.json({ error: 'JSON inválido' }, { status: 400 });
      }

      const key = String(body?.k || 'albureos')
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '');
      if (!key || typeof body?.lv !== 'number') {
        return Response.json({ error: 'Falta clave o nivel' }, { status: 400 });
      }

      await env.CLOW_KV.put(`state:${key}`, JSON.stringify(body));
      return Response.json({ ok: true, key, lv: body.lv, savedAt: Date.now() });
    }

    // Lectura desde el iPad
    if (url.pathname.startsWith('/api/state/') && request.method === 'GET') {
      const key = url.pathname
        .slice('/api/state/'.length)
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '');
      if (!key) {
        return Response.json({ error: 'ID inválido' }, { status: 400 });
      }
      const raw = await env.CLOW_KV.get(`state:${key}`);
      if (!raw) {
        return Response.json({ error: 'No encontrado' }, { status: 404 });
      }
      return new Response(raw, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }

    // Resto de rutas: servir la Web App estática (HTML, JS, CSS e iconos HD)
    return env.ASSETS.fetch(request);
  }
};
