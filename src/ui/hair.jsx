import { useEffect, useState } from 'preact/hooks';
import { useMod, Page, Icon, Photo, Sheet, Field, Seg, Level, Ring, Menu, Switch, STATUS, ask, toast, shrink } from './kit.jsx';
import { Step } from './routine.jsx';
import { Pending } from './home.jsx';
import { DateNav, monthCells } from './general.jsx';
import { db, useLive, savePhoto, setStatus, deleteProduct, toggleStep, setKV, uid } from '../db.js';
import { HCATS, HPERIODS, KINDS, KIND_OF, PERIOD_OF, ORDER_OF, RINSE, TREATS, treatOf, pairHair } from '../hair/catalog.js';
import { hairDay, hairIssues, hairTheme, HTHEMES, nextTreats, nthText, PERIODS, planCount, T_ORDER, treatsOn } from '../hair/schedule.js';
import { hairPending, nextHair } from '../hair/reminders.js';
import { GUIDE, SIGNS } from '../hair/guide.js';
import { dayProgress } from '../engine/stats.js';
import { expiryStatus } from '../engine/expiry.js';
import { addDays, D3, DAYS, dow, fmt, fmtFull, iso, listPt, parse, weekOf } from '../engine/dates.js';

const useHair = () => useMod('hair');
const PIC = { acordar: 'sun', banho: 'banho', finalizacao: 'vento', noite: 'moon' };
const ALL = [0, 1, 2, 3, 4, 5, 6], byDay = (a, b) => (a || 7) - (b || 7);
const whenText = (s) => [s.days.length === 7 ? 'Todo dia' : listPt([...s.days].sort(byDay).map((d) => D3[d])), nthText(s), s.rotate && s.options.length > 1 && 'em rodízio'].filter(Boolean).join(', ');

// Mechas onduladas que se pintam conforme o dia avança
function Waves({ pct }) {
  const d = (x) => `M${x} -6c-22 24 22 42 0 66s22 42 0 66s22 30 6 52`;
  return <svg class="waves" viewBox="0 0 340 170" aria-hidden="true"><defs><clipPath id="wv"><rect x="0" y="0" width="340" height="170" style={{ transform: `scaleY(${pct})` }} /></clipPath></defs>{[0, 1].map((k) => <g key={k} clip-path={k ? 'url(#wv)' : undefined} fill="none" stroke="currentColor" stroke-width={k ? 3 : 1.500} stroke-opacity={k ? 1 : 0.300} stroke-linecap="round">{[104, 126, 148, 170, 192, 214, 236].map((x) => <path key={x} d={d(x)} />)}</g>)}</svg>;
}

export function HairDayCard({ date, go }) {
  const { ctx, logs, snaps } = useHair(), pr = dayProgress(date, logs, ctx, snaps[date]), all = hairDay(date, ctx).filter((s) => !s.optional), full = pr.total > 0 && pr.pct === 1;
  if (!all.length) return <p class="sub">Nenhum cuidado programado.</p>;
  return <button class="rcard cabelo" onClick={() => go('h-rotina', { date })}><span class="rc-top"><Icon n="cabelo" /><span><b>Rotina capilar</b><small>{full ? 'Completa' : pr.done ? `${pr.done} de ${pr.total} etapas` : `${pr.total} etapas`}</small></span><Ring pct={pr.pct}>{full ? <Icon n="check" s={20} /> : `${Math.round(pr.pct * 100)}%`}</Ring></span><span class="rc-ph">{all.slice(0, 6).map((s) => <Photo key={s.id} p={s.product} cls="xs" />)}{all.length > 6 && <em class="more">+{all.length - 6}</em>}</span></button>;
}

const MENU = [['cabelo', 'Meu cabelo', 'h-cabelo'], ['produtos', 'Meus produtos', 'h-produtos'], ['banho', 'Rotina capilar', 'h-rotina'], ['crono', 'Cronograma', 'h-cronograma'], ['calendario', 'Calendário', 'h-calendario'], ['camera', 'Diário capilar', 'h-diario'], ['chart', 'Relatórios', 'h-relatorios'], ['livro', 'Guia das ondas', 'h-guia']];
export function HairArea({ go }) {
  const e = useHair(), { ctx, logs, snaps, today, now } = e, pr = dayProgress(today, logs, ctx, snaps[today]), th = hairTheme(today, ctx), nx = nextHair(now, e), tr = treatsOn(today, ctx), next = nextTreats(addDays(today, 1), ctx, 14).slice(0, 3);
  if (!ctx.products.length) return <div class="tab"><header class="top"><h1>Haircare</h1></header><Menu label="Haircare" go={go} items={MENU.map(([a, b, c]) => [a, b, c, { date: today }])} /><p class="empty">Cadastre seus produtos de cabelo para montar a rotina.</p><button class="btn wide" onClick={() => go('h-editar', { draft: {} })}>Cadastrar produto</button></div>;
  return <div class="tab home"><header class="hero h-hero"><Waves pct={pr.pct} /><div class="hero-top"><span><small>{fmt(today, { weekday: 'long', day: 'numeric', month: 'long' })}</small><h1>Haircare</h1></span><button class="ib" onClick={() => go('config')} aria-label="Ajustes"><Icon n="gear" /></button></div>
      <div class="hero-mid"><strong>{pr.pct === 1 ? 'Tudo feito por hoje' : HTHEMES[th].title}</strong><span>{pr.done} de {pr.total} etapas hoje</span></div>
      {nx && <button class="next" onClick={() => go('h-rotina', { date: nx.date })}><Icon n="clock" /><span>Próximo cuidado<b>{nx.date === today ? 'Hoje' : nx.date === addDays(today, 1) ? 'Amanhã' : fmt(nx.date)}, {nx.text.toLowerCase()}</b></span><Icon n="next" s={20} /></button>}</header>
    <Menu label="Haircare" go={go} items={MENU.map(([a, b, c]) => [a, b, c, { date: today }])} />
    <div class="week" role="list" aria-label="Resumo da semana">{weekOf(today).map((d) => { const p = dayProgress(d, logs, ctx, snaps[d]), t = hairTheme(d, ctx); return <button role="listitem" key={d} class={d === today ? 'on' : ''} onClick={() => go('h-dia', { date: d })} aria-label={`${fmt(d, { weekday: 'long', day: 'numeric' })}, ${HTHEMES[t].short}`}><small>{D3[dow(d)]}</small><Ring pct={d <= today ? p.pct : 0} s={38} w={3}>{parse(d).getDate()}</Ring><i class={`dot h-${t}`} /><em>{HTHEMES[t].short}</em></button>; })}</div>
    <section><h2>Tratamento de hoje</h2>{tr.length ? <ul class="plain card">{tr.map((s) => <li key={s.id}><Photo p={s.product} cls="md" /><span><small>{TREATS[treatOf(s.product)]}</small><b>{s.product.name}</b><small>{[s.product.pauseText, RINSE[s.product.rinse]?.toLowerCase()].filter(Boolean).join(', ')}</small></span></li>)}</ul> : <p class="sub">Hoje não tem. {th === 'leve' ? 'É dia de condicionador e finalização.' : 'Siga a rotina do dia.'}</p>}</section>
    <div class="rcards col"><HairDayCard date={today} go={go} /></div>
    {next.length > 0 && <section><h2>A seguir</h2><ul class="tl">{next.map((x) => <li key={x.date + x.s.id}><button onClick={() => go('h-dia', { date: x.date })}><span class="wd"><small>{D3[dow(x.date)]}</small><b>{parse(x.date).getDate()}</b></span><i class={`stripe h-${x.t}`} /><span class="wt"><b>{TREATS[x.t]}</b><small>{x.s.product.name}</small></span></button></li>)}</ul></section>}
    <Pending list={hairPending(now, e)} go={go} today={today} /></div>;
}

export function HairProfile({ back, go }) {
  const { profile: p } = useHair(), [ed, setEd] = useState(false), [f, set] = useState(null);
  const open = () => { set({ traits: [...(p?.traits || [['Tipo', ''], ['Química', ''], ['Couro cabeludo', ''], ['Espessura', ''], ['Secagem', '']])].map((x) => [...x]), goals: (p?.goals || []).join(', ') }); setEd(true); };
  const save = async () => { await setKV('hairProfile', { ...p, traits: f.traits.filter(([k, v]) => k.trim() && v.trim()), goals: f.goals.split(',').map((x) => x.trim()).filter(Boolean) }); setEd(false); toast('Perfil salvo'); };
  const known = new Set((p?.traits || []).map(([k]) => k)), miss = ['Espessura', 'Porosidade', 'Comprimento'].filter((k) => !known.has(k));
  return <Page title="Meu cabelo" onBack={back} right={<button class="ib" aria-label="Editar perfil" onClick={open}><Icon n="edit" /></button>}>
    <h2>Perfil</h2>{p?.traits?.length ? <dl class="card dl">{p.traits.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : <p class="sub">Ainda sem informações.</p>}{p?.source && <p class="sub">{p.source}</p>}
    {p?.goals?.length > 0 && <><h2>Objetivos</h2><ul class="ing">{p.goals.map((g) => <li key={g}>{g}</li>)}</ul></>}
    {miss.length > 0 && <div class="note"><b>Ainda não sei</b><p>{listPt(miss)}. Não presumi nada: se quiser, complete em Editar.</p><button class="link" onClick={open}>Completar perfil</button></div>}
    <button class="btn wide" onClick={() => go('h-guia')}>Ver guia das ondas</button>
    {ed && <Sheet title="Meu cabelo" onClose={() => setEd(false)} foot={<button class="btn wide" onClick={save}>Salvar</button>}>{f.traits.map(([k, v], i) => <Field label={k || 'Característica'} key={i}><input id={`hp-${i}`} value={v} onInput={(e) => set({ ...f, traits: f.traits.map((x, j) => j === i ? [x[0], e.target.value] : x) })} /></Field>)}
      <div class="sug">{miss.filter((k) => !f.traits.some(([x]) => x === k)).map((k) => <button key={k} onClick={() => set({ ...f, traits: [...f.traits, [k, '']] })}>Adicionar {k.toLowerCase()}</button>)}</div><Field label="Objetivos" hint="Separe por vírgulas."><input id="hp-g" value={f.goals} onInput={(e) => set({ ...f, goals: e.target.value })} /></Field></Sheet>}</Page>;
}

export function HairRoutine({ date, back, go }) {
  const { ctx, logs, today } = useHair(), all = hairDay(date, ctx), main = all.filter((s) => !s.optional), opt = all.filter((s) => s.optional), done = new Set(logs.filter((l) => l.date === date).map((l) => l.stepId)), n = main.filter((s) => done.has(s.id)).length, locked = date > today, th = hairTheme(date, ctx);
  let i = 0;
  const mark = async (l) => { for (const s of l) if (!done.has(s.id)) await toggleStep(date, s, true, 'hair'); toast('Etapas marcadas'); };
  return <Page title={date === today ? 'Hoje' : fmt(date, { weekday: 'long', day: 'numeric', month: 'short' })} onBack={back} right={<button class="ib" aria-label="Editar rotina" onClick={() => go('h-etapas')}><Icon n="edit" /></button>}>
    <div class="r-head"><h2>{HTHEMES[th].title}</h2><div class="bar-p" role="progressbar" aria-valuenow={n} aria-valuemax={main.length}><i style={{ width: `${main.length ? n / main.length * 100 : 0}%` }} /></div><p>{n === main.length && n ? 'Rotina completa.' : `${n} de ${main.length} etapas. Só entra o que é de hoje.`}</p></div>
    {PERIODS.map((p) => { const l = main.filter((s) => s.period === p); return l.length > 0 && <section key={p}><div class="p-h"><Icon n={PIC[p]} s={20} /><h3>{HPERIODS[p]}</h3>{!locked && l.some((s) => !done.has(s.id)) && <button class="link" aria-label={`Marcar tudo: ${HPERIODS[p]}`} onClick={() => mark(l)}>Marcar tudo</button>}</div><ol class="steps">{l.map((s) => <Step key={s.id + date} s={s} i={++i} done={done.has(s.id)} date={date} locked={locked} go={go} mod="hair" />)}</ol></section>; })}
    {!main.length && <p class="empty">Nenhuma etapa neste dia. Adicione em Editar rotina.</p>}
    {opt.length > 0 && <><h3>Se precisar</h3><p class="sub">Não contam no progresso.</p><ol class="steps">{opt.map((s) => <Step key={s.id + date} s={s} done={done.has(s.id)} date={date} locked={locked} go={go} mod="hair" />)}</ol></>}</Page>;
}

export function HairSteps({ back }) {
  const { ctx } = useHair(), [ed, setEd] = useState(null);
  return <Page title="Editar rotina capilar" onBack={back} right={<button class="ib" aria-label="Nova etapa" onClick={() => setEd({ id: null, period: 'banho', kind: 'tratamento', days: ALL, order: 50, options: [], active: true, title: '', amount: '', how: '' })}><Icon n="plus" /></button>}>
    <p class="sub">Cada etapa só aparece nos dias escolhidos. No rodízio, o app alterna os produtos sozinho.</p>
    {PERIODS.map((p) => { const l = ctx.steps.filter((s) => s.period === p).sort((a, b) => a.order - b.order); return l.length > 0 && <section key={p}><h3>{HPERIODS[p]}</h3><ul class="rows">{l.map((s) => <li key={s.id} class={s.active ? '' : 'off'}><button onClick={() => setEd(s)}><Photo p={ctx.byId[s.selected]} cls="sm" /><span><b>{s.title}</b><small>{whenText(s)}{s.active ? '' : ' · desligada'}{s.optional ? ' · opcional' : ''}</small></span><Icon n="next" s={18} /></button></li>)}</ul></section>; })}
    {ed && <HairStepEdit step={ed} close={() => setEd(null)} />}</Page>;
}

function HairStepEdit({ step, close }) {
  const { ctx, today } = useHair(), [s, set] = useState({ ...step }), up = (o) => set((x) => ({ ...x, ...o })), live = ctx.products.filter((p) => p.status !== 'finalizado');
  const id = s.id || 'novo', trial = { ...ctx, steps: [...ctx.steps.filter((x) => x.id !== s.id), ...(s.options.length ? [{ ...s, id, selected: s.selected || s.options[0] }] : [])] };
  const key = (x) => [x.a.id, x.b.id, x.recon].sort().join(), before = new Set(hairIssues(today, ctx).map(key)), iss = s.options.length ? hairIssues(today, trial).filter((x) => s.options.includes(x.a.id) || s.options.includes(x.b.id)) : [];
  const add = (v) => { const p = ctx.byId[v]; if (!p) return; const o = s.options.includes(v) ? s.options : [...s.options, v]; up({ options: o, selected: s.selected || v, ...(s.id || s.options.length ? {} : { title: p.name, how: p.howTo, kind: KIND_OF[p.category], period: PERIOD_OF(p), order: ORDER_OF[KIND_OF[p.category]] || 50 }) }); };
  const save = async () => {
    if (!s.options.length) return toast('Escolha um produto'); if (!s.days.length) return toast('Escolha pelo menos um dia');
    const nu = iss.filter((x) => x.level === 'evitar' && !before.has(key(x)));
    if (nu.length && !(await ask({ title: 'Isso pesa no cronograma', text: nu[0].why, ok: 'Salvar mesmo assim', danger: true }))) return;
    const sel = s.options.includes(s.selected) ? s.selected : s.options[0], p = ctx.byId[sel];
    await db.hairSteps.put({ ...s, id: s.id || 'h-' + uid(), selected: sel, title: s.title.trim() || p.name, group: s.kind !== 'condicionador' && treatOf(p) && s.period !== 'noite' && s.period !== 'acordar' ? 'tratamento' : undefined }); toast('Rotina atualizada'); close();
  };
  const del = async () => { if (await ask({ title: 'Excluir etapa?', text: 'Seu histórico continua salvo.', ok: 'Excluir', danger: true })) { await db.hairSteps.delete(s.id); close(); } };
  return <Sheet title={s.id ? 'Etapa' : 'Nova etapa'} onClose={close} foot={<button class="btn wide" onClick={save}>Salvar</button>}>
    <div class="field"><span>Produtos</span><div class="opts">{s.options.map((o) => ctx.byId[o] && <button key={o} aria-pressed={s.selected === o} onClick={() => up({ selected: o })}><Photo p={ctx.byId[o]} cls="xs" /><span class="grow">{ctx.byId[o].name}</span><span class="x" role="button" aria-label={`Tirar ${ctx.byId[o].name}`} onClick={(e) => { e.stopPropagation(); const l = s.options.filter((x) => x !== o); up({ options: l, selected: s.selected === o ? l[0] : s.selected }); }}><Icon n="close" s={18} /></span></button>)}</div>
      <select id="he-add" aria-label="Adicionar produto" value="" onChange={(e) => { add(e.target.value); e.target.value = ''; }}><option value="">Adicionar produto</option>{live.filter((p) => !s.options.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.brand})</option>)}</select></div>
    {s.options.length > 1 && <div class="line"><span>Alternar sozinho (rodízio)</span><Switch label="Alternar sozinho" on={s.rotate} set={(v) => up({ rotate: v })} /></div>}
    <Field label="Nome da etapa"><input id="he-t" value={s.title} onInput={(e) => up({ title: e.target.value })} /></Field>
    <div class="two"><Field label="Momento"><select id="he-p" value={s.period} onChange={(e) => up({ period: e.target.value })}>{Object.entries(HPERIODS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field><Field label="Tipo"><select id="he-k" value={s.kind} onChange={(e) => up({ kind: e.target.value })}>{Object.entries(KINDS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field></div>
    <div class="field"><span>Dias</span><div class="days">{[1, 2, 3, 4, 5, 6, 0].map((d) => <button key={d} aria-pressed={s.days.includes(d)} aria-label={DAYS[d]} onClick={() => up({ days: s.days.includes(d) ? s.days.filter((x) => x !== d) : [...s.days, d] })}>{D3[d]}</button>)}</div></div>
    <div class="field"><span>Semanas do mês</span><div class="days">{[0, 1, 2, 3, 4].map((n) => <button key={n} aria-pressed={n ? !!s.nth?.includes(n) : !s.nth?.length} onClick={() => { if (!n) return up({ nth: undefined }); const l = s.nth?.includes(n) ? s.nth.filter((x) => x !== n) : [...(s.nth || []), n].sort(); up({ nth: l.length ? l : undefined }); }}>{n ? `${n}ª` : 'Todas'}</button>)}</div></div>
    {iss.length > 0 && <ul class="iss">{iss.slice(0, 3).map((x, i) => <li key={i}><Level l={x.level} /><p><b>{x.recon ? 'Reconstrução' : `${x.a.name} + ${x.b.name}`}</b>. {x.why}</p></li>)}</ul>}
    <div class="two"><Field label="Quantidade"><input id="he-a" value={s.amount} onInput={(e) => up({ amount: e.target.value })} /></Field><Field label="Pausa (min)"><input id="he-w" type="number" inputmode="numeric" min="0" max="120" value={s.timer || ''} onInput={(e) => up({ timer: +e.target.value || undefined, timerLabel: 'Pausa' })} /></Field></div>
    <Field label="Como aplicar"><textarea id="he-h" rows="3" value={s.how} onInput={(e) => up({ how: e.target.value })} /></Field>
    <Field label="Posição" hint="Número menor vem antes."><input id="he-o" type="number" inputmode="numeric" value={s.order} onInput={(e) => up({ order: +e.target.value })} /></Field>
    <div class="line"><span>Opcional (não conta no progresso)</span><Switch label="Opcional" on={s.optional} set={(v) => up({ optional: v })} /></div>
    <div class="line"><span>Etapa ligada</span><Switch label="Etapa ligada" on={s.active} set={(v) => up({ active: v })} /></div>
    {s.id && <button class="link red" onClick={del}>Excluir etapa</button>}</Sheet>;
}

const Balance = ({ iss }) => { const bad = iss.some((x) => x.level === 'evitar'); return <><section class={`check ${bad ? 'bad' : ''}`}><Icon n={bad ? 'alert' : 'check'} /><span><b>{bad ? 'O cronograma tem excesso' : 'Sem excesso de reconstrução'}</b><small>{bad ? 'Veja abaixo o que separar.' : 'Verifiquei as próximas 6 semanas.'}</small></span></section>{iss.map((x, i) => <div class="issue" key={i}><Level l={x.level} /><p><b>{x.recon ? 'Reconstrução' : `${x.a.name} + ${x.b.name}`}</b>, {listPt([...new Set(x.dates.map((d) => DAYS[dow(d)]))])}. {x.why}</p></div>)}</>; };

export function HairPlan({ back, go }) {
  const { ctx, today } = useHair(), start = weekOf(today)[0], iss = hairIssues(today, ctx), n = planCount(today, 28, ctx), nx = nextTreats(today, ctx, 28), [per, set] = useState('mes');
  const days = Array.from({ length: per === 'mes' ? 28 : 7 }, (_, i) => addDays(start, i));
  return <Page title="Cronograma capilar" onBack={back} right={<button class="ib" aria-label="Editar rotina" onClick={() => go('h-etapas')}><Icon n="edit" /></button>}>
    <Seg label="Período" items={[['semana', 'Semana'], ['mes', '4 semanas']]} value={per} set={set} />
    {per === 'mes' ? <><div class="month plan"><div class="mh">{[1, 2, 3, 4, 5, 6, 0].map((d) => <small key={d}>{D3[d]}</small>)}</div><div class="mg">{days.map((d) => { const t = hairTheme(d, ctx), T = HTHEMES[t]; return <button key={d} class={`${d === today ? 'today' : ''} ${d < today ? 'past' : ''}`} onClick={() => go('h-dia', { date: d })} aria-label={`${fmt(d)}, ${T.short}`}><small>{parse(d).getDate()}</small><i class={`cell h-${t}`}>{T.l || (t === 'lavagem' ? <Icon n="drop" s={15} /> : '')}</i></button>; })}</div></div>
      <ul class="legend cnt">{T_ORDER.map((t) => <li key={t}><i class={`cell h-${t}`}>{HTHEMES[t].l}</i>{TREATS[t]} <b>{n[t]}x</b></li>)}<li><i class="cell h-lavagem"><Icon n="drop" s={15} /></i>Lavagem</li><li><i class="cell h-leve" />Dia leve</li></ul></>
      : <ul class="wk">{days.map((d) => { const l = hairDay(d, ctx).filter((s) => !s.optional), t = hairTheme(d, ctx), fin = l.filter((s) => ['creme', 'leavein', 'finalizacao'].includes(s.kind) && s.product.category !== 'finalizador'); return <li key={d} class={d === today ? 'on' : ''}><button onClick={() => go('h-dia', { date: d })}><span class="wd"><small>{D3[dow(d)]}</small><b>{parse(d).getDate()}</b></span><i class={`stripe h-${t}`} /><span class="wt"><b>{HTHEMES[t].title}</b><small class="full">{listPt(l.filter((s) => s.period === 'banho' && s.kind !== 'creme').map((s) => s.product.name))}</small><small class="full">Finalização: {listPt(fin.map((s) => s.product.name)) || 'livre'}</small></span></button></li>; })}</ul>}
    <Balance iss={iss} />
    <h2>Próximos tratamentos</h2><ul class="tl">{nx.slice(0, 8).map((x) => <li key={x.date + x.s.id}><button onClick={() => go('h-dia', { date: x.date })}><span class="wd"><small>{D3[dow(x.date)]}</small><b>{parse(x.date).getDate()}</b></span><i class={`stripe h-${x.t}`} /><span class="wt"><b>{TREATS[x.t]}</b><small>{x.s.product.name}</small></span><Photo p={x.s.product} cls="xs" /></button></li>)}</ul>
    <p class="disc">Hidratação repõe água, nutrição repõe óleo e reconstrução repõe proteína. O plano parte da sua rotina e pode ser mudado em Editar.</p></Page>;
}

export function HairCalendar({ back, go }) {
  const { ctx, today, logs, snaps, first } = useHair(), [mode, set] = useState('semana'), [at, setAt] = useState(today), m1 = at.slice(0, 8) + '01';
  return <Page title="Calendário capilar" onBack={back} right={<button class="ib" aria-label="Editar rotina" onClick={() => go('h-etapas')}><Icon n="edit" /></button>}>
    <Seg label="Visão" items={[['semana', 'Semana'], ['mes', 'Mês']]} value={mode} set={set} /><DateNav mode={mode} at={at} set={setAt} />
    {mode === 'semana' ? <ul class="wk">{weekOf(at).map((d) => { const t = hairTheme(d, ctx), tr = treatsOn(d, ctx), p = dayProgress(d, logs, ctx, snaps[d]); return <li key={d} class={d === today ? 'on' : ''}><button onClick={() => go('h-dia', { date: d })}><span class="wd"><small>{D3[dow(d)]}</small><b>{parse(d).getDate()}</b></span><i class={`stripe h-${t}`} /><span class="wt"><b>{HTHEMES[t].title}</b><small>{listPt(tr.map((s) => s.product.name)) || (t === 'leve' ? 'Condicionador e finalização' : 'Rotina do dia')}</small></span>{d <= today && first && d >= first ? <Ring pct={p.pct} s={36} w={3}>{Math.round(p.pct * 100)}</Ring> : tr[0] ? <Photo p={tr[0].product} cls="xs" /> : null}</button></li>; })}</ul>
      : <><div class="month"><div class="mh">{[1, 2, 3, 4, 5, 6, 0].map((d) => <small key={d}>{D3[d]}</small>)}</div><div class="mg">{monthCells(m1).map((d) => { const t = hairTheme(d, ctx), p = dayProgress(d, logs, ctx, snaps[d]); return <button key={d} class={`${d.slice(0, 7) !== m1.slice(0, 7) ? 'out' : ''} ${d === today ? 'on' : ''}`} onClick={() => go('h-dia', { date: d })} aria-label={`${fmt(d)}, ${HTHEMES[t].short}`}><span>{parse(d).getDate()}</span><i class={`dot h-${t}`} />{p.done > 0 && p.done === p.total && <em><Icon n="check" s={12} /></em>}</button>; })}</div></div><ul class="legend">{[...T_ORDER, 'lavagem', 'leve'].map((t) => <li key={t}><i class={`dot h-${t}`} />{HTHEMES[t].short}</li>)}</ul></>}
    <button class="btn ghost wide" onClick={() => go('h-cronograma')}>Ver cronograma</button></Page>;
}

export function HairDay({ date, back, go }) {
  const { ctx } = useHair(), t = hairTheme(date, ctx), all = hairDay(date, ctx).filter((s) => !s.optional);
  return <Page title={fmt(date, { weekday: 'long', day: 'numeric', month: 'long' })} onBack={back}><div class="day-h"><i class={`dot h-${t}`} /><h2>{HTHEMES[t].title}</h2></div>
    <div class="rcards col"><HairDayCard date={date} go={go} /></div>
    {PERIODS.map((p) => { const l = all.filter((s) => s.period === p); return l.length > 0 && <section key={p}><h3>{HPERIODS[p]}</h3><ol class="plain">{l.map((s) => <li key={s.id}><Photo p={s.product} cls="sm" /><span><b>{s.product.name}</b><small>{s.group && treatOf(s.product) ? `${TREATS[treatOf(s.product)]} · ` : ''}{s.amount}{s.timer ? ` · ${s.timer} min` : ''}</small></span></li>)}</ol></section>; })}
    <button class="btn ghost wide" onClick={() => go('h-registro', { date })}>Registrar como o cabelo está</button></Page>;
}

export function HairGuide({ back, go }) {
  const { ctx, profile } = useHair(), use = ctx.products.filter((p) => p.status === 'em_uso'), of = (g) => use.filter((p) => g.treats?.includes(treatOf(p)) || (g.heat && p.heat) || (g.kinds && ctx.steps.some((s) => s.active && g.kinds.includes(s.kind) && s.options.includes(p.id))));
  const type = profile?.traits?.find(([k]) => k === 'Tipo')?.[1];
  return <Page title="Guia das ondas" onBack={back}><p class="sub">{type ? `Para ${type[0].toLowerCase() + type.slice(1)}, com os seus produtos.` : 'Técnica geral para ondas, com os seus produtos.'} Os produtos de cada tema vêm da sua rotina.</p>
    {GUIDE.map((g, i) => { const l = of(g); return <details class="g" key={g.id} open={i === 0}><summary>{g.title}</summary><ul class="tips">{g.tips.map((t) => <li key={t}>{t}</li>)}</ul>{l.length > 0 && <div class="scroller">{l.map((p) => <button class="mini sm" key={p.id} onClick={() => go('h-produto', { id: p.id })}><Photo p={p} /><b>{p.name}</b></button>)}</div>}</details>; })}
    <h2>O que o cabelo está dizendo</h2>{SIGNS.map(([t, x]) => <div class="issue" key={t}><p><b>{t}.</b> {x}</p></div>)}
    <button class="btn ghost wide" onClick={() => go('h-combinacoes')}>Posso usar juntos?</button><p class="disc">Orientação geral. Queda forte, falhas, feridas ou coceira persistente: procure um dermatologista.</p></Page>;
}

export function HairCombos({ back }) {
  const { ctx } = useHair(), live = ctx.products.filter((p) => p.status !== 'finalizado'), [a, setA] = useState(live[0]?.id || ''), [b, setB] = useState(live[1]?.id || ''), A = ctx.byId[a], B = ctx.byId[b], r = A && B ? pairHair(A, B) : [];
  const Sel = ({ id, v, set, t }) => <label class="pick"><Photo p={ctx.byId[v]} /><select id={id} aria-label={t} value={v} onChange={(e) => set(e.target.value)}>{live.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.brand})</option>)}</select></label>;
  return <Page title="Combinações" onBack={back}><h2>Posso usar no mesmo dia?</h2><div class="pair">{Sel({ id: 'hca', v: a, set: setA, t: 'Primeiro produto' })}<Icon n="plus" />{Sel({ id: 'hcb', v: b, set: setB, t: 'Segundo produto' })}</div>
    <div class="verdict" aria-live="polite">{a === b ? <p>Escolha dois produtos diferentes.</p> : r.length ? r.map((x, i) => <div key={i}><Level l={x.level} /><p>{x.why}</p></div>) : <div><Level l="ok" /><p>Não encontrei motivo de alerta entre eles.</p></div>}</div></Page>;
}

export function HairProduct({ id, back, go }) {
  const { ctx, today, logs } = useHair(), p = ctx.byId[id], ev = useLive(() => db.hairEvents.where('productId').equals(id).reverse().sortBy('id'), [id], []), [st, setSt] = useState(null);
  if (!p) return <Page title="Produto" onBack={back}><p class="empty">Este produto foi excluído.</p></Page>;
  const e = expiryStatus(p, today), uses = logs.filter((l) => l.productId === id), steps = ctx.steps.filter((s) => s.active && s.options.includes(id)), next = Array.from({ length: 42 }, (_, i) => addDays(today, i)).find((d) => hairDay(d, ctx).some((s) => !s.optional && s.product.id === id)), t = treatOf(p);
  const rel = ctx.products.filter((o) => o.id !== id && o.status === 'em_uso').flatMap((o) => pairHair(p, o).map((r) => ({ ...r, o }))).filter((x) => x.level === 'evitar' || !['condicionador', 'ondas', 'shampoo'].includes(x.o.category)).sort((a, b) => (b.level === 'evitar') - (a.level === 'evitar'));
  const Info = ({ t, children }) => children ? <><dt>{t}</dt><dd>{children}</dd></> : null, edit = () => go('h-editar', { id });
  const addStep = () => setSt({ id: null, period: PERIOD_OF(p), kind: KIND_OF[p.category], order: ORDER_OF[KIND_OF[p.category]] || 50, options: [id], selected: id, title: p.name, how: p.howTo, amount: '', active: true, days: t ? [0] : ALL, ...(t === 'reconstrucao' ? { nth: [2] } : {}) });
  return <Page title={p.brand} onBack={back} cls="prod" right={<button class="ib" aria-label="Editar produto" onClick={edit}><Icon n="edit" /></button>}>
    <Photo p={p} cls="big" /><h2 class="pname">{p.name}</h2><p class="sub">{p.description}{p.sizeText ? ` ${p.sizeText}.` : ''}</p>
    <Seg label="Status" items={Object.entries(STATUS)} value={p.status} set={async (s) => { await setStatus(p, s); toast(STATUS[s]); }} />
    {p.needsConfirm && <div class="note"><b>{p.confirmTitle}</b><p>{p.confirmText}</p><div class="two">{p.status === 'pausado' ? <><button class="btn ghost" onClick={async () => { await setStatus(p, 'em_uso'); await db.hairProducts.update(id, { needsConfirm: false }); }}>Ainda tenho</button><button class="btn ghost" onClick={async () => { await setStatus(p, 'finalizado'); await db.hairProducts.update(id, { needsConfirm: false }); }}>Acabou</button></> : <button class="btn ghost" onClick={edit}>Editar</button>}</div></div>}
    <div class="facts"><button onClick={edit}><small>Validade</small><b class={e?.level || ''}>{e ? fmtFull(e.date) : 'Informar'}</b></button><button onClick={edit}><small>Aberto em</small><b>{p.openedAt ? fmtFull(p.openedAt) : 'Informar'}</b></button><div><small>Usos</small><b>{uses.length}</b></div></div>
    <label class="qty"><span>Quanto resta <b>{p.remaining == null ? 'não informado' : `${p.remaining}%`}</b></span><input id="h-qty" type="range" min="0" max="100" step="5" value={p.remaining ?? 100} class={p.remaining == null ? 'unset' : ''} onChange={(x) => db.hairProducts.update(id, { remaining: +x.target.value })} /></label>
    <dl><Info t="Categoria">{HCATS[p.category]}</Info><Info t="Tratamento">{TREATS[t]}</Info><Info t="Para quê">{p.benefits}</Info><Info t="Como usar">{p.howTo}</Info><Info t="Tempo de pausa">{p.pauseText}</Info><Info t="Enxágue">{RINSE[p.rinse]}</Info><Info t="Proteção térmica">{p.heat ? 'Sim' : null}</Info><Info t="Frequência">{p.frequency}</Info><Info t="Próximo uso">{next && p.status === 'em_uso' ? (next === today ? 'Hoje' : `${DAYS[dow(next)]}, ${fmtFull(next)}`) : null}</Info><Info t="Cuidados">{p.cautions}</Info></dl>
    <h3>Ingredientes principais</h3>{p.ingredients.length ? <ul class="ing">{p.ingredients.map((i) => <li key={i}>{i}</li>)}</ul> : <p class="sub">Não informados. Complete pelo rótulo em Editar.</p>}
    {rel.length > 0 && <><h3>Combinações que pedem atenção</h3>{rel.slice(0, 5).map((r) => <div class="issue" key={r.o.id + r.why}><Level l={r.level} /><p><b>{r.o.name}.</b> {r.why}</p></div>)}</>}
    <h3>Na rotina</h3>{steps.length ? <ul class="rows">{steps.map((s) => <li key={s.id}><button onClick={() => setSt(s)}><span class="ri"><Icon n={PIC[s.period]} s={20} /></span><span><b>{s.title}</b><small>{whenText(s)}</small></span><Icon n="next" s={18} /></button></li>)}</ul> : <p class="sub">Ainda não está em nenhuma etapa.</p>}
    {p.status === 'em_uso' && <button class="btn ghost wide" onClick={addStep}>Adicionar à rotina</button>}
    <h3>Histórico</h3><ul class="hist">{uses.length > 0 && <li><b>{fmtFull(uses.map((u) => u.date).sort().at(-1))}</b>Último uso</li>}{ev.map((x) => <li key={x.id}><b>{fmtFull(x.date)}</b>{x.text}</li>)}</ul>
    {st && <HairStepEdit step={st} close={() => setSt(null)} />}</Page>;
}

const PAO = [3, 6, 9, 12, 18, 24, 36];
export function HairEdit({ id, draft, back, go }) {
  const { ctx } = useHair(), cur = id && ctx.byId[id];
  const [f, set] = useState(() => cur ? { ...cur, ingredientsText: cur.ingredients.join(', ') } : { name: '', brand: '', category: 'shampoo', description: '', benefits: '', howTo: '', frequency: '', pauseText: '', rinse: 'sim', treat: '', heat: false, cautions: '', openedAt: '', paoMonths: null, expiresAt: '', ingredientsText: '', sizeText: '', ...draft });
  const [blob, setBlob] = useState(draft?.photo || null), [url, setUrl] = useState(null), up = (k) => (e) => set((x) => ({ ...x, [k]: e.target.value }));
  useEffect(() => { if (!blob) return; const u = URL.createObjectURL(blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [blob]);
  const pick = async (e) => { const x = e.target.files[0]; if (x) try { setBlob(await shrink(x, 800)); } catch { toast('Não consegui ler essa foto'); } };
  const cat = (e) => { const c = e.target.value; set((x) => ({ ...x, category: c, ...(id ? {} : { rinse: ['leavein', 'creme', 'oleo', 'serum', 'termico', 'finalizador', 'ondas'].includes(c) ? 'nao' : 'sim' }) })); };
  const save = async (e) => {
    e.preventDefault(); if (!f.name.trim()) return toast('Dê um nome ao produto');
    const nid = id || 'h-' + uid(), { ingredientsText, photo, ...r } = f, brand = f.brand.trim() || 'Marca não informada';
    await db.hairProducts.put({ remaining: null, status: 'em_uso', createdAt: iso(), actives: [], ...r, mod: 'hair', id: nid, name: f.name.trim(), brand, treat: f.treat || undefined, openedAt: f.openedAt || null, expiresAt: f.expiresAt || null, paoMonths: f.paoMonths || null, ingredients: ingredientsText.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean), ...(cur?.needsConfirm && cur.status === 'em_uso' && f.name.trim() !== cur.name ? { needsConfirm: false } : {}) });
    if (blob) await savePhoto(blob, 'produto', nid, {}, 'hair');
    if (!id) await db.hairEvents.add({ date: iso(), productId: nid, type: 'cadastrado', text: 'Cadastrado' });
    if (f.openedAt && f.openedAt !== cur?.openedAt) await db.hairEvents.add({ date: f.openedAt, productId: nid, type: 'aberto', text: 'Aberto' });
    toast('Produto salvo'); back(); if (!id) go('h-produto', { id: nid });
  };
  const del = async () => { if (await ask({ title: 'Excluir produto?', text: 'Ele sai da coleção e da rotina. Para guardar o histórico, prefira marcar como finalizado.', ok: 'Excluir', danger: true })) { await deleteProduct(id, 'hair'); back(2); } };
  return <Page title={id ? 'Editar produto' : 'Novo produto de cabelo'} onBack={() => back()}><form onSubmit={save} class="form">
    <label class="ph-edit">{url ? <span class="photo big"><img src={url} alt="" /></span> : <Photo p={cur || {}} mod="hair" cls="big" />}<span class="link">{cur || url ? 'Trocar foto' : 'Adicionar foto'}</span><input id="hf-ph" type="file" accept="image/*" hidden onChange={pick} /></label>
    <Field label="Nome"><input id="hf-n" value={f.name} onInput={up('name')} required /></Field><Field label="Marca"><input id="hf-b" value={f.brand} onInput={up('brand')} /></Field>
    <Field label="Categoria"><select id="hf-c" value={f.category} onChange={cat}>{Object.entries(HCATS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>
    <Field label="Conta como" hint="É o que o cronograma usa para equilibrar os tratamentos."><select id="hf-t" value={f.treat || treatOf(f) || ''} onChange={up('treat')}><option value="">Nenhum tratamento</option>{Object.entries(TREATS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>
    <Field label="Para que serve"><textarea id="hf-be" rows="2" value={f.benefits} onInput={up('benefits')} /></Field><Field label="Como usar"><textarea id="hf-h" rows="2" value={f.howTo} onInput={up('howTo')} /></Field>
    <div class="two"><Field label="Tempo de pausa"><input id="hf-p" value={f.pauseText || ''} placeholder="Ex.: 5 minutos" onInput={up('pauseText')} /></Field><Field label="Frequência"><input id="hf-f" value={f.frequency} placeholder="Ex.: 1x por semana" onInput={up('frequency')} /></Field></div>
    <div class="field"><span>Enxágue</span><div class="days">{Object.entries(RINSE).map(([k, t]) => <button type="button" key={k} aria-pressed={f.rinse === k} onClick={() => set({ ...f, rinse: k })}>{t}</button>)}</div></div>
    <div class="line"><span>Tem proteção térmica</span><Switch label="Tem proteção térmica" on={f.heat} set={(v) => set({ ...f, heat: v })} /></div>
    <div class="two"><Field label="Aberto em"><input id="hf-o" type="date" value={f.openedAt || ''} onInput={up('openedAt')} /></Field><Field label="Validade impressa"><input id="hf-e" type="date" value={f.expiresAt || ''} onInput={up('expiresAt')} /></Field></div>
    <div class="field"><span>Dura depois de aberto</span><div class="days pao">{PAO.map((m) => <button type="button" key={m} aria-pressed={f.paoMonths === m} onClick={() => set({ ...f, paoMonths: f.paoMonths === m ? null : m })}>{m}M</button>)}</div><small>É o número no desenho do potinho aberto, na embalagem.</small></div>
    <Field label="Ingredientes" hint="No iPhone, toque no campo e use Digitalizar Texto para ler o rótulo com a câmera."><textarea id="hf-i" rows="4" value={f.ingredientsText} onInput={up('ingredientsText')} /></Field>
    <Field label="Descrição"><input id="hf-d" value={f.description} onInput={up('description')} /></Field><Field label="Cuidados"><textarea id="hf-ca" rows="2" value={f.cautions} onInput={up('cautions')} /></Field>
    <button class="btn wide">Salvar produto</button>{id && <button type="button" class="link red" onClick={del}>Excluir produto</button>}</form></Page>;
}
