import { createFileRoute } from '@tanstack/react-router';
import { createHash } from 'crypto';

export const Route = createFileRoute('/api/public/gift-spin')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = await request.json() as { deviceId?: string };
          const deviceId = String(body?.deviceId ?? '');
          if (!/^[a-f0-9-]{36}$/i.test(deviceId)) {
            return Response.json({ ok: false, reason: 'invalid_request' }, { status: 400 });
          }

          const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
            || request.headers.get('x-real-ip')?.trim()
            || 'unknown';
          const ipHash = createHash('sha256').update(forwarded).digest('hex');

          const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
          const { data, error } = await supabaseAdmin.rpc('claim_random_gift', {
            p_device_id: deviceId,
            p_ip_hash: ipHash,
          });

          if (error) {
            console.error('Gift spin claim failed:', error.message);
            return Response.json({ ok: false, reason: 'server_error' }, { status: 500 });
          }
          return Response.json(data ?? { ok: false, reason: 'server_error' });
        } catch (error) {
          console.error('Gift spin request failed:', error);
          return Response.json({ ok: false, reason: 'server_error' }, { status: 500 });
        }
      },
    },
  },
});
