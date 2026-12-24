export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const supabaseUrl = String(process.env.SUPABASE_URL || '')
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
  const serviceRoleKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({
      error: 'Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en Vercel'
    });
  }

  try {
    const expectedPin = String(process.env.BARBER_PIN || '0009').trim();
    const providedPin = String(req.headers['x-barber-pin'] || '').trim();
    const isAdmin =
      req.query.admin === '1' &&
      Boolean(providedPin) &&
      providedPin === expectedPin;

    const columns = isAdmin ? '*' : 'date,time,status';
    const url = `${supabaseUrl}/rest/v1/bookings?select=${encodeURIComponent(columns)}&order=created_at.asc`;

    const resp = await fetch(url, {
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        Accept: 'application/json'
      }
    });

    const data = await resp.json();

    if (!resp.ok) {
      return res.status(resp.status).json({
        error: data?.message || data?.error || 'Error consultando Supabase'
      });
    }

    return res.status(200).json({
      bookings: Array.isArray(data) ? data : [],
      isAdmin
    });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || 'Error interno en /api/horarios'
    });
  }
}
