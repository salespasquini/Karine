import { useRouter } from 'expo-router';

import { useEspaco } from '@/services/espaco';
import { Botao, Cartao, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { ListaNotas } from '@/ui/lista-notas';

export default function Notas() {
  const { area } = useEspaco();
  const router = useRouter();
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Anotações</Texto>
      <TrocaArea />
      <Cartao><ListaNotas key={area} limite={200} /></Cartao>
      <Botao titulo="Nova anotação" onPress={() => router.push('/notas/nova')} />
    </Tela>
  );
}
