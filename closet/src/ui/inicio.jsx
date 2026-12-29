import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Btn, Foto, Ib, Icon, Painel, Topo, Vazio, aviso, tentar, useNav } from './kit.jsx';
import { Etiquetas, Trocar } from './look.jsx';
import { E, atualizar, inserir, noAparelho, reagir, salvarLook, usarLook } from '../dados.js';
import { situacao } from '../backup.js';
import { useClima } from './clima.js';
import { montar, chave, grupo } from '../nucleo/stylist.js';
import { OCASIOES, OCA } from '../nucleo/vocabulario.js';
import { usoDasPecas } from '../nucleo/versatilidade.js';
import { ceu, CEU } from '../nucleo/clima.js';
import { dizer, estacaoSul, iso, semana, somar } from '../nucleo/datas.js';
export const ROTINA = { 0: 'almoco', 1: 'trabalho', 2: 'trabalho', 3: 'trabalho', 4: 'trabalho', 5: 'trabalho', 6: 'passeio' };
export const daRotina = (perfil, data) => perfil.rotina?.[semana(data)] || ROTINA[semana(data)];
export const pedidoDoDia = (d, clima, data, ocasiao, extra = {}) => ({ ocasiao, clima: clima?.[data] || null, estacao: estacaoSul(data), estilos: d.perfil.estilos, semente: data + ocasiao, ...extra });

// Look do Dia: uma sugestão por data, guardada no banco. Recusas valem para o resto do dia e ensinam a stylist.
export function LookDoDia({ d, amb, clima }) {
  const nav = useNav(), hoje = iso(), pl = d.planos.find((p) => p.tipo === 'dia' && p.data === hoje), [tr, setTr] = useState(null), [oc, setOc] = useState(false), criando = useRef(false), marcado = d.planos.find((p) => p.tipo === 'plano' && p.data === hoje && p.pecas.length);
  const pode = d.pecas.some((p) => grupo(p) === 'inteiro' && p.disponivel) || (d.pecas.some((p) => grupo(p) === 'topo' && p.disponivel) && d.pecas.some((p) => grupo(p) === 'base' && p.disponivel));
  const sugerir = async (ocasiao, recusados = []) => {
    const rec = new Set(recusados), { looks, faltas } = montar(d.pecas, pedidoDoDia(d, clima, hoje, ocasiao, { semente: hoje + ocasiao + recusados.length }), amb, 10), l = looks.find((x) => !rec.has(chave(x.pecas))); if (!l) return aviso(faltas[0] || 'Já mostrei as melhores combinações de hoje. Tente outra ocasião.');
    const v = { ocasiao, pecas: l.pecas, justificativa: [l.justificativa, l.aviso].filter(Boolean).join(' '), situacao: 'sugerido', recusados, composicao: [], titulo: l.estilo }, at = E.planos.find((p) => p.tipo === 'dia' && p.data === hoje); return at ? atualizar('planos', at.id, v) : inserir('planos', { ...v, tipo: 'dia', data: hoje });
  };
  const viva = pl && pl.pecas.filter((i) => d.by[i]).length === pl.pecas.length && pl.pecas.length;
  useEffect(() => { if (viva || !pode || criando.current || d.offline || clima === undefined) return; criando.current = true; sugerir(pl?.ocasiao || daRotina(d.perfil, hoje), []).catch(() => {}).finally(() => { criando.current = false; }); }, [viva, pode, clima, d.offline]);
  if (!pode) return null; if (!viva) return <div class="look grande"><div class="painel g espera" /></div>;
  const L = { pecas: pl.pecas, ocasiao: pl.ocasiao, estilo: pl.titulo, justificativa: pl.justificativa }, usado = pl.situacao === 'usado', ped = pedidoDoDia(d, clima, hoje, pl.ocasiao), salvo = d.looks.some((l) => chave(l.pecas) === chave(pl.pecas));
  const outra = (tipo) => tentar(async () => { setOc(true); reagir(tipo, pl.pecas, { ocasiao: pl.ocasiao }); await sugerir(pl.ocasiao, [...pl.recusados, chave(pl.pecas)]); }).finally(() => setOc(false));
  return <article class="look grande dia"><div class="cab"><h2>Look do dia</h2><label class="ocasiao"><span class="so-leitor">Ocasião de hoje</span><select value={pl.ocasiao} onChange={(e) => tentar(() => sugerir(e.target.value, []))}>{OCASIOES.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select></label></div>
    {marcado && <button type="button" class="lembrete" onClick={() => nav.aba('looks', { parte: 'semana' })}><Icon n="calendario" s={18} />Você já planejou um look para hoje{marcado.titulo ? `: ${marcado.titulo}` : ''}<Icon n="next" s={16} /></button>}
    <Painel ids={pl.pecas} by={d.by} cls="g" aoTocar={usado ? undefined : setTr} /><Etiquetas look={L} /><p class="porque">{pl.justificativa}</p>
    {usado ? <p class="feito"><Icon n="check" s={18} />Você usou este look hoje.</p> : <><div class="acoes">{pl.situacao === 'aceito' ? <Btn ic="check" onClick={() => tentar(async () => { await usarLook(L); await atualizar('planos', pl.id, { situacao: 'usado' }); aviso('Uso registrado. As próximas sugestões já consideram isso.'); })}>Marcar como usado</Btn> : <Btn onClick={() => tentar(async () => { await atualizar('planos', pl.id, { situacao: 'aceito' }); reagir('aceitou', pl.pecas, { ocasiao: pl.ocasiao }); aviso('Combinado. Marque como usado quando vestir.'); })}>Vou com este</Btn>}<Btn k="linha" ocupado={oc} onClick={() => outra('outra')}>Outra ideia</Btn></div>
      <div class="acoes finas"><button type="button" disabled={salvo} onClick={() => tentar(async () => { await salvarLook(L, 'dia'); aviso('Look salvo em Meus looks'); })}>{salvo ? 'Salvo' : 'Salvar'}</button><button type="button" onClick={() => nav.provador({ pecas: pl.pecas, ocasiao: pl.ocasiao })}>Editar</button><button type="button" onClick={() => outra('nao_gostou')}>Não gostei</button></div><p class="dica">Toque em uma peça para trocar só ela.</p></>}
    {tr && <Trocar d={d} amb={amb} look={L} peca={tr} pedido={ped} fechar={() => setTr(null)} aoTrocar={(n, sai) => { reagir('trocou', pl.pecas, { peca_id: sai, ocasiao: pl.ocasiao }); tentar(() => atualizar('planos', pl.id, { pecas: n.pecas, justificativa: n.justificativa, titulo: n.estilo, situacao: 'sugerido' })); }} />}
  </article>;
}
export function Inicio({ d, amb, adicionar }) {
  const nav = useNav(), hoje = iso(), { dias, erro } = useClima(d.perfil.cidade), c = dias?.[hoje], h = new Date().getHours(), oi = h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite', nome = d.perfil.nome?.split(' ')[0];
  const uso = useMemo(() => usoDasPecas(d.pecas, d.usos, d.looks, hoje), [d.pecas, d.usos, d.looks]), esq = d.pecas.filter((p) => p.disponivel && !uso[p.id].vezes && !uso[p.id].looks).slice(0, 10), sem = Array.from({ length: 7 }, (_, i) => somar(hoje, i));
  return <div class="aba"><Topo titulo={nome ? `${oi}, ${nome}` : oi} sub={dizer(hoje)}><Ib n="ajustes" t="Ajustes" onClick={() => nav.ir('ajustes')} /></Topo>
    {c ? <button type="button" class="tempo" onClick={() => nav.ir('ajustes')}><Icon n={ceu(c)} /><span><b>{Math.round(c.min)} a {Math.round(c.max)} °C</b> {CEU[ceu(c)]}{c.chuva >= 40 ? `, ${c.chuva}% de chance de chuva` : ''}</span><small>{d.perfil.cidade.nome.split(',')[0]}</small></button> : d.pecas.length > 0 && <button type="button" class="tempo" onClick={() => nav.ir('ajustes')}><Icon n="sol" /><span>{d.perfil.cidade ? (erro ? 'Previsão indisponível agora' : 'Buscando a previsão…') : 'Informe sua cidade para eu considerar o clima'}</span>{!d.perfil.cidade && <Icon n="next" s={16} />}</button>}
    {d.pecas.length ? <LookDoDia d={d} amb={amb} clima={d.perfil.cidade && !erro ? dias : null} /> : <Vazio titulo="Seu closet começa com uma foto" acao={<Btn ic="camera" onClick={adicionar}>Adicionar fotos</Btn>}>Fotografe suas roupas, várias de uma vez se quiser. Eu tiro o fundo, reconheço cada peça e depois monto os looks.</Vazio>}
    {d.pecas.length > 0 && d.pecas.length < 12 && <p class="nota borda">Você tem {d.pecas.length} {d.pecas.length === 1 ? 'peça' : 'peças'}. Quanto mais eu conhecer do seu closet, melhores ficam as combinações. <button type="button" class="link" onClick={adicionar}>Adicionar mais</button></p>}
    {d.pecas.length > 0 && noAparelho() && situacao().vencido && <p class="nota borda">{situacao().dias == null ? 'Seu closet ainda não tem backup.' : `Seu último backup foi há ${situacao().dias} dias.`} Ele só existe neste aparelho. <button type="button" class="link" onClick={() => nav.ir('ajustes')}>Fazer backup</button></p>}
    {d.pecas.length > 0 && <><section><div class="cab"><h2>Sua semana</h2><button type="button" class="link" onClick={() => nav.aba('looks', { parte: 'semana' })}>Planejar</button></div><div class="faixa semana">{sem.map((s) => { const p = d.planos.find((x) => x.tipo === 'plano' && x.data === s && x.pecas.length); return <button type="button" key={s} onClick={() => nav.aba('looks', { parte: 'semana', data: s })}><small>{s === hoje ? 'hoje' : dizer(s, 'dia')}</small>{p ? <Painel ids={p.pecas} by={d.by} composicao={p.composicao} /> : <span class="painel oco"><Icon n="plus" s={18} /></span>}<small>{p ? p.titulo || OCA[p.ocasiao]?.nome : OCA[daRotina(d.perfil, s)].nome}</small></button>; })}</div></section>
      {esq.length > 0 && <section><div class="cab"><h2>Redescubra seu closet</h2><button type="button" class="link" onClick={() => nav.ir('redescobrir')}>Ver looks</button></div><p class="nota">Ainda não saíram do cabide.</p><div class="faixa">{esq.map((p) => <button type="button" class="mini" key={p.id} onClick={() => nav.ir('peca', { id: p.id })}><span class="q"><Foto peca={p} /></span><small>{p.nome}</small></button>)}</div></section>}
      <nav class="menu grande" aria-label="Mais"><button type="button" onClick={() => nav.ir('versatilidade')}><Icon n="grade" /><span>Versatilidade do meu closet<small>Quais peças rendem mais e quais pedem uma chance</small></span></button><button type="button" onClick={() => nav.aba('looks', { parte: 'viagens' })}><Icon n="mala" /><span>Minha mala inteligente<small>Looks por dia e lista do que levar</small></span></button><button type="button" onClick={() => nav.ir('explorar', {})}><Icon n="stylist" /><span>Explore as possibilidades<small>Até dez looks com uma única peça</small></span></button></nav></>}
  </div>;
}
