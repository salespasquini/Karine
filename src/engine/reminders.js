import { addDays, diffDays, iso, D3, fmtFull, listPt, weekOf } from './dates.js';
import { expiryStatus, missingInfo, LOW } from './expiry.js';
import { stepsFor, themeFor, THEMES } from './schedule.js';
import { dayProgress } from './stats.js';

export const DEFAULT_REMINDERS = {
  manha: { on: true, time: '07:30' }, noite: { on: true, time: '21:30' }, tratamento: { on: true, time: '20:00' },
  foto: { on: true, time: '10:00', every: 14 }, validade: { on: true, time: '10:00', before: 30 }, reposicao: { on: true, time: '10:00' },
};
export const hhmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const STRONG = ['retinoide', 'acido', 'esfoliacao'];

// Pendências mostradas no app
export function pending(now, { ctx, logs, snaps, lastPhoto, reminders: r }) {
  const today = iso(now), t = hhmm(now), out = [], pr = dayProgress(today, logs, ctx, snaps[today]);
  if (r.manha.on && t >= r.manha.time && t < '14:00' && pr.manha.done < pr.manha.total) out.push({ id: 'manha', kind: 'routine', period: 'manha', title: 'Rotina da manhã', text: `${pr.manha.total - pr.manha.done} etapas esperando você` });
  if (r.noite.on && t >= r.noite.time && pr.noite.done < pr.noite.total) out.push({ id: 'noite', kind: 'routine', period: 'noite', title: 'Rotina da noite', text: `${pr.noite.total - pr.noite.done} etapas esperando você` });
  const theme = themeFor(today, ctx);
  if (r.tratamento.on && t >= r.tratamento.time && STRONG.includes(theme) && pr.noite.done < pr.noite.total) out.push({ id: 'trat', kind: 'routine', period: 'noite', title: THEMES[theme].title, text: treatText(today, ctx) });
  for (const p of ctx.products) {
    if (p.status !== 'em_uso') continue;
    const e = expiryStatus(p, today);
    if (r.validade.on && e && e.days <= r.validade.before) out.push({ id: 'v' + p.id, kind: 'product', product: p.id, title: p.name, text: e.days < 0 ? `Venceu em ${fmtFull(e.date)}` : `Vence em ${e.days} ${e.days === 1 ? 'dia' : 'dias'}` });
    if (r.reposicao.on && p.remaining != null && p.remaining <= LOW) out.push({ id: 'r' + p.id, kind: 'product', product: p.id, title: p.name, text: `Acabando: cerca de ${p.remaining}%` });
  }
  if (r.foto.on && (!lastPhoto || diffDays(lastPhoto, today) >= r.foto.every)) out.push({ id: 'foto', kind: 'photo', title: 'Foto da pele', text: lastPhoto ? `A última foi há ${diffDays(lastPhoto, today)} dias` : 'Registre a primeira para comparar depois' });
  const miss = ctx.products.filter((p) => missingInfo(p).length);
  if (miss.length) out.push({ id: 'info', kind: 'missing', title: 'Datas de abertura e validade', text: `Faltam em ${miss.length} produtos` });
  return out;
}

export function treatText(date, ctx) {
  const s = stepsFor(date, 'noite', ctx).filter((x) => x.group);
  return s.length ? listPt(s.map((x) => x.product.name)) : 'Limpeza e hidratação';
}

export function nextCare(now, { ctx, logs, snaps, reminders: r }) {
  const today = iso(now), pr = dayProgress(today, logs, ctx, snaps[today]), t = hhmm(now);
  if (pr.manha.done < pr.manha.total && t < '14:00') return { period: 'manha', time: r.manha.time, date: today };
  if (pr.noite.done < pr.noite.total) return { period: 'noite', time: r.noite.time, date: today };
  return { period: 'manha', time: r.manha.time, date: addDays(today, 1) };
}

// Agenda concreta dos próximos avisos (app nativo: o iOS aceita até 64)
export function upcoming(now, { ctx, lastPhoto, reminders: r, extra = [] }, days = 14, max = 60) {
  const today = iso(now), out = [], at = (d, t) => { const [y, m, dd] = d.split('-').map(Number), [h, mi] = t.split(':').map(Number); return new Date(y, m - 1, dd, h, mi); };
  const add = (d, t, title, body) => { const w = at(d, t); if (w > now) out.push({ at: w, title, body }); };
  for (let i = 0; i < days; i++) {
    const d = addDays(today, i), th = themeFor(d, ctx);
    if (r.manha.on) add(d, r.manha.time, 'Rotina da manhã', 'Limpeza, tratamento e protetor.');
    if (r.noite.on) add(d, r.noite.time, THEMES[th].title, treatText(d, ctx));
    if (r.tratamento.on && STRONG.includes(th)) add(d, r.tratamento.time, `Hoje tem ${THEMES[th].short.toLowerCase()}`, treatText(d, ctx));
  }
  if (r.foto.on) { let d = lastPhoto ? addDays(lastPhoto, r.foto.every) : today; if (d < today) d = today; add(at(d, r.foto.time) > now ? d : addDays(d, 1), r.foto.time, 'Foto da pele', 'Mesma luz, mesmo ângulo.'); }
  for (const p of ctx.products) {
    if (p.status !== 'em_uso') continue;
    const e = expiryStatus(p, today);
    if (r.validade.on && e && e.days >= 0) add(e.days > r.validade.before ? addDays(e.date, -r.validade.before) : addDays(today, 1), r.validade.time, 'Validade chegando', `${p.name} vence em ${fmtFull(e.date)}.`);
    if (r.reposicao.on && p.remaining != null && p.remaining <= LOW) add(addDays(today, 1), r.reposicao.time, 'Hora de repor', `${p.name} está acabando.`);
  }
  return [...out, ...extra].sort((a, b) => a.at - b.at).slice(0, max);
}

// Arquivo .ics: os lembretes viram eventos com alerta no Calendário do iPhone
export function toICS(now, { ctx, lastPhoto, reminders: r, events = [] }) {
  const today = iso(now), esc = (s) => s.replace(/([\\,;])/g, '\\$1').replace(/\n/g, '\\n');
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vico//Skincare//PT', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Skincare'];
  const ev = (uid, date, time, title, desc, rule) => {
    const s = date.replace(/-/g, '') + 'T' + time.replace(':', '') + '00';
    L.push('BEGIN:VEVENT', `UID:${uid}@vico.skincare`, `DTSTAMP:${stamp}`, `DTSTART:${s}`, 'DURATION:PT15M', ...(rule ? [`RRULE:${rule}`] : []), `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(desc)}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  };
  const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], clean = { ...ctx, overrides: [] };
  if (r.manha.on) ev('manha', today, r.manha.time, 'Skincare da manhã', 'Abra o app e marque as etapas.', 'FREQ=DAILY');
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, i), th = themeFor(d, clean), wd = (new Date(d + 'T12:00')).getDay();
    if (r.noite.on) ev('noite-' + BY[wd], d, r.noite.time, THEMES[th].title, 'Abra o app para ver os produtos de hoje.', `FREQ=WEEKLY;BYDAY=${BY[wd]}`);
    if (r.tratamento.on && STRONG.includes(th)) ev('trat-' + BY[wd], d, r.tratamento.time, `Hoje tem ${THEMES[th].short.toLowerCase()}`, 'Tratamento específico nesta noite.', `FREQ=WEEKLY;BYDAY=${BY[wd]}`);
  }
  if (r.foto.on) { let d = lastPhoto ? addDays(lastPhoto, r.foto.every) : today; if (d < today) d = today; ev('foto', d, r.foto.time, 'Foto da pele', 'Mesma luz, mesmo ângulo.', `FREQ=DAILY;INTERVAL=${r.foto.every}`); }
  for (const p of ctx.products) {
    const e = p.status === 'em_uso' && expiryStatus(p, today);
    if (r.validade.on && e && e.days >= 0) { const d = addDays(e.date, -r.validade.before); ev('val-' + p.id, d < today ? today : d, r.validade.time, `Validade: ${p.name}`, `Vence em ${fmtFull(e.date)}.`); }
  }
  for (const e of events) ev(...e);
  L.push('END:VCALENDAR');
  // linhas de no máximo 75 octetos
  return L.map((l) => { let o = '', n = 0; for (const c of l) { const b = new TextEncoder().encode(c).length; if (n + b > 73) { o += '\r\n '; n = 1; } o += c; n += b; } return o; }).join('\r\n') + '\r\n';
}
export { D3, weekOf };
