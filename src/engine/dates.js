// Datas sempre locais, no formato AAAA-MM-DD.
const p2 = (n) => String(n).padStart(2, '0');
export const iso = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const addMonths = (s, n) => {
  const d = parse(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d);
};
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
export const dow = (s) => parse(s).getDay();
export const weekOf = (s) => { const back = (dow(s) + 6) % 7; return Array.from({ length: 7 }, (_, i) => addDays(s, i - back)); };
export const DAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const D3 = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const fmt = (s, o = { day: 'numeric', month: 'long' }) => parse(s).toLocaleDateString('pt-BR', o);
export const fmtShort = (s) => fmt(s, { day: '2-digit', month: '2-digit' });
export const fmtFull = (s) => fmt(s, { day: '2-digit', month: '2-digit', year: 'numeric' });
export const listPt = (a) => a.length < 2 ? (a[0] || '') : `${a.slice(0, -1).join(', ')} e ${a[a.length - 1]}`;
// Antes das 4h ainda é a noite anterior: quem faz a rotina à meia-noite marca no dia certo.
export const logicalNow = (d = new Date()) => d.getHours() < 4 ? new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 23, 59) : d;
