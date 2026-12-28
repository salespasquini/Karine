export type Banco = { url: string; chave: string };
export const arrumarBanco = (b: Banco): Banco => ({ url: b.url.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, ''), chave: b.chave.trim() });
/** O convite leva o endereço do banco no próprio link. */
export function bancoDoTexto(t: string): Banco | null {
  const m = /#banco=([\w%+/=-]+)/.exec(t)?.[1];
  try { const b = m ? JSON.parse(atob(decodeURIComponent(m))) as Banco : null; return b && typeof b.url === 'string' && typeof b.chave === 'string' && bancoValido(b) === null ? { url: b.url, chave: b.chave } : null; } catch { return null; }
}
/** Motivo da recusa, ou null. A chave secreta nunca pode ir parar em um aparelho. */
export function bancoValido({ url, chave }: Banco): string | null {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && !/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(url)) return 'O endereço é parecido com https://abcdefgh.supabase.co.';
  if (/^sb_secret_/.test(chave)) return 'Esta é a chave secreta. Use a publishable, que começa com sb_publishable_. Se você colou a secreta em algum lugar, troque-a no painel do Supabase.';
  if (/^sb_publishable_[\w-]{10,}$/.test(chave)) return null;
  const meio = /^eyJ[\w-]+\.([\w-]+)\.[\w-]+$/.exec(chave)?.[1];
  if (!meio) return 'A chave começa com sb_publishable_.';
  try { return (JSON.parse(atob(meio.replace(/-/g, '+').replace(/_/g, '/'))) as { role?: string }).role === 'anon' ? null : 'Esta é a chave secreta. Use a pública.'; } catch { return 'Não reconheci esta chave.'; }
}
