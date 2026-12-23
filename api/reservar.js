export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Método no permitido' });
  }

  try {
    const { turnstileToken, booking } = req.body || {};

    if (!turnstileToken) {
      return res.status(400).json({ ok: false, error: 'Falta token de Turnstile' });
    }

    // 1. Verificar token con Cloudflare Turnstile
    const ip =
      req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
      req.socket?.remoteAddress ||
      '';

    const verifyBody = new URLSearchParams({
      secret: process.env.TURNSTILE_SECRET_KEY,
      response: turnstileToken,
      ...(ip ? { remoteip: ip } : {})
    });

    const cfRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: verifyBody
    });

    const cfData = await cfRes.json();
    if (!cfData.success) {
      return res.status(403).json({
        ok: false,
        error: 'Verificación anti-bot fallida',
        codes: cfData['error-codes'] || []
      });
    }

    // 2. Validaciones mínimas anti-spam del payload
    const id = String(booking?.id || '').trim();
    const name = String(booking?.name || '').trim();
    const phone = String(booking?.phone || '').trim();
    const service = String(booking?.service || 'Corte').trim();
    const date = String(booking?.date || '').trim();
    const time = String(booking?.time || '').trim();
    const notes = String(booking?.notes || '').trim();
    const extraFee = Number(booking?.extraFee ?? booking?.extra_fee ?? 0) || 0;

    const cleanPhone = phone.replace(/\D/g, '');
    if (!id || name.length < 2 || cleanPhone.length < 7 || /^0+$/.test(cleanPhone)) {
      return res.status(400).json({ ok: false, error: 'Datos de reserva inválidos' });
    }
    if (/^EXE-/i.test(id) || /\.exe/i.test(id)) {
      return res.status(400).json({ ok: false, error: 'ID inválido' });
    }

    // 3. Insertar en Supabase usando service_role
    const sbRes = await fetch(`${process.env.SUPABASE_URL}/rest/v1/bookings`, {
      method: 'POST',
      headers: {
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      },
      body: JSON.stringify([
        {
          id,
          name,
          phone,
          service: service || 'Corte',
          date,
          time,
          extra_fee: extraFee,
          notes,
          status: 'pending'
        }
      ])
    });

    const sbData = await sbRes.json();

    if (!sbRes.ok) {
      return res.status(sbRes.status).json({
        ok: false,
        error: sbData?.message || 'Error al guardar en Supabase',
        code: sbData?.code
      });
    }

    return res.status(201).json({ ok: true, id, booking: sbData?.[0] || null });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Error interno' });
  }
}
