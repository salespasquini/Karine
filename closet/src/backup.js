// Backup em .zip: dados.json primeiro, depois as fotos. Lido e escrito aos poucos, para caber na memória do celular.
import { Unzip, UnzipInflate, Zip, ZipDeflate, ZipPassThrough, strFromU8, strToU8 } from 'fflate';
import { E, TABELAS, baixarFoto, bruto, carregar } from './dados.js';
import { iso } from './nucleo/datas.js';
const FOTOS = ['foto_original', 'foto_tratada', 'miniatura'], TIPO = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' }, semDono = ({ user_id: _, ...x }) => x;
export async function exportar(andar) {
  const partes = []; let falhou = null, faltou = 0; const z = new Zip((e, d) => { if (e) falhou = e; else partes.push(new Blob([d])); });
  const j = new ZipDeflate('dados.json'); z.add(j); j.push(strToU8(JSON.stringify({ app: 'alinho', versao: 1, em: new Date().toISOString(), ...Object.fromEntries(TABELAS.map((t) => [t, E[t]])) })), true);
  const cs = E.pecas.flatMap((p) => FOTOS.map((k) => p[k])).filter(Boolean); let n = 0;
  for (const c of cs) { try { const b = new Uint8Array(await (await baixarFoto(c)).arrayBuffer()), f = new ZipPassThrough('fotos/' + c.split('/').slice(1).join('/')); z.add(f); f.push(b, true); } catch { faltou++; } andar(++n / cs.length); if (falhou) throw falhou; }
  z.end(); return { arquivo: new File(partes, `alinho-${iso()}.zip`, { type: 'application/zip' }), faltou };
}
// Junta as linhas ao que já existe: o que tem o mesmo id é substituído, nada é apagado.
export function preparar(dados, atuais) {
  if (dados?.app !== 'alinho') throw new Error('Este arquivo não é um backup do Alinho.');
  const dias = new Map(atuais.planos.filter((p) => p.tipo === 'dia').map((p) => [p.data, p.id])); return { ...Object.fromEntries(['pecas', 'looks', 'usos', 'reacoes', 'planos', 'viagens'].map((t) => [t, (dados[t] || []).map(semDono)])), planos: (dados.planos || []).map(semDono).filter((p) => p.tipo !== 'dia' || !dias.has(p.data) || dias.get(p.data) === p.id), perfil: semDono(dados.perfil || {}) };
}
const trocarPasta = (c, uid) => (c ? [uid, ...c.split('/').slice(1)].join('/') : '');
export async function restaurar(arquivo, andar) {
  const sb = bruto(), uid = E.sessao.user.id; let D = null, erro = null, lidos = 0; const prontos = [];
  const u = new Unzip((f) => { const ps = []; f.ondata = (e, d, fim) => { if (e) { erro = e; return; } ps.push(d); if (fim) { const b = new Uint8Array(ps.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of ps) { b.set(x, o); o += x.length; } prontos.push([f.name, b]); } }; f.start(); }); u.register(UnzipInflate);
  const gravar = async () => { while (prontos.length) { const [nome, b] = prontos.shift(); if (nome === 'dados.json') D = preparar(JSON.parse(strFromU8(b)), E); else if (!D) throw new Error('Este arquivo não é um backup do Alinho.'); else if (/^fotos\/[\w-]+\/[\w.-]+$/.test(nome)) { const { error } = await sb.storage.from('closet').upload(uid + nome.slice(5), new Blob([b], { type: TIPO[nome.split('.').pop()] || 'image/jpeg' }), { upsert: true, contentType: TIPO[nome.split('.').pop()] || 'image/jpeg' }); if (error) throw new Error('Não consegui enviar as fotos: ' + error.message); } } };
  const rd = arquivo.stream().getReader();
  try { for (;;) { const { done, value } = await rd.read(); if (done) { u.push(new Uint8Array(0), true); await gravar(); break; } lidos += value.length; u.push(value); if (erro) throw erro; await gravar(); andar(lidos / arquivo.size); } } catch (e) { throw /zip|invalid|unexpected/i.test(e.message) ? new Error('Não consegui ler este arquivo de backup.') : e; }
  if (!D) throw new Error('Este arquivo não é um backup do Alinho.');
  D.pecas = D.pecas.map((p) => ({ ...p, ...Object.fromEntries(FOTOS.map((k) => [k, trocarPasta(p[k], uid)])) }));
  for (const t of ['pecas', 'looks', 'usos', 'reacoes', 'planos', 'viagens']) for (let i = 0; i < D[t].length; i += 200) { const { error } = await sb.from(t).upsert(D[t].slice(i, i + 200)); if (error) throw new Error(`Não consegui restaurar ${t}: ${error.message}`); }
  if (Object.keys(D.perfil).length) { const { error } = await sb.from('perfil').upsert({ ...D.perfil, user_id: uid }); if (error) throw new Error('Não consegui restaurar o perfil: ' + error.message); }
  await carregar(); return D.pecas.length;
}
