import { useState } from 'preact/hooks';
import { useEnv, Icon, Page, Seg } from './kit.jsx';
import { RoutineCard } from './home.jsx';
import { HairDayCard } from './hair.jsx';
import { addDays, addMonths, D3, dow, fmt, listPt, parse, weekOf } from '../engine/dates.js';
import { stepsFor, themeFor, THEMES } from '../engine/schedule.js';
import { hairTheme, HTHEMES, T_ORDER, treatsOn } from '../hair/schedule.js';

export const monthCells = (m1) => Array.from({ length: 42 }, (_, i) => addDays(weekOf(m1)[0], i)).filter((d, i, a) => i < 35 || a[35].slice(0, 7) === m1.slice(0, 7));
export function DateNav({ mode, at, set }) {
  const wk = weekOf(at), m1 = at.slice(0, 8) + '01', s = (n) => set(mode === 'semana' ? addDays(at, n * 7) : addMonths(m1, n));
  return <div class="nav-d"><button class="ib" onClick={() => s(-1)} aria-label="Anterior"><Icon n="back" /></button><b>{mode === 'semana' ? `${fmt(wk[0], { day: 'numeric', month: 'short' })} a ${fmt(wk[6], { day: 'numeric', month: 'short' })}` : fmt(m1, { month: 'long', year: 'numeric' })}</b><button class="ib" onClick={() => s(1)} aria-label="Próximo"><Icon n="next" /></button></div>;
}

export function GeneralCalendar({ go }) {
  const { ctx, hair, today } = useEnv(), [mode, set] = useState('semana'), [w, setW] = useState('tudo'), [at, setAt] = useState(today), m1 = at.slice(0, 8) + '01', S = w !== 'cabelo', H = w !== 'pele';
  const row = (d) => ({ t: themeFor(d, ctx), h: hairTheme(d, hair.ctx), st: stepsFor(d, 'noite', ctx).filter((s) => s.group || s.virtual), ht: treatsOn(d, hair.ctx) });
  return <div class="tab"><header class="top"><h1>Calendário</h1></header>
    <Seg label="Mostrar" items={[['tudo', 'Tudo'], ['pele', 'Skincare'], ['cabelo', 'Haircare']]} value={w} set={setW} />
    <div class="chips"><button aria-pressed={mode === 'semana'} onClick={() => set('semana')}>Semana</button><button aria-pressed={mode === 'mes'} onClick={() => set('mes')}>Mês</button></div>
    <DateNav mode={mode} at={at} set={setAt} />
    {mode === 'semana' ? <ul class="wk">{weekOf(at).map((d) => { const x = row(d); return <li key={d} class={d === today ? 'on' : ''}><button onClick={() => go('geral', { date: d })}><span class="wd"><small>{D3[dow(d)]}</small><b>{parse(d).getDate()}</b></span><span class="wt duo">
      {S && <span><i class={`dot ${x.t}`} /><span><b>{THEMES[x.t].title}</b><small>{listPt(x.st.map((s) => s.product.name)) || 'Só limpeza e hidratante'}</small></span></span>}
      {H && <span><i class={`dot sq h-${x.h}`} /><span><b>{HTHEMES[x.h].title}</b><small>{listPt(x.ht.map((s) => s.product.name)) || 'Só a rotina do dia'}</small></span></span>}</span></button></li>; })}</ul>
      : <><div class="month"><div class="mh">{[1, 2, 3, 4, 5, 6, 0].map((d) => <small key={d}>{D3[d]}</small>)}</div><div class="mg">{monthCells(m1).map((d) => { const t = themeFor(d, ctx), h = hairTheme(d, hair.ctx); return <button key={d} class={`${d.slice(0, 7) !== m1.slice(0, 7) ? 'out' : ''} ${d === today ? 'on' : ''}`} onClick={() => go('geral', { date: d })} aria-label={`${fmt(d)}: ${[S && `pele, ${THEMES[t].short}`, H && `cabelo, ${HTHEMES[h].short}`].filter(Boolean).join('; ')}`}><span>{parse(d).getDate()}</span><span class="dd">{S && <i class={`dot ${t}`} />}{H && <i class={`dot sq h-${h}`} />}</span></button>; })}</div></div>
        {S && <><h3>Pele</h3><ul class="legend">{['retinoide', 'acido', 'esfoliacao', 'leve', 'descanso'].map((t) => <li key={t}><i class={`dot ${t}`} />{THEMES[t].short}</li>)}</ul></>}
        {H && <><h3>Cabelo</h3><ul class="legend">{[...T_ORDER, 'lavagem', 'leve'].map((t) => <li key={t}><i class={`dot sq h-${t}`} />{HTHEMES[t].short}</li>)}</ul></>}</>}
    <div class="two"><button class="btn ghost wide" onClick={() => go('calendario')}>Só skincare</button><button class="btn ghost wide" onClick={() => go('h-calendario')}>Só haircare</button></div></div>;
}
export function GeneralDay({ date, back, go }) {
  const { ctx, hair } = useEnv(), t = themeFor(date, ctx), h = hairTheme(date, hair.ctx);
  return <Page title={fmt(date, { weekday: 'long', day: 'numeric', month: 'long' })} onBack={back}>
    <div class="day-h"><i class={`dot ${t}`} /><h2>Pele</h2></div><p class="sub">{THEMES[t].title}</p><div class="rcards">{['manha', 'noite'].map((p) => <RoutineCard key={p} period={p} date={date} open={() => go('rotina', { period: p, date })} />)}</div>
    <div class="hair"><div class="day-h gap"><i class={`dot sq h-${h}`} /><h2>Cabelo</h2></div><p class="sub">{HTHEMES[h].title}</p><HairDayCard date={date} go={go} /></div></Page>;
}
