import { onRequestGet as horariosGet } from './functions/api/horarios.js';
import { onRequestPost as reservarPost } from './functions/api/reservar.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/debug-env' && request.method === 'GET') {
      return new Response(JSON.stringify({
        hasUrl: Boolean(env?.SUPABASE_URL),
        urlPreview: String(env?.SUPABASE_URL || '').slice(0, 35),
        hasServiceKey: Boolean(env?.SUPABASE_SERVICE_ROLE_KEY),
        serviceKeyLen: String(env?.SUPABASE_SERVICE_ROLE_KEY || '').length,
        keys: Object.keys(env || {})
      }), { headers: { 'content-type': 'application/json' } });
    }

    if (url.pathname === '/api/horarios' && request.method === 'GET') {
      return horariosGet({ request, env });
    }
    if (url.pathname === '/api/reservar' && request.method === 'POST') {
      return reservarPost({ request, env });
    }

    return env.ASSETS.fetch(request);
  }
};
