import { z } from 'zod';
export const actionSchema = z.enum(['start', 'stop', 'restart']);
export const pollingSchema = z.number().int().min(15).max(120);
export const statusSchema = z.object({ state: z.enum(['online','offline','starting','stopping','error']), uptime_seconds: z.number().nonnegative().nullable().default(null), cpu_percent: z.number().min(0).max(100).nullable().default(null), memory_percent: z.number().min(0).max(100).nullable().default(null), memory_mb: z.number().nonnegative().nullable().default(null) });
export type RunnerStatus = z.infer<typeof statusSchema>;
export function heartbeatStale(at: string | null, now = Date.now()) { return !at || now - Date.parse(at) > 90_000; }
export function metadata(update: Record<string, any>) {
  const msg = update.message ?? update.edited_message ?? update.channel_post ?? update.callback_query?.message;
  const user = update.callback_query?.from ?? msg?.from;
  if (!Number.isSafeInteger(update.update_id) || !Number.isSafeInteger(msg?.chat?.id)) return null;
  return { p_update_id: update.update_id, p_chat_id: msg.chat.id, p_user_id: Number.isSafeInteger(user?.id) ? user.id : null, p_username: typeof user?.username === 'string' ? user.username.slice(0,64) : null, p_name: [user?.first_name, user?.last_name].filter(v => typeof v === 'string').join(' ').slice(0,128) || (typeof msg.chat.title === 'string' ? msg.chat.title.slice(0,128) : null), p_type: String(msg.chat.type ?? 'private').slice(0,32), p_is_message: !update.callback_query && !update.edited_message };
}
