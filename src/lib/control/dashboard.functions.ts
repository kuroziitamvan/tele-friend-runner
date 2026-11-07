import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { actionSchema, pollingSchema, heartbeatStale } from './contracts';
export const getAccess = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=> { const {data,error}=await context.supabase.rpc('control_is_admin'); if(error) throw new Error('Akses tidak dapat diperiksa'); return {admin:data===true,userId:context.userId}; });
export const getDashboard = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({search:z.string().max(80).default(''),type:z.enum(['all','private','group','supergroup','channel']).default('all'),level:z.enum(['all','info','warn','error']).default('all'),page:z.number().int().min(0).max(10000).default(0)})).handler(async({context,data})=>{
  const {data:admin,error:ae}=await context.supabase.rpc('control_is_admin'); if(ae||!admin) throw new Error('Akses admin diperlukan');
  const db=context.supabase; const {runnerConfigured}=await import('./runner.server');
  let chats=db.from('control_chats').select('*',{count:'exact'}).order('last_seen',{ascending:false});
  if(data.search) { const term=data.search.replace(/[^\p{L}\p{N}_ -]/gu,''); if(term) chats=chats.or(`username.ilike.%${term}%,display_name.ilike.%${term}%${/^\d+$/.test(term)?`,chat_id.eq.${term}`:''}`); }
  if(data.type!=='all') chats=chats.eq('chat_type',data.type);
  let events=db.from('control_events').select('*').order('created_at',{ascending:false}).limit(80); if(data.level!=='all') events=events.eq('level',data.level);
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const [c,e,h,w,a,s,u,total,d,errors]=await Promise.all([chats.range(data.page*20,data.page*20+19),events,db.from('control_heartbeats').select('*').order('received_at',{ascending:false}).limit(1),db.from('control_warnings').select('*').order('last_seen',{ascending:false}),db.from('control_actions').select('*').order('created_at',{ascending:false}).limit(10),db.from('control_settings').select('*').eq('id',1).maybeSingle(),db.from('control_users').select('*',{count:'exact',head:true}),db.from('control_chats').select('*',{count:'exact',head:true}),db.from('control_daily').select('messages').eq('day',today).maybeSingle(),db.from('control_events').select('*',{count:'exact',head:true}).eq('level','error').gte('created_at',new Date(Date.now()-86400000).toISOString())]);
  if([c,e,h,w,a,s,u,total,d,errors].some(r=>r.error)) throw new Error('Data panel belum dapat dimuat');
  const hb=h.data?.[0]??null;
  return {chats:c.data??[],chatCount:c.count??0,events:e.data??[],heartbeat:hb,stale:heartbeatStale(hb?.received_at??null),warnings:w.data??[],actions:a.data??[],polling:s.data?.polling_seconds??30,users:u.count??0,totalChats:total.count??0,messages:d.data?.messages??0,errors:errors.count??0,runnerConfigured:runnerConfigured(),updatedAt:new Date().toISOString()};
});
export const controlBot=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({action:actionSchema})).handler(async({context,data})=>{
  const {data:admin}=await context.supabase.rpc('control_is_admin'); if(!admin) throw new Error('Akses admin diperlukan');
  const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
  const {data:id,error}=await db.rpc('control_claim_action',{p_actor:context.userId,p_action:data.action}); if(error||!id) throw new Error('Tunggu 30 detik sebelum kontrol berikutnya');
  let response:{ok:boolean;message:string;state?:string};
  try { const {runnerAdapter}=await import('./runner.server'); response=await runnerAdapter().control(data.action,id); } catch { response={ok:false,message:'Runner tidak terhubung atau gagal merespons; tindakan tidak dikonfirmasi.'}; }
  const {error:audit}=await db.from('control_actions').update({finished_at:new Date().toISOString(),outcome:response.ok?'success':'error',response}).eq('id',id);
  await db.from('control_events').insert({level:response.ok?'info':'error',source:'control',message:`Kontrol ${data.action}: ${response.ok?'berhasil':'gagal'}`,details:{audit_id:id}});
  if(audit) throw new Error('Hasil kontrol tidak dapat dicatat; periksa runner sebelum mencoba lagi');
  return response;
});
export const savePolling=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(pollingSchema).handler(async({context,data})=>{const {data:admin}=await context.supabase.rpc('control_is_admin');if(!admin)throw new Error('Akses admin diperlukan'); const {error}=await context.supabase.from('control_settings').upsert({id:1,polling_seconds:data});if(error)throw new Error('Pengaturan gagal disimpan');return {ok:true};});
export const acknowledgeWarning=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.string().min(1).max(80)).handler(async({context,data})=>{const {data:admin}=await context.supabase.rpc('control_is_admin');if(!admin)throw new Error('Akses admin diperlukan');const {error}=await context.supabase.from('control_warnings').update({acknowledged_at:new Date().toISOString(),acknowledged_by:context.userId}).eq('code',data);if(error)throw new Error('Peringatan gagal diperbarui');return {ok:true};});
