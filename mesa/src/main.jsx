import { render } from 'preact';
import { useState } from 'preact/hooks';
import './styles.css';
import { comecar, livroVisto, useCasa } from './casa.js';
import { bancoDoTexto, guardarBanco, lerBanco } from './banco.js';
import { Icone, Recado } from './ui/pecas.jsx';
import { Inicio } from './ui/inicio.jsx';
import { Estoque } from './ui/estoque.jsx';
import { Lista } from './ui/lista.jsx';
import { Receitas, VerReceita } from './ui/receitas.jsx';
import { Conta } from './ui/conta.jsx';
import { Abrindo, Conectar, Entrar, Falhou, PrimeiroCodigo, SemCasa } from './ui/porta.jsx';
const ABAS = [['inicio', 'Início', 'casa'], ['estoque', 'Estoque', 'estoque'], ['receitas', 'Receitas', 'receitas'], ['lista', 'Compras', 'lista']];
function App() {
  const s = useCasa(); const [aba, setAba] = useState('inicio'), [receita, setReceita] = useState(null), [conta, setConta] = useState(false), [, repinta] = useState(0); const T = { abrindo: Abrindo, conectar: Conectar, entrar: Entrar, semcasa: SemCasa, erro: Falhou }[s.fase]; const pend = s.compras.filter((c) => !c.comprado_em).length;
  if (T) return <><T /><Recado /></>; if (s.livroFalta && !s.config?.livro && s.online && !livroVisto()) return <><PrimeiroCodigo depois={() => repinta((n) => n + 1)} /><Recado /></>;
  const abrirConta = () => setConta(true), ir = (a) => { setAba(a); scrollTo(0, 0); };
  return <>{!s.online && <div class="aviso" role="status" style="margin:0;border-radius:0;text-align:center;padding-top:calc(env(safe-area-inset-top) + 10px)">Sem conexão. Vocês estão vendo a última cópia.</div>}
    {aba === 'inicio' && <Inicio abrir={setReceita} abrirConta={abrirConta} ir={ir} />}{aba === 'estoque' && <Estoque />}{aba === 'receitas' && <Receitas abrir={setReceita} abrirConta={abrirConta} />}{aba === 'lista' && <Lista />}
    <nav class="abas" aria-label="Principal">{ABAS.map(([k, n, i]) => <button aria-current={aba === k ? 'page' : undefined} onClick={() => ir(k)}><Icone n={i} />{n}{k === 'lista' && pend > 0 && <i aria-label={`${pend} pendentes`}>{pend}</i>}</button>)}</nav>
    {conta && <Conta fechar={() => setConta(false)} />}{receita && <VerReceita key={receita} id={receita} fechar={() => setReceita(null)} />}<Recado /></>;
}
// No Safari o endereço com o convite continua na barra, para o ícone da Tela de Início já nascer conectado.
const convite = bancoDoTexto(location.hash); if (convite && !lerBanco()) guardarBanco(convite);
if (convite && (navigator.standalone || matchMedia('(display-mode: standalone)').matches)) history.replaceState(null, '', location.pathname);
render(<App />, document.getElementById('app')); comecar(lerBanco());
if ('serviceWorker' in navigator && import.meta.env.PROD) { navigator.serviceWorker.register('./sw.js').then((r) => document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && r.update().catch(() => {}))).catch(() => {}); }
