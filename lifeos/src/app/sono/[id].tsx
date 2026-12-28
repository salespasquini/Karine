import { useLocalSearchParams } from 'expo-router';

import { instante, somarDias } from '@/domain/calendario';
import { minutosEntre } from '@/domain/vida';
import type { Noite } from '@/services/corpo';
import { useAgora } from '@/services/usar-agora';
import { Ficha, type CampoDef, type Valores } from '@/ui/ficha';

const certa = (v: Valores) => { const m = v.slept_at && v.woke_at ? minutosEntre(String(v.slept_at), String(v.woke_at)) : 0; return m > 0 && m <= 1440; };
const campos: CampoDef[] = [
  { campo: 'slept_at', rotulo: 'Dormi', tipo: 'momento', obrigatorio: true },
  { campo: 'woke_at', rotulo: 'Acordei', tipo: 'momento', obrigatorio: true },
  { campo: 'aviso', rotulo: '', tipo: 'aviso', texto: 'A hora de acordar precisa vir depois da de dormir, em até 24 horas.', se: (v) => !certa(v) },
  { campo: 'quality', rotulo: 'Como foi, de 1 a 5 (opcional)', tipo: 'numero', min: 1, max: 5 },
  { campo: 'notes', rotulo: 'Observações', tipo: 'longo', mais: true },
];
export default function TelaNoite() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { hoje, fuso } = useAgora();
  return <Ficha<Noite> tabela="sleep_logs" id={id} campos={campos} comResponsavel={false} valido={certa}
    padroes={{ slept_at: instante(somarDias(hoje, -1), '23:00', fuso).toISOString(), woke_at: instante(hoje, '07:00', fuso).toISOString() }}
    textos={{ novo: 'Nova noite', editar: 'Noite de sono', este: 'esta noite', excluir: 'Excluir noite' }} />;
}
