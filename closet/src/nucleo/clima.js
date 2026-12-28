// Previsão do tempo pelo Open-Meteo: gratuito e sem chave. Só as coordenadas da cidade são enviadas.
import { iso, somar, intervalo } from './datas.js';
const DIA = 'temperature_2m_max,temperature_2m_min,weather_code';
const pega = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error('clima ' + r.status); return r.json(); };
export async function buscarCidade(nome) { const j = await pega(`https://geocoding-api.open-meteo.com/v1/search?count=6&language=pt&format=json&name=${encodeURIComponent(nome.split(',')[0].trim())}`); return (j.results || []).map((c) => ({ nome: [c.name, c.admin1, c.country_code !== 'BR' ? c.country : ''].filter(Boolean).join(', '), lat: +c.latitude.toFixed(2), lon: +c.longitude.toFixed(2) })); }
const linhas = (j, extra = {}) => Object.fromEntries((j.daily?.time || []).map((d, i) => [d, { min: j.daily.temperature_2m_min[i], max: j.daily.temperature_2m_max[i], chuva: j.daily.precipitation_probability_max?.[i] ?? (j.daily.precipitation_sum?.[i] > 2 ? 60 : 10), cod: j.daily.weather_code?.[i] ?? 0, ...extra }]).filter(([, c]) => c.max != null && c.min != null));
export const prever = async ({ lat, lon }) => linhas(await pega(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=${DIA},precipitation_probability_max&timezone=auto&forecast_days=16`));
const anoAntes = (d) => `${+d.slice(0, 4) - 1}${d.slice(4) === '-02-29' ? '-02-28' : d.slice(4)}`;
// Até 16 dias usa previsão. Além disso, usa o que aconteceu nas mesmas datas do ano anterior, marcado como estimativa.
export async function climaDaViagem(lugar, ida, volta, hoje = iso()) {
  const r = {}; let prev = {}; if (intervalo(hoje, ida) < 16) prev = await prever(lugar).catch(() => ({}));
  const falta = []; for (let d = ida; d <= volta; d = somar(d, 1)) prev[d] ? (r[d] = prev[d]) : falta.push(d);
  if (falta.length) { const j = linhas(await pega(`https://archive-api.open-meteo.com/v1/archive?latitude=${lugar.lat}&longitude=${lugar.lon}&start_date=${anoAntes(falta[0])}&end_date=${anoAntes(falta.at(-1))}&daily=${DIA},precipitation_sum&timezone=auto`), { estimado: true }); for (const d of falta) if (j[anoAntes(d)]) r[d] = j[anoAntes(d)]; }
  return r;
}
export const ceu = (c) => (c.cod >= 51 || c.chuva >= 60 ? 'chuva' : c.cod >= 45 || c.cod === 3 ? 'nublado' : c.cod >= 1 ? 'parcial' : 'sol');
export const CEU = { chuva: 'Chuva', nublado: 'Nublado', parcial: 'Sol entre nuvens', sol: 'Céu aberto' };
