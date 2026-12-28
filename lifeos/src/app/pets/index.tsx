import { useRouter } from 'expo-router';

import { idade } from '@/domain/vida';
import { useEspaco } from '@/services/espaco';
import type { Pet } from '@/services/pets';
import { useAgora } from '@/services/usar-agora';
import { useLista } from '@/services/usar-lista';
import { Botao, Cartao, Linha, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { Lista } from '@/ui/itens';
import { ProximosPrazos } from '@/ui/prazos';

export default function Pets() {
  const { area } = useEspaco();
  const { hoje } = useAgora();
  const router = useRouter();
  const c = useLista<Pet>('pets', { area, ordem: 'name' });
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Pets</Texto>
      <TrocaArea />
      <Cartao>
        <Lista c={c} vazio={area === 'nossa' ? 'Nenhum pet dos dois ainda.' : 'Nenhum pet só seu. Para os dois acompanharem, cadastre no Nosso Espaço.'}>
          {(l) => l.map((p) => <Linha key={p.id} titulo={p.name} icone={{ ios: 'pawprint', android: 'pets', web: 'pets' }} detalhe={[p.species, p.breed, p.born_on ? idade(p.born_on, hoje) : null].filter(Boolean).join(' · ')} onPress={() => router.push({ pathname: '/pets/[id]', params: { id: p.id } })} />)}
        </Lista>
      </Cartao>
      {c.dados?.length ? <Cartao><Texto v="secao">Próximos cuidados</Texto><ProximosPrazos tipos={['pet_care']} area={area} dias={90} limite={8} vazio="Nada marcado para os próximos 90 dias." /></Cartao> : null}
      <Botao titulo="Novo pet" onPress={() => router.push('/pets/dados/novo')} />
    </Tela>
  );
}
