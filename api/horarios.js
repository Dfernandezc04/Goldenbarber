import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const expectedPin = process.env.BARBER_PIN || '0009';
  const providedPin = req.headers['x-barber-pin'];
  const isAdmin = req.query.admin === '1' && providedPin && providedPin === expectedPin;

  const columns = isAdmin ? '*' : 'date, time, status';
  const { data, error } = await supabase
    .from('bookings')
    .select(columns)
    .order('created_at', { ascending: true });

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(200).json({ bookings: data || [], isAdmin });
}
