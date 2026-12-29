import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import '@fontsource-variable/bodoni-moda';
import '@fontsource-variable/hanken-grotesk';
import './styles.css';
import { abrirConexao, carregar, modo, useAmb, useDados } from './dados.js';
import { retomar } from './fila.js';
import { Camadas, Folha, Icon, Nav } from './ui/kit.jsx';
import { Inicio } from './ui/inicio.jsx';
import { Closet, Peca } from './ui/closet.jsx';
import { Cadastro, Escolher, Pilula } from './ui/cadastro.jsx';
import { Explorar, Redescobrir, Stylist, Versatilidade } from './ui/stylist.jsx';
import { Montar, abrirNoProvador } from './ui/montar.jsx';
import { Look, Looks } from './ui/looks.jsx';
import { EditarViagem, Viagem } from './ui/viagens.jsx';
import { Melhorar } from './ui/melhorar.jsx';
import { retomarMelhorias } from './melhorias.js';
import { Ajustes } from './ui/ajustes.jsx';
import { Comecar, Entrar, SemEspaco, SemRede, SemTabelas } from './ui/entrada.jsx';

const ABAS = [['inicio', 'Início'], ['closet', 'Meu closet'], ['stylist', 'Stylist IA'], ['montar', 'Montar look'], ['looks', 'Meus looks']];
const PAG = { peca: Peca, cadastro: Cadastro, melhorar: Melhorar, explorar: Explorar, redescobrir: Redescobrir, versatilidade: Versatilidade, look: Look, viagem: Viagem, 'viagem-editar': EditarViagem, ajustes: Ajustes };
let seq = 0;
function App({ d0 }) {
  const d = useMemo(() => ({ ...d0, by: Object.fromEntries(d0.pecas.map((p) => [p.id, p])) }), [d0]), amb = useAmb(d);
  const [aba, setAba] = useState('inicio'), [pa, setPa] = useState({ parte: 'looks' }), [pilha, setPilha] = useState([]), [add, setAdd] = useState(false), refs = { g: useRef(), c: useRef() }, pos = useRef({}), at = useRef(); at.current = { aba, pilha };
  const nav = useMemo(() => {
    const irAba = (k, props) => { const { aba: a, pilha: p } = at.current; if (p.length) { setPilha([]); history.go(-p.length); } if (a !== k) { pos.current[a] = scrollY; setAba(k); } else if (!p.length) scrollTo({ top: 0, behavior: 'smooth' }); setPa(props || { parte: 'looks' }); };
    return { ir: (pag, props = {}) => { const p = at.current.pilha, topo = p.at(-1); if (topo?.pag === pag && JSON.stringify(topo.props) === JSON.stringify(props)) return; history.pushState({ n: p.length + 1 }, ''); setPilha([...p, { k: ++seq, pag, props }]); }, voltar: () => at.current.pilha.length && history.back(), trocarPara: (pag, props) => setPilha((p) => [...p.slice(0, -1), { k: ++seq, pag, props }]), aba: irAba, provador: (o) => { abrirNoProvador(o); irAba('montar'); } };
  }, []);
  useEffect(() => { if (history.state?.n) history.replaceState({ n: 0 }, ''); const f = (e) => setPilha((p) => p.slice(0, e.state?.n || 0)); addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  useEffect(() => { scrollTo(0, pos.current[aba] || 0); }, [aba]);
  useEffect(() => { retomar().then(retomarMelhorias); let t = Date.now(); const f = () => { if (document.visibilityState === 'visible' && Date.now() - t > 60000) { t = Date.now(); carregar(); } }; document.addEventListener('visibilitychange', f); addEventListener('online', carregar); return () => { document.removeEventListener('visibilitychange', f); removeEventListener('online', carregar); }; }, []);
  const p = { d, amb, adicionar: () => setAdd(true) };
  return <Nav.Provider value={nav}><Escolher refs={refs} />
    <main class="telas" inert={pilha.length > 0}>{d.offline && <p class="fora-ar" role="status">Sem internet. Você pode consultar, mas não salvar.</p>}{aba === 'inicio' ? <Inicio {...p} /> : aba === 'closet' ? <Closet {...p} /> : aba === 'stylist' ? <Stylist {...p} /> : aba === 'montar' ? <Montar {...p} /> : <Looks {...p} parte={pa.parte || 'looks'} data={pa.data} irParte={(parte) => setPa({ parte })} />}</main>
    {pilha.map((x, i) => { const P = PAG[x.pag]; return i >= pilha.length - 4 && <div key={x.k} class="camada" inert={i < pilha.length - 1}><P {...p} {...x.props} /></div>; })}
    {!['cadastro', 'melhorar'].includes(pilha.at(-1)?.pag) && <Pilula />}
    <nav class="abas" aria-label="Principal" inert={pilha.length > 0}>{ABAS.map(([k, t]) => <button type="button" key={k} aria-current={aba === k ? 'page' : undefined} onClick={() => nav.aba(k)}><Icon n={k} /><span>{t}</span></button>)}</nav>
    {add && <Folha titulo="Adicionar peças" fechar={() => setAdd(false)}><p>Uma peça por foto, bem esticada ou no cabide, com luz do dia. Se for possível, use um fundo de cor diferente da roupa.</p><div class="menu"><button type="button" onClick={() => { setAdd(false); refs.g.current.click(); }}><Icon n="grade" />Escolher fotos, várias de uma vez</button><button type="button" onClick={() => { setAdd(false); refs.c.current.click(); }}><Icon n="camera" />Fotografar agora</button></div></Folha>}
  </Nav.Provider>;
}
function Raiz() {
  const d = useDados(), [, re] = useState(0); let t; if (!modo()) t = <Comecar pronto={() => re((x) => x + 1)} />; else if (d.sessao === undefined) t = <div class="abrindo"><p class="marca">Alinho</p></div>; else if (!d.sessao) t = <Entrar trocar={() => re((x) => x + 1)} />; else if (d.erroBanco === 'aparelho') t = <SemEspaco texto={d.erroTexto} />; else if (d.erroBanco) t = <SemTabelas />; else if (!d.pronto) t = d.offline ? <SemRede /> : <div class="abrindo"><p class="marca">Alinho</p></div>; else t = <App d0={d} />;
  return <>{t}<Camadas /></>;
}
if (modo()) abrirConexao();
render(<Raiz />, document.getElementById('app'));
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js');
