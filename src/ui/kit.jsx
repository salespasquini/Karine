import { createContext } from 'preact';
import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import { T, useLive } from '../db.js';
import { hexOf, tonesOf } from '../makeup/catalog.js';
import { Art } from './art.jsx';

export const Env = createContext(null);
export const useEnv = () => useContext(Env);

const I = {
  hoje: 'M12 4v1.5M12 18.5V20M4 12h1.5M18.5 12H20M6.3 6.3l1.1 1.1M16.6 16.6l1.1 1.1M6.3 17.7l1.1-1.1M16.6 7.4l1.1-1.1M12 8.2a3.8 3.8 0 1 1 0 7.6 3.8 3.8 0 0 1 0-7.6',
  calendario: 'M5 6.5h14v13H5zM5 10.5h14M9 4v4M15 4v4',
  produtos: 'M10 3.5h4v3.2l1.6 2.1V20H8.4V8.8L10 6.7zM8.4 12.5h7.2M10 6.7h4',
  pele: 'M12 4c4 0 6.3 2.8 6.3 7 0 4.8-3 9-6.3 9s-6.3-4.2-6.3-9c0-4.200 2.300-7 6.300-7M9.300 11.200h.010M14.700 11.200h.010M9.800 15.200c1.300 1 3.100 1 4.400 0',
  assistente: 'M12 4.500l1.700 4.800 4.800 1.700-4.800 1.700L12 17.500l-1.700-4.800L5.500 11l4.800-1.700zM18.500 16v4M16.500 18h4',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', check: 'M5.500 12.500l4 4 9-9.500', plus: 'M12 5v14M5 12h14', back: 'M14.500 5.500L8 12l6.500 6.500', next: 'M9.500 5.500L16 12l-6.500 6.500', close: 'M6.500 6.500l11 11M17.500 6.500l-11 11',
  camera: 'M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 10.200a3.200 3.200 0 1 1 0 6.400 3.200 3.200 0 0 1 0-6.400', barcode: 'M4 6v12M7 6v12M10 6v9M13 6v12M16 6v9M20 6v12', clock: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16M12 7.500V12l3 2',
  moon: 'M19 14.500A7.500 7.500 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500', sun: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8M12 3.500v1.500M12 19v1.500M3.500 12H5M19 12h1.500M6 6l1 1M17 17l1 1M6 18l1-1M17 7l1-1',
  alert: 'M12 4.500l8.500 15h-17zM12 10v4M12 16.800v.010', trash: 'M5 7h14M9 7V4.500h6V7M7 7l1 13h8l1-13', edit: 'M5 19l1-4L16 5l3 3L9 18z', share: 'M12 14V4M8.500 7.500L12 4l3.500 3.500M6 11v9h12v-9', search: 'M10.500 5a5.500 5.500 0 1 1 0 11 5.500 5.500 0 0 1 0-11M15 15l4.500 4.500', bell: 'M6 16.500c1.500-1.500 1.500-3 1.500-6a4.500 4.500 0 0 1 9 0c0 3 0 4.500 1.500 6zM10 19.500h4', mix: 'M9.500 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10M14.500 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10', chart: 'M4 19h16M6.500 15l4-5 3 3 4.500-7', drop: 'M12 4c3.500 4.500 5.500 7 5.500 10a5.500 5.500 0 0 1-11 0c0-3 2-5.500 5.500-10', up: 'M12 19V5M6 11l6-6 6 6', copy: 'M9 9h10v11H9zM5 15V4h10',
};
Object.assign(I, {
  beleza: 'M12 13.500c-2.600 0-4.200-1.900-4.200-4.300C7.800 6.500 10 5 12 3.500c2 1.500 4.200 3 4.200 5.700 0 2.400-1.600 4.300-4.200 4.300M12 13.500V20.500M12 18c-2.800 0-5-1.300-5.800-3.800M12 18c2.800 0 5-1.300 5.800-3.800',
  cabelo: 'M7 4c-2.500 3 2.500 5 0 8s2.500 5 0 8M12 4c-2.500 3 2.500 5 0 8s2.500 5 0 8M17 4c-2.500 3 2.500 5 0 8s2.500 5 0 8',
  banho: 'M6 19.500V7a3 3 0 0 1 6 0M8.500 10.500a3.500 3.500 0 0 1 7 0zM10 14v1.500M12.500 14v1.500M15 14v1.500M10 18v1M12.500 18v1M15 18v1',
  vento: 'M4 9h10a2.500 2.500 0 1 0-2.500-2.500M4 12.500h13.500a2.500 2.500 0 1 1-2.500 2.500M4 16h7a2 2 0 1 1-2 2',
  crono: 'M5 5h4v4H5zM15 5h4v4h-4zM5 15h4v4H5zM15 15h4v4h-4zM10 7h4M7 10v4M17 10v4M10 17h4', livro: 'M6 4.500h11.500v15H6a1.500 1.500 0 0 1 0-3h11.500M6 4.500A1.500 1.500 0 0 0 4.500 6v12M9 8.500h5',
});
Object.assign(I, {
  make: 'M9 11V6.5L13.500 3.500V11M8 11h7v3H8zM7 14h9v6.500H7z', pincel: 'M19.500 4.500c-4 1-8 5-10 8l2 2c3-2 7-6 8-10M9.500 12.500l-1.500 1.500 2 2 1.500-1.500M8 14c-2.500 0-2.500 4-4.500 5.500C6.500 20.500 10 19 10 16', bolsa: 'M4.500 9.500h15l-1.200 10H5.700zM8.500 9.500a3.500 3.500 0 0 1 7 0M4.500 13h15', coracao: 'M12 19.500C7 16 4 13 4 9.500A4 4 0 0 1 12 8a4 4 0 0 1 8 1.500c0 3.500-3 6.500-8 10', paleta: 'M12 4a8 8 0 1 0 0 16c1.500 0 1.800-1 1.300-2-.6-1.300.2-2.500 1.700-2.500h2a3 3 0 0 0 3-3C20 7.500 16.400 4 12 4M8 11h.010M11 7.800h.010M15 8.500h.010M8.500 14.800h.010', estrela: 'M12 4l2.300 5 5.200.6-3.900 3.600 1.100 5.300L12 15.800l-4.700 2.700 1.100-5.300L4.500 9.600 9.700 9z', filtro: 'M4 7h16M7 12h10M10 17h4',
});
export const Icon = ({ n, s = 24 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={I[n]} /></svg>;

export const CATS = { limpeza: 'Limpeza', tratamento: 'Tratamento', hidratacao: 'Hidratação', protecao: 'Proteção solar', esfoliacao: 'Esfoliação', mascaras: 'Máscaras', espinha: 'Espinhas', preparacao: 'Pré-make', aparelhos: 'Aparelhos', outros: 'Outros' };
export const STATUS = { em_uso: 'Em uso', pausado: 'Pausado', finalizado: 'Finalizado' };

// Os componentes comuns servem aos dois módulos; cada um lê só as próprias tabelas
export function useMod(mod = 'skin') { const e = useEnv(); return mod === 'hair' || mod === 'make' ? { ...e[mod], now: e.now, today: e.today } : e; }
export const px = (mod) => ({ hair: 'h-', make: 'm-' })[mod] || '';

export function useBlobUrl(row) {
  const [url, set] = useState(null);
  useEffect(() => { if (!row?.buf) { set(null); return; } const u = URL.createObjectURL(new Blob([row.buf], { type: row.type })); set(u); return () => URL.revokeObjectURL(u); }, [row?.id, row?.buf?.byteLength, row?.date]);
  return url;
}
export function Photo({ p, cls = '', id, mod = p?.mod }) {
  const row = useLive(() => T[mod || 'skin'].photos.get(id || 'p-' + p?.id), [id, p?.id, mod]);
  const url = useBlobUrl(row);
  // Maquiagem sem foto mostra a cor da ficha
  if (!url && p?.mod === 'make' && !id) return <span class={`photo ${cls} swatch`} style={{ '--sw': hexOf(tonesOf(p)[0]) }}><Art p={p} /></span>;
  return <span class={`photo ${cls}`}>{url ? <img src={url} alt={p ? p.name : ''} /> : <Icon n={p?.category === 'aparelhos' ? 'gear' : 'produtos'} s={28} />}</span>;
}

export function Ring({ pct, s = 44, w = 3.500, children }) {
  const r = (s - w) / 2, c = 2 * Math.PI * r;
  return <span class="ring" style={{ width: `${s}px`, height: `${s}px` }}><svg width={s} height={s}><circle cx={s / 2} cy={s / 2} r={r} fill="none" stroke="currentColor" stroke-opacity=".16" stroke-width={w} />{pct > 0 && <circle cx={s / 2} cy={s / 2} r={r} fill="none" stroke="var(--ring,currentColor)" stroke-width={w} stroke-linecap="round" stroke-dasharray={`${c * pct} ${c}`} transform={`rotate(-90 ${s / 2} ${s / 2})`} />}</svg><b>{children}</b></span>;
}

export function Sheet({ title, onClose, children, foot }) {
  const ref = useRef();
  useEffect(() => { const prev = document.activeElement; ref.current?.focus(); const k = (e) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => { removeEventListener('keydown', k); prev?.focus?.(); }; }, []);
  return <div class="scrim" onClick={(e) => e.target === e.currentTarget && onClose()}><section class="sheet" role="dialog" aria-modal="true" aria-label={title} tabindex="-1" ref={ref}><header><h2>{title}</h2><button class="ib" onClick={onClose} aria-label="Fechar"><Icon n="close" /></button></header><div class="sheet-body">{children}</div>{foot && <footer>{foot}</footer>}</section></div>;
}
export function Page({ title, onBack, right, children, cls = '' }) {
  useEffect(() => { document.querySelector('.page:last-of-type')?.scrollTo?.(0, 0); }, []);
  return <section class={`page ${cls}`}><header class="bar"><button class="ib" onClick={onBack} aria-label="Voltar"><Icon n="back" /></button><h1>{title}</h1><span class="bar-r">{right}</span></header><div class="page-body">{children}</div></section>;
}
// Tela de seção: vira página com botão voltar quando é aberta por cima de outra
export function Screen({ title, back, right, children }) {
  if (back) return <Page title={title} onBack={back} right={right}>{children}</Page>;
  return <div class="tab"><header class="top"><h1>{title}</h1>{right}</header>{children}</div>;
}
export const Menu = ({ items, go, label }) => <nav class="menu" aria-label={label}>{items.map(([ic, t, page, props]) => <button key={t} onClick={() => go(page, props)}><i><Icon n={ic} /></i><span>{t}</span></button>)}</nav>;
export const Switch = ({ on, set, label }) => <button class="switch" role="switch" aria-checked={!!on} aria-label={label} onClick={() => set(!on)}><i /></button>;
export const Chips = ({ items, value, set, label }) => <div class="chips" role="group" aria-label={label}>{items.map(([k, t]) => <button key={k} aria-pressed={value === k} onClick={() => set(k)}>{t}</button>)}</div>;
export const Seg = ({ items, value, set, label }) => <div class="seg" role="group" aria-label={label}>{items.map(([k, t]) => <button key={k} aria-pressed={value === k} onClick={() => set(k)}>{t}</button>)}</div>;
export const Field = ({ label, hint, children }) => <label class="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
export const Level = ({ l }) => <span class={`lvl ${l}`}><Icon n={l === 'ok' ? 'check' : 'alert'} s={14} />{{ evitar: 'Separar', cuidado: 'Com cuidado', ok: 'Combinam' }[l]}</span>;

// Avisos rápidos e confirmação
let setToast = () => {}, setAsk = () => {};
export const toast = (t) => setToast(t);
export const ask = (o) => new Promise((res) => setAsk({ ...o, res }));
export function Overlays() {
  const [t, st] = useState(null), [a, sa] = useState(null); setToast = st; setAsk = sa;
  useEffect(() => { if (!t) return; const x = setTimeout(() => st(null), 2600); return () => clearTimeout(x); }, [t]);
  const end = (v) => { a.res(v); sa(null); };
  return <>{a && <Sheet title={a.title} onClose={() => end(false)} foot={<><button class="btn ghost" onClick={() => end(false)}>Cancelar</button><button class={`btn ${a.danger ? 'danger' : ''}`} onClick={() => end(true)}>{a.ok || 'Confirmar'}</button></>}><p>{a.text}</p></Sheet>}<div class="toast-w" role="status">{t && <div class="toast">{t}</div>}</div></>;
}

// Reduz a foto antes de guardar
export async function shrink(file, max = 1200) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.850)); if (!b) throw new Error('foto'); return b;
  } finally { URL.revokeObjectURL(url); }
}
export async function shareFile(blob, name, type) {
  const file = new File([blob], name, { type });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); return true;
}
