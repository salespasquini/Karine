// Backup em .zip: dados.json primeiro, depois as fotos. Lido e escrito aos poucos, para caber na memória do celular.
import { Unzip, UnzipInflate, Zip, ZipDeflate, ZipPassThrough, strFromU8, strToU8 } from 'fflate';
import { E, TABELAS, arquivosDe, baixarFoto, carregar, fonte } from './dados.js';
import { iso } from './nucleo/datas.js';
const semPerfil = ({ user_id: _, id: __, ...x }) => x, FOTOS = ['foto_original', 'foto_tratada', 'miniatura'], TIPO = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' }, semDono = ({ user_id: _, ...x }) => x;
// Lembrete: há o que perder e o último arquivo está velho
export const situacao = () => { const em = +localStorage.getItem('alinho-backup') || 0, mudancas = +(localStorage.getItem('alinho-mudancas') || 0), dias = em ? Math.floor((Date.now() - em) / 864e5) : null; return { em, dias, mudancas, vencido: mudancas >= 20 || (mudancas >= 5 && (dias == null || dias >= 14)) }; };
export const marcarBackup = () => { localStorage.setItem('alinho-backup', Date.now()); localStorage.setItem('alinho-mudancas', '0'); };
export async function exportar(andar) {
  const partes = []; let falhou = null, faltou = 0; const z = new Zip((e, d) => { if (e) falhou = e; else partes.push(new Blob([d])); });
  const j = new ZipDeflate('dados.json'); z.add(j); j.push(strToU8(JSON.stringify({ app: 'alinho', versao: 1, em: new Date().toISOString(), ...Object.fromEntries(TABELAS.map((t) => [t, t === 'perfil' ? semPerfil(E.perfil) : E[t]])) })), true);
  const cs = E.pecas.flatMap(arquivosDe); let n = 0;
  for (const c of cs) { try { const b = new Uint8Array(await (await baixarFoto(c)).arrayBuffer()), f = new ZipPassThrough('fotos/' + c.split('/').slice(1).join('/')); z.add(f); f.push(b, true); } catch { faltou++; } andar(++n / cs.length); if (falhou) throw falhou; }
  z.end(); return { arquivo: new File(partes, `alinho-${iso()}.zip`, { type: 'application/zip' }), faltou };
}
// Junta as linhas ao que já existe: o que tem o mesmo id é substituído, nada é apagado.
export function preparar(dados, atuais) {
  if (dados?.app !== 'alinho') throw new Error('Este arquivo não é um backup do Alinho.');
  const dias = new Map(atuais.planos.filter((p) => p.tipo === 'dia').map((p) => [p.data, p.id])); return { ...Object.fromEntries(['pecas', 'looks', 'usos', 'reacoes', 'planos', 'viagens'].map((t) => [t, (dados[t] || []).map(semDono)])), planos: (dados.planos || []).map(semDono).filter((p) => p.tipo !== 'dia' || !dias.has(p.data) || dias.get(p.data) === p.id), perfil: semPerfil(dados.perfil || {}) };
}
const trocarPasta = (c, uid) => (c ? [uid, ...c.split('/').slice(1)].join('/') : '');
export async function restaurar(arquivo, andar) {
  const B = fonte(), uid = B.dono(); let D = null, erro = null, lidos = 0; const prontos = [];
  const u = new Unzip((f) => { const ps = []; f.ondata = (e, d, fim) => { if (e) { erro = e; return; } ps.push(d); if (fim) { const b = new Uint8Array(ps.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of ps) { b.set(x, o); o += x.length; } prontos.push([f.name, b]); } }; f.start(); }); u.register(UnzipInflate);
  const gravar = async () => { while (prontos.length) { const [nome, b] = prontos.shift(); if (nome === 'dados.json') D = preparar(JSON.parse(strFromU8(b)), E); else if (!D) throw new Error('Este arquivo não é um backup do Alinho.'); else if (/^fotos\/[\w-]+\/[\w.-]+$/.test(nome)) { await B.gravarFoto(uid + nome.slice(5), new Blob([b], { type: TIPO[nome.split('.').pop()] || 'image/jpeg' })); } } };
  const rd = arquivo.stream().getReader();
  try { for (;;) { const { done, value } = await rd.read(); if (done) { u.push(new Uint8Array(0), true); await gravar(); break; } lidos += value.length; u.push(value); if (erro) throw erro; await gravar(); andar(lidos / arquivo.size); } } catch (e) { throw /zip|invalid|unexpected/i.test(e.message) ? new Error('Não consegui ler este arquivo de backup.') : e; }
  if (!D) throw new Error('Este arquivo não é um backup do Alinho.');
  D.pecas = D.pecas.map((p) => ({ ...p, ...Object.fromEntries(FOTOS.map((k) => [k, trocarPasta(p[k], uid)])), ...(p.melhoria ? { melhoria: { ...p.melhoria, recorte: trocarPasta(p.melhoria.recorte, uid), mini: trocarPasta(p.melhoria.mini, uid) } } : {}) }));
  for (const t of ['pecas', 'looks', 'usos', 'reacoes', 'planos', 'viagens']) for (let i = 0; i < D[t].length; i += 200) await B.juntar(t, D[t].slice(i, i + 200));
  if (Object.keys(D.perfil).length) await B.perfil(D.perfil);
  await carregar(); return D.pecas.length;
}
