// Fonte padrão: o closet inteiro mora neste aparelho. Sem conta, sem servidor e sem nada que possa cobrar.
// Fica em um banco separado da cópia da nuvem, para que sair de uma conta nunca apague o closet local.
import Dexie from 'dexie';
import { iso } from '../nucleo/datas.js';
export const banco = new Dexie('alinho-closet');
banco.version(1).stores({ pecas: 'id', looks: 'id', usos: 'id', reacoes: 'id', planos: 'id', viagens: 'id', perfil: 'id', fotos: 'caminho' });
// Os mesmos valores iniciais das tabelas em supabase/migrations
const INICIAL = {
  pecas: () => ({ nome: '', tipo_acessorio: '', cor: 'preto', hex: '#1b1b1d', cores: [], estampa: 'lisa', tecido: '', modelagem: '', comprimento: '', gola: '', manga: '', salto: '', estilos: [], ocasioes: [], estacoes: [], formalidade: 3, calor: 1, proporcao: 0.8, detalhes: '', favorita: false, disponivel: true, manuais: [], vetor: '', corte: [0, 0, 1, 1], foto_original: '', foto_tratada: '', miniatura: '', melhoria: null }),
  looks: () => ({ nome: '', composicao: [], ocasiao: '', estilo: '', justificativa: '', observacoes: '', origem: 'manual', favorito: false }),
  usos: () => ({ look_id: null, ocasiao: '' }),
  reacoes: () => ({ data: iso(), peca_id: null, ocasiao: '' }),
  planos: () => ({ tipo: 'plano', titulo: '', ocasiao: '', pecas: [], composicao: [], look_id: null, justificativa: '', situacao: 'sugerido', recusados: [] }),
  viagens: () => ({ lugar: null, tipo: 'lazer', atividades: [], especiais: [], clima: {}, dias: [], excluir: [], extras: [], guardados: [] }),
};
const recente = (a, b) => (a.criado_em < b.criado_em ? 1 : a.criado_em > b.criado_em ? -1 : a.id < b.id ? -1 : 1);
const nova = (t, l) => ({ id: crypto.randomUUID(), criado_em: new Date().toISOString(), ...INICIAL[t](), ...JSON.parse(JSON.stringify(l)) });
export const traduzir = (e) => (/quota/i.test(`${e?.name} ${e?.inner?.name} ${e?.message}`) ? new Error('O aparelho está sem espaço. Libere espaço e tente de novo; nada do que já estava salvo foi perdido.') : new Error('Não consegui salvar neste aparelho: ' + (e?.message || e)));
const faz = (f) => f().catch((e) => { throw traduzir(e); });
// Um look excluído continua no histórico e nos planos, só sem a ligação
const soltar = (id) => Promise.all(['usos', 'planos'].map((t) => banco[t].filter((x) => x.look_id === id).modify({ look_id: null })));
export const aparelho = {
  local: true, dono: () => 'aparelho',
  ler: async (t) => (t === 'perfil' ? banco.perfil.get('eu') : (await banco[t].toArray()).sort(recente)),
  inserir: (t, l) => faz(() => banco.transaction('rw', banco[t], async () => { const n = nova(t, l); if (t === 'planos' && n.tipo === 'dia') await banco.planos.filter((p) => p.tipo === 'dia' && p.data === n.data).delete(); await banco[t].add(n); return n; })),
  atualizar: (t, id, p) => faz(() => banco[t].update(id, JSON.parse(JSON.stringify(p)))),
  remover: (t, id) => faz(() => banco.transaction('rw', [banco[t], banco.usos, banco.planos], async () => { await banco[t].delete(id); if (t === 'looks') await soltar(id); })),
  perfil: (p) => faz(async () => { await banco.perfil.put({ ...(await banco.perfil.get('eu')), ...JSON.parse(JSON.stringify(p)), id: 'eu' }); }),
  juntar: (t, ls) => faz(() => banco[t].bulkPut(ls.map((l) => nova(t, l)))),
  // ArrayBuffer em vez de Blob: no iOS é o formato mais confiável
  gravarFoto: (caminho, blob) => faz(async () => { await banco.fotos.put({ caminho, tipo: blob.type, buf: await blob.arrayBuffer() }); }),
  lerFoto: async (c) => { const f = await banco.fotos.get(c); if (!f) throw new Error('Foto não encontrada neste aparelho.'); return new Blob([f.buf], { type: f.tipo }); },
  apagarFotos: (cs) => banco.fotos.bulkDelete(cs),
};
export const apagarTudo = () => banco.transaction('rw', banco.tables, () => Promise.all(banco.tables.map((t) => t.clear())));
