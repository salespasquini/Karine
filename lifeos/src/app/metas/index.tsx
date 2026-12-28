import { useRouter } from 'expo-router';
import { useState } from 'react';

import { PERIODOS } from '@/domain/metas';
import { useEspaco } from '@/services/espaco';
import { useMetas } from '@/services/metas';
import { Botao, Cartao, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { Lista } from '@/ui/itens';
import { LinhaMeta } from '@/ui/metas';

export default function Metas() {
  const { area } = useEspaco();
  const router = useRouter();
  const c = useMetas(area);
  const [feitas, setFeitas] = useState(false);
  const alcancadas = c.dados?.filter((m) => m.completed_at) ?? [];
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Metas</Texto>
      <TrocaArea />
      <Lista c={{ ...c, dados: c.dados?.filter((m) => !m.completed_at) ?? null }} vazio={area === 'nossa' ? 'Nenhuma meta do casal em andamento.' : 'Nenhuma meta em andamento.'}>
        {(l) => PERIODOS.map((p) => {
          const deste = l.filter((m) => m.period === p.v);
          return deste.length ? <Cartao key={p.v}><Texto v="secao">{p.nome}</Texto>{deste.map((m) => <LinhaMeta key={m.id} m={m} />)}</Cartao> : null;
        })}
      </Lista>
      <Botao titulo="Nova meta" onPress={() => router.push('/metas/nova')} />
      {feitas ? <Cartao><Texto v="secao">Alcançadas</Texto>{alcancadas.map((m) => <LinhaMeta key={m.id} m={m} />)}</Cartao>
        : alcancadas.length ? <Botao titulo={`Ver alcançadas (${alcancadas.length})`} tipo="discreto" onPress={() => setFeitas(true)} /> : null}
    </Tela>
  );
}
