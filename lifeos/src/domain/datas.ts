/** Hora local (0–23) de um instante em um fuso. */
export function horaEm(quando: Date, fuso: string): number {
  return Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: fuso }).format(quando));
}

export function saudacao(quando: Date, fuso: string): string {
  const h = horaEm(quando, fuso);
  if (h >= 5 && h < 12) return 'Bom dia';
  if (h >= 12 && h < 18) return 'Boa tarde';
  return 'Boa noite';
}

/** “14:05”, “ontem, 14:05” ou “10 de jan., 14:05”. */
export function quando(iso: string, agora: Date, fuso: string): string {
  const d = new Date(iso);
  const dia = (x: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).format(x);
  const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: fuso }).format(d);
  const ontem = new Date(`${dia(agora)}T12:00:00Z`);
  ontem.setUTCDate(ontem.getUTCDate() - 1);
  if (dia(d) === dia(agora)) return hora;
  if (dia(d) === ontem.toISOString().slice(0, 10)) return `ontem, ${hora}`;
  return `${new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: fuso }).format(d)}, ${hora}`;
}

export function diaPorExtenso(quando: Date, fuso: string): string {
  const texto = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: fuso }).format(quando);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
