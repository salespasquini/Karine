import { useRouter } from 'expo-router';

import { COMODOS } from '@/domain/casa';
import { ordenar } from '@/domain/tarefas';
import { useEspaco } from '@/services/espaco';
import { useTarefas } from '@/services/tarefas';
import { Botao, Cartao, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { ListasDeCompras } from '@/ui/compras';
import { Lista } from '@/ui/itens';
import { LinhaTarefa } from '@/ui/linha-tarefa';

export default function Casa() {
  const { area } = useEspaco();
  const router = useRouter();
  const c = useTarefas();
  const daCasa = c.dados?.filter((t) => t.room && !t.completed_at && (area === 'nossa') === (t.visibility !== 'private')) ?? null;
  const ordem = (r: string) => { const i = (COMODOS as readonly string[]).indexOf(r); return i < 0 ? 99 : i; };
  const novo = (comodo: string) => router.push({ pathname: '/tarefas/[id]', params: { id: 'nova', comodo } });
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Casa</Texto>
      <TrocaArea />
      <Lista c={{ ...c, dados: daCasa }} vazio="Nenhum serviço da casa em aberto.">
        {(l) => [...new Set(l.map((t) => t.room!))].sort((a, b) => ordem(a) - ordem(b)).map((r) => (
          <Cartao key={r} style={{ gap: 6 }}>
            <Texto v="secao">{r}</Texto>
            {ordenar(l.filter((t) => t.room === r)).map((t) => <LinhaTarefa key={t.id} tarefa={t} />)}
            <Botao titulo="Incluir" rotulo={`Incluir em ${r}`} tipo="discreto" onPress={() => novo(r)} />
          </Cartao>
        ))}
      </Lista>
      <Botao titulo="Novo serviço da casa" onPress={() => novo('Casa toda')} />
      <Cartao>
        <Texto v="secao">Para comprar e repor</Texto>
        <ListasDeCompras key={area} area={area} soPendentes />
      </Cartao>
    </Tela>
  );
}
