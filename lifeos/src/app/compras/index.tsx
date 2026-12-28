import { useRouter } from 'expo-router';

import { useEspaco } from '@/services/espaco';
import { Botao, Cartao, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { ListasDeCompras } from '@/ui/compras';

export default function Compras() {
  const { area } = useEspaco();
  const router = useRouter();
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Compras</Texto>
      <TrocaArea />
      <Cartao><ListasDeCompras key={area} area={area} /></Cartao>
      <Botao titulo="Nova lista" onPress={() => router.push('/compras/dados/nova')} />
    </Tela>
  );
}
