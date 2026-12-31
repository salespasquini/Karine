// Receita nova ou editada, de vocês ou do livro: a pessoa escreve do jeito dela e vê, antes de salvar, o que o app entendeu.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { apagarReceita, estado, fecharRecado, nomeDe, originalDoLivro, recado, salvarDoLivro, salvarReceita, useCasa, voltarOriginal } from '../casa.js';
import { REFEICOES } from '../nucleo/cozinha.js';
import { ehFora, emLinhas, lerIngredientes, lerPassos, refazerUsos, usos } from '../nucleo/receita.js';
import { numeroBr } from '../nucleo/unidades.js';
import { lerNumero } from './itens.jsx';
import { Certeza, Icone, Pagina } from './pecas.jsx';
export const RASCUNHO = 'mesa-rascunho', SQL = 'https://raw.githubusercontent.com/salespasquini/karine/claude/stoic-clarke-5t433i/mesa/supabase/mesa.sql', SQL_EDITAR = SQL.replace('mesa.sql', 'editar-receitas.sql');
const NIVEIS = ['Fácil', 'Médio', 'Desafio'], VAZIA = { titulo: '', resumo: '', refeicoes: ['almoco', 'jantar'], minutos: '', rende: '2 pessoas', nivel: 1, ingredientes: '', passos: '', dica: '' };
const doBanco = (l) => ({ titulo: l.titulo, resumo: l.resumo, refeicoes: l.refeicoes, minutos: String(l.minutos), rende: l.rende, nivel: l.nivel, ingredientes: l.ingredientes.join('\n'), passos: l.passos.join('\n'), dica: l.dica });
const daReceita = (r) => ({ titulo: r.t, resumo: r.s, refeicoes: r.ref, minutos: String(r.min), rende: r.rende, nivel: r.nivel, ingredientes: emLinhas(r.ing).join('\n'), passos: r.passos.join('\n'), dica: r.dica, capitulo: r.cap, sub: r.sub, com: r.com });
const enxuta = (x) => JSON.stringify({ ...x, ingredientes: lerIngredientes(x.ingredientes), passos: lerPassos(x.passos), refeicoes: [...x.refeicoes].sort() });
const lerRascunho = (l) => { try { const r = JSON.parse(localStorage.getItem(RASCUNHO)); return r && r.id === (l?.id ?? null) && r.de === (l?.de ?? null) ? { ...VAZIA, ...r.x } : null; } catch { return null; } };

/** Uma linha por ingrediente ou passo, com setas para mudar a ordem. Enter cria a próxima; colar várias linhas separa sozinho. */
function EmOrdem({ nome, um, novo, v, muda, exemplo }) {
  const l = v.split('\n'), caixa = useRef(), foco = useRef(null); const troca = (n, f = null) => { foco.current = f; muda(n.join('\n')); };
  useLayoutEffect(() => { const ts = caixa.current.querySelectorAll('textarea'); ts.forEach((t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; }); if (foco.current !== null) { ts[foco.current]?.focus(); foco.current = null; } }, [v]);
  const mover = (i, d) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; troca(n); };
  return <div role="group" aria-label={nome}><p class="peq suave" style="margin-bottom:8px">{nome}</p><ol class="ordem" ref={caixa}>{l.map((t, i) => <li key={i}><textarea rows={1} aria-label={`${um} ${i + 1}`} value={t} placeholder={i === 0 ? exemplo : ''} onInput={(ev) => { const p = ev.target.value.split('\n'), n = [...l]; n.splice(i, 1, ...p); troca(n, p.length > 1 ? i + p.length - 1 : null); }} onKeyDown={(ev) => { if (ev.key === 'Backspace' && !t && l.length > 1) { ev.preventDefault(); troca(l.filter((_, j) => j !== i), Math.max(i - 1, 0)); } }} />
    <div class="setas"><button type="button" aria-label={`Subir ${um.toLowerCase()} ${i + 1}`} disabled={i === 0} onClick={() => mover(i, -1)}><Icone n="sobe" t={19} /></button><button type="button" aria-label={`Descer ${um.toLowerCase()} ${i + 1}`} disabled={i === l.length - 1} onClick={() => mover(i, 1)}><Icone n="desce" t={19} /></button><button type="button" aria-label={`Tirar ${um.toLowerCase()} ${i + 1}`} onClick={() => troca(l.length > 1 ? l.filter((_, j) => j !== i) : [''])}><Icone n="x" t={18} /></button></div></li>)}</ol>
    <button type="button" class="btn larga" onClick={() => troca([...l, ''], l.length)}><Icone n="mais" t={19} />{novo}</button></div>;
}

/** Corta no formato das outras fotos e deixa leve: perto de 100 KB. */
async function encolher(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const i = new Image(); i.src = url; await i.decode(); const L = 800, A = 500, e = Math.max(L / i.naturalWidth, A / i.naturalHeight), c = document.createElement('canvas'); c.width = L; c.height = A;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, L, A); g.imageSmoothingQuality = 'high'; g.drawImage(i, (L - i.naturalWidth * e) / 2, (A - i.naturalHeight * e) / 2, i.naturalWidth * e, i.naturalHeight * e);
    for (const q of [0.8, 0.6, 0.4]) { const d = c.toDataURL('image/jpeg', q); if (d.length < 400000 && d.startsWith('data:image/jpeg')) return d; } throw new Error('grande');
  } finally { URL.revokeObjectURL(url); }
}

export function NovaReceita({ id = null, fechar, salva }) {
  // Nova (sem id), de vocês (linha do banco) ou do livro (original no arquivo, edição no banco).
  const s = useCasa(), base = id ? originalDoLivro(id) : null, linha = useRef(null), inicial = useRef(null);
  if (!inicial.current) { const r = s.livro?.receitas.find((l) => l.id === id), l = s.receitas?.find((x) => x.id === id); linha.current = base ? { id, de: r.editada ?? null } : l ? { ...l, de: l.updated_at } : null; inicial.current = base ? daReceita(r) : l ? doBanco(l) : VAZIA; }
  const inicio = inicial.current, trocada = base ? s.edicoes?.find((l) => l.receita === id)?.foto_em : null;
  const [x, setX] = useState(() => lerRascunho(linha.current) ?? inicio), [foto, setFoto] = useState(null), [oc, setOc] = useState(false), [erroFoto, setErroFoto] = useState(''), [voltou, setVoltou] = useState(() => !!lerRascunho(linha.current)), [erro, setErro] = useState(''), [sair, setSair] = useState(false);
  const muda = (c) => setX((a) => ({ ...a, ...c })), campo = (k) => ({ value: x[k], onInput: (ev) => muda({ [k]: ev.target.value }) }); const mexeu = enxuta(x) !== enxuta(inicio), sujo = mexeu || foto !== null, guardado = useRef(false);
  useEffect(() => { if (guardado.current) return; try { if (mexeu) localStorage.setItem(RASCUNHO, JSON.stringify({ id, de: linha.current?.de ?? null, x })); else if (lerRascunho(linha.current)) localStorage.removeItem(RASCUNHO); } catch { /* sem espaço: segue sem rascunho */ } }, [x]);
  const ing = useMemo(() => lerIngredientes(x.ingredientes), [x.ingredientes]), us = useMemo(() => (base ? refazerUsos(base, ing) : usos(ing)), [ing]), fora = us.filter((u) => ehFora(u.k)), min = lerNumero(x.minutos);
  const falta = [!x.titulo.trim() && 'o nome', !x.refeicoes.length && 'a refeição', !(Number.isInteger(min) && min >= 1 && min <= 1440) && 'o tempo em minutos', !(base ? ing : us).length && 'os ingredientes', base && !x.capitulo && 'a categoria'].filter(Boolean);
  const vista = foto === 'tirar' ? (base ? s.livro.fotosDoLivro[id] : null) : foto ?? (id ? s.livro?.fotos?.[id] : null), titulo = id ? 'Editar receita' : 'Nova receita';
  useEffect(() => { if (!id || !sujo) return undefined; const f = (ev) => { ev.preventDefault(); ev.returnValue = ''; }; addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f); }, [sujo]);
  // Na receita nova, o que foi escrito fica guardado sozinho. Na edição, sair pede confirmação.
  const tentarSair = () => { if (oc) return false; if (!id || !sujo || guardado.current) { fechar(); return true; } setSair(true); return false; };
  const descartar = () => { guardado.current = true; localStorage.removeItem(RASCUNHO); setSair(false); fechar(); };
  if (base ? !s.edicoes : !s.receitas) return <Pagina nome={titulo} fechar={fechar}><h1 style="margin:14px 0 10px">{titulo}</h1><div class="pilha"><p>Falta atualizar o banco de vocês, uma vez só:</p><ol class="passos"><li><span>Abra <a href={base ? SQL_EDITAR : SQL} target="_blank" rel="noreferrer">este arquivo</a> e copie tudo.</span></li><li><span>No Supabase, entre no projeto do LifeOS e abra o SQL Editor.</span></li><li><span>Cole, toque em Run e volte aqui.</span></li></ol><p class="peq suave">Nada do que vocês já guardaram muda.</p></div></Pagina>;
  const salvar = async (ev) => {
    ev.preventDefault(); if (falta.length || oc) return; setOc(true); setErro('');
    const dados = { titulo: x.titulo.trim(), resumo: x.resumo.trim(), refeicoes: x.refeicoes, minutos: min, rende: x.rende.trim(), nivel: x.nivel, ingredientes: ing, passos: lerPassos(x.passos), dica: x.dica.trim(), ...(base ? { capitulo: x.capitulo, sub: x.sub.trim(), com: x.com.trim() } : {}) };
    const r = await (base ? salvarDoLivro : salvarReceita)(id, dados, foto); setOc(false);
    if (r === false) { setErro(estado().recado?.texto ?? 'Tente de novo.'); fecharRecado(); return; } guardado.current = true; localStorage.removeItem(RASCUNHO); fechar(); recado(id ? 'Salvo. Receita atualizada para os dois.' : 'Receita guardada para os dois.'); salva?.(r);
  };
  const avisos = <>{erro && <p class="aviso erro-txt" role="alert" style="margin:0"><b>Não salvou.</b> {erro} O que você escreveu continua aqui.</p>}{falta.length > 0 && (mexeu || foto) && <p class="peq suave">Falta {falta.length > 1 ? `${falta.slice(0, -1).join(', ')} e ${falta.at(-1)}` : falta[0]}.</p>}{!s.online && <p class="erro-txt">Sem conexão. O que você escreveu fica guardado aqui até voltar.</p>}</>;
  return <Pagina nome={titulo} fechar={tentarSair}><h1 style="margin:14px 0 14px">{titulo}</h1>
    {voltou && <div class="aviso linha entre"><span>Continuando de onde você parou.</span><button type="button" class="link" style="margin:0" onClick={() => { setX(inicio); setVoltou(false); }}>Começar de novo</button></div>}
    <form class="pilha" style="gap:18px" onSubmit={salvar}>
      <div>{vista ? <div class="rec"><img class="foto" src={vista.startsWith('data:') ? vista : `data:image/webp;base64,${vista}`} alt="Foto da receita" /></div> : null}
        <div class="linha" style={vista ? 'margin-top:10px' : ''}><label class="btn cresce arquivo"><Icone n="foto" t={20} />{vista ? 'Trocar a foto' : 'Pôr uma foto (opcional)'}<input type="file" aria-label="Foto da receita" accept="image/*" onChange={async (ev) => { const a = ev.target.files[0]; ev.target.value = ''; if (!a) return; setErroFoto(''); try { setFoto(await encolher(a)); } catch { setErroFoto('Não consegui abrir esta foto. Tente outra.'); } }} /></label>{vista && (!base || (foto !== 'tirar' && (foto || trocada))) && <button type="button" class="btn claro" onClick={() => setFoto((base ? trocada : linha.current?.foto_em) && !(foto && foto !== 'tirar') ? 'tirar' : null)}>{base ? (foto && foto !== 'tirar' ? 'Desfazer' : 'Foto original') : 'Tirar'}</button>}</div>{erroFoto && <p class="erro-txt" role="alert" style="margin-top:6px">{erroFoto}</p>}</div>
      <label class="campo">Nome<input {...campo('titulo')} maxLength={100} placeholder="Ex.: Bolo de fubá da vó" /></label>
      <label class="campo">Uma frase sobre ela (opcional)<input {...campo('resumo')} maxLength={200} placeholder="Ex.: Para o café de domingo" /></label>
      <div role="group" aria-label="Para qual refeição"><p class="peq suave" style="margin-bottom:8px">Para qual refeição?</p><div class="chips quebra" style="margin:0;padding:0">{REFEICOES.map(([k, n]) => <button type="button" class="chip" aria-pressed={x.refeicoes.includes(k)} onClick={() => muda({ refeicoes: x.refeicoes.includes(k) ? x.refeicoes.filter((y) => y !== k) : [...x.refeicoes, k] })}>{n}</button>)}</div></div>
      {base && <label class="campo">Categoria<select {...campo('capitulo')}>{s.livro.capitulos.filter(([k]) => k !== 'nossas').map(([k, n]) => <option value={k}>{n}</option>)}</select></label>}
      <div class="linha"><label class="campo cresce">Tempo em minutos<input {...campo('minutos')} inputMode="numeric" maxLength={4} placeholder="Ex.: 40" /></label><label class="campo cresce">Rende<input {...campo('rende')} maxLength={40} /></label></div>
      <div role="group" aria-label="Dificuldade"><p class="peq suave" style="margin-bottom:8px">Dificuldade</p><div class="chips quebra" style="margin:0;padding:0">{NIVEIS.map((n, i) => <button type="button" class="chip" aria-pressed={x.nivel === i + 1} onClick={() => muda({ nivel: i + 1 })}>{n}</button>)}</div></div>
      <div>{id ? <EmOrdem nome="Ingredientes, com a quantidade" um="Ingrediente" novo="Adicionar ingrediente" v={x.ingredientes} muda={(v) => muda({ ingredientes: v })} exemplo="Ex.: 2 xícaras de fubá" /> : <label class="campo">Ingredientes, um por linha<textarea {...campo('ingredientes')} rows={7} maxLength={7800} placeholder={'2 xícaras de fubá\n3 ovos\n1 colher (sopa) de manteiga\nSal a gosto'} /></label>}
        {us.length > 0 && <div class="entendi" aria-live="polite"><p class="peq suave">Para comparar com o estoque, entendi:</p><div class="selos" style="margin-top:8px">{us.map((u) => <span class={`selo ${ehFora(u.k) ? 'ouro' : ''}`}>{u.nome ?? nomeDe(u.k)}{u.g && !u.chute ? ` · ${numeroBr(Math.round(u.g))} g` : ''}{u.opc ? ' · opcional' : ''}</span>)}</div>{fora.length > 0 && <p class="peq suave" style="margin-top:8px">{fora.length === 1 ? 'O item em amarelo eu não conheço: comparo só pelo nome, e ele fica' : 'Os itens em amarelo eu não conheço: comparo só pelo nome, e eles ficam'} fora do custo.</p>}</div>}</div>
      {id ? <EmOrdem nome="Modo de preparo" um="Passo" novo="Adicionar passo" v={x.passos} muda={(v) => muda({ passos: v })} exemplo="Ex.: Misture os secos." /> : <label class="campo">Modo de preparo, um passo por linha<textarea {...campo('passos')} rows={8} maxLength={19000} placeholder={'Misture os secos.\nJunte os ovos e a manteiga.\nAsse por 40 minutos.'} /></label>}
      <label class="campo">Dica (opcional)<textarea {...campo('dica')} rows={2} maxLength={1000} /></label>
      {base && <><label class="campo">Trocas (opcional)<textarea {...campo('sub')} rows={3} maxLength={1000} /></label><label class="campo">Vai bem com (opcional)<textarea {...campo('com')} rows={2} maxLength={1000} /></label></>}
      {!id && avisos}
      {id ? <div class="barra pilha" style="gap:8px">{avisos}<div class="linha"><button type="button" class="btn cresce" disabled={oc} onClick={tentarSair}>Cancelar</button><button class="btn forte cresce" disabled={falta.length > 0 || oc || !s.online}>{oc ? 'Salvando…' : 'Salvar'}</button></div></div> : <button class="btn forte larga" disabled={falta.length > 0 || oc || !s.online}>{oc ? 'Guardando…' : 'Guardar receita'}</button>}</form>
    {sair && <Certeza titulo="Sair sem salvar?" sim="Sair sem salvar" nao="Continuar editando" fechar={() => setSair(false)} f={descartar}><p>Você mudou esta receita e ainda não salvou. Se sair agora, as mudanças se perdem.</p></Certeza>}</Pagina>;
}

export async function apagarComVolta(r, fechar) { if (await apagarReceita(r.id) === false) return; fechar(); recado(`${r.t}: apagada.`, [{ texto: 'Desfazer', f: async () => { if (await apagarReceita(r.id, false) !== false) recado('A receita voltou.'); } }]); }
export function Restaurar({ r, fechar }) {
  return <Certeza titulo="Restaurar a original?" sim="Restaurar original" fechar={fechar} f={async () => { if (await voltarOriginal(r.id) !== false) { fechar(); recado('A receita voltou ao original.'); } }}><p>{originalDoLivro(r.id)?.t} volta a ser como veio no app, para os dois. As mudanças que vocês fizeram nela, com a foto trocada, serão apagadas e não têm volta.</p><p class="peq suave">Favorita, histórico e plano da semana continuam.</p></Certeza>;
}
