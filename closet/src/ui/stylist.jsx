import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Btn, Chips, Foto, Icon, Pagina, Topo, Vazio, aviso, useNav } from './kit.jsx';
import { CartaoLook, EscolherPeca } from './look.jsx';
import { useClima } from './clima.js';
import { salvarPerfil } from '../dados.js';
import { iaLigada, looksPelaIA } from '../ia.js';
import { montar, explorar, chave, grupo } from '../nucleo/stylist.js';
import { lerPedido } from '../nucleo/pedido.js';
import { OCASIOES, INTENCOES, OCA } from '../nucleo/vocabulario.js';
import { estacaoSul, iso, ha } from '../nucleo/datas.js';
import { indices, faixa, usoDasPecas, paresIneditos } from '../nucleo/versatilidade.js';
const EXEMPLOS = ['Um look elegante para jantar à noite', 'Confortável para passar o dia no shopping', 'Trabalhar em um dia quente', 'Cinco looks diferentes para a faculdade', 'Algo arrumado para o almoço de domingo, sem exageros'];
const memo = { texto: '', oc: '', it: [], res: null };
export function Stylist({ d, amb, adicionar }) {
  const [t, setT] = useState(memo.texto), [oc, setOc] = useState(memo.oc), [it, setIt] = useState(memo.it), [res, setRes] = useState(memo.res), [pens, setPens] = useState(false), fim = useRef(), { dias } = useClima(d.perfil.cidade), hoje = iso(); Object.assign(memo, { texto: t, oc, it, res });
  const pedir = async (txt = t, ocasiao = oc, intencoes = it, mais = false) => {
    const r = lerPedido(txt, d.pecas), q = { ...r.pedido }; if (ocasiao) q.ocasiao = ocasiao; if (intencoes.length) q.intencoes = [...new Set([...q.intencoes, ...intencoes])]; const n = txt.trim() ? r.n : 3;
    if (!q.ocasiao && !txt.trim() && !intencoes.length) return aviso('Escreva o que precisa ou escolha uma ocasião.'); if (!q.clima && dias?.[hoje]) q.clima = { ...dias[hoje], noite: q.noite, chuva: q.chuva ? 80 : dias[hoje].chuva }; else if (q.clima && q.noite) q.clima.noite = true;
    q.estacao = estacaoSul(hoje); q.semente = txt + (mais ? Date.now() : ''); setPens(true); await new Promise((f) => setTimeout(f, 60));
    let L, faltas = [];
    if (iaLigada()) try { L = await looksPelaIA(d.pecas, txt || [OCA[ocasiao]?.nome, ...intencoes].filter(Boolean).join(', '), { ...q, hoje }, n, amb, mais ? res.looks.map((l) => l.pecas) : []); } catch (e) { aviso(e.message + ' Usei a stylist do aparelho.'); }
    if (!L) { const vistos = new Set(mais ? res?.looks.map((l) => chave(l.pecas)) : []), m = montar(d.pecas, q, amb, Math.min(20, n + vistos.size)); L = m.looks.filter((l) => !vistos.has(chave(l.pecas))).slice(0, n); faltas = m.faltas; if (mais && !L.length) { setPens(false); return aviso('Já mostrei as melhores opções para esse pedido.'); } }
    setRes({ k: Date.now(), looks: L, faltas: [...r.duvidas, ...faltas], entendi: r.entendi, pedido: q, args: [txt, ocasiao, intencoes], semOc: !q.ocasiao && !q.incluir.length }); setPens(false); setTimeout(() => fim.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }), 60);
  };
  if (d.pecas.length < 2) return <div class="aba"><Topo titulo="Stylist" /><Vazio titulo="Preciso conhecer suas roupas" acao={<Btn ic="camera" onClick={adicionar}>Adicionar fotos</Btn>}>Só sugiro o que você tem. Cadastre algumas peças de cima, de baixo e um calçado para começar.</Vazio></div>;
  return <div class="aba"><Topo titulo="O que vamos vestir?" />
    <form class="pedido" onSubmit={(e) => { e.preventDefault(); document.activeElement?.blur(); pedir(); }}><textarea rows="3" aria-label="Seu pedido" placeholder="Quero usar minha calça jeans preta. O que combina com ela?" value={t} onInput={(e) => setT(e.target.value)} /><button type="submit" class="btn" disabled={pens}><Icon n="stylist" s={18} /><span>{pens ? 'Montando…' : 'Montar'}</span></button></form>
    {!res && <div class="exemplos">{EXEMPLOS.map((x) => <button type="button" key={x} onClick={() => { setT(x); pedir(x, '', []); }}>{x}<Icon n="next" s={15} /></button>)}</div>}
    <h3>Ou escolha a ocasião</h3><Chips itens={OCASIOES} valor={oc} set={(v) => { setOc(v); if (v) { setT(''); pedir('', v, it); } }} rotulo="Ocasião" /><Chips itens={INTENCOES} varios valor={it} set={(v) => { setIt(v); if (oc) pedir('', oc, v); }} rotulo="Clima do look" />
    <div ref={fim} class="alvo" />{res && <section class="resultado" key={res.k}><div aria-live="polite">{res.entendi.length > 0 && <p class="nota">Entendi: {res.entendi.join(', ')}.{res.semOc ? ' Sem ocasião definida, pensei no dia a dia.' : ''}</p>}{res.args[0] && !res.entendi.length && <p class="nota">Não identifiquei ocasião nem peça no pedido, então pensei no dia a dia.</p>}{res.faltas.map((f) => <p class="cuidado" key={f}><Icon n="alerta" s={16} />{f}</p>)}</div>
      {res.looks.map((l, i) => <CartaoLook key={chave(l.pecas) + i} d={d} amb={amb} look={l} pedido={res.pedido} grande={res.looks.length === 1} titulo={res.looks.length > 1 ? `Opção ${i + 1}` : ''} />)}{res.looks.length > 0 && <Btn k="linha larga" ocupado={pens} onClick={() => pedir(...res.args, true)}>Ver outras opções</Btn>}</section>}
  </div>;
}
export function Explorar({ d, amb, id }) {
  const [p, setP] = useState(d.by[id]), [esc, setEsc] = useState(!id), [r, setR] = useState(null), nav = useNav();
  useEffect(() => { if (!p) return; setR(null); const h = setTimeout(() => setR(explorar(d.pecas, p.id, amb, 10)), 80); return () => clearTimeout(h); }, [p?.id]);
  return <Pagina titulo="Explore as possibilidades">{p ? <><button type="button" class="protagonista" onClick={() => setEsc(true)}><span class="q"><Foto peca={p} /></span><span><small>Protagonista</small><b>{p.nome}</b><em>Trocar peça</em></span></button>{!r ? <p class="nota">Procurando propostas diferentes…</p> : <>{r.faltas.map((f) => <p class="nota" key={f}>{f}</p>)}{r.looks.map((l, i) => <CartaoLook key={chave(l.pecas)} d={d} amb={amb} look={l} pedido={{ incluir: [p.id], ignorarUso: true }} origem="explorar" titulo={`${i + 1}. ${OCA[l.ocasiao].nome}`} />)}</>}</> : <Vazio titulo="Escolha a protagonista" acao={<Btn onClick={() => setEsc(true)}>Escolher peça</Btn>}>Uma única peça, até dez looks com propostas diferentes.</Vazio>}
    {esc && <EscolherPeca d={d} titulo="Peça protagonista" fechar={() => { setEsc(false); if (!p) nav.voltar(); }} aoEscolher={(x) => { setP(x); setEsc(false); }} />}</Pagina>;
}
export function Redescobrir({ d, amb }) {
  const hoje = iso(), r = useMemo(() => {
    const u = usoDasPecas(d.pecas, d.usos, d.looks, hoje), vistos = new Set([...d.usos, ...d.looks].map((l) => chave(l.pecas))), par = new Map(), out = [], conta = {};
    const alvo = d.pecas.filter((p) => p.disponivel && ['topo', 'base', 'inteiro', 'terceira', 'calcado'].includes(grupo(p))).sort((a, b) => u[a.id].vezes + u[a.id].looks - u[b.id].vezes - u[b.id].looks || (u[a.id].ultimo || '').localeCompare(u[b.id].ultimo || '')).slice(0, 9);
    for (const p of alvo) { const ops = ['diaadia', 'passeio', 'trabalho', 'jantar'].flatMap((o) => montar(d.pecas, { ocasiao: o, incluir: [p.id], esquecidas: true, ineditas: true, estacao: estacaoSul(hoje) }, amb, 2).looks).filter((l) => l.pares > 0.76 && !vistos.has(chave(l.pecas)) && !par.has(chave(l.pecas))).sort((a, b) => b.nota - (conta[b.ocasiao] || 0) * 6 - a.nota + (conta[a.ocasiao] || 0) * 6); const l = ops[0]; if (l) { par.set(chave(l.pecas), 1); conta[l.ocasiao] = (conta[l.ocasiao] || 0) + 1; const x = u[p.id]; out.push([p, x.ultimo ? `Usada pela última vez ${ha(x.ultimo, hoje)}` : 'Ainda não usada', l]); } }
    return { out, pares: paresIneditos(d.pecas, d.usos, d.looks, 10) };
  }, [d.pecas.length]);
  const nav = useNav(); return <Pagina titulo="Redescubra seu closet"><p class="nota">Combinações inéditas, puxadas pelas peças que você menos usa.</p>
    {r.pares.length > 0 && <section><h3>Duplas que você ainda não experimentou</h3><div class="faixa">{r.pares.map((x) => <button type="button" class="dupla-p" key={x.a + x.b} onClick={() => nav.provador({ pecas: [x.a, x.b] })}><span class="q"><Foto peca={d.by[x.a]} /><Foto peca={d.by[x.b]} /></span></button>)}</div></section>}
    {r.out.map(([p, quando, l]) => <div key={p.id}><h3>{p.nome}</h3><p class="nota">{quando}</p><CartaoLook d={d} amb={amb} look={l} origem="redescobrir" pedido={{ incluir: [p.id] }} /></div>)}{!r.out.length && <Vazio titulo="Nada esquecido por aqui">Cadastre mais peças para surgirem combinações novas.</Vazio>}</Pagina>;
}
export function Versatilidade({ d, amb }) {
  const nav = useNav(), hoje = iso(), sig = d.pecas.map((p) => p.id + p.cor + p.categoria + p.estampa + p.formalidade + p.modelagem + p.estilos.join('')).sort().join(), assin = useMemo(() => { let h = 0; for (const c of sig) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }, [sig]), g = d.perfil.indices, [ix, setIx] = useState(g?.assin === assin ? g.valores : null), [pct, setPct] = useState(0), [ord, setOrd] = useState('mais'), u = useMemo(() => usoDasPecas(d.pecas, d.usos, d.looks, hoje), [d.pecas, d.usos, d.looks]);
  useEffect(() => { if (ix || d.pecas.length < 4) return; let v = true; indices(d.pecas, amb, (p) => v && setPct(p)).then((r) => { if (!v) return; setIx(r); salvarPerfil({ indices: { assin, em: hoje, valores: r } }).catch(() => {}); }); return () => { v = false; }; }, [assin]);
  if (d.pecas.length < 4) return <Pagina titulo="Versatilidade do meu closet"><Vazio titulo="Ainda é cedo para comparar">Com pelo menos quatro peças eu consigo dizer quais rendem mais.</Vazio></Pagina>; if (!ix) return <Pagina titulo="Versatilidade do meu closet"><p class="nota">Testando cada peça com o resto do closet…</p><progress max="1" value={pct} /></Pagina>;
  const V = d.pecas.filter((p) => ix[p.id]?.indice != null), n = (p) => ix[p.id].indice, L = { mais: () => [...V].sort((a, b) => n(b) - n(a)), menos: () => [...V].sort((a, b) => n(a) - n(b)), paradas: () => V.filter((p) => !u[p.id].vezes || u[p.id].vezes < 2).sort((a, b) => n(b) - n(a)), semlook: () => V.filter((p) => !u[p.id].looks).sort((a, b) => n(b) - n(a)), usadas: () => V.filter((p) => u[p.id].vezes).sort((a, b) => u[b.id].vezes - u[a.id].vezes), aproveitar: () => V.filter((p) => n(p) >= 58 && u[p.id].vezes < 3).sort((a, b) => n(b) / (1 + u[b.id].vezes) - n(a) / (1 + u[a.id].vezes)) }[ord]();
  const EXP = { mais: 'Combinam bem com mais peças e servem a mais ocasiões.', menos: 'Têm poucos pares no seu closet. Toque para ver looks prontos com elas.', paradas: 'Uma vez ou nenhuma de uso registrado.', semlook: 'Não aparecem em nenhum look salvo.', usadas: 'As que mais saem do cabide.', aproveitar: 'Rendem muito e você usa pouco. São as melhores apostas para esta semana.' };
  const pod = V.filter((p) => grupo(p) !== 'acessorio').sort((a, b) => n(b) - n(a)).slice(0, 3);
  return <Pagina titulo="Versatilidade do meu closet"><div class="podio">{pod.map((p, i) => <button type="button" key={p.id} class={`p${i + 1}`} onClick={() => nav.ir('peca', { id: p.id })}><span class="q"><Foto peca={p} /></span><b>{n(p)}</b><small>{p.nome}</small></button>)}</div>
    <Chips itens={[['mais', 'Mais versáteis'], ['aproveitar', 'Aproveite mais'], ['menos', 'Difíceis de combinar'], ['usadas', 'Mais usadas'], ['paradas', 'Pouco usadas'], ['semlook', 'Sem look salvo']]} valor={ord} set={(v) => v && setOrd(v)} varios={false} rotulo="Classificar" /><p class="nota">{EXP[ord]}</p>
    <ol class="rank">{L.map((p) => <li key={p.id}><button type="button" onClick={() => nav.ir('explorar', { id: p.id })}><span class="q"><Foto peca={p} /></span><span class="tx"><b>{p.nome}</b><span class="barra-v" aria-hidden="true"><i style={{ width: n(p) + '%' }} /></span><small>{faixa(n(p))}: {ix[p.id].bons} {ix[p.id].bons === 1 ? 'par bom' : 'pares bons'}, {ix[p.id].ocasioes.length} {ix[p.id].ocasioes.length === 1 ? 'ocasião' : 'ocasiões'}{u[p.id].vezes ? `, ${u[p.id].vezes}× usada` : ''}</small></span><strong>{n(p)}</strong></button></li>)}</ol>{!L.length && <p>Nenhuma peça nesta lista.</p>}
    <p class="dica">O índice olha só o seu closet: quantas peças formam par de verdade com ela, em quantas ocasiões ela rende um bom look e a qualidade dos melhores.</p></Pagina>;
}
