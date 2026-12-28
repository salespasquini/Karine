import { expect, it } from 'vitest';

import { assinar, cifrar, de64, novaChave, para64 } from '../../servidor/push';

it('cifra exatamente como o exemplo oficial da RFC 8291', async () => {
  const x = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8';
  const b = de64(x);
  const jwk = { kty: 'EC', crv: 'P-256', x: para64(b.slice(1, 33)), y: para64(b.slice(33)), ext: true };
  const curva = { name: 'ECDH', namedCurve: 'P-256' };
  const par = { publicKey: await crypto.subtle.importKey('jwk', jwk, curva, true, []), privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, curva, true, ['deriveBits']) };
  const r = await cifrar('When I grow up, I want to be a watermelon', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', { par, sal: de64('DGv6ra1nlYgDCS1FRnbzlw') });
  expect(para64(r)).toBe('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
it('assina para o serviço certo, com validade menor que um dia', async () => {
  const k = await novaChave();
  const [, t, p] = /^vapid t=(.+), k=(.+)$/.exec(await assinar('https://web.push.apple.com/abc', k, 'https://x.supabase.co', 0))!;
  const [h, c, s] = t!.split('.');
  expect(JSON.parse(atob(c!))).toEqual({ aud: 'https://web.push.apple.com', exp: 43200, sub: 'https://x.supabase.co' });
  const pub = await crypto.subtle.importKey('raw', de64(p!), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, de64(s!), new TextEncoder().encode(`${h}.${c}`))).toBe(true);
});
