import type { Dia } from '@/domain/calendario';
import { combina, escreverLista } from '@/domain/notas';
import {
  alterar, avisoDePartilha, buscar, campoData, campoId, campoPara, centavos, comSemana, criar, dataHumana, deQuem, dia, inteiro, ler, lista, objeto, para, quando, quem, Recusa, simNao, talvez, texto, um,
  type Args, type Contexto, type Ferramenta, type Linha,
} from '../base';
import { campoPrioridade, prioridade } from './tarefas';

type Nota = Linha & { kind: string; title: string | null; body: string; entry_date: Dia | null; mood: string | null; tags: string[] };
type Lista = Linha & { name: string; category: string };
const TIPOS_DE_LISTA = { mercado: 'market', farmacia: 'pharmacy', casa: 'home', pets: 'pets', pessoal: 'personal', outra: 'other' } as const;
const NOME_DA_LISTA = { mercado: 'Mercado', farmacia: 'Farmácia', casa: 'Casa', pets: 'Pets', pessoal: 'Pessoal', outra: 'Compras' } as const;
const sufixo = (c: Contexto, l: Linha) => (l.visibility === 'private' ? '' : ` · ${deQuem(c, l)}`);

/** Módulos que a assistente lista e exclui. Nada fora daqui: nem tabela nem coluna vêm do modelo. */
const MODULOS = {
  tarefas: ['tasks', 'title', ['due_date', 'priority', 'status']], compromissos: ['events', 'title', ['starts_at']], habitos: ['habits', 'name', []], metas: ['goals', 'title', ['due_on']],
  projetos: ['projects', 'name', ['due_on']], tarefas_de_projeto: ['project_tasks', 'title', ['due_date', 'status']], listas_de_compras: ['shopping_lists', 'name', []], itens_de_compra: ['shopping_items', 'name', ['quantity', 'unit']],
  disciplinas: ['subjects', 'name', []], provas: ['exams', 'title', ['scheduled_at']], estudos: ['study_sessions', 'topic', ['starts_at', 'duration_minutes']], conteudos: ['study_topics', 'title', ['due_on', 'review_on']],
  viagens: ['trips', 'destination', ['starts_on', 'ends_on']], itens_de_viagem: ['trip_items', 'title', ['starts_at', 'kind']], pets: ['pets', 'name', ['species']], cuidados_com_pets: ['pet_care_records', 'title', ['due_at']],
  treinos: ['workouts', 'modality', ['starts_at', 'duration_minutes']], sono: ['sleep_logs', 'slept_at', ['slept_at', 'woke_at']],
} as const satisfies Record<string, readonly [string, string, readonly string[]]>;
type Modulo = keyof typeof MODULOS;
const campoModulo = um('Módulo', Object.keys(MODULOS));
const nomeDe = (m: Modulo, l: Linha): string => { const v = l[MODULOS[m][1]]; return m === 'sono' ? 'registro de sono' : typeof v === 'string' && v ? v : 'sem título'; };

async function listar(c: Contexto, a: Args, compartilhados: boolean) {
  const m = a.modulo as Modulo;
  const [tabela, , extras] = MODULOS[m];
  let q = c.db.from(tabela).select('*').order('created_at', { ascending: false }).limit(500);
  q = compartilhados ? q.neq('visibility', 'private') : q.eq('visibility', 'private');
  if (!a.incluir_concluidos) q = q.is('completed_at', null);
  const todos = await ler<Linha[]>(q);
  const l = a.busca ? todos.filter((x) => combina({ title: nomeDe(m, x), body: '', tags: [] }, String(a.busca))) : todos;
  return { dados: { total: l.length, itens: l.slice(0, 60).map((x) => ({
    id: x.id, titulo: nomeDe(m, x), ...Object.fromEntries((extras as readonly string[]).filter((k) => x[k] !== null).map((k) => [k, k.endsWith('_at') ? quando(c, x[k]) : /_(on|date)$/.test(k) ? comSemana(String(x[k])) : x[k]])),
    concluido: x.completed_at ? `por ${quem(c, x.completed_by) ?? 'alguém'}` : undefined, de_quem: deQuem(c, x), criado_por: compartilhados ? quem(c, x.created_by) ?? undefined : undefined,
  })) } };
}
const camposDaLista = { modulo: campoModulo, busca: talvez(texto('Palavras do título')), incluir_concluidos: simNao('true para trazer também os concluídos') };

function permiteLer(c: Contexto, diario: boolean) {
  if (diario && !c.leDiario) throw new Recusa('A pessoa não autorizou a leitura do diário. Explique que isso é ligado em Perfil, Memória e permissões, só se ela quiser.');
  if (!diario && !c.leNotas) throw new Recusa('A pessoa não autorizou a leitura das anotações. Explique que isso é ligado em Perfil, Memória e permissões, só se ela quiser.');
}

export const listas: Ferramenta[] = [
  { nome: 'list_shared_items', descricao: 'Lista o que é compartilhado pelo casal em um módulo.', campos: camposDaLista, executar: (c, a) => listar(c, a, true) },
  { nome: 'list_personal_items', descricao: 'Lista o que é privado da pessoa em um módulo.', campos: camposDaLista, executar: (c, a) => listar(c, a, false) },
  {
    nome: 'delete_item', descricao: 'Exclui um registro de qualquer módulo listável. Para compromissos use delete_event e para lançamentos delete_transaction. A pessoa confirma no aplicativo antes.', campos: { modulo: campoModulo, id: campoId },
    async sensivel(c, a) {
      const m = a.modulo as Modulo;
      if (m === 'compromissos') throw new Recusa('Use delete_event.');
      const l = await buscar(c, MODULOS[m][0], a.id);
      return { resumo: `Excluir “${nomeDe(m, l)}” e o que houver dentro${l.visibility === 'private' ? '' : ', que também some para o par'}`, visto: { tabela: MODULOS[m][0], id: l.id, updated_at: l.updated_at } };
    },
    async executar(c, a) {
      const m = a.modulo as Modulo;
      const l = await buscar(c, MODULOS[m][0], a.id);
      await ler(c.db.from(MODULOS[m][0]).delete().eq('id', l.id).select('id').single());
      return { dados: { ok: true }, cartao: { fez: 'excluiu', tabela: MODULOS[m][0], id: l.id, titulo: nomeDe(m, l) } };
    },
  },
  {
    nome: 'share_item', descricao: 'Compartilha com o par um registro privado. A pessoa confirma no aplicativo antes. Diário nunca é compartilhado.', campos: { modulo: um('Módulo', Object.keys(MODULOS).filter((m) => !['sono', 'treinos', 'itens_de_compra', 'tarefas_de_projeto', 'provas', 'estudos', 'conteudos', 'itens_de_viagem', 'cuidados_com_pets'].includes(m))), id: campoId },
    async sensivel(c, a) {
      const m = a.modulo as Modulo;
      const s = await avisoDePartilha(c, MODULOS[m][0], { id: a.id, para: 'nos_dois' }, (l) => nomeDe(m, l));
      if (!s) throw new Recusa('Este registro já é compartilhado.');
      return s;
    },
    async executar(c, a) {
      const m = a.modulo as Modulo;
      const n = await alterar(c, MODULOS[m][0], await buscar(c, MODULOS[m][0], a.id), para(c, 'nos_dois'));
      return { dados: { ok: true }, cartao: { fez: 'alterou', tabela: MODULOS[m][0], id: n.id, titulo: nomeDe(m, n), detalhe: 'Agora é compartilhado' } };
    },
  },
  {
    nome: 'create_note', descricao: 'Guarda uma anotação, ideia, lista ou entrada de diário. O diário é sempre privado.',
    campos: { tipo: um('Tipo', ['anotacao', 'ideia', 'lista', 'diario']), titulo: talvez(texto('Título')), texto: texto('Conteúdo, com as palavras da pessoa'), itens: lista('Itens, só quando tipo = lista', { type: 'string' }), etiquetas: lista('Etiquetas', { type: 'string' }), para: campoPara },
    async executar(c, a) {
      const diario = a.tipo === 'diario';
      if (diario && a.para !== 'so_eu') throw new Recusa('O diário é sempre privado.');
      const corpo = a.tipo === 'lista' ? escreverLista((a.itens as string[]).filter((x) => x.trim()).map((t) => ({ texto: t.replace(/\n/g, ' '), feito: false }))) : String(a.texto);
      if (!corpo.trim() && !a.titulo) throw new Recusa('A anotação está vazia.');
      const n = await criar(c, 'notes', { kind: { anotacao: 'note', ideia: 'idea', lista: 'list', diario: 'diary' }[a.tipo as 'ideia'], title: a.titulo, body: corpo, tags: (a.etiquetas as string[]).slice(0, 10), entry_date: diario ? c.hoje : null, ...para(c, a.para) }) as Nota;
      return { dados: { id: n.id }, cartao: { fez: 'criou', tabela: diario ? 'diario' : 'notes', id: n.id, titulo: n.title ?? (diario ? 'Entrada no diário' : corpo.slice(0, 60)), detalhe: `${{ note: 'Anotação', idea: 'Ideia', list: 'Lista', diary: 'Diário' }[n.kind as 'note']}${sufixo(c, n)}` } };
    },
  },
  {
    nome: 'read_notes', descricao: 'Lê anotações para resumir, organizar ou responder. Só funciona se a pessoa autorizou.', campos: { busca: talvez(texto('Palavras a procurar')) },
    async executar(c, a) {
      permiteLer(c, false);
      const l = (await ler<Nota[]>(c.db.from('notes').select('*').neq('kind', 'diary').order('updated_at', { ascending: false }).limit(300))).filter((n) => !a.busca || combina(n, String(a.busca)));
      return { dados: { total: l.length, anotacoes: l.slice(0, 20).map((n) => ({ id: n.id, titulo: n.title, texto: n.body.slice(0, 1500), etiquetas: n.tags, de_quem: deQuem(c, n) })) } };
    },
  },
  {
    nome: 'read_diary', descricao: 'Lê o diário da própria pessoa para resumir ou organizar. Só funciona se ela autorizou. Não interprete saúde nem faça diagnóstico.', campos: { de: campoData('Primeiro dia'), ate: campoData('Último dia') },
    async executar(c, a) {
      permiteLer(c, true);
      const l = await ler<Nota[]>(c.db.from('notes').select('*').eq('kind', 'diary').eq('owner_id', c.eu.id).gte('entry_date', dia(a.de)).lte('entry_date', dia(a.ate)).order('entry_date').limit(60));
      return { dados: l.map((n) => ({ dia: n.entry_date && comSemana(n.entry_date), humor: n.mood ?? undefined, titulo: n.title ?? undefined, texto: n.body.slice(0, 2000) })) };
    },
  },
  {
    nome: 'create_shopping_item', descricao: 'Inclui itens em uma lista de compras. Usa a lista aberta daquele tipo ou cria uma.',
    campos: { itens: lista('Itens', objeto({ nome: texto('Produto'), quantidade: talvez(inteiro('Quantidade, null para 1')), unidade: talvez(texto('Unidade, por exemplo kg')) })), tipo: um('Tipo da lista', Object.keys(TIPOS_DE_LISTA)), lista_id: talvez(texto('Id da lista, se já souber qual é')), para: um('Se precisar criar a lista: so_eu ou nos_dois', ['so_eu', 'nos_dois']) },
    async executar(c, a) {
      const itens = a.itens as { nome: string; quantidade: number | null; unidade: string | null }[];
      if (!itens.length || itens.some((i) => !i.nome.trim() || (i.quantidade !== null && i.quantidade < 1))) throw new Recusa('Diga o que falta comprar.');
      const tipo = a.tipo as keyof typeof TIPOS_DE_LISTA;
      let l: Lista;
      if (a.lista_id) l = await buscar(c, 'shopping_lists', a.lista_id) as Lista;
      else {
        const abertas = (await ler<Lista[]>(c.db.from('shopping_lists').select('*').eq('category', TIPOS_DE_LISTA[tipo]).is('completed_at', null).order('created_at', { ascending: false }).limit(50))).filter((x) => (x.visibility === 'private') === (a.para === 'so_eu'));
        if (abertas.length > 1) throw new Recusa(`Pergunte em qual lista: ${abertas.map((x) => `${x.name} (id ${x.id})`).join('; ')}.`);
        l = abertas[0] ?? await criar(c, 'shopping_lists', { name: NOME_DA_LISTA[tipo], category: TIPOS_DE_LISTA[tipo], ...para(c, a.para) }) as Lista;
      }
      const s = await ler<Linha[]>(c.db.from('shopping_items').insert(itens.slice(0, 50).map((i) => ({ list_id: l.id, name: i.nome, quantity: i.quantidade ?? 1, unit: i.unidade })) as never).select());
      return { dados: { lista_id: l.id, incluidos: s.length }, cartao: { fez: 'criou', tabela: 'shopping_lists', id: l.id, titulo: s.map((x) => String(x.name)).join(', '), detalhe: `Na lista ${l.name}${sufixo(c, l)}` } };
    },
  },
  {
    nome: 'complete_shopping_item', descricao: 'Marca um item de compra como comprado.', campos: { id: campoId },
    async executar(c, a) {
      const i = await buscar(c, 'shopping_items', a.id);
      const n = await alterar(c, 'shopping_items', i, { completed_at: c.agora.toISOString() });
      return { dados: { ok: true }, cartao: { fez: 'concluiu', tabela: 'shopping_lists', id: String(n.list_id), titulo: String(n.name), detalhe: 'Comprado' } };
    },
  },
  {
    nome: 'create_project', descricao: 'Cria um projeto, com tarefas se a pessoa pediu.', campos: { nome: texto('Nome'), descricao: talvez(texto('Descrição')), prazo: talvez(campoData('Prazo')), prioridade: campoPrioridade, tarefas: lista('Tarefas do projeto', { type: 'string' }), para: campoPara },
    async executar(c, a) {
      const p = await criar(c, 'projects', { name: a.nome, description: a.descricao, due_on: a.prazo ? dia(a.prazo) : null, priority: prioridade(a.prioridade), ...para(c, a.para) });
      const t = (a.tarefas as string[]).filter((x) => x.trim()).slice(0, 40);
      const salvas = t.length ? (await c.db.from('project_tasks').insert(t.map((title, position) => ({ project_id: p.id, title, position })) as never).select('id')).data?.length ?? 0 : 0;
      return { dados: { id: p.id, tarefas_criadas: salvas, tarefas_pedidas: t.length }, cartao: { fez: 'criou', tabela: 'projects', id: p.id, titulo: String(p.name), detalhe: [a.prazo ? `Até ${dataHumana(dia(a.prazo))}` : 'Sem prazo', salvas ? `${salvas} ${salvas === 1 ? 'tarefa' : 'tarefas'}` : '', p.visibility === 'private' ? '' : deQuem(c, p)].filter(Boolean).join(' · ') } };
    },
  },
  {
    nome: 'create_trip', descricao: 'Cria uma viagem, com itens de bagagem ou roteiro se a pessoa pediu.', campos: { destino: texto('Destino'), ida: talvez(campoData('Ida')), volta: talvez(campoData('Volta')), orcamento: talvez(texto('Orçamento em reais, como a pessoa disse')), bagagem: lista('O que levar', { type: 'string' }), para: campoPara },
    async executar(c, a) {
      const [ida, volta] = [a.ida ? dia(a.ida) : null, a.volta ? dia(a.volta) : null];
      if (ida && volta && volta < ida) throw new Recusa('A volta está antes da ida.');
      const v = await criar(c, 'trips', { destination: a.destino, starts_on: ida, ends_on: volta, budget_cents: a.orcamento ? centavos(a.orcamento) : null, ...para(c, a.para) });
      const b = (a.bagagem as string[]).filter((x) => x.trim()).slice(0, 60);
      const salvos = b.length ? (await c.db.from('trip_items').insert(b.map((title) => ({ trip_id: v.id, kind: 'packing', title })) as never).select('id')).data?.length ?? 0 : 0;
      return { dados: { id: v.id, itens_criados: salvos, itens_pedidos: b.length }, cartao: { fez: 'criou', tabela: 'trips', id: v.id, titulo: String(v.destination), detalhe: [ida ? dataHumana(ida) : 'Sem data', salvos ? `${salvos} na bagagem` : '', v.visibility === 'private' ? '' : deQuem(c, v)].filter(Boolean).join(' · ') } };
    },
  },
  {
    nome: 'remember', descricao: 'Guarda na memória uma preferência, rotina ou objetivo duradouro que a pessoa contou. Só o que ela disse; nada de senhas, saúde ou suposições. Memória do casal só se ela pediu.',
    campos: { tipo: um('Tipo', ['preferencia', 'rotina', 'objetivo', 'outro']), conteudo: texto('Uma frase curta'), do_casal: simNao('true só se a pessoa quer que o par também veja') },
    async executar(c, a) {
      const m = await criar(c, 'assistant_memories', { category: { preferencia: 'preference', rotina: 'routine', objetivo: 'goal', outro: 'other' }[a.tipo as 'rotina'], content: String(a.conteudo).slice(0, 500), ...para(c, a.do_casal ? 'nos_dois' : 'so_eu') });
      return { dados: { id: m.id }, cartao: { fez: 'criou', tabela: 'assistant_memories', id: m.id, titulo: String(m.content), detalhe: a.do_casal ? 'Memória do casal' : 'Memória só sua' } };
    },
  },
];
