import { useRouter, type Href } from 'expo-router';
import type { SymbolViewProps } from 'expo-symbols';

import { diaCurto, noFuso, somarDias, type Dia } from '@/domain/calendario';
import { primeiroNome } from '@/domain/pessoa';
import { useEspaco } from '@/services/espaco';
import { usePrazos, type Prazo } from '@/services/prazos';
import type { Area } from '@/services/registros';
import { useAgora } from '@/services/usar-agora';
import { Linha } from './componentes';
import { Lista } from './itens';

const telas: Record<string, string> = {
  exams: '/estudos/prova/', study_sessions: '/estudos/sessao/', study_topics: '/estudos/conteudo/', pet_care_records: '/pets/cuidado/',
  trips: '/viagens/', trip_items: '/viagens/item/', goals: '/metas/', projects: '/projetos/', project_tasks: '/projetos/tarefa/',
  events: '/compromissos/', tasks: '/tarefas/', transactions: '/financas/', invoices: '/financas/fatura/', habits: '/habitos/',
  accounts: '/financas/conta/', credit_cards: '/financas/cartao/', notes: '/notas/', diario: '/diario/', shopping_lists: '/compras/', shopping_items: '/compras/item/', subjects: '/estudos/', pets: '/pets/', assistant_memories: '/memoria/',
};
/** Endereço da tela de um registro. Null quando a tabela não tem tela própria. */
export const telaDe = (tabela: string, id: string): Href | null => (telas[tabela] ? (telas[tabela] + id) as Href : null);

const tipos: Record<Prazo['kind'], [string, SymbolViewProps['name']]> = {
  exam: ['prova', { ios: 'graduationcap', android: 'school', web: 'school' }], assignment: ['entrega', { ios: 'doc.text', android: 'description', web: 'description' }],
  study: ['estudo', { ios: 'book', android: 'book', web: 'book' }], review: ['revisão', { ios: 'book', android: 'book', web: 'book' }], topic: ['conteúdo', { ios: 'book', android: 'book', web: 'book' }],
  pet_care: ['pet', { ios: 'pawprint', android: 'pets', web: 'pets' }], trip_start: ['viagem', { ios: 'airplane', android: 'flight', web: 'flight' }], trip_end: ['viagem', { ios: 'airplane', android: 'flight', web: 'flight' }],
  trip_item: ['viagem', { ios: 'airplane', android: 'flight', web: 'flight' }], goal: ['meta', { ios: 'flag', android: 'flag', web: 'flag' }],
  project: ['projeto', { ios: 'briefcase', android: 'work', web: 'work' }], project_task: ['projeto', { ios: 'briefcase', android: 'work', web: 'work' }],
};
export function LinhaPrazo({ p, comDia }: { p: Prazo; comDia?: Dia }) {
  const { fuso } = useAgora();
  const { nomes } = useEspaco();
  const router = useRouter();
  const [nome, icone] = tipos[p.kind];
  const texto = [comDia ? diaCurto(p.day, comDia) : null, p.at ? noFuso(p.at, fuso).hora : null, nome, p.assigned_to ? `com ${primeiroNome(nomes[p.assigned_to] ?? 'conta removida')}` : null].filter(Boolean).join(' · ');
  return <Linha titulo={p.title} detalhe={texto} icone={icone} onPress={() => { const h = telaDe(p.record_table, p.record_id); if (h) router.push(h); }} />;
}

export function ProximosPrazos({ tipos: quais, area, dias, limite = 5, vazio }: { tipos: readonly Prazo['kind'][]; area?: Area; dias: number; limite?: number; vazio: string }) {
  const { hoje, fuso } = useAgora();
  const c = usePrazos(hoje, somarDias(hoje, dias), fuso);
  const lista = c.dados?.filter((p) => quais.includes(p.kind) && (!area || (area === 'minha') === (p.visibility === 'private'))) ?? null;
  return <Lista c={{ ...c, dados: lista }} vazio={vazio}>{(l) => l.slice(0, limite).map((p) => <LinhaPrazo key={`${p.kind}${p.record_id}`} p={p} comDia={hoje} />)}</Lista>;
}
