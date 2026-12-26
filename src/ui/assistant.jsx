import { useEffect, useRef, useState } from 'preact/hooks';
import { useEnv, useMod, px, Icon, Photo, Seg, toast } from './kit.jsx';
import { hairAnswer, hairContext, HAIR_SUGGESTIONS } from '../hair/assistant.js';
import { T, useLive } from '../db.js';
import { answer, norm, suggestions, contextFor } from '../engine/assistant.js';
import { startOverride } from './home.jsx';
import { addDays } from '../engine/dates.js';

const HAIR_W = /cabelo|capilar|shampoo|condicionador|leave|\bondas?\b|cachos|frizz|couro cabeludo|pentear|reconstru|difusor/, SKIN_W = /\bpele\b|rosto|facial|serum|sabonete|retino|esfoli|protetor solar|espinha|olheira|niacinamida/;
let last_mod = 'skin';
export function Assistant({ go, startMod }) {
  const [mod, setM] = useState(startMod || last_mod), setMod = (m) => { last_mod = m; setM(m); }, hair = mod === 'hair', e0 = useEnv(), env = useMod(mod), chat = useLive(() => T[mod].chat.toArray(), [mod], []), [q, set] = useState(''), end = useRef();
  useEffect(() => { if (chat.length) end.current?.scrollIntoView({ block: 'end' }); }, [chat.length]);
  const send = async (t) => { t = t.trim(); if (!t) return; set(''); const w = norm(t), to = hair && SKIN_W.test(w) && !HAIR_W.test(w) ? 'skin' : !hair && HAIR_W.test(w) && !SKIN_W.test(w) ? 'hair' : mod;
    if (to !== mod) setMod(to); // a pergunta é do outro módulo
    let r; try { r = to === 'hair' ? hairAnswer(t, { ...e0.hair, now: e0.now }) : answer(t, e0); } catch (e) { console.error(e); r = { text: 'Tive um problema para responder. Tente escrever de outro jeito.' }; } await T[to].chat.bulkAdd([{ me: true, text: t }, { text: r.text, products: (r.products || []).map((p) => p.id), action: r.action || null, suggest: r.suggest, q: t }]); };
  const act = async (a) => { if (a.hair) return go('h-rotina', { date: env.today }); if (a.page) return go(a.page); if (a.override) { await startOverride(a.override, env.today, addDays(env.today, 2)); toast('Recuperação ativada por 3 noites'); go('dia', { date: env.today }); } else go('rotina', { period: a.period, date: env.today }); };
  const copy = async (t) => { try { await navigator.clipboard.writeText(hair ? hairContext(t, env) : contextFor(t, env)); toast('Copiado. Cole numa conversa do Claude'); } catch { toast('Não consegui copiar'); } };
  const last = chat.findLast((m) => m.me)?.text || '';
  return <div class={`tab chat ${hair ? 'hair' : ''}`}><header class="top"><h1>Minha Assistente</h1>{chat.length > 0 && <button class="ib" aria-label="Limpar conversa" onClick={() => T[mod].chat.clear()}><Icon n="trash" /></button>}</header>
    <Seg label="Assunto" items={[['skin', 'Skincare'], ['hair', 'Haircare']]} value={mod} set={setMod} />
    {!chat.length && <p class="sub">Respondo com os seus produtos {hair ? 'de cabelo' : 'de pele'} e a sua rotina, sem internet e sem custo. Não faço diagnóstico.</p>}
    <div class="msgs" aria-live="polite">{chat.map((m) => <div key={m.id} class={m.me ? 'me' : 'bot'}><p>{m.text}</p>{m.products?.length > 0 && <div class="scroller">{m.products.map((id) => env.ctx.byId[id]).filter(Boolean).map((p) => <button class="mini sm" key={p.id} onClick={() => go(px(mod) + 'produto', { id: p.id })}><Photo p={p} /><b>{p.name}</b></button>)}</div>}{m.action && <button class="btn sm" onClick={() => act(m.action)}>{m.action.label}</button>}{m.suggest && <button class="btn sm ghost" onClick={() => copy(m.q)}><Icon n="copy" s={16} />Levar para o Claude</button>}</div>)}</div>
    <div class={`sug ${chat.length ? 'row' : ''}`}>{(hair ? HAIR_SUGGESTIONS : suggestions(env.ctx.products)).filter((s) => s !== last).map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}</div><div ref={end} class="chat-end" />
    <form class="ask" onSubmit={(e) => { e.preventDefault(); send(q); }}><input id="ask" value={q} onInput={(e) => set(e.target.value)} placeholder={hair ? 'Pergunte sobre seu cabelo' : 'Pergunte sobre sua pele'} aria-label="Pergunta" enterkeyhint="send" autocomplete="off" /><button type="button" class="ib" aria-label="Copiar meus dados para o Claude" onClick={() => copy(q || last)}><Icon n="copy" /></button><button class="ib solid" aria-label="Enviar"><Icon n="up" /></button></form></div>;
}
