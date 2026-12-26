import { useEffect, useRef, useState } from 'preact/hooks';
import { useEnv, useMod, px, Page, Screen, Icon, Photo, Seg, Chips, Field, useBlobUrl, shrink, ask, toast } from './kit.jsx';
import { T, useLive, savePhoto } from '../db.js';
import { addDays, fmt, fmtFull, fmtShort, listPt, weekOf } from '../engine/dates.js';
import { rangeProgress, streak, usage, weekly, treatments } from '../engine/stats.js';
import { expiryStatus } from '../engine/expiry.js';
import { TREATS, treatOf } from '../hair/catalog.js';
import { planCount } from '../hair/schedule.js';

const METRICS = [['oleosidade', 'Oleosidade'], ['ressecamento', 'Ressecamento'], ['sensibilidade', 'Sensibilidade'], ['acne', 'Acne'], ['manchas', 'Manchas'], ['vermelhidao', 'Vermelhidão'], ['textura', 'Textura irregular']];
// up: nas métricas marcadas, subir é melhora
const HAIR_M = [['brilho', 'Brilho', 1], ['maciez', 'Maciez', 1], ['definicao', 'Definição das ondas', 1], ['frizz', 'Frizz'], ['ressecamento', 'Ressecamento'], ['quebra', 'Quebra'], ['pontas', 'Pontas duplas'], ['oleosidade', 'Oleosidade'], ['couro', 'Incômodo no couro cabeludo']];
const SCALP = ['Confortável', 'Coçando', 'Descamando', 'Sensível', 'Oleoso', 'Com resíduo'];
const LV = ['Nada', 'Leve', 'Média', 'Alta', 'Muito alta'], ANG = { frente: 'Frente', esquerda: 'Lado esquerdo', direita: 'Lado direito' };
const CFG = {
  skin: { metrics: METRICS, ang: ANG, kind: 'pele', title: 'Diário da pele', today: 'Registrar minha pele hoje', start: 'Uma foto por quinzena, com a mesma luz e o mesmo ângulo, já mostra se as marcas estão melhorando.', tip: 'Mesma luz, sem make, mesmo ângulo. As fotos ficam só neste aparelho.', ph: 'Produto novo, ciclo, sono, estresse…', scale: 'De 0 (nada) a 4 (muito alta). Linha descendo é melhora.', rep: 'Anote como a pele está uma vez por semana. Com dois registros já dá para ver a direção.' },
  hair: { metrics: HAIR_M, ang: { frente: 'Frente', costas: 'Costas', pontas: 'Pontas' }, kind: 'cabelo', title: 'Diário capilar', today: 'Registrar meu cabelo hoje', start: 'Uma foto por mês, seca e finalizada, com a mesma luz, já mostra a evolução das ondas.', tip: 'Cabelo seco, mesma luz, mesmo ângulo. As fotos ficam só neste aparelho.', ph: 'Produto novo, clima, técnica, como secou…', scale: 'De 0 (nada) a 4 (muito alta). Em brilho, maciez e definição, subir é melhora. Nas outras, descer.', rep: 'Anote como o cabelo está depois da lavagem, uma vez por semana. Com dois registros já dá para ver a direção.' },
};

export function DiaryPage({ go, back, mod }) {
  const [v, set] = useState('diario');
  return <Screen title={CFG[mod || 'skin'].title} back={back}><Seg label="Seção" items={[['diario', 'Registros'], ['evolucao', 'Evolução']]} value={v} set={set} />{v === 'diario' ? <Diary go={go} mod={mod} /> : <Evolution go={go} mod={mod} />}</Screen>;
}
export const ReportsPage = ({ go, back, mod }) => <Screen title={mod === 'hair' ? 'Relatórios do cabelo' : 'Relatórios da pele'} back={back}><Reports go={go} mod={mod} /></Screen>;

function Diary({ go, mod = 'skin' }) {
  const C = CFG[mod], METRICS = C.metrics, { today, profile } = useMod(mod), rows = useLive(() => T[mod].diary.orderBy('date').reverse().toArray(), [], []), ph = useLive(() => T[mod].photos.where('kind').equals(C.kind).toArray(), [], []), has = rows.some((r) => r.date === today) || ph.some((p) => p.date === today);
  const dates = [...new Set([...rows.map((r) => r.date), ...ph.map((p) => p.date)])].sort().reverse();
  return <><button class="btn wide" onClick={() => go(px(mod) + 'registro', { date: today })}>{has ? 'Editar registro de hoje' : C.today}</button>
    {ph.length > 1 && <button class="btn ghost wide" onClick={() => go(px(mod) + 'comparar')}>Comparar fotos</button>}
    {!dates.length && <div class="note"><b>Seu diário começa aqui</b><p>{C.start}</p></div>}
    <ul class="diary">{dates.map((d) => { const r = rows.find((x) => x.date === d), p = ph.filter((x) => x.date === d); return <li key={d}><button onClick={() => go(px(mod) + 'registro', { date: d })}><b>{fmt(d, { weekday: 'short', day: 'numeric', month: 'long' })}</b>{p.length > 0 && <span class="dph">{p.map((x) => <Photo key={x.id} id={x.id} mod={mod} />)}</span>}{r && <span class="mt">{METRICS.filter(([k]) => r.m?.[k] > 0).map(([k, t]) => <i key={k}>{t}: {LV[r.m[k]].toLowerCase()}</i>)}{r.scalp && <i>Couro: {r.scalp.toLowerCase()}</i>}</span>}{r?.note && <p>{r.note}</p>}</button></li>; })}</ul>
    {profile?.baseline && <div class="note"><b>De onde você partiu</b><p>{profile.baseline}</p></div>}</>;
}

export function Entry({ date, back, mod = 'skin' }) {
  const C = CFG[mod], METRICS = C.metrics, { today } = useEnv(), [scalp, setScalp] = useState(null), [m, setM] = useState({}), [note, setNote] = useState(''), [ok, setOk] = useState(false), ph = useLive(() => T[mod].photos.where('date').equals(date).filter((p) => p.kind === C.kind).toArray(), [date], []);
  useEffect(() => { T[mod].diary.get(date).then((r) => { setScalp(r?.scalp || null); setM(r?.m || {}); setNote(r?.note || ''); setOk(true); }); }, [date]);
  const add = (angle) => async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const b = await shrink(f, 1400), old = ph.find((p) => p.angle === angle); if (old) await T[mod].photos.delete(old.id); await savePhoto(b, C.kind, angle, { date, angle }, mod); toast('Foto guardada no aparelho'); } catch { toast('Não consegui ler essa foto'); } };
  const save = async () => { if (Object.keys(m).length || note.trim() || scalp) await T[mod].diary.put({ date, m, note: note.trim(), ...(scalp ? { scalp } : {}) }); else await T[mod].diary.delete(date); toast('Registro salvo'); back(); };
  const del = async (p) => { if (await ask({ title: 'Excluir esta foto?', text: 'Ela será apagada do aparelho.', ok: 'Excluir', danger: true })) await T[mod].photos.delete(p.id); };
  if (!ok) return <Page title="Registro" onBack={back} />;
  return <Page title={date === today ? 'Como está hoje' : fmt(date)} onBack={back}><div class="angles">{Object.entries(C.ang).map(([k, t]) => { const p = ph.find((x) => x.angle === k); return <div key={k}><label>{p ? <Photo id={p.id} mod={mod} /> : <span class="photo add-p"><Icon n="camera" s={28} /></span>}<small>{t}</small><input id={`ph-${k}`} type="file" accept="image/*" hidden onChange={add(k)} /></label>{p && <button class="ib" aria-label={`Excluir foto: ${t}`} onClick={() => del(p)}><Icon n="trash" s={16} /></button>}</div>; })}</div><p class="sub">{C.tip}</p>
    {METRICS.map(([k, t]) => <fieldset class="met" key={k}><legend>{t}<b>{m[k] == null ? '' : LV[m[k]]}</b></legend><div>{LV.map((l, i) => <button key={i} aria-pressed={m[k] === i} aria-label={`${t}: ${l}`} onClick={() => setM(m[k] === i ? (({ [k]: _, ...r }) => r)(m) : { ...m, [k]: i })}>{i}</button>)}</div></fieldset>)}
    {mod === 'hair' && <><p class="lab">Condição do couro cabeludo</p><div class="days wrap">{SCALP.map((s) => <button key={s} aria-pressed={scalp === s} onClick={() => setScalp(scalp === s ? null : s)}>{s}</button>)}</div></>}
    <Field label="Observações"><textarea id="d-n" rows="3" value={note} onInput={(e) => setNote(e.target.value)} placeholder={C.ph} /></Field><button class="btn wide" onClick={save}>Salvar registro</button></Page>;
}

export function Compare({ back, mod = 'skin' }) {
  const C = CFG[mod], all = useLive(() => T[mod].photos.where('kind').equals(C.kind).sortBy('date'), [], []), [ang, setAng] = useState('frente'), list = all.filter((p) => p.angle === ang), [a, setA] = useState(null), [b, setB] = useState(null), [x, setX] = useState(50);
  const A = list.find((p) => p.id === a) || list[0], B = list.find((p) => p.id === b) || list.at(-1), ua = useBlobUrl(A), ub = useBlobUrl(B);
  const Sel = ({ id, v, set, t }) => <Field label={t}><select id={id} value={v?.id} onChange={(e) => set(e.target.value)}>{list.map((p) => <option key={p.id} value={p.id}>{fmtFull(p.date)}</option>)}</select></Field>;
  return <Page title="Comparar fotos" onBack={back}><Chips label="Ângulo" items={Object.entries(C.ang)} value={ang} set={setAng} />{list.length < 2 ? <p class="empty">Você precisa de duas fotos deste ângulo, em datas diferentes.</p> : <><div class="cmp">{ub && <img src={ub} alt={`Foto de ${fmtFull(B.date)}`} />}{ua && <img src={ua} alt={`Foto de ${fmtFull(A.date)}`} style={{ clipPath: `inset(0 ${100 - x}% 0 0)` }} />}<i style={{ left: `${x}%` }} /><span class="l">{fmtShort(A.date)}</span><span class="r">{fmtShort(B.date)}</span><input id="cmp" type="range" min="0" max="100" value={x} aria-label="Deslizar entre as fotos" onInput={(e) => setX(+e.target.value)} /></div><div class="two"><Sel id="c-a" t="Antes" v={A} set={setA} /><Sel id="c-b" t="Depois" v={B} set={setB} /></div><p class="sub">Luz e câmera mudam as cores. Compare fotos feitas do mesmo jeito.</p></>}</Page>;
}

// Uma métrica por gráfico, mesma escala de 0 a 4
function Line({ title, pts, up }) {
  const box = useRef(), [w, setW] = useState(320), [sel, setSel] = useState(null), H = 92, L = 8, R = 14;
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(e.contentRect.width)); o.observe(box.current); return () => o.disconnect(); }, []);
  const t0 = Date.parse(pts[0].date), t1 = Date.parse(pts.at(-1).date), X = (d) => t1 === t0 ? w / 2 : L + (Date.parse(d) - t0) / (t1 - t0) * (w - L - R), Y = (v) => 10 + (4 - v) / 4 * (H - 20), s = pts[sel ?? pts.length - 1];
  const move = (e) => { const r = box.current.getBoundingClientRect(), x = e.clientX - r.left; let k = 0; pts.forEach((p, i) => { if (Math.abs(X(p.date) - x) < Math.abs(X(pts[k].date) - x)) k = i; }); setSel(k); };
  const df = pts.length > 1 ? pts.at(-1).v - pts[0].v : null;
  return <figure class="line-c"><figcaption><b>{title}</b><span>{fmtShort(s.date)}: {LV[s.v].toLowerCase()}</span></figcaption><div ref={box} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setSel(null)}><svg width={w} height={H} role="img" aria-label={`${title}: ${pts.map((p) => `${fmtShort(p.date)} ${LV[p.v]}`).join(', ')}`}>{[0, 2, 4].map((v) => <line key={v} x1="0" x2={w} y1={Y(v)} y2={Y(v)} stroke="var(--line)" />)}{sel != null && <line x1={X(s.date)} x2={X(s.date)} y1="6" y2={H - 6} stroke="var(--mute)" stroke-dasharray="2 3" />}<polyline points={pts.map((p) => `${X(p.date)},${Y(p.v)}`).join(' ')} fill="none" stroke="var(--guava)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" /><circle cx={X(s.date)} cy={Y(s.v)} r="5" fill="var(--guava)" stroke="var(--card)" stroke-width="2" /></svg></div>{df != null && <small>{df < 0 ? 'Diminuiu' : df > 0 ? 'Aumentou' : 'Igual'} desde {fmtShort(pts[0].date)}{df && up !== undefined ? ((df > 0) === !!up ? ': melhorou' : ': piorou') : ''}</small>}</figure>;
}
function Evolution({ go, mod = 'skin' }) {
  const C = CFG[mod], METRICS = C.metrics, rows = useLive(() => T[mod].diary.orderBy('date').toArray(), [], []), [per, set] = useState('90'), { today } = useEnv(), r = per === 'tudo' ? rows : rows.filter((x) => x.date >= addDays(today, -per));
  const ser = METRICS.map(([k, t, up]) => [t, r.filter((x) => x.m?.[k] != null).map((x) => ({ date: x.date, v: x.m[k] })), mod === 'hair' ? !!up : undefined]).filter(([, p]) => p.length);
  return <><Chips label="Período" items={[['30', '30 dias'], ['90', '3 meses'], ['365', '1 ano'], ['tudo', 'Tudo']]} value={per} set={set} />{ser.length ? <><p class="sub">{C.scale}</p>{ser.map(([t, p, up]) => <Line key={t} title={t} pts={p} up={up} />)}<details class="tbl"><summary>Ver em tabela</summary><div class="scroll-x"><table><thead><tr><th>Data</th>{METRICS.map(([k, t]) => <th key={k}>{t}</th>)}</tr></thead><tbody>{[...r].reverse().map((x) => <tr key={x.date}><td>{fmtShort(x.date)}</td>{METRICS.map(([k]) => <td key={k}>{x.m?.[k] ?? '–'}</td>)}</tr>)}</tbody></table></div></details></> : <div class="note"><b>Os gráficos aparecem com seus registros</b><p>{C.rep}</p><button class="link" onClick={() => go(px(mod) + 'registro', { date: today })}>Fazer o primeiro</button></div>}</>;
}

// Tratamentos feitos em 30 dias e previstos para os próximos 30
function TreatCount() {
  const { ctx, logs, today } = useMod('hair'), plan = planCount(today, 30, ctx), done = {};
  for (const l of logs) if (l.date >= addDays(today, -29) && ctx.steps.find((s) => s.id === l.stepId)?.group) { const t = treatOf(ctx.byId[l.productId]); if (t) done[t] = (done[t] || 0) + 1; }
  return <><h2>Tratamentos</h2><table class="full"><thead><tr><th>Tipo</th><th>Feitos em 30 dias</th><th>Próximos 30</th></tr></thead><tbody>{Object.entries(TREATS).map(([k, t]) => <tr key={k}><td><span class="tk"><i class={`dot h-${k}`} />{t}</span></td><td>{done[k] || 0}</td><td>{plan[k]}</td></tr>)}</tbody></table></>;
}
function Reports({ go, mod }) {
  const { ctx, logs, snaps, today, first } = useMod(mod), P = px(mod) + 'produto', wk = rangeProgress(weekOf(today)[0], today, logs, ctx, snaps, first), mo = rangeProgress(addDays(today, -29), today, logs, ctx, snaps, first), st = streak(today, logs, ctx, snaps, first), wks = weekly(today, logs, ctx, snaps, first), u = usage(logs, addDays(today, -29));
  const used = Object.entries(u).map(([id, n]) => ({ p: ctx.byId[id], n })).filter((x) => x.p).sort((a, b) => b.n - a.n), inR = new Set(ctx.steps.filter((s) => s.active).flatMap((s) => s.options)), low = ctx.products.filter((p) => p.status === 'em_uso' && (u[p.id] || 0) <= 1).sort((a, b) => (u[a.id] || 0) - (u[b.id] || 0));
  const ex = ctx.products.filter((p) => p.status === 'em_uso').map((p) => ({ p, e: expiryStatus(p, today) })).filter((x) => x.e).sort((a, b) => a.e.days - b.e.days), tr = treatments(logs, ctx).slice(0, 12), max = used[0]?.n || 1;
  return <><div class="kpi"><div><strong>{Math.round(wk.pct * 100)}%</strong><span>nesta semana</span></div><div><strong>{Math.round(mo.pct * 100)}%</strong><span>em 30 dias</span></div><div><strong>{st}</strong><span>{st === 1 ? 'dia seguido' : 'dias seguidos'}</span></div></div>
    <h2>Conclusão por semana</h2><div class="cols">{wks.map((w) => <div key={w.start} title={`${w.done} de ${w.total} etapas`}><b>{Math.round(w.pct * 100)}%</b><i style={{ height: `${Math.max(2, w.pct * 96)}px` }} /><small>{fmtShort(w.start)}</small></div>)}</div>
    {mod === 'hair' && <TreatCount />}
    <h2>Mais usados em 30 dias</h2>{used.length ? <ul class="hb">{used.slice(0, 6).map(({ p, n }) => <li key={p.id}><button onClick={() => go(P, { id: p.id })}><Photo p={p} cls="xs" /><span><b>{p.name}</b><i style={{ width: `${n / max * 100}%` }} /></span><em>{n}x</em></button></li>)}</ul> : <p class="sub">Marque as etapas da rotina e o ranking aparece aqui.</p>}
    {logs.length > 0 && <><h2>Pouco usados</h2><ul class="rows">{low.slice(0, 6).map((p) => <li key={p.id}><button onClick={() => go(P, { id: p.id })}><Photo p={p} cls="sm" /><span><b>{p.name}</b><small>{u[p.id] ? '1 uso em 30 dias' : 'Sem uso em 30 dias'}{inR.has(p.id) ? '' : ' · fora da rotina fixa'}</small></span><Icon n="next" s={18} /></button></li>)}</ul></>}
    <h2>Histórico de tratamentos</h2>{tr.length ? <ul class="hist">{tr.map((l) => <li key={l.id}><b>{fmtShort(l.date)}</b>{ctx.byId[l.productId]?.name || l.title}</li>)}</ul> : <p class="sub">Nenhum tratamento registrado ainda.</p>}
    <h2>Validade</h2>{ex.length ? <ul class="hist">{ex.slice(0, 8).map(({ p, e }) => <li key={p.id} class={e.level}><b>{fmtFull(e.date)}</b>{p.name}</li>)}</ul> : <p class="sub">Nenhuma validade registrada.</p>}<button class="link" onClick={() => go(px(mod) + 'faltando')}>Completar datas dos produtos</button></>;
}

