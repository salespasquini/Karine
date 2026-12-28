import { useTema } from './tema';

type Props = { rotulo: string; valor: string; onChange(v: string): void };
function Entrada({ tipo, rotulo, valor, onChange }: Props & { tipo: 'date' | 'time' }) {
  const { cores, escuro } = useTema();
  return (
    <input type={tipo} aria-label={rotulo} value={valor.slice(0, tipo === 'time' ? 5 : 10)} onChange={(e) => { if (e.target.value) onChange(e.target.value); }}
      style={{
        height: 40, borderRadius: 10, border: `1.5px solid ${cores.linha}`, background: cores.fundo, color: cores.tinta,
        colorScheme: escuro ? 'dark' : 'light', padding: '0 10px', font: '16px system-ui',
      }} />
  );
}
export const EntradaData = (p: Props) => <Entrada tipo="date" {...p} />;
export const EntradaHora = (p: Props) => <Entrada tipo="time" {...p} />;
