import DateTimePicker from '@react-native-community/datetimepicker';

import { useTema } from './tema';

const dois = (n: number) => String(n).padStart(2, '0');

/** Seletor nativo do iOS. O objeto Date só carrega os números da tela; o fuso é resolvido em domain/calendario. */
export function EntradaData({ rotulo, valor, onChange }: { rotulo: string; valor: string; onChange(v: string): void }) {
  const { cores, escuro } = useTema();
  const [a, m, d] = valor.split('-').map(Number);
  return (
    <DateTimePicker mode="date" display="compact" locale="pt-BR" accessibilityLabel={rotulo} accentColor={cores.foco} themeVariant={escuro ? 'dark' : 'light'}
      value={new Date(a!, m! - 1, d, 12)}
      onChange={(_e, x) => { if (x) onChange(`${x.getFullYear()}-${dois(x.getMonth() + 1)}-${dois(x.getDate())}`); }} />
  );
}

export function EntradaHora({ rotulo, valor, onChange }: { rotulo: string; valor: string; onChange(v: string): void }) {
  const { cores, escuro } = useTema();
  return (
    <DateTimePicker mode="time" display="compact" locale="pt-BR" accessibilityLabel={rotulo} accentColor={cores.foco} themeVariant={escuro ? 'dark' : 'light'}
      value={new Date(2027, 0, 15, Number(valor.slice(0, 2)), Number(valor.slice(3, 5)))}
      onChange={(_e, x) => { if (x) onChange(`${dois(x.getHours())}:${dois(x.getMinutes())}`); }} />
  );
}
