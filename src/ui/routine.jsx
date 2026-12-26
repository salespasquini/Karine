import { useEffect, useState } from 'preact/hooks';
import { useEnv, useMod, px, Page, Icon, Photo, Sheet, Field, Switch, Level, ask, toast, Seg } from './kit.jsx';
import { db, toggleStep, pickForDay, uid } from '../db.js';
import { stepsFor, themeFor, THEMES, suggestDays, weekIssues, inRamp, pauseNote } from '../engine/schedule.js';
import { isStrong } from '../engine/actives.js';
import { D3, DAYS, dow, fmt, addDays, listPt } from '../engine/dates.js';

function Timer({ min, label }) {
  const [end, set] = useState(null), [, tick] = useState(0);
  useEffect(() => { if (!end) return; const t = setInterval(() => { tick((x) => x + 1); if (Date.now() >= end) { clearInterval(t); set(null); toast('Tempo concluído'); navigator.vibrate?.(200); } }, 250); return () => clearInterval(t); }, [end]);
  const left = end ? Math.max(0, Math.ceil((end - Date.now()) / 1000)) : min * 60;
  return <button class={`timer ${end ? 'run' : ''}`} onClick={() => set(end ? null : Date.now() + min * 60000)}><Icon n="clock" s={18} />{label || 'Esperar'} <b>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b>{end ? ' · parar' : ''}</button>;
}

export function Step({ s, i, done, date, locked, go, mod }) {
  const [open, set] = useState(false), { ctx } = useMod(mod), opts = s.options.map((id) => ctx.byId[id]).filter((p) => p && p.status === 'em_uso');
  const tap = async () => { if (locked) return toast('Esse dia ainda não chegou'); await toggleStep(date, s, !done, mod); };
  const swap = (p) => mod === 'hair' ? pickForDay(date, s.id, p.id) : db.steps.update(s.id, { selected: p.id });
  return <li class={`step ${done ? 'done' : ''} ${open ? 'open' : ''}`}><div class="s-row"><button class="s-main" onClick={() => set(!open)} aria-expanded={open}><Photo p={s.product} cls="md" /><span><small>{i ? `${i}. ` : ''}{s.title}</small><b>{s.product.name}</b><em>{s.amount}</em></span></button><button class="tick" role="checkbox" aria-checked={done} aria-label={`Concluir ${s.title}`} onClick={tap}><Icon n="check" s={22} /></button></div>
    {s.note && <p class="s-note">{s.note}</p>}
    {s.timer && !done && <Timer min={s.timer} label={s.timerLabel} />}
    {open && <div class="s-more"><p>{s.how || s.product.howTo}</p>{s.product.pauseText && <p class="caut"><Icon n="clock" s={18} />Pausa: {s.product.pauseText}</p>}{s.product.cautions && <p class="caut"><Icon n="alert" s={18} />{s.product.cautions}</p>}
      {opts.length > 1 && !s.virtual && <div class="opts"><small>{mod === 'hair' ? 'Trocar só hoje' : 'Trocar por'}</small>{opts.map((p) => <button key={p.id} aria-pressed={p.id === s.product.id} onClick={() => swap(p)}><Photo p={p} cls="xs" />{p.name}</button>)}</div>}
      <button class="link" onClick={() => go(px(mod) + 'produto', { id: s.product.id })}>Ver produto</button></div>}</li>;
}

export function Routine({ period: p0, date, back, go }) {
  const { ctx, logs, today } = useEnv(), [period, setP] = useState(p0);
  const all = stepsFor(date, period, ctx), main = all.filter((s) => !s.optional), opt = all.filter((s) => s.optional);
  const done = new Set(logs.filter((l) => l.date === date).map((l) => l.stepId)), n = main.filter((s) => done.has(s.id)).length, locked = date > today, pause = pauseNote(date, ctx);
  const pv = period === 'manha' ? 'Rotina da manhã' : THEMES[themeFor(date, ctx)].title;
  const allDone = async () => { for (const s of main) if (!done.has(s.id)) await toggleStep(date, s, true); toast('Rotina completa'); };
  return <Page title={date === today ? 'Hoje' : fmt(date, { weekday: 'long', day: 'numeric', month: 'short' })} onBack={back} cls={period === 'noite' ? 'night' : 'day'} right={<button class="ib" aria-label="Editar rotina" onClick={() => go('etapas')}><Icon n="edit" /></button>}>
    <Seg label="Período" items={[['manha', 'Manhã'], ['noite', 'Noite']]} value={period} set={setP} />
    <div class="r-head"><h2>{pv}</h2><div class="bar-p" role="progressbar" aria-valuenow={n} aria-valuemax={main.length}><i style={{ width: `${main.length ? n / main.length * 100 : 0}%` }} /></div><p>{n === main.length && n ? 'Rotina completa. Sua pele agradece.' : `${n} de ${main.length} etapas. Siga de cima para baixo.`}</p></div>
    {pause && <div class="note calm"><b>{pause.title}</b><p>{pause.text}</p></div>}
    <ol class="steps">{main.map((s, i) => <Step key={s.id + date} s={s} i={i + 1} done={done.has(s.id)} date={date} locked={locked} go={go} />)}</ol>
    {!main.length && <p class="empty">Nenhuma etapa neste período. Adicione em Editar rotina.</p>}
    {!locked && n < main.length && <button class="btn wide" onClick={allDone}>Marcar tudo como feito</button>}
    {opt.length > 0 && <><h3>Se precisar</h3><p class="sub">Não contam no progresso.</p><ol class="steps">{opt.map((s) => <Step key={s.id + date} s={s} done={done.has(s.id)} date={date} locked={locked} go={go} />)}</ol></>}
  </Page>;
}

const when = (s) => `${s.days.length === 7 ? 'Todo dia' : listPt([...s.days].sort((a, b) => (a || 7) - (b || 7)).map((d) => D3[d]))}${s.everyWeeks > 1 ? ', a cada 15 dias' : ''}${s.phase === 'adaptacao' ? ', só na adaptação' : s.phase === 'plena' ? ', depois da adaptação' : ''}`;
export function Steps({ back, go }) {
  const { ctx } = useEnv(), [per, set] = useState('noite'), [ed, setEd] = useState(null);
  const groups = [['Todo dia', (s) => !s.group && !s.optional], ['Tratamentos específicos', (s) => s.group === 'tratamento'], ['Cuidados semanais', (s) => s.group === 'semanal'], ['Se precisar', (s) => s.optional]];
  const list = ctx.steps.filter((s) => s.period === per).sort((a, b) => a.order - b.order);
  return <Page title="Editar rotina" onBack={back} right={<button class="ib" aria-label="Nova etapa" onClick={() => setEd({ id: null, period: per, days: [0, 1, 2, 3, 4, 5, 6], order: 60, options: [], active: true, title: '', amount: '', how: '' })}><Icon n="plus" /></button>}>
    <Seg label="Período" items={[['manha', 'Manhã'], ['noite', 'Noite']]} value={per} set={set} />
    {groups.map(([t, f]) => { const l = list.filter(f); return l.length > 0 && <section key={t}><h3>{t}</h3><ul class="rows">{l.map((s) => <li key={s.id} class={s.active ? '' : 'off'}><button onClick={() => setEd(s)}><Photo p={ctx.byId[s.selected]} cls="sm" /><span><b>{s.title}</b><small>{when(s)}{s.active ? '' : ' · desligada'}</small></span><Icon n="next" s={18} /></button></li>)}</ul></section>; })}
    {ed && <StepEdit step={ed} close={() => setEd(null)} />}
  </Page>;
}

export function StepEdit({ step, close }) {
  const { ctx, today } = useEnv(), [s, set] = useState({ ...step }), up = (o) => set((x) => ({ ...x, ...o })), prod = ctx.byId[s.selected || s.options[0]];
  const id = s.id || 'novo', trial = { ...ctx, steps: [...ctx.steps.filter((x) => x.id !== s.id), ...(s.options.length ? [{ ...s, id, selected: s.selected || s.options[0] }] : [])] };
  const before = new Set(weekIssues(today, ctx).map((x) => [x.a.id, x.b.id].sort().join())), iss = s.options.length ? weekIssues(today, trial).filter((x) => s.options.includes(x.a.id) || s.options.includes(x.b.id)) : [];
  const save = async () => {
    if (!s.options.length) return toast('Escolha um produto'); if (!s.days.length) return toast('Escolha pelo menos um dia');
    const nu = iss.filter((x) => x.level === 'evitar' && !before.has([x.a.id, x.b.id].sort().join()));
    if (nu.length && !(await ask({ title: 'Combinação que pede atenção', text: `${nu[0].a.name} e ${nu[0].b.name} vão cair na mesma noite. ${nu[0].why}`, ok: 'Salvar mesmo assim', danger: true }))) return;
    const p = ctx.byId[s.selected || s.options[0]];
    await db.steps.put({ ...s, id: s.id || 's-' + uid(), selected: s.selected || s.options[0], title: s.title.trim() || p.name, group: s.group ?? (isStrong(p) && s.period === 'noite' ? 'tratamento' : undefined) }); toast('Rotina atualizada'); close();
  };
  const sug = () => { const r = suggestDays(prod, { ...ctx, steps: ctx.steps.filter((x) => x.id !== s.id) }, addDays(today, 0), Math.min(s.days.length === 7 ? 1 : s.days.length || 1, 3)); if (!r.best.length) return toast('Sua semana está cheia para este ativo'); up({ days: r.best }); toast(`Melhor em: ${listPt(r.best.map((d) => DAYS[d]))}`); };
  const del = async () => { if (await ask({ title: 'Excluir etapa?', text: 'Seu histórico continua salvo.', ok: 'Excluir', danger: true })) { await db.steps.delete(s.id); close(); } };
  return <Sheet title={s.id ? 'Etapa' : 'Nova etapa'} onClose={close} foot={<button class="btn wide" onClick={save}>Salvar</button>}>
    <Field label="Produto"><select id="e-prod" value={s.selected || s.options[0] || ''} onChange={(e) => { const v = e.target.value; up({ selected: v, options: s.options.length > 1 && s.options.includes(v) ? s.options : [v], ...(s.id ? {} : { title: ctx.byId[v].name, how: ctx.byId[v].howTo }) }); }}><option value="" disabled>Escolha</option>{ctx.products.filter((p) => p.status !== 'finalizado').map((p) => <option key={p.id} value={p.id}>{p.name} ({p.brand})</option>)}</select></Field>
    <Field label="Nome da etapa"><input id="e-t" value={s.title} onInput={(e) => up({ title: e.target.value })} /></Field>
    <Seg label="Período" items={[['manha', 'Manhã'], ['noite', 'Noite']]} value={s.period} set={(period) => up({ period })} />
    <div class="field"><span>Dias</span><div class="days">{[1, 2, 3, 4, 5, 6, 0].map((d) => <button key={d} aria-pressed={s.days.includes(d)} aria-label={DAYS[d]} onClick={() => up({ days: s.days.includes(d) ? s.days.filter((x) => x !== d) : [...s.days, d] })}>{D3[d]}</button>)}</div>{prod && s.period === 'noite' && <button class="link" onClick={sug}>Sugerir os melhores dias</button>}</div>
    {iss.length > 0 && <ul class="iss">{iss.slice(0, 3).map((x, i) => <li key={i}><Level l={x.level} /><p><b>{x.a.name} + {x.b.name}</b> ({listPt([...new Set(x.dates.map((d) => DAYS[dow(d)]))])}). {x.why}</p></li>)}</ul>}
    <div class="two"><Field label="Quantidade"><input id="e-a" value={s.amount} onInput={(e) => up({ amount: e.target.value })} /></Field><Field label="Espera (min)"><input id="e-w" type="number" inputmode="numeric" min="0" max="60" value={s.timer || ''} onInput={(e) => up({ timer: +e.target.value || undefined })} /></Field></div>
    <Field label="Como aplicar"><textarea id="e-h" rows="3" value={s.how} onInput={(e) => up({ how: e.target.value })} /></Field>
    <Field label="Posição na rotina" hint="Número menor vem antes."><input id="e-o" type="number" inputmode="numeric" value={s.order} onInput={(e) => up({ order: +e.target.value })} /></Field>
    <div class="line"><span>A cada 15 dias</span><Switch label="A cada 15 dias" on={s.everyWeeks > 1} set={(v) => up({ everyWeeks: v ? 2 : undefined })} /></div>
    <div class="line"><span>Opcional (não conta no progresso)</span><Switch label="Opcional" on={s.optional} set={(v) => up({ optional: v })} /></div>
    <div class="line"><span>Etapa ligada</span><Switch label="Etapa ligada" on={s.active} set={(v) => up({ active: v })} /></div>
    {s.id && <button class="link red" onClick={del}>Excluir etapa</button>}
  </Sheet>;
}
export { inRamp };
