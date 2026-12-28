const FINANCAS = 'transactions';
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
  recurrence_rule: 'a repetição', excluded_dates: 'os dias da série', reminder_minutes: 'os lembretes', due_date: 'o prazo', due_time: 'o prazo', priority: 'a prioridade', status: 'o andamento',
  amount_cents: 'o valor', limit_cents: 'o limite', opening_balance_cents: 'o saldo inicial', payer_id: 'quem pagou', kind: 'o tipo',
  occurred_on: 'a data', due_on: 'o vencimento', settled: 'o vencimento', installments: 'as parcelas', invoice_shift: 'a fatura', payment_method: 'a forma de pagamento',
  account_id: 'a conta', to_account_id: 'a conta', credit_card_id: 'o cartão', notes: 'as observações', closing_day: 'o fechamento', due_day: 'o vencimento', archived_at: 'o arquivamento',
  weekdays: 'os dias', target_count: 'a quantidade', unit: 'a unidade', reminder_times: 'os horários', period: 'o período', target_value: 'o alvo', current_value: 'o progresso',
  tags: 'as etiquetas', favorite: 'os favoritos', quantity: 'a quantidade', room: 'o cômodo',
  scheduled_at: 'a data', topics: 'o conteúdo', grade: 'a nota', weight: 'o peso', stage: 'a etapa', due_at: 'a data', dosage: 'a dose', destination: 'o destino', starts_on: 'as datas', ends_on: 'as datas',
  lodging: 'a hospedagem', transport: 'o transporte', budget_cents: 'o orçamento', details: 'os detalhes', review_on: 'a revisão', duration_minutes: 'a duração', exercises: 'os exercícios', species: 'a espécie',
  breed: 'a raça', born_on: 'o nascimento', weight_grams: 'o peso', slept_at: 'o horário', woke_at: 'o horário', quality: 'a qualidade', difficulty: 'a dificuldade', course_id: 'o curso',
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
  if (e.table_name === FINANCAS && e.action === 'completed') return `${quem} deu baixa em ${oque}`;
  if (e.table_name === FINANCAS && e.action === 'reopened') return `${quem} desfez a baixa de ${oque}`;
  if (e.action !== 'updated') return `${quem} ${verbos[e.action]} ${oque}`;
  const mudou = [...new Set(Object.keys(e.changes).map((c) => campos[c] ?? 'detalhes'))];
  return `${quem} alterou ${juntar(mudou)} de ${oque}`;
}
