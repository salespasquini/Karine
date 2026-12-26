import { useState } from 'preact/hooks';
import { useEnv, Icon, Page, Screen, Seg, Photo, Ring, Level, Sheet, Field, toast } from './kit.jsx';
import { RoutineCard, startOverride } from './home.jsx';
import { db } from '../db.js';
import { addDays, addMonths, weekOf, dow, D3, DAYS, fmt, parse, listPt } from '../engine/dates.js';
import { stepsFor, themeFor, THEMES, weekIssues, OVERRIDES, overrideFor } from '../engine/schedule.js';
import { dayProgress } from '../engine/stats.js';

export function Calendar({ go, back }) {
  const { ctx, today, logs, snaps, first } = useEnv(), [mode, set] = useState('semana'), [ref, setRef] = useState(today), [ev, setEv] = useState(false);
  const step = (n) => setRef(mode === 'semana' ? addDays(ref, n * 7) : addMonths(ref.slice(0, 8) + '01', n)), wk = weekOf(ref), iss = weekIssues(today, ctx), m1 = ref.slice(0, 8) + '01';
  const cells = Array.from({ length: 42 }, (_, i) => addDays(weekOf(m1)[0], i)).filter((d, i, a) => i < 35 || a[35].slice(0, 7) === m1.slice(0, 7)), strong = iss.filter((x) => x.level === 'evitar');
  return <Screen title="Calendário skincare" back={back} right={<button class="ib" aria-label="Editar rotina" onClick={() => go('etapas')}><Icon n="edit" /></button>}>
    <Seg label="Visão" items={[['semana', 'Semana'], ['mes', 'Mês']]} value={mode} set={set} />
    <div class="nav-d"><button class="ib" onClick={() => step(-1)} aria-label="Anterior"><Icon n="back" /></button><b>{mode === 'semana' ? `${fmt(wk[0], { day: 'numeric', month: 'short' })} a ${fmt(wk[6], { day: 'numeric', month: 'short' })}` : fmt(m1, { month: 'long', year: 'numeric' })}</b><button class="ib" onClick={() => step(1)} aria-label="Próximo"><Icon n="next" /></button></div>
    {mode === 'semana' ? <ul class="wk">{wk.map((d) => { const t = themeFor(d, ctx), st = stepsFor(d, 'noite', ctx).filter((s) => s.group || s.virtual), p = dayProgress(d, logs, ctx, snaps[d]); return <li key={d} class={d === today ? 'on' : ''}><button onClick={() => go('dia', { date: d })}><span class="wd"><small>{D3[dow(d)]}</small><b>{parse(d).getDate()}</b></span><i class={`stripe ${t}`} /><span class="wt"><b>{THEMES[t].title}</b><small>{listPt(st.map((s) => s.product.name)) || 'Só limpeza e hidratante'}</small></span>{d <= today && (!first || d >= first) ? <Ring pct={p.pct} s={36} w={3}>{Math.round(p.pct * 100)}</Ring> : st[0] ? <Photo p={st[0].product} cls="xs" /> : null}</button></li>; })}</ul>
      : <><div class="month"><div class="mh">{[1, 2, 3, 4, 5, 6, 0].map((d) => <small key={d}>{D3[d]}</small>)}</div><div class="mg">{cells.map((d) => { const t = themeFor(d, ctx), p = dayProgress(d, logs, ctx, snaps[d]); return <button key={d} class={`${d.slice(0, 7) !== m1.slice(0, 7) ? 'out' : ''} ${d === today ? 'on' : ''}`} onClick={() => go('dia', { date: d })} aria-label={`${fmt(d)}, ${THEMES[t].short}`}><span>{parse(d).getDate()}</span><i class={`dot ${t}`} />{p.done > 0 && p.done === p.total && <em><Icon n="check" s={12} /></em>}</button>; })}</div></div><ul class="legend">{['retinoide', 'acido', 'esfoliacao', 'leve', 'descanso'].map((t) => <li key={t}><i class={`dot ${t}`} />{THEMES[t].short}</li>)}</ul></>}
    <section class={`check ${strong.length ? 'bad' : ''}`}><Icon n={strong.length ? 'alert' : 'check'} /><span><b>{strong.length ? 'Há tratamentos fortes na mesma noite' : 'Nenhum tratamento forte se cruza'}</b><small>Verifiquei as próximas 4 semanas da sua rotina.</small></span></section>
    {iss.map((x, i) => <div class="issue" key={i}><Level l={x.level} /><p><b>{x.a.name} + {x.b.name}</b>, {listPt([...new Set(x.dates.map((d) => DAYS[dow(d)]))])}. {x.why}</p></div>)}
    <button class="btn ghost wide" onClick={() => setEv(true)}>Marcar evento ou limpeza de pele</button>
    {ctx.overrides.filter((o) => o.end >= today).map((o) => <div class="note" key={o.id}><b>{OVERRIDES[o.type].title}</b><p>{o.start === o.end ? fmt(o.start) : `${fmt(o.start)} a ${fmt(o.end)}`}</p><button class="link" onClick={() => db.overrides.delete(o.id)}>Remover</button></div>)}
    {ev && <EventSheet close={() => setEv(false)} />}
  </Screen>;
}

function EventSheet({ close }) {
  const { today } = useEnv(), [t, setT] = useState('evento'), [d, setD] = useState(addDays(today, 7));
  const save = async () => { if (!d) return; if (t === 'evento') { const e = addDays(d, -1); await startOverride('evento', e, d); } else if (t === 'limpeza_pro') await startOverride(t, addDays(d, -3), addDays(d, 3)); else await startOverride(t, d, addDays(d, 2)); toast('Calendário ajustado'); close(); };
  return <Sheet title="Ajustar o calendário" onClose={close} foot={<button class="btn wide" onClick={save}>Ajustar calendário</button>}><Seg label="Tipo" items={[['evento', 'Evento'], ['limpeza_pro', 'Limpeza'], ['recuperacao', 'Pele irritada']]} value={t} set={setT} /><Field label="Data"><input id="ev-d" type="date" value={d} onInput={(e) => setD(e.target.value)} /></Field><p>{{ evento: 'Na véspera e no dia: sem retinoide nem esfoliante, com máscara e hidratante calmante.', limpeza_pro: OVERRIDES.limpeza_pro.text, recuperacao: 'Três noites a partir desta data. ' + OVERRIDES.recuperacao.text }[t]}</p></Sheet>;
}

export function Day({ date, back, go }) {
  const { ctx } = useEnv(), t = themeFor(date, ctx), ov = overrideFor(date, ctx.overrides);
  return <Page title={fmt(date, { weekday: 'long', day: 'numeric', month: 'long' })} onBack={back}><div class="day-h"><i class={`dot ${t}`} /><h2>{THEMES[t].title}</h2></div>{ov && <p class="sub">{OVERRIDES[ov.type].text}</p>}
    <div class="rcards col">{['manha', 'noite'].map((p) => <RoutineCard max={7} key={p} period={p} date={date} open={() => go('rotina', { period: p, date })} />)}</div>
    {['manha', 'noite'].map((p) => <section key={p}><h3>{p === 'manha' ? 'Manhã' : 'Noite'}</h3><ol class="plain">{stepsFor(date, p, ctx).filter((s) => !s.optional).map((s) => <li key={s.id}><Photo p={s.product} cls="sm" /><span><b>{s.product.name}</b><small>{s.amount}{s.timer ? ` · ${s.timerLabel?.toLowerCase() || 'esperar'} ${s.timer} min` : ''}</small></span></li>)}</ol></section>)}
    <button class="btn ghost wide" onClick={() => go('registro', { date })}>Registrar como a pele está</button></Page>;
}
