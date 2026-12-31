// Ligação com o Supabase da casa. O endereço fica só no aparelho; no código publicado não há endereço, chave nem dado.
import { createClient } from '@supabase/supabase-js';
const ONDE = 'mesa-banco';
/** Motivo da recusa, ou null. A chave secreta nunca pode ir parar em um aparelho. */
export function bancoValido({ url, chave }) {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && !/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(url)) return 'O endereço é parecido com https://abcdefgh.supabase.co.';
  const secreta = 'Esta é a chave secreta. Use a publishable, que começa com sb_publishable_. Se a secreta foi colada em algum lugar, troque-a no painel do Supabase.';
  if (/^sb_secret_/.test(chave)) return secreta; if (/^sb_publishable_[\w-]{10,}$/.test(chave)) return null;
  const meio = /^eyJ[\w-]+\.([\w-]+)\.[\w-]+$/.exec(chave)?.[1]; if (!meio) return 'A chave começa com sb_publishable_.';
  try { return JSON.parse(atob(meio.replace(/-/g, '+').replace(/_/g, '/'))).role === 'anon' ? null : secreta; } catch { return 'Não reconheci esta chave.'; }
}
export const arrumarBanco = (b) => ({ url: String(b.url).trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, ''), chave: String(b.chave).trim() });
/** Serve o link de convite do LifeOS ou o link da Mesa: os dois levam o endereço depois de #banco= */
export function bancoDoTexto(t) {
  const m = /#banco=([\w%+/=-]+)/.exec(t)?.[1]; if (!m) return null;
  try { const b = arrumarBanco(JSON.parse(atob(decodeURIComponent(m)))); return bancoValido(b) === null ? b : null; } catch { return null; }
}
export const linkDaMesa = (b) => `${location.origin}${location.pathname}#banco=${encodeURIComponent(btoa(JSON.stringify({ url: b.url, chave: b.chave })))}`;
export const lerBanco = () => { try { const b = JSON.parse(localStorage.getItem(ONDE)); return b && bancoValido(b) === null ? b : null; } catch { return null; } };
export const guardarBanco = (b) => (b ? localStorage.setItem(ONDE, JSON.stringify(b)) : localStorage.removeItem(ONDE));
// Sessão com nome próprio: no Safari, LifeOS e Mesa dividem o mesmo armazenamento e não podem disputar a mesma sessão.
export const ligar = (b) => createClient(b.url, b.chave, { auth: { storageKey: 'mesa-sessao', detectSessionInUrl: false } });
const TRADUCAO = [[/invalid login credentials/i, 'E-mail ou senha não conferem. Use os mesmos do LifeOS.'], [/failed to fetch|load failed|networkerror|fetch failed/i, 'Sem conexão agora. Nada foi mudado.'], [/email not confirmed/i, 'Este e-mail ainda não foi confirmado.'], [/jwt|not authenticated/i, 'Sua sessão venceu. Entre de novo.'], [/mesa_(?:livro|salvar_do_livro|original_do_livro|guardar_livro|restaurar_edicoes)\b.*(?:schema cache|does not exist)/i, 'Falta atualizar o banco: rode o arquivo editar-receitas.sql no Supabase.'], [/mesa_\w+.*(schema cache|does not exist)|(schema cache|does not exist).*mesa_/i, 'Falta instalar a Mesa no banco: rode o arquivo mesa.sql no Supabase.'], [/violates check constraint/i, 'Algum campo ficou longo demais ou incompleto. Nada foi mudado.'], [/rate limit|too many/i, 'Muitas tentativas. Espere um minuto.']];
export const emPortugues = (e) => { const m = String(e?.message ?? e); return TRADUCAO.find(([r]) => r.test(m))?.[1] ?? m; };
