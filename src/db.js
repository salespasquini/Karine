import { fixRetNights } from './engine/retnights.js';
import Dexie, { liveQuery } from 'dexie';
import { useEffect, useState } from 'preact/hooks';
import { openBase } from './crypto.js';
import { BASE_VERSION } from './base-version.js';
import { iso, addDays, dow } from './engine/dates.js';
import { stepsFor } from './engine/schedule.js';
import { logId } from './engine/stats.js';
import { DEFAULT_REMINDERS } from './engine/reminders.js';

export const db = new Dexie('vico');
db.version(1).stores({
  products: 'id, status, category, barcode',
  steps: 'id, period',
  logs: 'id, date, productId, stepId',
  snaps: 'date',
  diary: 'date',
  photos: 'id, kind, ref, date',   // kind: produto | pele. Imagem em ArrayBuffer (mais confiável no iOS)
  overrides: '++id, start, end',
  kv: 'key',
  chat: '++id',
  events: '++id, date, productId', // histórico: aberto, pausado, finalizado...
});

// Cabelo tem tabelas próprias: nada se mistura com a pele.
db.version(2).stores({
  hairProducts: 'id, status, category, barcode', hairSteps: 'id, period', hairLogs: 'id, date, productId, stepId', hairSnaps: 'date',
  hairDiary: 'date', hairPhotos: 'id, kind, ref, date', hairDays: 'date', hairChat: '++id', hairEvents: '++id, date, productId',
});
// Maquiagem também: tabelas só dela, somadas sem tocar nas outras
db.version(3).stores({ makeProducts: 'id, status, category, barcode', makePhotos: 'id, kind, ref, date', makeEvents: '++id, date, productId', makeChat: '++id', makeLooks: 'id, date', makeKits: 'id' });
export const T = {
  skin: { products: db.products, steps: db.steps, logs: db.logs, snaps: db.snaps, diary: db.diary, photos: db.photos, chat: db.chat, events: db.events },
  hair: { products: db.hairProducts, steps: db.hairSteps, logs: db.hairLogs, snaps: db.hairSnaps, diary: db.hairDiary, photos: db.hairPhotos, chat: db.hairChat, events: db.hairEvents },
  make: { products: db.makeProducts, photos: db.makePhotos, chat: db.makeChat, events: db.makeEvents },
};

export const uid = () => crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36);
export const getKV = async (k, d) => (await db.kv.get(k))?.value ?? d;
export const setKV = (key, value) => db.kv.put({ key, value });

export function useLive(fn, deps = [], initial) {
  const [v, set] = useState(initial);
  useEffect(() => { const s = liveQuery(fn).subscribe({ next: set, error: (e) => console.error(e) }); return () => s.unsubscribe(); }, deps);
  return v;
}

const b64ToBuf = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
const bufToB64 = (b) => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };

// Coloca o módulo de cabelo no aparelho. Só acontece uma vez (hairBase marca que já entrou).
async function addHair(h) {
  if (!h || await getKV('hairBase')) return 0;
  const today = iso(); let n = 0;
  for (const p of h.products) if (!await db.hairProducts.get(p.id)) { await db.hairProducts.add({ ...p, mod: 'hair', createdAt: today }); await db.hairEvents.add({ date: today, productId: p.id, type: 'cadastrado', text: 'Importado do seu histórico' }); n++; }
  for (const s of h.steps) if (!await db.hairSteps.get(s.id)) await db.hairSteps.add(s);
  for (const [ref, b] of Object.entries(h.photos)) if (!await db.hairPhotos.get('p-' + ref)) await db.hairPhotos.add({ id: 'p-' + ref, kind: 'produto', ref, date: today, type: 'image/jpeg', buf: b64ToBuf(b) });
  if (!await getKV('hairProfile')) await setKV('hairProfile', h.profile);
  if (!await getKV('hairFirst')) await setKV('hairFirst', today);
  await setKV('hairBase', true);
  return n;
}
async function addMake(m) {
  if (!m || await getKV('makeBase')) return 0;
  const today = iso(); let n = 0;
  for (const p of m.products) if (!await db.makeProducts.get(p.id)) { await db.makeProducts.add({ ...p, mod: 'make', createdAt: today }); await db.makeEvents.add({ date: today, productId: p.id, type: 'cadastrado', text: 'Importado da sua lista' }); n++; }
  for (const [ref, b] of Object.entries(m.photos)) if (!await db.makePhotos.get('p-' + ref)) await db.makePhotos.add({ id: 'p-' + ref, kind: 'produto', ref, date: today, type: 'image/jpeg', buf: b64ToBuf(b) });
  if (!await getKV('makeProfile')) await setKV('makeProfile', m.profile || {});
  await setKV('makeBase', true);
  return n;
}
export async function importBase(seed, code) {
  await db.transaction('rw', db.tables, async () => {
    const today = iso();
    await db.products.bulkPut(seed.products.map((p) => ({ ...p, createdAt: today })));
    await db.steps.bulkPut(seed.steps);
    await db.photos.bulkPut(Object.entries(seed.photos).map(([ref, b]) => ({ id: 'p-' + ref, kind: 'produto', ref, date: today, type: 'image/jpeg', buf: b64ToBuf(b) })));
    await db.events.bulkAdd(seed.products.map((p) => ({ date: today, productId: p.id, type: 'cadastrado', text: p.needsConfirm ? 'Importado do levantamento de novembro' : 'Importado do catálogo de dezembro' })));
    await setKV('profile', seed.profile); await setKV('gaps', seed.gaps || []);
    await setKV('baseVersion', seed.version); await setKV('code', code);
    await setKV('reminders', DEFAULT_REMINDERS);
    await addHair(seed.hair); await addMake(seed.make);
  });
}
// Baixa a coleção cifrada mais recente
export async function fetchBase(code) {
  let buf; try { const r = await fetch(import.meta.env.BASE_URL + 'base.bin', { cache: 'no-cache' }); if (!r.ok) throw 0; buf = await r.arrayBuffer(); } catch { throw new Error('rede'); }
  try { return await openBase(buf, code); } catch { throw new Error('codigo'); }
}
// Quem começou vazio não tem "gaps" e não recebe novidades da coleção
export const hasNews = (kv) => !!kv.ready && !!kv.gaps && (kv.baseVersion || 1) < BASE_VERSION;
// Ajuste único das noites de retinoide, feito com o que está no aparelho
export async function tidyRetNights() {
  await db.transaction('rw', db.products, db.steps, db.kv, async () => {
    if (await getKV('retNights')) return;
    const fix = fixRetNights(await db.products.toArray(), await db.steps.toArray());
    if (fix.steps.length) await db.steps.bulkPut(fix.steps);
    if (fix.products.length) await db.products.bulkPut(fix.products);
    await setKV('retNights', true);
  });
}
async function patchArea(mod, n, src, today) {
  const t = T[mod]; let added = 0, photos = 0;
  for (const p of n.products || []) if (!await t.products.get(p.id)) { await t.products.add({ ...p, ...(mod !== 'skin' ? { mod } : {}), createdAt: today }); await t.events.add({ date: today, productId: p.id, type: 'cadastrado', text: 'Adicionado à coleção' }); added++; }
  for (const s of n.steps || []) if (!await t.steps.get(s.id)) await t.steps.add(s);
  for (const e of n.edits || []) { const row = await t[e.table].get(e.id); if (row && JSON.stringify(row[e.key] ?? null) === JSON.stringify(e.old ?? null)) await t[e.table].update(e.id, { [e.key]: e.new }); }
  for (const x of n.prefer || []) { const s = await t.steps.get(x.step); if (s) await t.steps.update(s.id, { options: [x.product, ...s.options.filter((o) => o !== x.product)], selected: x.product }); }
  // Foto nova só entra se a atual ainda for a original (mesmo tamanho) ou se não houver nenhuma
  for (const x of n.photos || []) {
    const cur = await t.photos.get('p-' + x.id);
    if (await t.products.get(x.id) && (!cur || cur.buf.byteLength === x.was)) { await t.photos.put({ id: 'p-' + x.id, kind: 'produto', ref: x.id, date: today, type: 'image/jpeg', buf: b64ToBuf(src[x.id]) }); photos++; }
  }
  // Sai da coleção só o que estava parado e nunca foi usado
  for (const id of n.drop || []) { const p = await t.products.get(id); if (p?.status === 'pausado' && !await t.logs.where('productId').equals(id).count()) { await t.products.delete(id); await t.photos.delete('p-' + id); await t.events.where('productId').equals(id).delete(); } }
  return { added, photos };
}
// Soma as novidades sem apagar registros nem sobrescrever o que foi editado no aparelho
export async function applyNews(seed, code) {
  let added = 0, photos = 0;
  await db.transaction('rw', db.tables, async () => {
    const from = await getKV('baseVersion', 1), today = iso();
    // Novidades do cabelo só valem para quem já tem o módulo: quem ainda não tem recebe a coleção atual inteira
    const hasHair = await getKV('hairBase'), hasMake = await getKV('makeBase');
    for (const n of (seed.patches || []).filter((x) => x.v > from)) {
      const got = [await patchArea('skin', n, seed.photos, today), ...(hasHair && n.hair ? [await patchArea('hair', n.hair, seed.hair.photos, today)] : []), ...(hasMake && n.make ? [await patchArea('make', n.make, seed.make.photos, today)] : [])];
      for (const g of got) { added += g.added; photos += g.photos; }
      if (n.dropGaps) await setKV('gaps', (await getKV('gaps', [])).filter((g) => !n.dropGaps.some((d) => g.startsWith(d))));
    }
    added += await addHair(seed.hair); added += await addMake(seed.make);
    await setKV('baseVersion', seed.version); await setKV('code', code);
  });
  return { added, photos };
}
export async function startEmpty(name) {
  await setKV('profile', { name, skin: '', goals: [] }); await setKV('reminders', DEFAULT_REMINDERS);
}
export async function finishSetup({ routineStart, manha, noite }) {
  // espátula quinzenal começa no domingo da 2ª semana
  const firstSun = addDays(routineStart, (7 - dow(routineStart)) % 7);
  await setKV('settings', { routineStart, biweeklyAnchor: addDays(firstSun, 7) });
  const r = await getKV('reminders', DEFAULT_REMINDERS);
  await setKV('reminders', { ...r, manha: { ...r.manha, time: manha }, noite: { ...r.noite, time: noite } });
  await setKV('first', iso()); if (!await getKV('hairFirst')) await setKV('hairFirst', iso()); await setKV('ready', true);
}

// Guarda a rotina planejada do dia, para o histórico não mudar se a rotina for editada depois
export async function snapshot(date, ctx) {
  const plan = ctx.stepsFor || stepsFor, names = ctx.periods || ['manha', 'noite'];
  await T[ctx.mod || 'skin'].snaps.put({ date, ...Object.fromEntries(names.map((p) => [p, plan(date, p, ctx).filter((s) => !s.optional).map((s) => s.id)])) });
}
export async function toggleStep(date, step, on, mod = 'skin') {
  const id = logId(date, step.id);
  if (on) await T[mod].logs.put({ id, date, stepId: step.id, period: step.period, productId: step.product.id, title: step.title, at: Date.now() });
  else await T[mod].logs.delete(id);
}
export async function setStatus(p, status) {
  if (p.status === status) return;
  const t = T[p.mod || 'skin'];
  await t.products.update(p.id, { status, needsConfirm: false, ...(status === 'finalizado' ? { remaining: 0, finishedAt: iso() } : {}) });
  await t.events.add({ date: iso(), productId: p.id, type: status, text: { em_uso: 'Em uso', pausado: 'Pausado', finalizado: 'Finalizado' }[status] });
}
// Troca de produto só naquele dia (não muda o rodízio)
export async function pickForDay(date, stepId, productId) {
  const r = await db.hairDays.get(date); await db.hairDays.put({ date, picks: { ...r?.picks, [stepId]: productId } });
}
export async function deleteProduct(id, mod = 'skin') {
  const t = T[mod];
  if (mod === 'make') return db.transaction('rw', t.products, t.photos, db.makeKits, async () => {
    await t.products.delete(id); await t.photos.delete('p-' + id);
    await db.makeKits.toCollection().modify((k) => { k.items = k.items.filter((x) => x !== id); k.packed = k.packed.filter((x) => x !== id); });
  });
  await db.transaction('rw', t.products, t.photos, t.steps, t.events, async () => {
    await t.products.delete(id); await t.photos.where('ref').equals(id).delete();
    await t.steps.toCollection().modify((s, ref) => {
      if (!s.options.includes(id)) return;
      s.options = s.options.filter((o) => o !== id);
      if (!s.options.length) delete ref.value; else if (s.selected === id) s.selected = s.options[0];
    });
  });
}
export const savePhoto = async (blob, kind, ref, extra = {}, mod = 'skin') => { const id = kind === 'produto' ? 'p-' + ref : uid(); await T[mod].photos.put({ id, kind, ref, date: iso(), type: blob.type, buf: await blob.arrayBuffer(), ...extra }); return id; };

// Lookbook
export const saveLook = async (look, extra = {}) => { const id = look.id || 'l-' + uid(); await db.makeLooks.put({ rating: 0, notes: '', fav: false, done: [], date: iso(), ...look, ...extra, id }); return id; };
export const deleteLook = (id) => db.transaction('rw', db.makeLooks, db.makePhotos, async () => { await db.makeLooks.delete(id); await db.makePhotos.where('ref').equals(id).delete(); });

const PHOTOS = ['photos', 'hairPhotos', 'makePhotos'];
export async function exportAll() {
  const out = { app: 'vico', backup: 1, at: new Date().toISOString(), tables: {} };
  for (const t of db.tables) out.tables[t.name] = await t.toArray();
  out.tables.kv = out.tables.kv.filter((r) => r.key !== 'code');
  for (const k of PHOTOS) out.tables[k] = out.tables[k].map(({ buf, ...p }) => ({ ...p, b64: bufToB64(buf) }));
  return new Blob([JSON.stringify(out)], { type: 'application/json' });
}
export async function importAll(text) {
  const d = JSON.parse(text);
  if (d?.app !== 'vico' || !d.tables?.products || !Array.isArray(d.tables.photos)) throw new Error('Este arquivo não é um backup do Viço.');
  for (const k of PHOTOS) if (d.tables[k]) d.tables[k] = d.tables[k].map(({ b64, ...p }) => ({ ...p, buf: b64ToBuf(b64) }));
  // Backup de antes de um módulo existir: restaura o que tem e não mexe no módulo que já está no aparelho
  const old = [!d.tables.hairProducts && 'hair', !d.tables.makeProducts && 'make'].filter(Boolean), mine = (k) => old.some((m) => k.startsWith(m));
  await db.transaction('rw', db.tables, async () => {
    const keep = (await db.kv.toArray()).filter((r) => mine(r.key));
    for (const t of db.tables) { if (mine(t.name)) continue; await t.clear(); const rows = d.tables[t.name]; if (rows?.length) await t.bulkPut(rows); }
    if (keep.length) await db.kv.bulkPut(keep);
  });
}
export const wipe = () => db.delete();
