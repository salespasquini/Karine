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
  });
}
// Baixa a coleção cifrada mais recente
export async function fetchBase(code) {
  let buf; try { const r = await fetch(import.meta.env.BASE_URL + 'base.bin', { cache: 'no-cache' }); if (!r.ok) throw 0; buf = await r.arrayBuffer(); } catch { throw new Error('rede'); }
  try { return await openBase(buf, code); } catch { throw new Error('codigo'); }
}
// Quem começou vazio não tem "gaps" e não recebe novidades da coleção
export const hasNews = (kv) => !!kv.ready && !!kv.gaps && (kv.baseVersion || 1) < BASE_VERSION;
// Soma as novidades sem apagar registros nem sobrescrever o que foi editado no aparelho
export async function applyNews(seed, code) {
  let added = 0, photos = 0;
  await db.transaction('rw', db.products, db.steps, db.events, db.photos, db.kv, async () => {
    const from = await getKV('baseVersion', 1), today = iso();
    for (const n of (seed.patches || []).filter((x) => x.v > from)) {
      for (const p of n.products || []) if (!await db.products.get(p.id)) { await db.products.add({ ...p, createdAt: today }); await db.events.add({ date: today, productId: p.id, type: 'cadastrado', text: 'Adicionado à coleção' }); added++; }
      for (const s of n.steps || []) if (!await db.steps.get(s.id)) await db.steps.add(s);
      for (const e of n.edits || []) { const row = await db[e.table].get(e.id); if (row && JSON.stringify(row[e.key] ?? null) === JSON.stringify(e.old ?? null)) await db[e.table].update(e.id, { [e.key]: e.new }); }
      for (const x of n.prefer || []) { const s = await db.steps.get(x.step); if (s) await db.steps.update(s.id, { options: [x.product, ...s.options.filter((o) => o !== x.product)], selected: x.product }); }
      // Foto nova só entra se a atual ainda for a original (mesmo tamanho) ou se não houver nenhuma
      for (const x of n.photos || []) {
        const cur = await db.photos.get('p-' + x.id);
        if (await db.products.get(x.id) && (!cur || cur.buf.byteLength === x.was)) { await db.photos.put({ id: 'p-' + x.id, kind: 'produto', ref: x.id, date: today, type: 'image/jpeg', buf: b64ToBuf(seed.photos[x.id]) }); photos++; }
      }
      if (n.dropGaps) await setKV('gaps', (await getKV('gaps', [])).filter((g) => !n.dropGaps.some((d) => g.startsWith(d))));
    }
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
  await setKV('first', iso()); await setKV('ready', true);
}

// Guarda a rotina planejada do dia, para o histórico não mudar se a rotina for editada depois
export async function snapshot(date, ctx) {
  const ids = (p) => stepsFor(date, p, ctx).filter((s) => !s.optional).map((s) => s.id);
  await db.snaps.put({ date, manha: ids('manha'), noite: ids('noite') });
}
export async function toggleStep(date, step, on) {
  const id = logId(date, step.id);
  if (on) await db.logs.put({ id, date, stepId: step.id, period: step.period, productId: step.product.id, title: step.title, at: Date.now() });
  else await db.logs.delete(id);
}
export async function setStatus(p, status) {
  if (p.status === status) return;
  await db.products.update(p.id, { status, needsConfirm: false, ...(status === 'finalizado' ? { remaining: 0, finishedAt: iso() } : {}) });
  await db.events.add({ date: iso(), productId: p.id, type: status, text: { em_uso: 'Em uso', pausado: 'Pausado', finalizado: 'Finalizado' }[status] });
}
export async function deleteProduct(id) {
  await db.transaction('rw', db.products, db.photos, db.steps, db.events, async () => {
    await db.products.delete(id); await db.photos.where('ref').equals(id).delete();
    await db.steps.toCollection().modify((s, ref) => {
      if (!s.options.includes(id)) return;
      s.options = s.options.filter((o) => o !== id);
      if (!s.options.length) delete ref.value; else if (s.selected === id) s.selected = s.options[0];
    });
  });
}
export const savePhoto = async (blob, kind, ref, extra = {}) => { const id = kind === 'produto' ? 'p-' + ref : uid(); await db.photos.put({ id, kind, ref, date: iso(), type: blob.type, buf: await blob.arrayBuffer(), ...extra }); return id; };

export async function exportAll() {
  const out = { app: 'vico', backup: 1, at: new Date().toISOString(), tables: {} };
  for (const t of db.tables) out.tables[t.name] = await t.toArray();
  out.tables.kv = out.tables.kv.filter((r) => r.key !== 'code');
  out.tables.photos = out.tables.photos.map(({ buf, ...p }) => ({ ...p, b64: bufToB64(buf) }));
  return new Blob([JSON.stringify(out)], { type: 'application/json' });
}
export async function importAll(text) {
  const d = JSON.parse(text);
  if (d?.app !== 'vico' || !d.tables?.products || !Array.isArray(d.tables.photos)) throw new Error('Este arquivo não é um backup do Viço.');
  const photos = d.tables.photos.map(({ b64, ...p }) => ({ ...p, buf: b64ToBuf(b64) }));
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) { await t.clear(); const rows = t.name === 'photos' ? photos : d.tables[t.name]; if (rows?.length) await t.bulkPut(rows); }
  });
}
export const wipe = () => db.delete();
