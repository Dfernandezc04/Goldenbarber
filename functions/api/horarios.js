export async function onRequestGet({ request, env }) {
  try {
    const supabaseUrl = String(env.SUPABASE_URL || '')
      .trim()
      .replace(/\/rest\/v1\/?$/i, '')
      .replace(/\/+$/, '');
    const serviceRoleKey = String(env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

    if (!supabaseUrl || !serviceRoleKey) {
      return Response.json(
        { ok: false, error: 'Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY' },
        { status: 500 }
      );
    }

    const url = new URL(request.url);
    const date = (url.searchParams.get('date') || '').trim();
    const barberPin = (request.headers.get('x-barber-pin') || '').trim();
    const expectedPin = String(env.BARBER_PIN || '').trim();

    const headers = {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json'
    };

    if (barberPin && expectedPin && barberPin === expectedPin) {
      const endpoint = date
        ? `${supabaseUrl}/rest/v1/bookings?select=*&date=eq.${encodeURIComponent(date)}&order=time.asc`
        : `${supabaseUrl}/rest/v1/bookings?select=*&order=date.asc,time.asc`;

      const res = await fetch(endpoint, { headers });
      const data = await res.json();
      if (!res.ok) {
        return Response.json(
          { ok: false, error: data?.message || 'Error consultando reservas' },
          { status: res.status }
        );
      }
      return Response.json({ ok: true, mode: 'admin', bookings: data });
    }

    if (!date) {
      return Response.json(
        { ok: false, error: 'Falta el parámetro date' },
        { status: 400 }
      );
    }

    const endpoint = `${supabaseUrl}/rest/v1/bookings?select=id,date,time,service,status&date=eq.${encodeURIComponent(date)}&status=neq.cancelled`;
    const res = await fetch(endpoint, { headers });
    const data = await res.json();

    if (!res.ok) {
      return Response.json(
        { ok: false, error: data?.message || 'Error consultando horarios' },
        { status: res.status }
      );
    }

    return Response.json({ ok: true, mode: 'public', booked: data });
  } catch (err) {
    return Response.json(
      { ok: false, error: err?.message || 'Error interno' },
      { status: 500 }
    );
  }
}
