// O livro de receitas viaja cifrado: o endereço é público, as receitas e os gostos da casa, não.
const b64 = (b) => btoa(String.fromCharCode(...b)), de64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const codigoLimpo = (c) => String(c).toUpperCase().replace(/[^A-Z0-9]/g, '');
export async function chaveDoCodigo(codigo, sal) {
  const m = await crypto.subtle.importKey('raw', new TextEncoder().encode(codigoLimpo(codigo)), 'PBKDF2', false, ['deriveBits']);
  return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: 600000 }, m, 256)));
}
const aes = (chave, uso) => crypto.subtle.importKey('raw', de64(chave), 'AES-GCM', false, [uso]);
// Arquivo: 16 bytes de sal, 12 de vetor, resto cifrado.
// Reaproveitar o sal mantém válida a chave que a casa já guardou no banco.
export async function fechar(bytes, codigo, sal = crypto.getRandomValues(new Uint8Array(16))) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), k = await aes(await chaveDoCodigo(codigo, sal), 'encrypt');
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, bytes)), o = new Uint8Array(28 + c.length); o.set(sal); o.set(iv, 16); o.set(c, 28); return o;
}
export const salDe = (arquivo) => arquivo.slice(0, 16);
/** Abre com a chave guardada no banco. Chave errada: null. */
export async function abrir(arquivo, chave) { try { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: arquivo.slice(16, 28) }, await aes(chave, 'decrypt'), arquivo.slice(28))); } catch { return null; } }
