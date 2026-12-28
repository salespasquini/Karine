import { useRouter } from 'expo-router';
import { useState } from 'react';

import { tituloDoDia } from '@/domain/calendario';
import { combina, HUMORES } from '@/domain/notas';
import { useDiario } from '@/services/notas';
import { useAgora } from '@/services/usar-agora';
import { Botao, Campo, Cartao, Linha, Tela, Texto, Voltar } from '@/ui/componentes';
import { Lista } from '@/ui/itens';
import { useTema } from '@/ui/tema';

export default function Diario() {
  const { hoje } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const c = useDiario();
  const [busca, setBusca] = useState('');
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Diário</Texto>
      <Texto cor={cores.suave}>Só você lê. O diário não pode ser compartilhado.</Texto>
      <Botao titulo="Escrever" onPress={() => router.push('/diario/nova')} />
      {c.dados?.length ? <Campo rotulo="Pesquisar" value={busca} onChangeText={setBusca} autoCorrect={false} /> : null}
      <Cartao>
        <Lista c={{ ...c, dados: c.dados?.filter((n) => combina(n, busca)) ?? null }} vazio={busca ? 'Nada encontrado.' : 'Seu diário ainda está em branco.'}>
          {(l) => l.map((n) => (
            <Linha key={n.id} titulo={n.title || n.body.split('\n')[0] || 'Sem título'} detalhe={[tituloDoDia(n.entry_date ?? hoje, hoje), HUMORES.find((h) => h.v === n.mood)?.nome.toLowerCase(), ...n.tags.map((t) => `#${t}`)].filter(Boolean).join(' · ')}
              onPress={() => router.push({ pathname: '/diario/[id]', params: { id: n.id } })} />
          ))}
        </Lista>
      </Cartao>
    </Tela>
  );
}
