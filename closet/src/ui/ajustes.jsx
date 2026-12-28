import { useRef, useState } from 'preact/hooks';
import { Bloco, Btn, Campo, Chips, Icon, Pagina, Sel, aviso, confirmar, tentar } from './kit.jsx';
import { Cidade } from './viagens.jsx';
import { ROTINA } from './inicio.jsx';
import { conexao, desconectar, sair, salvarPerfil, trocarSenha } from '../dados.js';
import { usarLeve, useFila } from '../fila.js';
import { ESTILOS, OCASIOES } from '../nucleo/vocabulario.js';
import { CARTELAS } from '../nucleo/cores.js';
import { exportar, restaurar } from '../backup.js';
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export function Ajustes({ d }) {
  const p = d.perfil, q = useFila(), [nome, setNome] = useState(p.nome), [cid, setCid] = useState(p.cidade), [pct, setPct] = useState(null), [zip, setZip] = useState(null), [senha, setSenha] = useState(''), arq = useRef(), s = (x) => tentar(() => salvarPerfil(x));
  const guardar = () => { const f = zip; if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer: coarse)').matches) return navigator.share({ files: [f] }).catch((e) => e.name !== 'AbortError' && aviso('Não consegui abrir o compartilhamento.')); const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  return <Pagina titulo="Ajustes">
    <section><h3>Sobre você</h3><Campo rotulo="Como quer que eu chame você"><input value={nome} autocomplete="given-name" onInput={(e) => setNome(e.target.value)} onBlur={() => nome.trim() !== p.nome && s({ nome: nome.trim() })} /></Campo>
      <Bloco rotulo="Estilos de que mais gosta"><Chips quebra varios itens={ESTILOS} valor={p.estilos} set={(v) => s({ estilos: v })} rotulo="Estilos" /></Bloco>
      <Sel rotulo="Coloração pessoal" itens={CARTELAS.map(([id, n]) => ({ id, nome: n }))} valor={p.cartela} set={(v) => s({ cartela: v })} />
      <Cidade rotulo="Sua cidade" valor={cid} set={(c) => { setCid(c); if (c) s({ cidade: c }); }} /></section>
    <section><h3>Sua rotina</h3><p class="nota">Uso como ponto de partida para o look de cada dia.</p><div class="rotina">{[1, 2, 3, 4, 5, 6, 0].map((i) => <label key={i}><span>{DIAS[i]}</span><select value={p.rotina?.[i] || ROTINA[i]} onChange={(e) => s({ rotina: { ...p.rotina, [i]: e.target.value } })}>{OCASIOES.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select></label>)}</div></section>
    <section><h3>Backup</h3><p class="nota">Um arquivo com todas as peças, fotos, looks, viagens e histórico.</p>{pct != null && <progress max="1" value={pct} aria-label="Andamento" />}
      <div class="acoes">{zip ? <Btn onClick={guardar}>Guardar arquivo ({Math.max(1, Math.round(zip.size / 1e6))} MB)</Btn> : <Btn ocupado={pct != null} onClick={() => tentar(async () => { setPct(0); try { const r = await exportar(setPct); setZip(r.arquivo); aviso(r.faltou ? `Backup pronto, mas ${r.faltou} fotos não puderam ser baixadas.` : 'Backup pronto'); } finally { setPct(null); } })}>Criar backup</Btn>}<Btn k="linha" disabled={pct != null} onClick={() => arq.current.click()}>Restaurar</Btn></div>
      <input ref={arq} type="file" accept=".zip,application/zip" hidden onChange={async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f || !(await confirmar({ titulo: 'Restaurar backup', texto: 'O conteúdo do arquivo será juntado ao closet atual. Itens iguais voltam a ficar como estavam no backup.', ok: 'Restaurar' }))) return; tentar(async () => { setPct(0); try { const n = await restaurar(f, setPct); aviso(`${n} ${n === 1 ? 'peça restaurada' : 'peças restauradas'}`); } finally { setPct(null); } }); }} /></section>
    <section><h3>Inteligência artificial</h3><label class="liga"><input type="checkbox" checked={q.leve} onChange={(e) => usarLeve(e.target.checked)} /><span><b>Recorte leve</b><small>Mais rápido e com menos detalhe. Ligue se o app fechar sozinho ao processar fotos.</small></span></label>
      <p class="nota">O recorte, o reconhecimento e a stylist rodam neste aparelho, sem custo. Suas fotos não vão para nenhum serviço de IA.</p></section>
    <section><h3>Conta</h3><p class="nota">{d.sessao.user.email}</p><form class="com-botao" onSubmit={(e) => { e.preventDefault(); if (senha.length < 8) return aviso('Use pelo menos 8 caracteres.'); tentar(async () => { await trocarSenha(senha); setSenha(''); aviso('Senha alterada'); }); }}><input type="password" autocomplete="new-password" aria-label="Nova senha" placeholder="Nova senha" value={senha} onInput={(e) => setSenha(e.target.value)} /><button type="submit">Trocar</button></form>
      <div class="menu"><button type="button" onClick={async () => { if (await confirmar({ titulo: 'Sair', texto: q.itens.length ? `${q.itens.length} ${q.itens.length === 1 ? 'foto ainda não salva será descartada' : 'fotos ainda não salvas serão descartadas'}. O resto continua guardado na sua conta.` : 'Seu closet continua guardado na sua conta.', ok: 'Sair' })) { await tentar(sair); location.reload(); } }}><Icon n="back" />Sair deste aparelho</button>{!conexao()?.fixa && <button type="button" onClick={async () => { if (await confirmar({ titulo: 'Trocar de banco', texto: 'Este aparelho deixa de usar o Supabase atual. Nada é apagado lá.', ok: 'Trocar' })) { await tentar(sair); desconectar(); location.reload(); } }}><Icon n="trocar" />Usar outro projeto Supabase</button>}</div></section>
  </Pagina>;
}
