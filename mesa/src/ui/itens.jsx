// Entrada rápida: a frase vira cartões para conferir, e só depois de "Guardar" vai para o estoque ou para a lista.
import { useMemo, useState } from 'preact/hooks';
import { adicionar, itemPara, listar, recado, useCasa } from '../casa.js';
import { CATEGORIAS, LOCAIS, PRODUTOS, QUAL, UNIDADES } from '../nucleo/catalogo.js';
import { chaveDe, interpretar, limpo, reconhecer } from '../nucleo/texto.js';
import { medida, numeroBr } from '../nucleo/unidades.js';
import { temEmCasa } from '../nucleo/cozinha.js';
import { Chip, Folha, Icone } from './pecas.jsx';
export { chaveDe };
export const lerNumero = (t) => { const s = String(t).trim().replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'); if (!s) return null; const n = Number(s); return Number.isFinite(n) && n >= 0 ? n : undefined; };
export const Opcoes = ({ l }) => l.map((x) => (Array.isArray(x) ? <option value={x[0]}>{x[1]}</option> : <option>{x}</option>));

/** Nome que não diz qual é ("queijo", "vinho"): pergunta. Fora do catálogo: avisa. */
export function Qual({ nome, vago, escolher, deixar }) {
  const k = reconhecer(nome), p = QUAL[k]; if (!nome.trim() || vago) return null; if (!k) return <p class="peq suave">Não conheço este alimento. Ele só vale para receitas que usem este mesmo nome.</p>; if (!p) return null;
  return <div role="group" aria-label={p[0]}><p class="peq" style="margin-bottom:8px"><b>{p[0]}</b> São alimentos diferentes, e a receita precisa saber.</p><div class="chips quebra" style="margin:0;padding:0">{p[1].map((o) => <button type="button" class="chip" onClick={() => escolher(PRODUTOS[o].nome)}>{PRODUTOS[o].nome}</button>)}{deixar && <button type="button" class="chip" onClick={deixar}>Não sei</button>}</div></div>;
}
const falta = (c) => !c.vago && !!QUAL[reconhecer(c.nome)];
export function Conferir({ x, muda, tira, lista }) {
  const [mais, setMais] = useState(false); const q = lerNumero(x.q);
  return <div class="carta pilha" style="gap:10px"><div class="linha"><input aria-label="Nome" value={x.nome} onInput={(ev) => muda({ nome: ev.target.value })} style="font-weight:600" /><button class="redondo" aria-label={`Tirar ${x.nome}`} onClick={tira}><Icone n="x" t={18} /></button></div>
    <Qual nome={x.nome} vago={x.vago} escolher={(nome) => muda({ nome })} deixar={() => muda({ vago: true })} />
    <div class="linha"><input class="cresce" aria-label={`Quantidade de ${x.nome}`} inputMode="decimal" placeholder="Sem quantidade" value={x.q} onInput={(ev) => muda({ q: ev.target.value })} aria-invalid={q === undefined || q === 0} /><select class="cresce" aria-label="Unidade" value={x.unidade} onChange={(ev) => muda({ unidade: ev.target.value })}><Opcoes l={UNIDADES} /></select></div>
    {!lista && (mais ? <div class="pilha" style="gap:10px"><div class="linha"><label class="campo cresce">Categoria<select value={x.categoria} onChange={(ev) => muda({ categoria: ev.target.value })}><Opcoes l={CATEGORIAS} /></select></label><label class="campo cresce">Onde fica<select value={x.local} onChange={(ev) => muda({ local: ev.target.value })}><Opcoes l={LOCAIS} /></select></label></div><label class="campo">Validade (opcional)<input type="date" value={x.validade} onInput={(ev) => muda({ validade: ev.target.value })} /></label></div>
      : <div class="linha entre"><span class="peq suave">{Object.fromEntries(LOCAIS)[x.local]}{x.soma ? ` · soma com o que já tem (${x.soma})` : ''}</span><button class="link" onClick={() => setMais(true)}>Validade e local</button></div>)}
    {(q === undefined || q === 0) && <p class="erro-txt">Confira a quantidade, ou deixe em branco.</p>}</div>;
}
let n = 0; const cartao = (x) => ({ id: ++n, validade: '', compra_id: undefined, ...x, q: x.quantidade === null || x.quantidade === undefined ? '' : numeroBr(x.quantidade).replace(/\./g, '') });
const enviar = (x, itens) => { const base = { nome: x.nome.trim(), chave: chaveDe(x.nome), quantidade: lerNumero(x.q), unidade: x.unidade, categoria: x.categoria, local: x.local, validade: x.validade || null }; return { ...base, compra_id: x.compra_id, item_id: itemPara(base, itens)?.id }; };

/** destino: 'estoque' ou 'lista'. Com `prontos`, abre direto na conferência (comprados → estoque). */
export function Adicionar({ destino = 'estoque', prontos, fechar }) {
  const s = useCasa(), lista = destino === 'lista'; const [texto, setTexto] = useState(''), [cs, setCs] = useState(() => (prontos ?? []).map(cartao)), [salvando, setSalvando] = useState(false);
  const [jaTinha, setJaTinha] = useState(!prontos && s.movimentos.length === 0);
  const lidos = useMemo(() => interpretar(texto), [texto]);
  const juntar = () => { if (!lidos.length) return; if (/^\s*(eu\s+)?(comprei|compramos|trouxe)/i.test(texto)) setJaTinha(false); setCs([...cs, ...lidos.map(cartao)]); setTexto(''); };
  // Sugestões: primeiro o que a casa já usou, depois o catálogo. Só preenchem o nome; nada entra sem conferir.
  const pedaco = limpo(texto.split(/[,;\n]| e /).pop() ?? '').replace(/^[\d.,]+\s*(kg|g|ml|l|un|pacotes?|caixas?|latas?|potes?|garrafas?)?\s*(de )?/, '');
  const sugestoes = useMemo(() => { const usados = new Set(cs.map((c) => chaveDe(c.nome)));
    const nossos = [...new Map(s.movimentos.map((m) => [m.chave, m.nome])).values()], cat = Object.values(PRODUTOS).filter((p) => !QUAL[p.k]).map((p) => p.nome); const l = pedaco.length >= 2 ? [...nossos, ...cat].filter((x) => limpo(x).split(' ').some((w, i, a) => a.slice(i).join(' ').startsWith(pedaco)) && limpo(x) !== pedaco) : texto ? [] : nossos;
    return [...new Set(l)].filter((x) => !usados.has(chaveDe(x))).slice(0, 8); }, [pedaco, cs, s.movimentos, texto]);
  const escolher = (nome) => { const p = PRODUTOS[reconhecer(nome)], resto = texto.slice(0, texto.length - (texto.split(/[,;\n]| e /).pop() ?? '').length); const q = /^\s*[\d.,]+\s*(kg|g|ml|l|un|pacotes?|caixas?|latas?|potes?|garrafas?)?(?=\s)/i.exec(texto.slice(resto.length))?.[0] ?? ''; const novos = interpretar(`${resto}${q} ${nome}`); setCs([...cs, ...(novos.length ? novos : [{ nome, quantidade: null, unidade: p?.unidade ?? 'un', categoria: p?.categoria ?? 'outros', local: p?.local ?? 'despensa' }]).map(cartao)]); setTexto(''); };
  const invalido = cs.some((c) => !c.nome.trim() || falta(c) || lerNumero(c.q) === undefined || lerNumero(c.q) === 0);
  const guardar = async () => { setSalvando(true); const l = cs.map((c) => enviar(c, s.itens)); const r = lista ? await listar(l.map((x) => ({ ...x, origem: 'manual' }))) : await adicionar(l, jaTinha ? 'inicial' : 'compra'); setSalvando(false); if (r !== false) { fechar(); recado(lista ? (l.length === 1 ? `${l[0].nome} está na lista.` : `${l.length} itens na lista.`) : l.length === 1 ? `${l[0].nome} está no estoque.` : `${l.length} itens no estoque.`); } };
  return <Folha titulo={prontos ? 'Guardar as compras' : lista ? 'Pôr na lista' : 'Adicionar ao estoque'} fechar={fechar}><div class="pilha">
    {!prontos && <><textarea rows={2} aria-label="O que entrou" placeholder={lista ? 'Ex.: 2 litros de leite, café e 1 kg de tomate' : 'Ex.: comprei 2 kg de peito de frango, 1 pacote de arroz e 12 ovos'} value={texto} onInput={(ev) => setTexto(ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); juntar(); } }} />
      {sugestoes.length > 0 && <div class="chips">{sugestoes.map((x) => <button class="chip" onClick={() => escolher(x)}>{x}</button>)}</div>}
      <button class={`btn larga ${cs.length ? '' : 'forte'}`} disabled={!lidos.length} onClick={juntar}>{lidos.length ? `Conferir ${lidos.length} ${lidos.length === 1 ? 'item' : 'itens'}` : 'Escreva ou dite os itens'}</button></>}
    {cs.length > 0 && <p class="suave peq">Confira antes de guardar. Nada foi salvo ainda.</p>}
    {cs.map((c) => { const alvo = !lista && itemPara({ chave: chaveDe(c.nome), unidade: c.unidade }, s.itens); return <Conferir key={c.id} lista={lista} x={{ ...c, soma: alvo && temEmCasa(alvo) && alvo.quantidade !== null && (alvo.unidade === c.unidade || /^(kg|g)$/.test(alvo.unidade + '') && /^(kg|g)$/.test(c.unidade)) ? medida(Number(alvo.quantidade), alvo.unidade) : '' }} muda={(k) => setCs(cs.map((y) => { if (y.id !== c.id) return y; const p = k.nome !== undefined ? PRODUTOS[reconhecer(k.nome)] : null; return { ...y, ...(k.nome !== undefined ? { vago: false } : {}), ...k, ...(p ? { categoria: p.categoria, local: p.local } : {}) }; }))} tira={() => setCs(cs.filter((y) => y.id !== c.id))} />; })}
    {cs.length > 0 && !lista && !prontos && <div class="chips quebra" style="margin:0;padding:0"><Chip on={!jaTinha} f={() => setJaTinha(false)}>Acabamos de comprar</Chip><Chip on={jaTinha} f={() => setJaTinha(true)}>Já tínhamos em casa</Chip></div>}
    {cs.length > 0 && <button class="btn forte larga" disabled={invalido || salvando || !s.online} onClick={guardar}>{salvando ? 'Guardando…' : lista ? 'Pôr na lista' : `Guardar ${cs.length} ${cs.length === 1 ? 'item' : 'itens'}`}</button>}
  </div></Folha>;
}
/** Primeira arrumação: a despensa base do livro, com tudo desmarcado. */
const BASE = [['Grãos, massas e farinhas', 'arroz arroz_arboreo feijao feijao_preto espaguete penne farinha_trigo panko amido farinha_mandioca tapioca rap10 pao_forma pao_sirio'], ['Latas, molhos e óleos', 'atum milho ervilha tomate_pelado feijao_branco grao_bico extrato_tomate molho_tomate tomate_seco azeite oleo vinagre shoyu mostarda ketchup maionese molho_ingles caldo_galinha caldo_legumes'], ['Doces e fermento', 'mel acucar acucar_mascavo fermento chocolate_po cafe'], ['Temperos', 'sal sal_grosso pimenta paprica paprica_defumada cominho oregano louro alho_po pimenta_calabresa noz_moscada alecrim chimichurri'], ['Geladeira', 'ovo manteiga leite creme_leite cream_cheese requeijao mucarela parmesao queijo_prato presunto iogurte bacon linguica limao limao_siciliano cebolinha salsinha manjericao'], ['Hortifrúti', 'batata batata_doce cebola cebola_roxa alho tomate cenoura beterraba brocolis alface pepino pimentao_vermelho pimentao_verde abacate banana'], ['Carnes e peixes', 'frango_peito sobrecoxa contrafile alcatra acem carne_moida tilapia merluza salmao camarao']].map(([t, l]) => [t, l.split(' ')]);
export function DespensaBase({ fechar }) {
  const s = useCasa(), tem = new Set(s.itens.filter(temEmCasa).map((i) => i.chave)); const [sel, setSel] = useState(new Set()), [salvando, setSalvando] = useState(false);
  const alterna = (k) => { const x = new Set(sel); if (!x.delete(k)) x.add(k); setSel(x); };
  const guardar = async () => { setSalvando(true); const r = await adicionar([...sel].map((k) => { const p = PRODUTOS[k], b = { nome: p.nome, chave: k, quantidade: null, unidade: p.unidade, categoria: p.categoria, local: p.local }; return { ...b, item_id: itemPara(b, s.itens)?.id }; }), 'inicial'); setSalvando(false); if (r !== false) { fechar(); recado(`${sel.size} itens no estoque. As quantidades vocês preenchem quando quiserem.`); } };
  return <Folha titulo="O que já tem em casa?" fechar={fechar}><p class="suave">Toque só no que existe de verdade. Entra como “tem”, sem quantidade.</p>
    {BASE.map(([t, l]) => <div style="margin-top:18px"><h3 style="margin-bottom:8px">{t}</h3><div class="chips quebra" style="margin:0;padding:0">{l.map((k) => (tem.has(k) ? <span class="chip linha" style="opacity:.55;gap:5px"><Icone n="ok" t={15} />{PRODUTOS[k].nome}</span> : <Chip on={sel.has(k)} f={() => alterna(k)}>{PRODUTOS[k].nome}</Chip>))}</div></div>)}
    <button class="btn forte larga" style="margin-top:22px;position:sticky;bottom:0" disabled={!sel.size || salvando || !s.online} onClick={guardar}>{sel.size ? `Guardar ${sel.size} ${sel.size === 1 ? 'item' : 'itens'}` : 'Escolha o que vocês têm'}</button></Folha>;
}
