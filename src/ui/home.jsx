import { colorsOf, makePending } from '../makeup/reminders.js';
import { isTool } from '../makeup/catalog.js';
import { News } from './gate.jsx';
import { useState } from 'preact/hooks';
import { useEnv, Icon, Menu, Page, Photo, Ring, ask, toast } from './kit.jsx';
import { db } from '../db.js';
import { weekOf, D3, dow, addDays, fmt, parse, listPt } from '../engine/dates.js';
import { stepsFor, themeFor, THEMES, pauseNote, inRamp, RAMP_DAYS, rampText } from '../engine/schedule.js';
import { dayProgress } from '../engine/stats.js';
import { pending, nextCare } from '../engine/reminders.js';
import { hairPending, nextHair } from '../hair/reminders.js';
import { hairTheme, HTHEMES, nextTreats } from '../hair/schedule.js';
import { TREATS } from '../hair/catalog.js';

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

export const openPending = (go, today) => (x) => ({ routine: () => go('rotina', { period: x.period, date: today }), product: () => go('produto', { id: x.product }), photo: () => go('registro', { date: today }), missing: () => go('faltando'),
  'h-routine': () => go('h-rotina', { date: today }), 'h-product': () => go('h-produto', { id: x.product }), 'h-photo': () => go('h-registro', { date: today }), 'h-missing': () => go('h-faltando'), 'm-product': () => go('m-produto', { id: x.product }), 'm-missing': () => go('m-faltando'), 'm-wash': () => go('m-pinceis') })[x.kind]();
export function Pending({ list, go, today, tag }) {
  const [more, setMore] = useState(false), open = openPending(go, today);
  return list.length > 0 && <section><h2>Lembretes pendentes</h2><ul class="rows">{(more ? list : list.slice(0, 3)).map((x) => <li key={x.id} class={{ h: 'hair', m: 'make' }[/^([hm])-/.exec(x.kind)?.[1]] || ''}><button onClick={() => open(x)}><span class="ri"><Icon n={{ routine: x.period === 'manha' ? 'sun' : 'moon', 'h-routine': 'cabelo', photo: 'camera', product: 'alert', missing: 'edit' }[x.kind] || { photo: 'camera', product: 'alert', missing: 'edit', wash: 'pincel' }[x.kind.slice(2)]} s={20} /></span><span><b>{x.title}</b><small>{tag ? `${{ h: 'Cabelo', m: 'Make' }[/^([hm])-/.exec(x.kind)?.[1]] || 'Pele'} · ` : ''}{x.text}</small></span><Icon n="next" s={18} /></button></li>)}</ul>{list.length > 3 && !more && <button class="link" onClick={() => setMore(true)}>Ver todos os {list.length}</button>}</section>;
}

export function RoutineCard({ period, date, open, max = 4 }) {
  const { ctx, logs, snaps } = useEnv();
  const list = stepsFor(date, period, ctx).filter((s) => !s.optional), pr = dayProgress(date, logs, ctx, snaps[date])[period], full = pr.total > 0 && pr.done === pr.total;
  return <button class={`rcard ${period}`} onClick={open}><span class="rc-top"><Icon n={period === 'manha' ? 'sun' : 'moon'} /><span><b>{period === 'manha' ? 'Manhã' : 'Noite'}</b><small>{full ? 'Completa' : pr.done ? `${pr.done} de ${pr.total} etapas` : `${pr.total} etapas`}</small></span><Ring pct={pr.total ? pr.done / pr.total : 0}>{full ? <Icon n="check" s={20} /> : `${Math.round(pr.total ? pr.done / pr.total * 100 : 0)}%`}</Ring></span>
    <span class="rc-ph">{(list.length > max ? list.slice(0, max - 1) : list).map((s) => <Photo key={s.id} p={s.product} cls="xs" />)}{list.length > max && <em class="more">+{list.length - max + 1}</em>}</span></button>;
}

const SKIN_MENU = [['pele', 'Minha pele', 'minhapele'], ['produtos', 'Meus produtos', 'produtos'], ['sun', 'Rotina da manhã', 'rotina', 'manha'], ['moon', 'Rotina da noite', 'rotina', 'noite'], ['calendario', 'Calendário', 'calendario'], ['camera', 'Diário da pele', 'diario'], ['chart', 'Relatórios', 'relatorios'], ['mix', 'Combinações', 'combinacoes']];
export function SkinArea({ go }) {
  const e = useEnv(), { ctx, logs, snaps, today, now, first } = e;
  const pr = dayProgress(today, logs, ctx, snaps[today]), theme = themeFor(today, ctx), nx = nextCare(now, e), pend = pending(now, e), pause = pauseNote(today, ctx), ov = pause?.ov;
  const night = now.getHours() >= 18, use = [...stepsFor(today, 'manha', ctx), ...stepsFor(today, 'noite', ctx)].filter((s) => !s.optional);
  const uniq = [...new Map(use.map((s) => [s.product.id, s.product])).values()];
  const calm = async () => { if (await ask({ title: 'Pele irritada?', text: 'Vou trocar as próximas 3 noites por limpeza, reparo e protetor calmante. Sem retinoide, ácido nem esfoliante.', ok: 'Ativar recuperação' })) { await startOverride('recuperacao', today, addDays(today, 2)); toast('Recuperação ativada por 3 noites'); } };
  return <div class="tab home">
    <header class={`hero ${night ? 'is-night' : ''}`}><div class="hero-top"><span><small>{fmt(today, { weekday: 'long', day: 'numeric', month: 'long' })}</small><h1>Skincare</h1></span><button class="ib" onClick={() => go('config')} aria-label="Ajustes"><Icon n="gear" /></button></div>
      <Arc pct={pr.pct} night={night} />
      <div class="hero-mid"><strong>{pr.done === pr.total && pr.total ? 'Tudo feito por hoje' : THEMES[theme].title}</strong><span>{pr.done} de {pr.total} etapas hoje</span></div>
      <button class="next" onClick={() => go('rotina', { period: nx.period, date: nx.date })}><Icon n="clock" /><span>Próximo cuidado<b>{nx.date === today ? 'Hoje' : 'Amanhã'} às {nx.time}, {nx.period === 'manha' ? 'rotina da manhã' : 'rotina da noite'}</b></span><Icon n="next" s={20} /></button></header>

    <Menu label="Skincare" go={go} items={SKIN_MENU.map(([ic, t, p, period]) => [ic, t, p, period ? { period, date: today } : {}])} />
    <div class="week" role="list" aria-label="Resumo da semana">{weekOf(today).map((d) => { const p = dayProgress(d, logs, ctx, snaps[d]), t = themeFor(d, ctx), past = d < today && first && d >= first; return <button role="listitem" key={d} class={d === today ? 'on' : ''} onClick={() => go('dia', { date: d })} aria-label={`${fmt(d, { weekday: 'long', day: 'numeric' })}, ${THEMES[t].short}`}><small>{D3[dow(d)]}</small><Ring pct={d <= today ? p.pct : 0} s={38} w={3}>{past && p.pct === 1 ? <Icon n="check" s={16} /> : parse(d).getDate()}</Ring><i class={`dot ${t}`} /><em>{THEMES[t].short}</em></button>; })}</div>

    {pause && <div class="note calm"><b>{pause.title}{ov ? ` até ${fmt(ov.end)}` : ''}</b><p>{pause.text}</p>{ov && <button class="link" onClick={() => db.overrides.delete(ov.id)}>Voltar à rotina normal</button>}</div>}

    <div class="rcards"><RoutineCard period="manha" date={today} open={() => go('rotina', { period: 'manha', date: today })} /><RoutineCard period="noite" date={today} open={() => go('rotina', { period: 'noite', date: today })} /></div>

    <Pending list={pend} go={go} today={today} />

    <section><h2>Para usar hoje</h2><div class="scroller">{uniq.map((p) => <button key={p.id} class="mini" onClick={() => go('produto', { id: p.id })}><Photo p={p} /><b>{p.name}</b><small>{p.brand}</small></button>)}</div></section>

    {inRamp(today, ctx.settings) && ctx.settings.routineStart && ctx.steps.some((s) => s.phase) && <div class="note"><b>Adaptação ao retinoide</b><p>{today < ctx.settings.routineStart ? `Começa em ${fmt(ctx.settings.routineStart)}. ` : ''}Até {fmt(addDays(ctx.settings.routineStart, RAMP_DAYS - 1))}: {rampText(ctx)}</p></div>}
    {!ov && <button class="calm-btn" onClick={calm}><Icon n="drop" /><span><b>Minha pele está irritada</b><small>Ardendo, repuxando ou descamando</small></span></button>}
  </div>;
}

export function SkinProfile({ back, go }) {
  const { profile: p, gaps } = useEnv();
  return <Page title="Minha pele" onBack={back}><h2>Perfil</h2><p>{p?.skin || 'Ainda sem descrição.'}</p>
    {p?.goals?.length > 0 && <><h2>Objetivos</h2><ul class="ing">{p.goals.map((g) => <li key={g}>{g}</li>)}</ul></>}
    {p?.baseline && <div class="note"><b>De onde você partiu</b><p>{p.baseline}</p></div>}
    {gaps.length > 0 && <><h2>O que falta na rotina</h2>{gaps.map((g) => <div class="issue" key={g}><p>{g}</p></div>)}</>}
    <div class="two"><button class="btn ghost wide" onClick={() => go('diario')}>Diário da pele</button><button class="btn ghost wide" onClick={() => go('relatorios')}>Relatórios</button></div></Page>;
}

// Início: junta os dois módulos só na leitura. Os dados continuam separados.
export function Home({ go, tab }) {
  const e = useEnv(), { today, now, profile } = e, H = e.hair, h = new Date().getHours(), night = now.getHours() >= 18;
  const sk = dayProgress(today, e.logs, e.ctx, e.snaps[today]), hr = dayProgress(today, H.logs, H.ctx, H.snaps[today]), nx = nextCare(now, e), nh = nextHair(now, H), day = (d) => d === today ? 'Hoje' : d === addDays(today, 1) ? 'Amanhã' : fmt(d, { weekday: 'long' });
  const M = e.make, inUse = M.ctx.products.filter((p) => p.status === 'em_uso' && !isTool(p)).length;
  const list = [...pending(now, e), ...hairPending(now, H), ...makePending(now, M)], rank = (x) => /routine/.test(x.kind) ? 0 : /product/.test(x.kind) ? 1 : 2, pend = list.sort((a, b) => rank(a) - rank(b));
  const treats = Array.from({ length: 7 }, (_, i) => addDays(today, i)).flatMap((d) => { const t = themeFor(d, e.ctx), st = stepsFor(d, 'noite', e.ctx).filter((s) => s.group), hh = nextTreats(d, H.ctx, 1);
    return [...(st.length && t !== 'leve' && t !== 'descanso' ? [{ d, t, title: THEMES[t].short, text: listPt(st.map((s) => s.product.name)), go: () => go('dia', { date: d }) }] : []), ...hh.map((x) => ({ d, hair: true, t: `h-${x.t}`, title: TREATS[x.t], text: x.s.product.name, go: () => go('h-dia', { date: d }) }))]; });
  const Prog = ({ p, name, k, sub }) => <button class={`prog ${k}`} onClick={() => tab(k)}><Ring pct={p.pct} s={92} w={7}><span>{Math.round(p.pct * 100)}%</span></Ring><b>{name}</b><small>{sub}</small></button>;
  const hTheme = hairTheme(today, H.ctx);
  return <div class="tab home inicio">
    <header class={`hero ${night ? 'is-night' : ''}`}><div class="hero-top"><span><small>Minha beleza · {fmt(today, { weekday: 'long', day: 'numeric', month: 'long' })}</small><h1>{h >= 4 && h < 12 ? 'Bom dia' : h >= 12 && h < 18 ? 'Boa tarde' : 'Boa noite'}, {profile?.name}</h1></span><button class="ib" onClick={() => go('config')} aria-label="Ajustes"><Icon n="gear" /></button></div>
      <div class="progs"><Prog p={sk} k="pele" name="Skincare" sub={sk.pct === 1 ? 'Tudo feito' : `${sk.done} de ${sk.total} etapas`} /><Prog p={hr} k="cabelo" name="Haircare" sub={hr.total ? hr.pct === 1 ? 'Tudo feito' : `${hr.done} de ${hr.total} etapas` : 'Nada para hoje'} />
        <button class="prog make" onClick={() => tab('make')}><span class="pal" aria-hidden="true">{colorsOf(M.ctx.products, 4).map((c) => <i key={c} style={{ background: c }} />)}</span><b>Makeup</b><small>{inUse ? `${inUse} produtos` : 'Cadastrar produtos'}</small></button></div></header>
    {e.news && <News saved={e.code} />}
    <section><h2>Próximos cuidados</h2><ul class="rows">
      <li><button onClick={() => go('rotina', { period: nx.period, date: nx.date })}><span class="ri"><Icon n={nx.period === 'manha' ? 'sun' : 'moon'} s={20} /></span><span><b>{nx.period === 'manha' ? 'Rotina da manhã' : THEMES[themeFor(nx.date, e.ctx)].title}</b><small>Pele · {day(nx.date).toLowerCase()} às {nx.time}</small></span><Icon n="next" s={18} /></button></li>
      {nh && <li class="hair"><button onClick={() => go('h-rotina', { date: nh.date })}><span class="ri"><Icon n="cabelo" s={20} /></span><span><b>{nh.text}</b><small>Cabelo · {day(nh.date).toLowerCase()}, {HTHEMES[nh.date === today ? hTheme : hairTheme(nh.date, H.ctx)].title.toLowerCase()}</small></span><Icon n="next" s={18} /></button></li>}</ul></section>
    <section><h2>Tratamentos programados</h2>{treats.length ? <ul class="tl">{treats.slice(0, 6).map((x, i) => <li key={i}><button onClick={x.go}><span class="wd"><small>{x.d === today ? 'Hoje' : D3[dow(x.d)]}</small><b>{parse(x.d).getDate()}</b></span><i class={`stripe ${x.t}`} /><span class="wt"><b>{x.title}</b><small>{x.hair ? 'Cabelo' : 'Pele'} · {x.text}</small></span></button></li>)}</ul> : <p class="sub">Nenhum tratamento nos próximos 7 dias.</p>}</section>
    <Pending list={pend} go={go} today={today} tag />
    <section><h2>Calendário geral</h2><WeekBoth go={go} /><button class="btn ghost wide" onClick={() => tab('calendario')}>Abrir calendário</button></section>
  </div>;
}
export function WeekBoth({ go, from }) {
  const { ctx, hair, today } = useEnv();
  return <div class="week both" role="list" aria-label="Semana">{weekOf(from || today).map((d) => { const t = themeFor(d, ctx), ht = hairTheme(d, hair.ctx); return <button role="listitem" key={d} class={d === today ? 'on' : ''} onClick={() => go('geral', { date: d })} aria-label={`${fmt(d, { weekday: 'long', day: 'numeric' })}: pele, ${THEMES[t].short}; cabelo, ${HTHEMES[ht].short}`}><small>{D3[dow(d)]}</small><b>{parse(d).getDate()}</b><i class={`dot ${t}`} /><i class={`dot sq h-${ht}`} /></button>; })}</div>;
}
