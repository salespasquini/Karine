import { useEffect, useState } from 'preact/hooks';
import { useEnv, Page, Field, Switch, ask, toast, shareFile } from './kit.jsx';
import { db, exportAll, importAll, setKV, wipe } from '../db.js';
import { toICS } from '../engine/reminders.js';
import { iso, fmtFull, addDays, dow } from '../engine/dates.js';
import { hairEvents } from '../hair/reminders.js';
import { isNative, nativePermission } from '../native.js';

const R = [['manha', 'Rotina da manhã'], ['noite', 'Rotina da noite'], ['tratamento', 'Aviso de tratamento', 'Nas noites de retinoide, ácido ou esfoliação'], ['foto', 'Foto da pele', 'A cada 14 dias'], ['validade', 'Validade', '30 dias antes'], ['reposicao', 'Reposição', 'Quando restar 20% ou menos']];
const H = [['tratamento', 'Dia de tratamento', 'Hidratação, nutrição, reconstrução e brilho'], ['banho', 'Cabelo no banho', 'Todo dia de rotina'], ['noturno', 'Cuidado noturno', 'Nas noites programadas'], ['foto', 'Foto do cabelo', 'A cada 30 dias'], ['validade', 'Validade', '30 dias antes'], ['reposicao', 'Reposição', 'Quando restar 20% ou menos']];
const List = ({ items, r, up, id, sfx = '' }) => <ul class="set">{items.map(([k, t, s]) => <li key={k}><span><b>{t}</b>{s && <small>{s}</small>}</span>{r[k].on && k !== 'reposicao' && k !== 'validade' && <input id={`${id}-${k}`} type="time" aria-label={`Horário: ${t}${sfx}`} value={r[k].time} onChange={(x) => x.target.value && up(k, { time: x.target.value })} />}<Switch label={t + sfx} on={r[k].on} set={(on) => up(k, { on })} /></li>)}</ul>;
export function Settings({ back }) {
  const e = useEnv(), { reminders: r, profile, ctx, backupAt } = e, st = ctx.settings, [sto, setSto] = useState(null), [perm, setPerm] = useState(null);
  useEffect(() => { (async () => { const p = await navigator.storage?.persisted?.(), q = await navigator.storage?.estimate?.(); setSto({ p, u: q?.usage }); if (isNative()) setPerm(await nativePermission(false)); })(); }, []);
  const up = (k, o) => setKV('reminders', { ...r, [k]: { ...r[k], ...o } }), hr = e.hair.reminders, upH = (k, o) => setKV('hairReminders', { ...hr, [k]: { ...hr[k], ...o } });
  const cal = async () => { const ok = await shareFile(new Blob([toICS(e.now, { ...e, events: hairEvents(e.now, e.hair) })], { type: 'text/calendar' }), 'lembretes-skincare.ics', 'text/calendar'); if (ok) await setKV('icsAt', iso()); };
  const bk = async () => { const ok = await shareFile(await exportAll(), `vico-backup-${iso()}.json`, 'application/json'); if (ok) { await setKV('backupAt', iso()); toast('Backup gerado'); } };
  const rs = async (x) => { const f = x.target.files[0]; x.target.value = ''; if (!f || !(await ask({ title: 'Restaurar backup?', text: 'Os dados atuais deste aparelho serão substituídos.', ok: 'Restaurar', danger: true }))) return; try { await importAll(await f.text()); toast('Backup restaurado'); back(); } catch (er) { toast(er.message.startsWith('Este') ? er.message : 'Não consegui ler esse backup'); } };
  const start = async (v) => { if (!v) return; const sun = addDays(v, (7 - dow(v)) % 7); await setKV('settings', { ...st, routineStart: v, biweeklyAnchor: addDays(sun, 7) }); toast('Calendário recalculado'); };
  return <Page title="Ajustes" onBack={back}><h2>Lembretes de skincare</h2><List items={R} r={r} up={up} id="r" /><h2>Lembretes de haircare</h2><List items={H} r={hr} up={upH} id="hr" sfx=" (cabelo)" />
    {isNative() ? <><p class="sub">Os avisos chegam pelo próprio iPhone, mesmo com o app fechado.</p>{perm !== 'granted' && <button class="btn wide" onClick={async () => setPerm(await nativePermission(true))}>Permitir notificações</button>}</>
      : <><button class="btn wide" onClick={cal}>Colocar no Calendário do iPhone</button><p class="sub">O Calendário avisa mesmo com o app fechado. Mudou um horário? Apague os eventos antigos de pele e cabelo e envie de novo. Dentro do app, os pendentes aparecem no Início.</p></>}
    <h2>Rotina</h2><Field label="Início da rotina nova" hint="Muda a adaptação ao retinoide e o domingo da espátula."><input id="s-st" type="date" value={st.routineStart || ''} onChange={(x) => start(x.target.value)} /></Field><Field label="Seu nome"><input id="s-n" value={profile?.name || ''} onChange={(x) => x.target.value.trim() && setKV('profile', { ...profile, name: x.target.value.trim() })} /></Field>
    <h2>Seus dados</h2><p class="sub">Tudo fica neste aparelho, com pele, cabelo e maquiagem guardados em separado: produtos, fotos e diário. {sto?.p ? 'O iPhone confirmou armazenamento permanente.' : 'Faça um backup de vez em quando: apagar o app apaga os dados.'} {sto?.u ? `Em uso: ${(sto.u / 1048576).toFixed(1).replace('.', ',')} MB.` : ''}</p>
    <button class="btn ghost wide" onClick={bk}>Fazer backup</button><p class="sub">{backupAt ? `Último: ${fmtFull(backupAt)}.` : 'Nenhum backup ainda.'} O arquivo inclui suas fotos: guarde em lugar seguro.</p><label class="btn ghost wide">Restaurar backup<input id="s-rs" type="file" accept=".json,application/json" hidden onChange={rs} /></label>
    <button class="link red" onClick={async () => { if (await ask({ title: 'Apagar tudo?', text: 'Produtos, fotos, diário e histórico deste aparelho. Não dá para desfazer.', ok: 'Apagar tudo', danger: true })) { await wipe(); location.reload(); } }}>Apagar todos os dados</button>
    <p class="disc">O Viço organiza sua rotina. Não faz diagnóstico nem substitui dermatologista. A busca por código de barras consulta a base aberta Open Beauty Facts e envia só o número do código.</p></Page>;
}
export { db };
