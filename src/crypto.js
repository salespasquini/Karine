// Abre a base pessoal, que viaja criptografada (PBKDF2 + AES-256-GCM).
export const normalizeCode = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function deriveKey(code, salt) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalizeCode(code)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 310000 }, raw,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function openBase(buf, code) {
  const b = new Uint8Array(buf);
  const key = await deriveKey(code, b.slice(0, 16));
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(16, 28) }, key, b.slice(28));
  const stream = new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text());
}
