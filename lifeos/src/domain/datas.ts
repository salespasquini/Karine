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

export function diaPorExtenso(quando: Date, fuso: string): string {
  const texto = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: fuso }).format(quando);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
