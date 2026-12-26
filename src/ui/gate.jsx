import { useEffect, useState } from 'preact/hooks';
import { Icon, Field, Sheet, toast } from './kit.jsx';
import { normalizeCode } from '../crypto.js';
import { importBase, fetchBase, applyNews, startEmpty, finishSetup, importAll } from '../db.js';
import { iso, addDays, dow } from '../engine/dates.js';

const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches || !!window.Capacitor?.isNativePlatform?.();
export const needsInstall = () => ios && !installed();

const Logo = () => <div class="logo"><svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true"><path d="M36 10c13 15 19 23 19 33a19 19 0 0 1-38 0c0-10 6-18 19-33" fill="var(--guava)" /><path d="M27 44a9.500 9.500 0 0 0 9 9" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" /></svg><h1>Viço</h1></div>;

export function Install({ skip }) {
  return <main class="gate"><Logo /><h2>Instale antes de começar</h2><p>O app instalado guarda os dados separado do Safari. Instale primeiro e use o código só dentro do app.</p>
    <ol class="how"><li><Icon n="share" /><span>Toque em <b>Compartilhar</b> no Safari</span></li><li><Icon n="plus" /><span>Escolha <b>Adicionar à Tela de Início</b></span></li><li><Icon n="drop" /><span>Abra o <b>Viço</b> pelo ícone novo</span></li></ol>
    <button class="link" onClick={skip}>Continuar no navegador mesmo assim</button></main>;
}

const WHY = { rede: 'Não consegui baixar sua coleção. Verifique a internet e tente de novo.', codigo: 'Código incorreto. Confira letras e números.' };
const say = ({ added: n, photos: f }) => toast(n ? `${n} ${n === 1 ? 'produto novo' : 'produtos novos'} na sua coleção` : f ? `${f} ${f === 1 ? 'foto nova' : 'fotos novas'} na sua coleção` : 'Coleção atualizada');

// Novidades da coleção: com o código guardado entram sozinhas; sem ele, pede uma vez
export function News({ saved }) {
  const [open, setOpen] = useState(false), [ask, setAsk] = useState(!saved), [code, set] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { if (saved) fetchBase(saved).then((s) => applyNews(s, saved)).then(say).catch((x) => { if (x.message === 'codigo') setAsk(true); }); }, []);
  const go = async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { say(await applyNews(await fetchBase(code), code)); } catch (x) { setBusy(false); setErr(WHY[x.message] || 'Não consegui salvar no aparelho.'); } };
  if (!ask) return null;
  return <><div class="note"><b>Sua coleção tem novidades</b><p>Digite seu código uma vez para receber. Seu histórico continua igual.</p><button class="btn wide" onClick={() => setOpen(true)}>Receber novidades</button></div>
    {open && <Sheet title="Receber novidades" onClose={() => setOpen(false)}><form onSubmit={go}><Field label="Código de acesso"><input id="news-code" class="code" value={code} onInput={(e) => set(e.target.value)} autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck={false} placeholder="XXXX-XXXX-XXXX-XXXX" /></Field>{err && <p class="err" role="alert">{err}</p>}<button class="btn wide" disabled={busy}>{busy ? 'Buscando…' : 'Atualizar coleção'}</button></form></Sheet>}</>;
}

export function Unlock({ done }) {
  const [code, set] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [alt, setAlt] = useState(false), [name, setName] = useState('');
  const go = async (e) => {
    e.preventDefault(); if (normalizeCode(code).length < 8) return setErr('Digite o código completo.');
    setBusy(true); setErr('');
    let seed; try { seed = await fetchBase(code); } catch (x) { setBusy(false); return setErr(WHY[x.message]); }
    try { await importBase(seed, code); done(); } catch (x) { console.error(x); setBusy(false); setErr('Não consegui salvar no aparelho. Verifique o espaço livre.'); }
  };
  const restore = async (e) => { const f = e.target.files[0]; if (!f) return; setBusy(true); try { await importAll(await f.text()); done(); } catch (x) { setErr(x.message.startsWith('Este') ? x.message : 'Não consegui ler esse backup.'); setBusy(false); } };
  return <main class="gate"><Logo /><h2>Sua coleção está guardada</h2><p>Digite o código que você recebeu para abrir seus produtos e sua rotina neste aparelho.</p>
    <form onSubmit={go}><Field label="Código de acesso"><input id="code" class="code" value={code} onInput={(e) => set(e.target.value)} autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck={false} placeholder="XXXX-XXXX-XXXX-XXXX" /></Field>{err && <p class="err" role="alert">{err}</p>}<button class="btn wide" disabled={busy}>{busy ? 'Abrindo…' : 'Abrir minha coleção'}</button></form>
    <button class="link" onClick={() => setAlt(!alt)}>Tenho um backup ou quero começar vazio</button>
    {alt && <div class="alt"><label class="btn ghost wide">Restaurar backup<input type="file" accept=".json,application/json" hidden onChange={restore} /></label><Field label="Seu nome"><input id="nm" value={name} onInput={(e) => setName(e.target.value)} /></Field><button class="btn ghost wide" disabled={!name.trim()} onClick={() => startEmpty(name.trim()).then(done)}>Começar sem produtos</button></div>}</main>;
}

export function Setup({ name, done }) {
  const t = iso(), mon = addDays(t, (8 - dow(t)) % 7);
  const [s, set] = useState({ routineStart: mon, manha: '07:30', noite: '21:30' });
  const up = (k) => (e) => set({ ...s, [k]: e.target.value });
  useEffect(() => { navigator.storage?.persist?.(); }, []);
  return <main class="gate"><Logo /><h2>Quase lá, {name}</h2><p>Três ajustes para o calendário e os lembretes baterem com a sua vida.</p>
    <form onSubmit={(e) => { e.preventDefault(); if (s.routineStart && s.manha && s.noite) finishSetup(s).then(done); }}>
      <Field label="Quando começa (ou começou) a rotina nova?" hint="As duas primeiras semanas são de adaptação ao retinoide. Se já começou, escolha a data real."><input id="st" type="date" value={s.routineStart} onInput={up('routineStart')} required /></Field>
      <div class="two"><Field label="Rotina da manhã"><input id="hm" type="time" value={s.manha} onInput={up('manha')} required /></Field><Field label="Rotina da noite"><input id="hn" type="time" value={s.noite} onInput={up('noite')} required /></Field></div>
      <button class="btn wide">Entrar no app</button></form></main>;
}
