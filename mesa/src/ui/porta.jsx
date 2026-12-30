import { useState } from 'preact/hooks';
import { comecar, entrar, marcarLivroVisto, sair, useCasa } from '../casa.js';
import { arrumarBanco, bancoDoTexto, bancoValido, guardarBanco, lerBanco } from '../banco.js';
import { Codigo } from './conta.jsx';
import { Pata, Serra } from './pecas.jsx';
const Capa = ({ children }) => <main class="porta"><div style="display:flex;gap:9px;margin-bottom:24px"><Pata t={20} /><Pata t={20} /><Pata t={20} /></div><h1>Mesa<br />para Dois</h1><div class="fio" style="margin:18px auto 0 0;margin-left:max(0px,calc((100% - 440px)/2));width:60px" />{children}<Serra /></main>;
export const Abrindo = () => <Capa><p class="ital suave" style="margin-top:22px">Pondo a mesa…</p></Capa>;
export function Conectar() {
  const [t, setT] = useState(''), [mao, setMao] = useState(false), [b, setB] = useState({ url: '', chave: '' }), [erro, setErro] = useState('');
  const ir = (x) => { const m = bancoValido(x); if (m) return setErro(m); guardarBanco(x); return comecar(x); };
  return <Capa><form onSubmit={(ev) => { ev.preventDefault(); if (mao) return ir(arrumarBanco(b)); const x = bancoDoTexto(t); return x ? ir(x) : setErro('Não achei o endereço nesse texto. Cole a mensagem inteira, com o link.'); }}>
    {mao ? <><p class="suave">No Supabase, abra o projeto do LifeOS e toque em Connect.</p><label class="campo">Project URL<input value={b.url} autoCapitalize="none" autoCorrect="off" spellcheck={false} placeholder="https://abcdefgh.supabase.co" onInput={(ev) => setB({ ...b, url: ev.target.value })} /></label><label class="campo">Publishable key<input value={b.chave} autoCapitalize="none" autoCorrect="off" spellcheck={false} placeholder="sb_publishable_…" onInput={(ev) => setB({ ...b, chave: ev.target.value })} /></label></>
      : <label class="campo">Cole o convite da Mesa ou do LifeOS<textarea rows={3} value={t} onInput={(ev) => setT(ev.target.value)} placeholder="A mensagem inteira, com o link" /></label>}
    {erro && <p class="erro-txt" role="alert">{erro}</p>}<button class="btn forte larga" disabled={mao ? !b.url || !b.chave : !t.trim()}>Conectar</button><button type="button" class="link" style="margin:0" onClick={() => { setMao(!mao); setErro(''); }}>{mao ? 'Tenho um convite' : 'Não tenho o convite'}</button></form></Capa>;
}
export function Entrar() {
  const [email, setEmail] = useState(''), [senha, setSenha] = useState(''), [erro, setErro] = useState(''), [oc, setOc] = useState(false);
  return <Capa><form onSubmit={async (ev) => { ev.preventDefault(); setOc(true); setErro(''); try { await entrar(email, senha); } catch (x) { setErro(x.message); setOc(false); } }}><p class="suave">Entre com o mesmo e-mail e senha do LifeOS.</p><label class="campo">E-mail<input type="email" autoComplete="username" autoCapitalize="none" value={email} onInput={(ev) => setEmail(ev.target.value)} required /></label><label class="campo">Senha<input type="password" autoComplete="current-password" value={senha} onInput={(ev) => setSenha(ev.target.value)} required /></label>{erro && <p class="erro-txt" role="alert">{erro}</p>}<button class="btn forte larga" disabled={oc}>{oc ? 'Entrando…' : 'Entrar'}</button><button type="button" class="link" style="margin:0" onClick={() => { guardarBanco(null); comecar(null); }}>Trocar o endereço</button></form></Capa>;
}
export const SemCasa = () => <Capa><div class="bloco"><p>Falta criar o Nosso Espaço no LifeOS, ou aceitar o convite dele. Depois disso, a Mesa já encontra a casa.</p><button class="btn forte larga" onClick={() => comecar(lerBanco())}>Já fiz</button><button class="link" onClick={sair}>Sair</button></div></Capa>;
export function Falhou() { const { erro } = useCasa(); return <Capa><div class="bloco"><p role="alert">{erro}</p><button class="btn forte larga" onClick={() => comecar(lerBanco())}>Tentar de novo</button><button class="link" onClick={sair}>Sair</button></div></Capa>; }
export const PrimeiroCodigo = ({ depois }) => <Capa><div class="bloco"><p class="suave">As receitas e os gostos de vocês ficam cifrados. Digite o código uma vez: ele passa a valer para os dois.</p><Codigo depois={depois} /><button class="link" onClick={() => { marcarLivroVisto(); depois(); }}>Agora não</button></div></Capa>;
