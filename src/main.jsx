import { render } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import '@fontsource/marcellus/latin-400.css';
import '@fontsource-variable/figtree/wght.css';
import './styles.css';
import { db, useLive, snapshot, hasNews, tidyRetNights } from './db.js';
import { Env, Icon, Overlays } from './ui/kit.jsx';
import { Install, Unlock, Setup, needsInstall } from './ui/gate.jsx';
import * as Mk from './ui/makeup.jsx';
import { Home, SkinArea, SkinProfile } from './ui/home.jsx';
import { HairArea, HairProfile, HairRoutine, HairSteps, HairPlan, HairCalendar, HairDay, HairGuide, HairProduct, HairEdit, HairCombos } from './ui/hair.jsx';
import { GeneralCalendar, GeneralDay } from './ui/general.jsx';
import { Routine, Steps } from './ui/routine.jsx';
import { Calendar, Day } from './ui/calendar.jsx';
import { Products, Product, EditProduct, Missing, Combos } from './ui/products.jsx';
import { DiaryPage, ReportsPage, Entry, Compare } from './ui/skin.jsx';
import { Assistant } from './ui/assistant.jsx';
import { Settings } from './ui/settings.jsx';
import { iso, logicalNow } from './engine/dates.js';
import { DEFAULT_REMINDERS } from './engine/reminders.js';
import { PERIODS, hairSteps } from './hair/schedule.js';
import { DEFAULT_HAIR_REMINDERS } from './hair/reminders.js';
import { syncNative, isNative } from './native.js';

// O mesmo componente atende os dois módulos; mod: 'hair' aponta para as tabelas de cabelo
const hair = (C) => (p) => <div class="hair"><C {...p} mod="hair" /></div>;
const make = (C) => (p) => <div class="make"><C {...p} mod="make" /></div>;
const TABS = [['hoje', 'Início', Home], ['pele', 'Skincare', SkinArea], ['cabelo', 'Haircare', hair(HairArea)], ['make', 'Makeup', make(Mk.MakeArea)], ['calendario', 'Calendário', GeneralCalendar], ['assistente', 'Assistente', Assistant]];
const PAGES = { rotina: Routine, etapas: Steps, dia: Day, produto: Product, editar: EditProduct, faltando: Missing, combinacoes: Combos, registro: Entry, comparar: Compare, config: Settings, minhapele: SkinProfile, calendario: Calendar, produtos: Products, diario: DiaryPage, relatorios: ReportsPage, geral: GeneralDay,
  'h-cabelo': hair(HairProfile), 'h-produtos': hair(Products), 'h-produto': hair(HairProduct), 'h-editar': hair(HairEdit), 'h-faltando': hair(Missing), 'h-rotina': hair(HairRoutine), 'h-etapas': hair(HairSteps), 'h-cronograma': hair(HairPlan), 'h-calendario': hair(HairCalendar), 'h-dia': hair(HairDay),
  'h-diario': hair(DiaryPage), 'h-registro': hair(Entry), 'h-comparar': hair(Compare), 'h-relatorios': hair(ReportsPage), 'h-guia': hair(HairGuide), 'h-combinacoes': hair(HairCombos),
  'm-produtos': make(Mk.Collection), 'm-produto': make(Mk.MakeProduct), 'm-editar': make(Mk.MakeEdit), 'm-faltando': make(Mk.Missing), 'm-estudio': make(Mk.Studio), 'm-look': make(Mk.LookView), 'm-lookbook': make(Mk.Lookbook), 'm-novolook': make(Mk.LookEdit), 'm-aulas': make(Mk.Learn), 'm-aula': make(Mk.Lesson), 'm-combinar': make(Mk.Combine), 'm-pinceis': make(Mk.BrushMap), 'm-necessaire': make(Mk.Kits), 'm-perfil': make(Mk.MakePrefs) };

function App() {
  const [clock, tick] = useState(() => new Date()), [skip, setSkip] = useState(false), [tab, setTab] = useState('hoje'), [stack, setStack] = useState([]);
  useEffect(() => { const f = () => tick(new Date()), t = setInterval(f, 60000); const v = () => !document.hidden && f(); document.addEventListener('visibilitychange', v); return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); }; }, []);
  const kv = useLive(async () => Object.fromEntries((await db.kv.toArray()).map((r) => [r.key, r.value])), []);
  const products = useLive(() => db.products.toArray(), []), steps = useLive(() => db.steps.toArray(), []), overrides = useLive(() => db.overrides.toArray(), []), logs = useLive(() => db.logs.toArray(), []), snapRows = useLive(() => db.snaps.toArray(), []);
  const lastPhoto = useLive(async () => (await db.photos.where('kind').equals('pele').sortBy('date')).at(-1)?.date || null, [], null);
  const H = useLive(async () => ({ products: await db.hairProducts.toArray(), steps: await db.hairSteps.toArray(), days: await db.hairDays.toArray(), logs: await db.hairLogs.toArray(), snaps: await db.hairSnaps.toArray(), lastDiary: await db.hairDiary.orderBy('date').last(), lastPhoto: (await db.hairPhotos.where('kind').equals('cabelo').sortBy('date')).at(-1)?.date || null }), []);
  const M = useLive(async () => ({ products: await db.makeProducts.toArray(), looks: await db.makeLooks.toArray(), kits: await db.makeKits.toArray(), ph: await db.makePhotos.where('kind').equals('produto').primaryKeys() }), []);
  const now = logicalNow(clock), today = iso(now);
  const env = useMemo(() => {
    if (!kv || !products || !steps || !overrides || !logs || !snapRows || !H || !M) return null;
    const ctx = { products: [...products].sort((a, b) => a.name.localeCompare(b.name, 'pt')), steps, overrides, settings: kv.settings || {}, byId: Object.fromEntries(products.map((p) => [p.id, p])) };
    return { ctx, logs, snaps: Object.fromEntries(snapRows.map((s) => [s.date, s])), reminders: { ...DEFAULT_REMINDERS, ...kv.reminders }, profile: kv.profile, first: kv.first, gaps: kv.gaps || [], lastPhoto, news: hasNews(kv), code: kv.code, now, today, backupAt: kv.backupAt,
      hair: { ctx: { mod: 'hair', periods: PERIODS, stepsFor: hairSteps, products: [...H.products].sort((a, b) => a.name.localeCompare(b.name, 'pt')), steps: H.steps, days: Object.fromEntries(H.days.map((d) => [d.date, d.picks])), byId: Object.fromEntries(H.products.map((p) => [p.id, p])) }, logs: H.logs, snaps: Object.fromEntries(H.snaps.map((s) => [s.date, s])), lastPhoto: H.lastPhoto, lastDiary: H.lastDiary, first: kv.hairFirst, profile: kv.hairProfile, reminders: { ...DEFAULT_HAIR_REMINDERS, ...kv.hairReminders } },
      make: { ctx: { mod: 'make', products: [...M.products].sort((a, b) => a.name.localeCompare(b.name, 'pt')), byId: Object.fromEntries(M.products.map((p) => [p.id, p])) }, withPhoto: new Set(M.ph.map((k) => k.slice(2))), looks: [...M.looks].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)), kits: Object.fromEntries(M.kits.map((k) => [k.id, k])), profile: kv.makeProfile || {}, lessons: kv.makeLessons || [] } };
  }, [H, M, kv, products, steps, overrides, logs, snapRows, lastPhoto, +clock, today]);
  const ready = kv?.ready;
  useEffect(() => { if (env && ready) snapshot(today, env.ctx); }, [ready, today, products, steps, overrides, kv?.settings]);
  useEffect(() => { if (env && ready) snapshot(today, env.hair.ctx); }, [ready, today, H?.products.length, JSON.stringify(H?.steps), JSON.stringify(H?.days), H?.products.map((p) => p.status).join()]);
  useEffect(() => { if (env && ready) { const t = setTimeout(() => syncNative(env), 1500); return () => clearTimeout(t); } }, [ready, today, products, steps, overrides, kv, lastPhoto, H]);
  useEffect(() => { if (ready && !kv.retNights) tidyRetNights().catch((e) => console.error(e)); }, [ready, kv?.retNights]);
  useEffect(() => { navigator.storage?.persist?.(); }, []);

  if (!env) return <div class="boot" />;
  if (!kv.ready) return <>{!kv.profile ? (needsInstall() && !skip ? <Install skip={() => setSkip(true)} /> : <Unlock done={() => {}} />) : <Setup name={kv.profile.name} done={() => {}} />}<Overlays /></>;
  const go = (name, props = {}) => setStack((s) => [...s, { name, props, k: Date.now() + Math.random() }]);
  const back = (n = 1) => setStack((s) => s.slice(0, -(typeof n === 'number' ? n : 1)));
  const Tab = TABS.find(([k]) => k === tab)[2];
  return <Env.Provider value={env}><main class="tabs" inert={stack.length > 0} key={tab}><Tab go={go} tab={(k) => { setTab(k); scrollTo(0, 0); }} /></main>
    {stack.map(({ name, props, k }, i) => { const P = PAGES[name]; return <div class="layer" key={k} inert={i < stack.length - 1}><P {...props} go={go} back={back} /></div>; })}
    {!stack.length && <nav class="tabbar" aria-label="Principal">{TABS.map(([k, t]) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => { setTab(k); scrollTo(0, 0); }}><Icon n={k} />{t}</button>)}</nav>}<Overlays /></Env.Provider>;
}
render(<App />, document.getElementById('app'));
if (import.meta.env.PROD && 'serviceWorker' in navigator && !isNative()) navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch((e) => console.error(e));
