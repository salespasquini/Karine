// Nova receita: a pessoa escreve do jeito dela e vê, antes de salvar, o que o app entendeu.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { apagarReceita, nomeDe, recado, salvarReceita, useCasa } from '../casa.js';
import { REFEICOES } from '../nucleo/cozinha.js';
import { ehFora, lerIngredientes, lerPassos, usos } from '../nucleo/receita.js';
import { numeroBr } from '../nucleo/unidades.js';
import { lerNumero } from './itens.jsx';
import { Icone, Pagina } from './pecas.jsx';
export const RASCUNHO = 'mesa-rascunho', SQL = 'https://raw.githubusercontent.com/salespasquini/karine/claude/stoic-clarke-5t433i/mesa/supabase/mesa.sql';
const NIVEIS = ['Fácil', 'Médio', 'Desafio'], VAZIA = { titulo: '', resumo: '', refeicoes: ['almoco', 'jantar'], minutos: '', rende: '2 pessoas', nivel: 1, ingredientes: '', passos: '', dica: '' };
const doBanco = (l) => ({ titulo: l.titulo, resumo: l.resumo, refeicoes: l.refeicoes, minutos: String(l.minutos), rende: l.rende, nivel: l.nivel, ingredientes: l.ingredientes.join('\n'), passos: l.passos.join('\n'), dica: l.dica });
const lerRascunho = (l) => { try { const r = JSON.parse(localStorage.getItem(RASCUNHO)); return r && r.id === (l?.id ?? null) && r.de === (l?.updated_at ?? null) ? { ...VAZIA, ...r.x } : null; } catch { return null; } };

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
  const s = useCasa(), linha = useRef(s.receitas?.find((l) => l.id === id)).current, inicio = linha ? doBanco(linha) : VAZIA;
  const [x, setX] = useState(() => lerRascunho(linha) ?? inicio), [foto, setFoto] = useState(null), [oc, setOc] = useState(false), [erroFoto, setErroFoto] = useState(''), [voltou, setVoltou] = useState(() => !!lerRascunho(linha));
  const muda = (c) => setX((a) => ({ ...a, ...c })), campo = (k) => ({ value: x[k], onInput: (ev) => muda({ [k]: ev.target.value }) }); const mexeu = JSON.stringify(x) !== JSON.stringify(inicio), guardado = useRef(false);
  useEffect(() => { if (guardado.current) return; try { if (mexeu) localStorage.setItem(RASCUNHO, JSON.stringify({ id, de: linha?.updated_at ?? null, x })); else localStorage.removeItem(RASCUNHO); } catch { /* sem espaço: segue sem rascunho */ } }, [x]);
  const ing = useMemo(() => lerIngredientes(x.ingredientes), [x.ingredientes]), us = useMemo(() => usos(ing), [ing]), fora = us.filter((u) => ehFora(u.k)), min = lerNumero(x.minutos);
  const falta = [!x.titulo.trim() && 'o nome', !x.refeicoes.length && 'a refeição', !(Number.isInteger(min) && min >= 1 && min <= 1440) && 'o tempo em minutos', !us.length && 'os ingredientes'].filter(Boolean);
  const vista = foto === 'tirar' ? null : foto ?? (id ? s.livro?.fotos?.[id] : null);
  if (s.receitas === null || s.receitas === undefined) return <Pagina nome="Nova receita" fechar={fechar}><h1 style="margin:14px 0 10px">Nova receita</h1><div class="pilha"><p>Falta atualizar o banco de vocês, uma vez só:</p><ol class="passos"><li><span>Abra <a href={SQL} target="_blank" rel="noreferrer">este arquivo</a> e copie tudo.</span></li><li><span>No Supabase, entre no projeto do LifeOS e abra o SQL Editor.</span></li><li><span>Cole, toque em Run e volte aqui.</span></li></ol><p class="peq suave">Nada do que vocês já guardaram muda.</p></div></Pagina>;
  const salvar = async (ev) => {
    ev.preventDefault(); if (falta.length || oc) return; setOc(true);
    const r = await salvarReceita(id, { titulo: x.titulo.trim(), resumo: x.resumo.trim(), refeicoes: x.refeicoes, minutos: min, rende: x.rende.trim(), nivel: x.nivel, ingredientes: ing, passos: lerPassos(x.passos), dica: x.dica.trim() }, foto); setOc(false);
    if (r === false) return; guardado.current = true; localStorage.removeItem(RASCUNHO); fechar(); recado(id ? 'Receita atualizada para os dois.' : 'Receita guardada para os dois.'); salva?.(r);
  };
  return <Pagina nome={id ? 'Editar receita' : 'Nova receita'} fechar={fechar}><h1 style="margin:14px 0 14px">{id ? 'Editar receita' : 'Nova receita'}</h1>
    {voltou && <div class="aviso linha entre"><span>Continuando de onde você parou.</span><button type="button" class="link" style="margin:0" onClick={() => { setX(inicio); setVoltou(false); }}>Começar de novo</button></div>}
    <form class="pilha" style="gap:18px" onSubmit={salvar}>
      <div>{vista ? <div class="rec"><img class="foto" src={vista.startsWith('data:') ? vista : `data:image/webp;base64,${vista}`} alt="Foto da receita" /></div> : null}
        <div class="linha" style={vista ? 'margin-top:10px' : ''}><label class="btn cresce arquivo"><Icone n="foto" t={20} />{vista ? 'Trocar a foto' : 'Pôr uma foto (opcional)'}<input type="file" accept="image/*" onChange={async (ev) => { const a = ev.target.files[0]; ev.target.value = ''; if (!a) return; setErroFoto(''); try { setFoto(await encolher(a)); } catch { setErroFoto('Não consegui abrir esta foto. Tente outra.'); } }} /></label>{vista && <button type="button" class="btn claro" onClick={() => setFoto(id && linha?.foto_em ? 'tirar' : null)}>Tirar</button>}</div>{erroFoto && <p class="erro-txt" role="alert" style="margin-top:6px">{erroFoto}</p>}</div>
      <label class="campo">Nome<input {...campo('titulo')} maxLength={100} placeholder="Ex.: Bolo de fubá da vó" /></label>
      <label class="campo">Uma frase sobre ela (opcional)<input {...campo('resumo')} maxLength={200} placeholder="Ex.: Para o café de domingo" /></label>
      <div role="group" aria-label="Para qual refeição"><p class="peq suave" style="margin-bottom:8px">Para qual refeição?</p><div class="chips quebra" style="margin:0;padding:0">{REFEICOES.map(([k, n]) => <button type="button" class="chip" aria-pressed={x.refeicoes.includes(k)} onClick={() => muda({ refeicoes: x.refeicoes.includes(k) ? x.refeicoes.filter((y) => y !== k) : [...x.refeicoes, k] })}>{n}</button>)}</div></div>
      <div class="linha"><label class="campo cresce">Tempo em minutos<input {...campo('minutos')} inputMode="numeric" maxLength={4} placeholder="Ex.: 40" /></label><label class="campo cresce">Rende<input {...campo('rende')} maxLength={40} /></label></div>
      <div role="group" aria-label="Dificuldade"><p class="peq suave" style="margin-bottom:8px">Dificuldade</p><div class="chips quebra" style="margin:0;padding:0">{NIVEIS.map((n, i) => <button type="button" class="chip" aria-pressed={x.nivel === i + 1} onClick={() => muda({ nivel: i + 1 })}>{n}</button>)}</div></div>
      <div><label class="campo">Ingredientes, um por linha<textarea {...campo('ingredientes')} rows={7} maxLength={7800} placeholder={'2 xícaras de fubá\n3 ovos\n1 colher (sopa) de manteiga\nSal a gosto'} /></label>
        {us.length > 0 && <div class="entendi" aria-live="polite"><p class="peq suave">Para comparar com o estoque, entendi:</p><div class="selos" style="margin-top:8px">{us.map((u) => <span class={`selo ${ehFora(u.k) ? 'ouro' : ''}`}>{u.nome ?? nomeDe(u.k)}{u.g && !u.chute ? ` · ${numeroBr(Math.round(u.g))} g` : ''}{u.opc ? ' · opcional' : ''}</span>)}</div>{fora.length > 0 && <p class="peq suave" style="margin-top:8px">{fora.length === 1 ? 'O item em amarelo eu não conheço: comparo só pelo nome, e ele fica' : 'Os itens em amarelo eu não conheço: comparo só pelo nome, e eles ficam'} fora do custo.</p>}</div>}</div>
      <label class="campo">Modo de preparo, um passo por linha<textarea {...campo('passos')} rows={8} maxLength={19000} placeholder={'Misture os secos.\nJunte os ovos e a manteiga.\nAsse por 40 minutos.'} /></label>
      <label class="campo">Dica (opcional)<textarea {...campo('dica')} rows={2} maxLength={1000} /></label>
      {falta.length > 0 && (mexeu || foto) && <p class="peq suave">Falta {falta.length > 1 ? `${falta.slice(0, -1).join(', ')} e ${falta.at(-1)}` : falta[0]}.</p>}{!s.online && <p class="erro-txt">Sem conexão. O que você escreveu fica guardado aqui até voltar.</p>}
      <button class="btn forte larga" disabled={falta.length > 0 || oc || !s.online}>{oc ? 'Guardando…' : 'Guardar receita'}</button></form></Pagina>;
}

export async function apagarComVolta(r, fechar) { if (await apagarReceita(r.id) === false) return; fechar(); recado(`${r.t}: apagada.`, [{ texto: 'Desfazer', f: async () => { if (await apagarReceita(r.id, false) !== false) recado('A receita voltou.'); } }]); }
