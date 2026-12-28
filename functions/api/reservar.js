export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json().catch(() => ({}));
    const { turnstileToken, booking } = body || {};

    if (!turnstileToken) {
      return Response.json(
        { ok: false, error: 'Falta token de Turnstile' },
        { status: 400 }
      );
    }

    // 1. Verificar token con Cloudflare Turnstile
    const ip =
      request.headers.get('CF-Connecting-IP') ||
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      '';

    const verifyBody = new URLSearchParams({
      secret: String(env.TURNSTILE_SECRET_KEY || '').trim(),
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
      return Response.json(
        {
          ok: false,
          error: 'Verificación anti-bot fallida',
          codes: cfData['error-codes'] || []
        },
        { status: 403 }
      );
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
      return Response.json(
        { ok: false, error: 'Datos de reserva inválidos' },
        { status: 400 }
      );
    }
    if (/^EXE-/i.test(id) || /\.exe/i.test(id)) {
      return Response.json(
        { ok: false, error: 'ID inválido' },
        { status: 400 }
      );
    }

    // 3. Insertar en Supabase usando service_role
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

    const sbRes = await fetch(`${supabaseUrl}/rest/v1/bookings`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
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
      return Response.json(
        {
          ok: false,
          error: sbData?.message || 'Error al guardar en Supabase',
          code: sbData?.code
        },
        { status: sbRes.status }
      );
    }

    return Response.json(
      { ok: true, id, booking: sbData?.[0] || null },
      { status: 201 }
    );
  } catch (err) {
    return Response.json(
      { ok: false, error: err?.message || 'Error interno' },
      { status: 500 }
    );
  }
}
