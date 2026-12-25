import { useEffect, useRef, useState } from 'preact/hooks';
import { useEnv, Icon, Photo, toast } from './kit.jsx';
import { db, useLive } from '../db.js';
import { answer, suggestions, contextFor } from '../engine/assistant.js';
import { startOverride } from './home.jsx';
import { addDays } from '../engine/dates.js';

export function Assistant({ go }) {
  const env = useEnv(), chat = useLive(() => db.chat.toArray(), [], []), [q, set] = useState(''), end = useRef();
  useEffect(() => { if (chat.length) end.current?.scrollIntoView({ block: 'end' }); }, [chat.length]);
  const send = async (t) => { t = t.trim(); if (!t) return; set(''); let r; try { r = answer(t, env); } catch (e) { console.error(e); r = { text: 'Tive um problema para responder. Tente escrever de outro jeito.' }; } await db.chat.bulkAdd([{ me: true, text: t }, { text: r.text, products: (r.products || []).map((p) => p.id), action: r.action || null, suggest: r.suggest, q: t }]); };
  const act = async (a) => { if (a.override) { await startOverride(a.override, env.today, addDays(env.today, 2)); toast('Recuperação ativada por 3 noites'); go('dia', { date: env.today }); } else go('rotina', { period: a.period, date: env.today }); };
  const copy = async (t) => { try { await navigator.clipboard.writeText(contextFor(t, env)); toast('Copiado. Cole numa conversa do Claude'); } catch { toast('Não consegui copiar'); } };
  const last = chat.findLast((m) => m.me)?.text || '';
  return <div class="tab chat"><header class="top"><h1>Minha Assistente</h1>{chat.length > 0 && <button class="ib" aria-label="Limpar conversa" onClick={() => db.chat.clear()}><Icon n="trash" /></button>}</header>
    {!chat.length && <p class="sub">Respondo com os seus produtos e a sua rotina, sem internet e sem custo. Não faço diagnóstico.</p>}
    <div class="msgs" aria-live="polite">{chat.map((m) => <div key={m.id} class={m.me ? 'me' : 'bot'}><p>{m.text}</p>{m.products?.length > 0 && <div class="scroller">{m.products.map((id) => env.ctx.byId[id]).filter(Boolean).map((p) => <button class="mini sm" key={p.id} onClick={() => go('produto', { id: p.id })}><Photo p={p} /><b>{p.name}</b></button>)}</div>}{m.action && <button class="btn sm" onClick={() => act(m.action)}>{m.action.label}</button>}{m.suggest && <button class="btn sm ghost" onClick={() => copy(m.q)}><Icon n="copy" s={16} />Levar para o Claude</button>}</div>)}</div>
    <div class={`sug ${chat.length ? 'row' : ''}`}>{suggestions(env.ctx.products).filter((s) => s !== last).map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}</div><div ref={end} class="chat-end" />
    <form class="ask" onSubmit={(e) => { e.preventDefault(); send(q); }}><input id="ask" value={q} onInput={(e) => set(e.target.value)} placeholder="Pergunte sobre sua rotina" aria-label="Pergunta" enterkeyhint="send" autocomplete="off" /><button type="button" class="ib" aria-label="Copiar meus dados para o Claude" onClick={() => copy(q || last)}><Icon n="copy" /></button><button class="ib solid" aria-label="Enviar"><Icon n="up" /></button></form></div>;
}
