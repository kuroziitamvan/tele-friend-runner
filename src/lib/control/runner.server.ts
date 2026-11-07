import { statusSchema, type RunnerStatus } from './contracts';
export interface RunnerAdapter { status(): Promise<RunnerStatus>; control(action: 'start'|'stop'|'restart', requestId: string): Promise<{ok:boolean;message:string;state:RunnerStatus['state']}> }
export function runnerConfigured() { return Boolean(process.env.RUNNER_AGENT_URL && process.env.RUNNER_AGENT_TOKEN); }
export function runnerAdapter(): RunnerAdapter {
  const url = process.env.RUNNER_AGENT_URL; const token = process.env.RUNNER_AGENT_TOKEN;
  if (!url || !token) throw new Error('Runner belum terhubung');
  const base = new URL(url); if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash) throw new Error('Konfigurasi runner tidak valid');
  async function call(path: string, body?: unknown) {
    const r = await fetch(`${base.origin}${base.pathname.replace(/\/$/,'')}/${path}`, { method: body ? 'POST':'GET', redirect:'error', signal: AbortSignal.timeout(15000), headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'}, ...(body ? {body:JSON.stringify(body)}:{}) });
    if (!r.ok) throw new Error(`Runner merespons HTTP ${r.status}`);
    return r.json();
  }
  return { status: async()=>statusSchema.parse(await call('status')), control:async(action,requestId)=> { const {z} = await import('zod'); return z.object({ok:z.boolean(),message:z.enum(['Tindakan selesai','Tindakan gagal','Agen sibuk']),state:statusSchema.shape.state}).parse(await call('control',{action,requestId})); } };
}
