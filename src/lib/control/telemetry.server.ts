import { metadata } from './contracts';
export async function recordTelegram(update: Record<string, any>) {
  const meta = metadata(update); if (!meta) return;
  const {supabaseAdmin} = await import('@/integrations/supabase/client.server');
  const {error} = await supabaseAdmin.rpc('control_record_update',meta);
  if(error) console.error('Telemetry persistence failed');
}
export async function botEvent(level:'info'|'warn'|'error',source:string,message:string,details:Record<string,string|number>={}) {
  const {supabaseAdmin} = await import('@/integrations/supabase/client.server');
  await supabaseAdmin.from('control_events').insert({level,source,message,details});
}
