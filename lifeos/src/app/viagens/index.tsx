import { useRouter } from 'expo-router';

import { useEspaco } from '@/services/espaco';
import { useAgora } from '@/services/usar-agora';
import { useLista } from '@/services/usar-lista';
import type { Viagem } from '@/services/viagens';
import { Botao, Cartao, Linha, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { datasDaViagem, passou, ProximasViagens } from '@/ui/viagens';

export default function Viagens() {
  const { area } = useEspaco();
  const { hoje } = useAgora();
  const router = useRouter();
  const passadas = useLista<Viagem>('trips', { area, ordem: 'starts_on', desc: true }).dados?.filter((v) => passou(v, hoje)) ?? [];
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Viagens</Texto>
      <TrocaArea />
      <Cartao><ProximasViagens area={area} /></Cartao>
      <Botao titulo="Nova viagem" onPress={() => router.push('/viagens/dados/nova')} />
      {passadas.length ? <Cartao><Texto v="secao">Já foram</Texto>{passadas.map((v) => <Linha key={v.id} titulo={v.destination} detalhe={datasDaViagem(v, hoje)} onPress={() => router.push({ pathname: '/viagens/[id]', params: { id: v.id } })} />)}</Cartao> : null}
    </Tela>
  );
}
