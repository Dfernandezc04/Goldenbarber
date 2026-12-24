import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({
      error: 'Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en Vercel'
    });
  }

  try {
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const expectedPin = process.env.BARBER_PIN || '0009';
    const providedPin = req.headers['x-barber-pin'];
    const isAdmin =
      req.query.admin === '1' &&
      Boolean(providedPin) &&
      String(providedPin) === String(expectedPin);

    const columns = isAdmin ? '*' : 'date, time, status';
    const { data, error } = await supabase
      .from('bookings')
      .select(columns)
      .order('created_at', { ascending: true });

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.status(200).json({ bookings: data || [], isAdmin });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || 'Error interno en /api/horarios'
    });
  }
}
