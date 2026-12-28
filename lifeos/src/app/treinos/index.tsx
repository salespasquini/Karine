import { useRouter } from 'expo-router';

import { diaCurto, inicioDaSemana, noFuso } from '@/domain/calendario';
import { duracao, porSemana } from '@/domain/vida';
import type { Treino } from '@/services/corpo';
import { useEspaco } from '@/services/espaco';
import { useAgora } from '@/services/usar-agora';
import { useLista } from '@/services/usar-lista';
import { Botao, Cartao, Linha, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { useDeQuem } from '@/ui/de-quem';
import { Colunas } from '@/ui/graficos';
import { Lista } from '@/ui/itens';

export default function Treinos() {
  const { area } = useEspaco();
  const { hoje, fuso } = useAgora();
  const router = useRouter();
  const c = useLista<Treino>('workouts', { area, ordem: 'starts_at', desc: true });
  const { escolha, lista } = useDeQuem(c.dados);
  const pontos = (lista ?? []).map((t) => ({ dia: noFuso(t.starts_at, fuso).dia, valor: 1 }));
  const nesta = pontos.filter((p) => p.dia >= inicioDaSemana(hoje)).length;
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Treinos</Texto>
      <TrocaArea />
      {escolha}
      <Botao titulo="Registrar treino" onPress={() => router.push('/treinos/novo')} />
      {pontos.length ? <Cartao><Texto v="secao">{nesta === 0 ? 'Nenhum treino nesta semana' : nesta === 1 ? '1 treino nesta semana' : `${nesta} treinos nesta semana`}</Texto>
        <Colunas titulo="Treinos por semana" dados={porSemana(pontos, hoje, 8)} formatar={(v) => (v === 1 ? '1 treino' : `${v} treinos`)} /></Cartao> : null}
      <Cartao>
        <Texto v="secao">Histórico</Texto>
        <Lista c={{ ...c, dados: lista }} vazio="Nenhum treino registrado.">
          {(l) => l.slice(0, 60).map((t) => <Linha key={t.id} titulo={t.modality} detalhe={[diaCurto(noFuso(t.starts_at, fuso).dia, hoje), t.duration_minutes ? duracao(t.duration_minutes) : null, t.exercises.length ? `${t.exercises.length} ${t.exercises.length === 1 ? 'exercício' : 'exercícios'}` : null].filter(Boolean).join(' · ')}
            onPress={() => router.push({ pathname: '/treinos/[id]', params: { id: t.id } })} />)}
        </Lista>
      </Cartao>
    </Tela>
  );
}
