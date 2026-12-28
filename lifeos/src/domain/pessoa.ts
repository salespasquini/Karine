export function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? '';
}

export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const letras = [partes[0], partes.length > 1 ? partes[partes.length - 1] : undefined];
  return letras.map((p) => (p ? [...p][0] : '')).join('').toLocaleUpperCase('pt-BR');
}

type Registro = {
  created_by: string | null;
  updated_by: string | null;
  completed_by: string | null;
  completed_at: string | null;
};

/** “Criado por Karine. Última alteração por Bruno. Concluído por Bruno.” */
export function autoria(r: Registro, nomes: Record<string, string>): string {
  const nome = (id: string | null) => (id && nomes[id]) || 'conta removida';
  const frases = [`Criado por ${nome(r.created_by)}.`];
  if (r.completed_at) frases.push(`Concluído por ${nome(r.completed_by)}.`);
  else if (r.updated_by) frases.push(`Última alteração por ${nome(r.updated_by)}.`);
  return frases.join(' ');
}
