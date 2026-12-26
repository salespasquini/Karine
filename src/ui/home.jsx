import { News } from './gate.jsx';
import { useState } from 'preact/hooks';
import { useEnv, Icon, Photo, Ring, ask, toast } from './kit.jsx';
import { db } from '../db.js';
import { weekOf, D3, dow, addDays, fmt, parse } from '../engine/dates.js';
import { stepsFor, themeFor, THEMES, overrideFor, OVERRIDES, inRamp, RAMP_DAYS, rampText } from '../engine/schedule.js';
import { dayProgress } from '../engine/stats.js';
import { pending, nextCare } from '../engine/reminders.js';

export async function startOverride(type, start, end) {
  await db.overrides.where('end').aboveOrEqual(start).filter((o) => o.start <= end).delete();
  await db.overrides.add({ type, start, end });
}

function Arc({ pct, night }) {
  const W = 340, a = Math.PI * (1 - pct), x = W / 2 + 140 * Math.cos(a), y = 122 - 96 * Math.sin(a);
  return <svg class="arc" viewBox="0 0 340 140" aria-hidden="true"><path d="M30 122a140 96 0 0 1 280 0" fill="none" stroke="currentColor" stroke-opacity=".28" stroke-width="1.5" stroke-dasharray="2 6" stroke-linecap="round" />
    <path d="M30 122a140 96 0 0 1 280 0" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" pathLength="1" stroke-dasharray={`${pct} 1`} opacity={pct ? 1 : 0} class="arc-p" />
    <g style={{ transform: `translate(${x}px,${y}px)` }} class="orb">{night ? <><circle r="17" fill="#FFE9D6" /><circle r="14" cx="7" cy="-5" fill="var(--sky)" /></> : <><circle r="25" fill="#fff" opacity=".35" /><circle r="16" fill="#fff" /></>}</g></svg>;
}

export function RoutineCard({ period, date, open, max = 4 }) {
  const { ctx, logs, snaps } = useEnv();
  const list = stepsFor(date, period, ctx).filter((s) => !s.optional), pr = dayProgress(date, logs, ctx, snaps[date])[period], full = pr.total > 0 && pr.done === pr.total;
  return <button class={`rcard ${period}`} onClick={open}><span class="rc-top"><Icon n={period === 'manha' ? 'sun' : 'moon'} /><span><b>{period === 'manha' ? 'Manhã' : 'Noite'}</b><small>{full ? 'Completa' : pr.done ? `${pr.done} de ${pr.total} etapas` : `${pr.total} etapas`}</small></span><Ring pct={pr.total ? pr.done / pr.total : 0}>{full ? <Icon n="check" s={20} /> : `${Math.round(pr.total ? pr.done / pr.total * 100 : 0)}%`}</Ring></span>
    <span class="rc-ph">{(list.length > max ? list.slice(0, max - 1) : list).map((s) => <Photo key={s.id} p={s.product} cls="xs" />)}{list.length > max && <em class="more">+{list.length - max + 1}</em>}</span></button>;
}

export function Home({ go }) {
  const e = useEnv(), { ctx, logs, snaps, today, now, profile, reminders, first } = e, [more, setMore] = useState(false);
  const h = new Date().getHours(), hi = h >= 4 && h < 12 ? 'Bom dia' : h >= 12 && h < 18 ? 'Boa tarde' : 'Boa noite';
  const pr = dayProgress(today, logs, ctx, snaps[today]), theme = themeFor(today, ctx), nx = nextCare(now, e), pend = pending(now, e), ov = overrideFor(today, ctx.overrides);
  const night = now.getHours() >= 18, use = [...stepsFor(today, 'manha', ctx), ...stepsFor(today, 'noite', ctx)].filter((s) => !s.optional);
  const uniq = [...new Map(use.map((s) => [s.product.id, s.product])).values()];
  const calm = async () => { if (await ask({ title: 'Pele irritada?', text: 'Vou trocar as próximas 3 noites por limpeza, reparo e protetor calmante. Sem retinoide, ácido nem esfoliante.', ok: 'Ativar recuperação' })) { await startOverride('recuperacao', today, addDays(today, 2)); toast('Recuperação ativada por 3 noites'); } };
  return <div class="tab home">
    <header class={`hero ${night ? 'is-night' : ''}`}><div class="hero-top"><span><small>{fmt(today, { weekday: 'long', day: 'numeric', month: 'long' })}</small><h1>{hi}, {profile?.name}</h1></span><button class="ib" onClick={() => go('config')} aria-label="Ajustes"><Icon n="gear" /></button></div>
      <Arc pct={pr.pct} night={night} />
      <div class="hero-mid"><strong>{pr.done === pr.total && pr.total ? 'Tudo feito por hoje' : THEMES[theme].title}</strong><span>{pr.done} de {pr.total} etapas hoje</span></div>
      <button class="next" onClick={() => go('rotina', { period: nx.period, date: nx.date })}><Icon n="clock" /><span>Próximo cuidado<b>{nx.date === today ? 'Hoje' : 'Amanhã'} às {nx.time}, {nx.period === 'manha' ? 'rotina da manhã' : 'rotina da noite'}</b></span><Icon n="next" s={20} /></button></header>

    <div class="week" role="list" aria-label="Resumo da semana">{weekOf(today).map((d) => { const p = dayProgress(d, logs, ctx, snaps[d]), t = themeFor(d, ctx), past = d < today && first && d >= first; return <button role="listitem" key={d} class={d === today ? 'on' : ''} onClick={() => go('dia', { date: d })} aria-label={`${fmt(d, { weekday: 'long', day: 'numeric' })}, ${THEMES[t].short}`}><small>{D3[dow(d)]}</small><Ring pct={d <= today ? p.pct : 0} s={38} w={3}>{past && p.pct === 1 ? <Icon n="check" s={16} /> : parse(d).getDate()}</Ring><i class={`dot ${t}`} /><em>{THEMES[t].short}</em></button>; })}</div>

    {e.news && <News saved={e.code} />}

    {ov && <div class="note calm"><b>{OVERRIDES[ov.type].title} até {fmt(ov.end)}</b><p>{OVERRIDES[ov.type].text}</p><button class="link" onClick={() => db.overrides.delete(ov.id)}>Voltar à rotina normal</button></div>}

    <div class="rcards"><RoutineCard period="manha" date={today} open={() => go('rotina', { period: 'manha', date: today })} /><RoutineCard period="noite" date={today} open={() => go('rotina', { period: 'noite', date: today })} /></div>

    {pend.length > 0 && <section><h2>Lembretes pendentes</h2><ul class="rows">{(more ? pend : pend.slice(0, 3)).map((x) => <li key={x.id}><button onClick={() => x.kind === 'routine' ? go('rotina', { period: x.period, date: today }) : x.kind === 'product' ? go('produto', { id: x.product }) : x.kind === 'photo' ? go('registro', { date: today }) : go('faltando')}><span class="ri"><Icon n={{ routine: x.period === 'manha' ? 'sun' : 'moon', photo: 'camera', product: 'alert', missing: 'edit' }[x.kind]} s={20} /></span><span><b>{x.title}</b><small>{x.text}</small></span><Icon n="next" s={18} /></button></li>)}</ul>{pend.length > 3 && !more && <button class="link" onClick={() => setMore(true)}>Ver todos os {pend.length}</button>}</section>}

    <section><h2>Para usar hoje</h2><div class="scroller">{uniq.map((p) => <button key={p.id} class="mini" onClick={() => go('produto', { id: p.id })}><Photo p={p} /><b>{p.name}</b><small>{p.brand}</small></button>)}</div></section>

    {inRamp(today, ctx.settings) && ctx.settings.routineStart && ctx.steps.some((s) => s.phase) && <div class="note"><b>Adaptação ao retinoide</b><p>{today < ctx.settings.routineStart ? `Começa em ${fmt(ctx.settings.routineStart)}. ` : ''}Até {fmt(addDays(ctx.settings.routineStart, RAMP_DAYS - 1))}: {rampText(ctx)}</p></div>}
    {!ov && <button class="calm-btn" onClick={calm}><Icon n="drop" /><span><b>Minha pele está irritada</b><small>Ardendo, repuxando ou descamando</small></span></button>}
  </div>;
}
