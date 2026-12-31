import { useState } from 'preact/hooks';
import { acabou, definir, editarItem, listar, mudar, quem, recado, tirarItem, useCasa } from '../casa.js';
import { CATEGORIAS, LOCAIS, PRODUTOS, QUAL, UNIDADES } from '../nucleo/catalogo.js';
import { limpo } from '../nucleo/texto.js';
import { medida, passo } from '../nucleo/unidades.js';
import { entre, haQuanto, isoLocal, quandoVence } from '../nucleo/datas.js';
import { Adicionar, chaveDe, DespensaBase, lerNumero, Opcoes, Qual } from './itens.jsx';
import { Chip, Folha, Icone, Vazio } from './pecas.jsx';
const VERBO = { compra: 'guardou', inicial: 'registrou', consumo: 'usou', correcao: 'somou', receita: 'usou na receita', acabou: 'marcou que acabou', ajuste: 'ajustou', removido: 'tirou do estoque' };
export const frase = (s, m, comNome) => `${quem(s, m.por)} ${VERBO[m.motivo]}${m.delta && !['acabou', 'removido', 'ajuste'].includes(m.motivo) ? ` ${medida(Math.abs(Number(m.delta)), m.unidade)}` : ''}${comNome ? ` · ${m.nome}` : ''}${m.desfeito_em ? ' (desfeito)' : ''}, ${haQuanto(entre(isoLocal(new Date(m.quando)), isoLocal()))}`.replace(/^./, (c) => c.toUpperCase());
export function Item({ i, abrir }) {
  const q = i.quantidade === null ? null : Number(i.quantidade), p = passo(i.unidade, q), d = i.validade ? entre(isoLocal(), i.validade) : null; const { online } = useCasa();
  return <div class="item"><button class="corpo" onClick={() => abrir(i)}><b>{i.nome}</b>{QUAL[i.chave] && <span class="peq suave">{QUAL[i.chave][0]} Toque para dizer</span>}{d !== null && <span class="peq" style={d <= 3 ? 'color:var(--tijolo)' : 'color:var(--suave)'}>{quandoVence(i.validade, isoLocal()).replace(/^./, (c) => c.toUpperCase())}</span>}</button>
    {q !== null ? <><button class="pm" disabled={!online} aria-label={`Menos ${i.nome}`} onClick={() => mudar(i, -p)}><span><Icone n="menos" t={17} /></span></button><span class="qtd">{medida(q, i.unidade)}</span><button class="pm" disabled={!online} aria-label={`Mais ${i.nome}`} onClick={() => mudar(i, p)}><span><Icone n="mais" t={17} /></span></button></> : <span class="selo">Tem</span>}
    <button class="fim" disabled={!online} aria-label={`${i.nome} acabou`} onClick={() => acabou(i)}>Acabou!</button></div>;
}
export function Estoque() {
  const s = useCasa(); const [cat, setCat] = useState('todos'), [busca, setBusca] = useState(''), [folha, setFolha] = useState(null); const b = limpo(busca);
  const vale = (i) => (cat === 'todos' || i.categoria === cat || i.local === cat) && (!b || limpo(`${i.nome} ${i.obs}`).includes(b)), vivos = s.itens.filter((i) => !i.acabou_em), l = vivos.filter(vale), fim = s.itens.filter((i) => i.acabou_em && vale(i));
  const grupos = cat === 'todos' ? CATEGORIAS.map(([k, n]) => [n, l.filter((i) => i.categoria === k)]).filter(([, x]) => x.length) : [[null, l]]; const item = folha?.item && s.itens.find((i) => i.id === folha.item);
  return <main class="tela"><h1>Estoque</h1><p class="ital suave" style="margin:4px 0 16px">{vivos.length ? `${vivos.length} ${vivos.length === 1 ? 'item' : 'itens'} em casa` : 'O que tem em casa, de verdade'}</p>
    {s.itens.length > 0 && <><input type="search" aria-label="Buscar no estoque" placeholder="Buscar" value={busca} onInput={(ev) => setBusca(ev.target.value)} style="margin-bottom:12px" /><div class="chips"><Chip on={cat === 'todos'} f={() => setCat('todos')}>Todos</Chip>{CATEGORIAS.map(([k, n]) => <Chip on={cat === k} f={() => setCat(k)}>{n}</Chip>)}</div></>}
    {s.itens.length === 0 ? <Vazio icone="estoque" titulo="Ainda está vazio"><p>Comecem marcando o que já existe em casa. Leva uns dois minutos.</p><button class="btn forte" onClick={() => setFolha({ base: true })}>Marcar o que já temos</button></Vazio>
      : l.length === 0 && <Vazio icone="busca" titulo={b ? `Nada com “${busca}”` : 'Nada por aqui'} />}
    {grupos.map(([n, x]) => x.length > 0 && <section style="margin-top:20px">{n && <h3 style="margin:0 0 8px 4px">{n}</h3>}<div class="itens">{x.map((i) => <Item key={i.id} i={i} abrir={() => setFolha({ item: i.id })} />)}</div></section>)}
    {fim.length > 0 && <section style="margin-top:26px"><h3 style="margin:0 0 8px 4px" class="suave">Acabaram</h3><div class="itens">{fim.map((i) => { const na = s.compras.some((c) => c.chave === i.chave && !c.comprado_em); return <div class="item" key={i.id}><button class="corpo" onClick={() => setFolha({ item: i.id })}><b class="suave">{i.nome}</b></button>{na ? <span class="peq suave" style="padding-right:10px">Na lista</span> : <button class="link" style="margin:0 6px 0 0" onClick={async () => { if (await listar([{ nome: i.nome, chave: i.chave, quantidade: null, unidade: i.unidade, categoria: i.categoria, origem: 'acabou', origem_texto: 'Acabou' }])) recado(`${i.nome} está na lista.`); }}>Pôr na lista</button>}</div>; })}</div></section>}
    {s.itens.length > 0 && <div class="linha entre" style="margin-top:22px"><button class="link" onClick={() => setFolha({ base: true })}>Marcar vários de uma vez</button><button class="link" onClick={() => setFolha({ hist: true })}>Últimas mudanças</button></div>}
    <button class="btn forte mais" onClick={() => setFolha({ novo: true })}><Icone n="mais" t={20} />Adicionar</button>
    {folha?.novo && <Adicionar fechar={() => setFolha(null)} />}{folha?.base && <DespensaBase fechar={() => setFolha(null)} />}{item && <Editar key={item.id} i={item} fechar={() => setFolha(null)} />}
    {folha?.hist && <Folha titulo="Últimas mudanças" fechar={() => setFolha(null)}><ul class="ing">{s.movimentos.slice(0, 60).map((m) => <li>{frase(s, m, true)}</li>)}</ul>{!s.movimentos.length && <p class="suave">Nenhuma mudança ainda.</p>}</Folha>}
  </main>;
}
function Editar({ i, fechar }) {
  const s = useCasa(); const [x, setX] = useState({ nome: i.nome, q: i.quantidade === null ? '' : String(Number(i.quantidade)).replace('.', ','), unidade: i.unidade, categoria: i.categoria, local: i.local, validade: i.validade ?? '', obs: i.obs }), [apagar, setApagar] = useState(false), [salvando, setSalvando] = useState(false);
  const c = (k) => ({ value: x[k], onInput: (ev) => setX({ ...x, [k]: ev.target.value }) }), q = lerNumero(x.q), era = i.quantidade === null ? null : Number(i.quantidade), hist = s.movimentos.filter((m) => m.item_id === i.id).slice(0, 5);
  const salvar = async () => { setSalvando(true); let r = await editarItem(i, { nome: x.nome.trim(), chave: chaveDe(x.nome), categoria: x.categoria, local: x.local, validade: x.validade || null, obs: x.obs }); if (r !== false && (q !== era || x.unidade !== i.unidade)) r = await definir(i, q, x.unidade); setSalvando(false); if (r !== false) { fechar(); recado('Salvo.'); } };
  return <Folha titulo={i.nome} fechar={fechar}><div class="pilha"><label class="campo">Nome<input {...c('nome')} maxLength={80} /></label><Qual nome={x.nome} escolher={(nome) => setX({ ...x, nome, categoria: PRODUTOS[chaveDe(nome)].categoria })} />
    <div class="linha"><label class="campo cresce">Quantidade<input inputMode="decimal" placeholder="Sem quantidade" {...c('q')} /></label><label class="campo cresce">Unidade<select {...c('unidade')}><Opcoes l={UNIDADES} /></select></label></div>
    <div class="linha"><label class="campo cresce">Categoria<select {...c('categoria')}><Opcoes l={CATEGORIAS} /></select></label><label class="campo cresce">Onde fica<select {...c('local')}><Opcoes l={LOCAIS} /></select></label></div>
    <label class="campo">Validade (opcional)<input type="date" {...c('validade')} /></label><label class="campo">Observações (opcional)<input {...c('obs')} maxLength={300} placeholder="Ex.: pote de cima, já temperado" /></label>
    {q === undefined && <p class="erro-txt">Confira a quantidade.</p>}<button class="btn forte larga" disabled={!x.nome.trim() || q === undefined || salvando || !s.online} onClick={salvar}>Salvar</button>
    <div class="linha">{!i.acabou_em && <button class="btn cresce" disabled={!s.online} onClick={async () => { fechar(); await acabou(i); }}>Acabou!</button>}<button class="btn perigo cresce" disabled={!s.online} onClick={async () => { if (!apagar) return setApagar(true); if (await tirarItem(i) !== false) { fechar(); recado(`${i.nome} saiu do estoque.`); } return undefined; }}>{apagar ? 'Toque de novo para apagar' : 'Apagar item'}</button></div>
    {hist.length > 0 && <div><h3>Quem mexeu</h3><ul class="ing peq">{hist.map((m) => <li>{frase(s, m)}</li>)}</ul></div>}</div></Folha>;
}
