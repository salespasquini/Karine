export type Evento = {
  id: number;
  table_name: string;
  record_id: string;
  label: string | null;
  action: 'created' | 'updated' | 'completed' | 'reopened' | 'deleted' | 'shared' | 'unshared';
  actor_id: string | null;
  changes: Record<string, unknown>;
  created_at: string;
};
const verbos: Record<Evento['action'], string> = {
  created: 'criou', updated: 'alterou', completed: 'concluiu', reopened: 'reabriu', deleted: 'excluiu',
  shared: 'compartilhou', unshared: 'deixou de compartilhar',
};
const campos: Record<string, string> = {
  title: 'o título', name: 'o nome', body: 'o texto', description: 'a descrição',
  starts_at: 'o horário', ends_at: 'o horário', all_day: 'o horário', timezone: 'o horário', location: 'o local', category: 'a categoria',
  recurrence_rule: 'a repetição', excluded_dates: 'os dias da série', due_date: 'o prazo', due_time: 'o prazo', priority: 'a prioridade', status: 'o andamento',
  // Definir ou tirar responsável mexe nas duas colunas; para a pessoa é uma mudança só.
  assigned_to: 'o responsável', visibility: 'o responsável',
};

function juntar(itens: string[]): string {
  return itens.length < 2 ? (itens[0] ?? '') : `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

/** “Bruno alterou o título e o texto de “Lista”” */
export function descreverEvento(e: Evento, nomes: Record<string, string>): string {
  const quem = (e.actor_id && nomes[e.actor_id]) || 'Alguém';
  const oque = e.label ? `“${e.label}”` : 'um item sem título';
  if (e.action !== 'updated') return `${quem} ${verbos[e.action]} ${oque}`;
  const mudou = [...new Set(Object.keys(e.changes).map((c) => campos[c] ?? 'detalhes'))];
  return `${quem} alterou ${juntar(mudou)} de ${oque}`;
}
