// Cartão de look: a mesma peça de interface em todas as sugestões. Troca, reação, salvar, usar e editar.
import { useMemo, useState } from 'preact/hooks';
import { Btn, Folha, Foto, Ib, Icon, Painel, aviso, tentar, useNav } from './kit.jsx';
import { reagir, salvarLook, usarLook } from '../dados.js';
import { trocar, nomeEstilo, chave } from '../nucleo/stylist.js';
import { CAT, OCA } from '../nucleo/vocabulario.js';

export function Trocar({ d, amb, look, peca, pedido, fechar, aoTrocar, aoTirar }) {
  const by = d.by, op = useMemo(() => trocar(d.pecas, look.pecas, peca.id, { ...pedido, ocasiao: look.ocasiao || pedido?.ocasiao, bonus: undefined }, amb, [], 12), [peca.id]);
  return <Folha titulo={`Trocar ${peca.nome.toLowerCase()}`} fechar={fechar} pe={aoTirar && <Btn k="linha" onClick={() => { aoTirar(peca.id); fechar(); }}>Tirar do look</Btn>}>
    {op.length ? <><p class="nota">Da que mais combina para a que menos combina com o resto do look.</p><div class="grade3">{op.map((l) => <button type="button" class="mini" key={l.entrou} onClick={() => { aoTrocar(l, peca.id); fechar(); }}><span class="q"><Foto peca={by[l.entrou]} /></span><small>{by[l.entrou].nome}</small></button>)}</div></> : <p>Não há outra peça desse tipo no seu closet.</p>}
  </Folha>;
}
export const Etiquetas = ({ look }) => <p class="etq">{[OCA[look.ocasiao]?.nome, look.estilo && nomeEstilo(look.estilo)].filter(Boolean).join(' · ')}</p>;
export function CartaoLook({ d, amb, look: L0, pedido = {}, origem = 'stylist', aoMudar, aoRecusar, titulo, grande, extra }) {
  const nav = useNav(), [loc, setLoc] = useState(null), L = loc && loc.de === L0 ? loc.look : L0, [tr, setTr] = useState(null), [salvo, setSalvo] = useState(''), [saiu, setSaiu] = useState(false), set = (n) => { setLoc({ de: L0, look: n }); aoMudar?.(n); };
  const k = chave(L.pecas), ja = salvo === k || d.looks.some((l) => chave(l.pecas) === k); if (saiu) return null;
  return <article class={`look ${grande ? 'grande' : ''}`}>
    {titulo && <h3>{titulo}</h3>}<Painel ids={L.pecas} by={d.by} composicao={L.composicao} cls={grande ? 'g' : ''} aoTocar={(p) => setTr(p)} />
    <Etiquetas look={L} />{L.justificativa && <p class="porque">{L.justificativa}</p>}{L.aviso && <p class="cuidado"><Icon n="alerta" s={16} />{L.aviso}</p>}
    <ul class="lista-pecas">{L.pecas.map((i) => d.by[i] && <li key={i}><button type="button" onClick={() => setTr(d.by[i])}>{d.by[i].nome}<Icon n="trocar" s={15} /></button></li>)}</ul>
    {extra || <div class="acoes"><Btn k={ja ? 'linha' : ''} disabled={ja} onClick={() => tentar(async () => { await salvarLook({ ...L, composicao: [] }, origem); setSalvo(k); aviso('Look salvo em Meus looks'); })}>{ja ? 'Salvo' : 'Salvar look'}</Btn><Btn k="linha" onClick={() => tentar(async () => aviso(await usarLook(L) ? 'Uso registrado hoje' : 'Este look já estava marcado hoje'))}>Usar hoje</Btn><span class="mini-acoes"><Ib n="montar" t="Editar no provador" onClick={() => nav.provador({ pecas: L.pecas, ocasiao: L.ocasiao })} /><Ib n="nao" t="Não gostei" onClick={() => { reagir('nao_gostou', L.pecas, { ocasiao: L.ocasiao || '' }); aviso('Entendi. Vou evitar essa combinação.'); aoRecusar ? aoRecusar(L) : setSaiu(true); }} /></span></div>}
    {tr && <Trocar d={d} amb={amb} look={L} peca={tr} pedido={pedido} fechar={() => setTr(null)} aoTrocar={(n, sai) => { reagir('trocou', L.pecas, { peca_id: sai, ocasiao: L.ocasiao || '' }); set({ ...n, ocasiao: L.ocasiao || n.ocasiao, composicao: [] }); }} />}
  </article>;
}
// Escolha de peças do closet, por categoria
export function EscolherPeca({ d, titulo, fechar, aoEscolher, filtro, atual = [] }) {
  const [c, setC] = useState(''), ps = d.pecas.filter((p) => (!filtro || filtro(p)) && (!c || p.categoria === c)), cs = [...new Set(d.pecas.filter((p) => !filtro || filtro(p)).map((p) => p.categoria))];
  return <Folha titulo={titulo} fechar={fechar}><div class="chips">{cs.length > 1 && [['', 'Tudo'], ...cs.map((x) => [x, CAT[x].plural])].map(([k, t]) => <button type="button" key={k} aria-pressed={c === k} onClick={() => setC(k)}>{t}</button>)}</div><div class="grade3">{ps.map((p) => <button type="button" class={`mini ${atual.includes(p.id) ? 'on' : ''}`} key={p.id} onClick={() => aoEscolher(p)}><span class="q"><Foto peca={p} /></span><small>{p.nome}</small></button>)}</div>{!ps.length && <p>Nenhuma peça por aqui.</p>}</Folha>;
}
