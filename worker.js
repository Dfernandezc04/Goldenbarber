import { onRequestGet as horariosGet } from './functions/api/horarios.js';
import { onRequestPost as reservarPost } from './functions/api/reservar.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/horarios' && request.method === 'GET') {
      return horariosGet({ request, env });
    }
    if (url.pathname === '/api/reservar' && request.method === 'POST') {
      return reservarPost({ request, env });
    }

    return env.ASSETS.fetch(request);
  }
};
