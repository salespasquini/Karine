export const isoLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const n = (iso) => { const [a, m, d] = iso.slice(0, 10).split('-').map(Number); return Date.UTC(a, m - 1, d) / 864e5; };
export const entre = (a, b) => n(b) - n(a); // dias de a até b
export const somaDias = (iso, k) => new Date((n(iso) + k) * 864e5).toISOString().slice(0, 10);
export const semana = (iso) => new Date(n(iso) * 864e5).getUTCDay();
export const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const diaCurto = (iso) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`;
export const quandoVence = (v, hoje) => { const d = entre(hoje, v); return d < 0 ? (d === -1 ? 'venceu ontem' : `venceu há ${-d} dias`) : d === 0 ? 'vence hoje' : d === 1 ? 'vence amanhã' : `vence em ${d} dias`; };
export const haQuanto = (d) => (d <= 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`);
