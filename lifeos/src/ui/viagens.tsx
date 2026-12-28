import { useRouter } from 'expo-router';

import { diaCurto, diasEntre, type Dia } from '@/domain/calendario';
import type { Area } from '@/services/registros';
import { useAgora } from '@/services/usar-agora';
import { useLista } from '@/services/usar-lista';
import type { Viagem } from '@/services/viagens';
import { Botao, Linha } from './componentes';
import { Lista } from './itens';

export function datasDaViagem(v: Pick<Viagem, 'starts_on' | 'ends_on'>, hoje: Dia): string {
  if (!v.starts_on) return 'sem data';
  const falta = diasEntre(hoje, v.starts_on);
  const datas = v.ends_on && v.ends_on !== v.starts_on ? `${diaCurto(v.starts_on, hoje)} a ${diaCurto(v.ends_on, hoje).toLowerCase()}` : diaCurto(v.starts_on, hoje);
  return falta > 1 ? `${datas} · faltam ${falta} dias` : datas;
}
export const passou = (v: Viagem, hoje: Dia): boolean => { const f = v.ends_on ?? v.starts_on; return f !== null && f < hoje; };

export function ProximasViagens({ area, resumo }: { area?: Area; resumo?: boolean }) {
  const { hoje } = useAgora();
  const router = useRouter();
  const c = useLista<Viagem>('trips', { area, ordem: 'starts_on' });
  return (
    <>
      <Lista c={{ ...c, dados: c.dados?.filter((v) => !passou(v, hoje)) ?? null }} vazio="Nenhuma viagem à vista.">
        {(l) => l.slice(0, resumo ? 3 : 100).map((v) => <Linha key={v.id} titulo={v.destination} detalhe={datasDaViagem(v, hoje)} onPress={() => router.push({ pathname: '/viagens/[id]', params: { id: v.id } })} />)}
      </Lista>
      {resumo ? <Botao titulo="Ver viagens" tipo="discreto" onPress={() => router.push('/viagens')} /> : null}
    </>
  );
}
