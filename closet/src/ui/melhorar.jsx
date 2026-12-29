// Melhorar fotos: comparar a original com o resultado, aprovar, manter como estava, tentar de novo ou ajustar à mão.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Btn, Chips, Folha, Foto, Icon, Pagina, Vazio, aviso, confirmar, tentar, useNav } from './kit.jsx';
import { useFoto } from '../dados.js';
import { useFila } from '../fila.js';
import { alvo, aprovar, outraVersao, pedirMelhorias, refazer, tirar, useMelhorias, vivas } from '../melhorias.js';
import { CATEGORIAS } from '../nucleo/vocabulario.js';
import { VARIANTES } from '../visao/melhorar.js';
function Img({ x, alt, cls }) { const c = useFoto(typeof x === 'string' ? x : ''), b = useMemo(() => (x instanceof Blob ? URL.createObjectURL(x) : ''), [x]); useEffect(() => () => b && URL.revokeObjectURL(b), [b]); const u = b || c; return u && u !== 'erro' ? <img src={u} alt={alt} class={cls} draggable={false} /> : <span class={`semfoto ${u === 'erro' ? 'erro' : ''}`}>{u === 'erro' ? 'Foto indisponível' : ''}</span>; }
const Achados = ({ l }) => <ul class="achados">{l.map((p) => <li key={p.texto} class={p.feito === false ? 'nao' : ''}><Icon n={p.feito === false ? 'alerta' : 'check'} s={17} />{p.texto}</li>)}</ul>;
const Regua = ({ t, v, min, max, passo = 1, pontas, set }) => <label class="campo"><span>{t}</span><input type="range" min={min} max={max} step={passo} value={v} onChange={(e) => set(+e.target.value)} />{pontas && <span class="pontas"><i>{pontas[0]}</i><i>{pontas[1]}</i></span>}</label>;

export function Comparar({ id, fechar, depois }) {
  const m = useMelhorias(); useFila(); const r = m.itens.find((i) => i.id === id), a = alvo(id), [ver, setVer] = useState(null), [mao, setMao] = useState(false), [oc, setOc] = useState(false);
  useEffect(() => { setVer(null); setMao(false); if (!r) pedirMelhorias([id]); }, [id]); if (!a) return null;
  const pronta = r?.estado === 'pronta', j = r?.ajustes, uso = a.peca ? a.peca.foto_tratada : undefined, fim = () => (depois ? depois(id) : fechar()), mudar = (x) => refazer(id, { variante: r.variante, manual: { ...j, ...x } }), girar = (g) => mudar({ quarto: (j.quarto + g + 360) % 360, pv: 0, ph: 0 });
  const vista = { original: [a.original, 'Foto original'], uso: [uso || a.recorte, a.melhoria ? 'Melhoria em uso' : 'Recorte em uso'], melhor: [r?.tratada, 'Foto melhorada'] };
  return <Folha titulo="Melhorar imagem" fechar={fechar} pe={<><Btn k="linha" disabled={oc} onClick={async () => { await tirar(id); aviso('Ficou a foto de antes'); fim(); }}>Manter original</Btn><Btn disabled={!pronta} ocupado={oc} onClick={async () => { setOc(true); await tentar(async () => { await aprovar(id); aviso('Imagem aprovada'); fim(); }); setOc(false); }}>Aprovar imagem</Btn></>}>
    <p class="nome-p">{a.nome}</p>
    {ver ? <><Chips rotulo="Qual foto ver" varios={false} itens={[['original', 'Original'], ['uso', 'Em uso'], ['melhor', 'Melhorada']]} valor={ver} set={setVer} /><button type="button" class="retrato" onClick={() => setVer(null)} aria-label="Voltar a comparar lado a lado">{vista[ver][0] && <Img x={vista[ver][0]} alt={vista[ver][1]} />}</button></>
      : <div class="compara"><button type="button" onClick={() => setVer('original')}><span class="q"><Img x={a.original} alt="Foto original" /></span><small>Original</small></button><button type="button" disabled={!r?.tratada} onClick={() => setVer('melhor')}><span class="q">{r?.tratada && <Img x={r.tratada} alt="Foto melhorada" cls={pronta ? '' : 'velha'} />}{r && ['espera', 'fazendo'].includes(r.estado) && <em><i class="gira" />Melhorando</em>}</span><small>Melhorada</small></button></div>}
    {!ver && pronta && <p class="dica">Toque em uma foto para ampliar. A original nunca é apagada.</p>}
    {r?.estado === 'erro' && <p class="cuidado"><Icon n="alerta" s={16} />{r.erro}</p>}
    {pronta && <Achados l={r.problemas} />}
    <div class="acoes"><Btn k="linha" ic="trocar" disabled={!pronta && r?.estado !== 'erro'} onClick={() => outraVersao(id)}>Tentar novamente</Btn>{j && <Btn k="linha" ic="ajustes" aria-expanded={mao} onClick={() => setMao(!mao)}>Ajustar à mão</Btn>}</div>
    {pronta && !r.manual && <p class="dica">Versão {VARIANTES[r.variante || 0][0].toLowerCase()}. Cada nova tentativa muda a força dos ajustes.</p>}
    {mao && j && <div class="ficha">
      <div class="acoes"><Btn k="linha" disabled={!pronta} onClick={() => girar(270)}>Girar para a esquerda</Btn><Btn k="linha" disabled={!pronta} onClick={() => girar(90)}>Girar para a direita</Btn></div>
      <Regua t="Inclinação" min={-32} max={32} passo={0.5} v={j.giro} set={(v) => mudar({ giro: v })} pontas={['Esquerda', 'Direita']} />
      <Regua t="Suavizar vincos" min={0} max={0.95} passo={0.05} v={j.vincos} set={(v) => mudar({ vincos: v })} pontas={['Nada', 'Muito']} />
      <Regua t="Luz" min={1} max={1.8} passo={0.05} v={j.luz} set={(v) => mudar({ luz: v })} pontas={['Como na foto', 'Mais clara']} />
      <Regua t="Nivelar a luz" min={0} max={0.9} passo={0.05} v={j.nivelar} set={(v) => mudar({ nivelar: v })} pontas={['Nada', 'Muito']} />
      <Regua t="Perspectiva, de cima para baixo" min={-0.3} max={0.3} passo={0.02} v={j.pv} set={(v) => mudar({ pv: v })} pontas={['Alarga embaixo', 'Alarga em cima']} />
      <Regua t="Perspectiva, de um lado para o outro" min={-0.3} max={0.3} passo={0.02} v={j.ph} set={(v) => mudar({ ph: v })} pontas={['Aumenta à direita', 'Aumenta à esquerda']} />
      <Regua t="Temperatura da cor" min={-1} max={1} passo={0.1} v={j.calor} set={(v) => mudar({ calor: v })} pontas={['Mais fria', 'Mais quente']} />
      <p class="dica">Mexa na temperatura só se a cor da foto estiver diferente da roupa de verdade.</p></div>}
  </Folha>;
}

export function Melhorar({ d }) {
  const m = useMelhorias(), nav = useNav(); useFila(); const [ab, setAb] = useState(null), [sel, setSel] = useState([]), [cat, setCat] = useState(''), [oc, setOc] = useState(false), it = vivas(m), prontas = it.filter((i) => i.estado === 'pronta'), an = it.filter((i) => ['espera', 'fazendo'].includes(i.estado)).length, livres = d.pecas.filter((p) => !it.some((i) => i.id === p.id)), L = livres.filter((p) => !cat || p.categoria === cat), cats = CATEGORIAS.filter((c) => livres.some((p) => p.categoria === c.id)), escolhidas = sel.filter((id) => livres.some((p) => p.id === id));
  const depois = (id) => { const k = prontas.findIndex((i) => i.id === id), resto = prontas.filter((i) => i.id !== id); setAb(resto.length ? resto[Math.min(k, resto.length - 1)].id : null); }, todas = L.length > 0 && L.every((p) => sel.includes(p.id));
  const aprovarTodas = async () => { if (!(await confirmar({ titulo: 'Aprovar todas', texto: `${prontas.length} ${prontas.length === 1 ? 'foto passa' : 'fotos passam'} a usar a versão melhorada. As originais continuam guardadas, e você pode voltar atrás em cada peça.`, ok: `Aprovar ${prontas.length}` }))) return; setOc(true); let n = 0; for (const i of prontas) { try { await aprovar(i.id); n++; } catch (e) { aviso(e.message); break; } } setOc(false); if (n === prontas.length) aviso(`${n} ${n === 1 ? 'imagem aprovada' : 'imagens aprovadas'}`); };
  if (!d.pecas.length && !it.length) return <Pagina titulo="Melhorar fotos"><Vazio titulo="Nenhuma foto por aqui" acao={<Btn onClick={nav.voltar}>Voltar</Btn>}>Adicione peças ao closet e depois volte para melhorar as fotos.</Vazio></Pagina>;
  return <Pagina titulo="Melhorar fotos" cls="com-pe">
    {!!it.length && <section><h3>Para aprovar</h3><p class="nota">{an ? `Melhorando ${it.length - an + 1} de ${it.length}. Pode usar o app enquanto isso, só não o feche.` : 'Compare e decida. Nada muda no closet sem a sua aprovação.'}</p>
      <div class="grade">{it.map((i) => { const a = alvo(i.id), nao = i.problemas?.find((p) => p.feito === false); return <button type="button" class="peca rev" key={i.id} disabled={!['pronta', 'erro'].includes(i.estado)} onClick={() => setAb(i.id)}><span class="q dois"><Img x={a.mini} alt="" />{i.miniatura && <Img x={i.miniatura} alt="" />}{['espera', 'fazendo'].includes(i.estado) && <em><i class={i.estado === 'fazendo' ? 'gira' : ''} />{i.estado === 'fazendo' ? 'Melhorando' : 'Na fila'}</em>}</span><b>{a.nome}</b><small>{i.estado === 'erro' ? i.erro : i.estado === 'pronta' ? (nao || i.problemas[0])?.texto : ''}</small></button>; })}</div></section>}
    {!!livres.length && <section><h3>{it.length ? 'Melhorar outras peças' : 'Escolha as peças'}</h3><p class="nota">Endireito, ajusto a luz, suavizo vincos e limpo o contorno, usando só o que está na sua foto. Depois você compara e aprova uma por uma.</p>
      <Chips rotulo="Categoria" itens={[['', 'Tudo'], ...cats.map((c) => [c.id, c.plural])]} valor={cat} set={setCat} varios={false} />
      <button type="button" class="marca-todas" onClick={() => setSel(todas ? sel.filter((id) => !L.some((p) => p.id === id)) : [...new Set([...sel, ...L.map((p) => p.id)])])}>{todas ? 'Desmarcar todas' : `Marcar todas (${L.length})`}</button>
      <div class="grade3">{L.map((p) => <button type="button" class={`mini ${sel.includes(p.id) ? 'on' : ''}`} key={p.id} aria-pressed={sel.includes(p.id)} onClick={() => setSel(sel.includes(p.id) ? sel.filter((x) => x !== p.id) : [...sel, p.id])}><span class="q"><Foto peca={p} />{sel.includes(p.id) && <Icon n="check" s={18} />}</span><small>{p.nome}{p.melhoria ? ', já melhorada' : ''}</small></button>)}</div></section>}
    <div class="pe">{escolhidas.length ? <Btn onClick={async () => { const n = await pedirMelhorias(escolhidas); setSel([]); scrollTo(0, 0); document.querySelector('.camada:last-of-type')?.scrollTo?.(0, 0); aviso(`${n} ${n === 1 ? 'foto na fila' : 'fotos na fila'}`); }}>Melhorar {escolhidas.length} {escolhidas.length === 1 ? 'foto' : 'fotos'}</Btn> : <Btn disabled={!prontas.length} ocupado={oc} onClick={aprovarTodas}>{prontas.length ? `Aprovar todas (${prontas.length})` : 'Marque as peças'}</Btn>}</div>
    {ab && <Comparar id={ab} fechar={() => setAb(null)} depois={depois} />}
  </Pagina>;
}
