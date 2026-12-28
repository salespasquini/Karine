/** Push da web (RFC 8291 e 8292) só com o WebCrypto: cifra para um aparelho e assina com a chave desta casa. */
const te = new TextEncoder();
type Bytes = Uint8Array<ArrayBuffer>;
export const de64 = (s: string): Bytes => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export const para64 = (b: ArrayBuffer | Uint8Array): string => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const juntar = (...l: Uint8Array[]): Bytes => { const s = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { s.set(x, i); i += x.length; } return s; };
async function hkdf(sal: Bytes, segredo: Bytes, info: Bytes, tamanho: number): Promise<Bytes> {
  const k = await crypto.subtle.importKey('raw', segredo, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, k, tamanho * 8));
}
const ECDH = { name: 'ECDH', namedCurve: 'P-256' } as const;
const ECDSA = { name: 'ECDSA', namedCurve: 'P-256' } as const;

/** `fixo` só existe para conferir com o exemplo oficial da RFC. */
export async function cifrar(texto: string, p256dh: string, auth: string, fixo?: { par: CryptoKeyPair; sal: Bytes }): Promise<Bytes> {
  const par = fixo?.par ?? await crypto.subtle.generateKey(ECDH, true, ['deriveBits']) as CryptoKeyPair;
  const sal = fixo?.sal ?? crypto.getRandomValues(new Uint8Array(16));
  const dele = de64(p256dh);
  const minha = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey) as ArrayBuffer);
  const comum = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', dele, ECDH, false, []) }, par.privateKey, 256));
  const base = await hkdf(de64(auth), comum, juntar(te.encode('WebPush: info\0'), dele, minha), 32);
  const [chave, nonce] = await Promise.all([hkdf(sal, base, te.encode('Content-Encoding: aes128gcm\0'), 16), hkdf(sal, base, te.encode('Content-Encoding: nonce\0'), 12)]);
  const aes = await crypto.subtle.importKey('raw', chave, 'AES-GCM', false, ['encrypt']);
  const corpo = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, juntar(te.encode(texto), new Uint8Array([2]))));
  return juntar(sal, new Uint8Array([0, 0, 16, 0, minha.length]), minha, corpo);
}

export type ChaveVapid = JsonWebKey & { publica: string };
export async function novaChave(): Promise<ChaveVapid> {
  const par = await crypto.subtle.generateKey(ECDSA, true, ['sign', 'verify']) as CryptoKeyPair;
  const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', par.privateKey) as JsonWebKey;
  return { kty: kty!, crv: crv!, x: x!, y: y!, d: d!, publica: para64(await crypto.subtle.exportKey('raw', par.publicKey) as ArrayBuffer) };
}
export async function assinar(endereco: string, chave: ChaveVapid, assunto: string, agora = Date.now()): Promise<string> {
  const { kty, crv, x, y, d } = chave;
  const k = await crypto.subtle.importKey('jwk', { kty: kty!, crv: crv!, x: x!, y: y!, d: d! }, ECDSA, false, ['sign']);
  const parte = (o: object) => para64(te.encode(JSON.stringify(o)));
  const t = `${parte({ typ: 'JWT', alg: 'ES256' })}.${parte({ aud: new URL(endereco).origin, exp: Math.floor(agora / 1000) + 12 * 3600, sub: assunto })}`;
  return `vapid t=${t}.${para64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te.encode(t)))}, k=${chave.publica}`;
}
