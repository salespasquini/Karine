import { useRouter } from 'expo-router';

import { noFuso, somarDias } from '@/domain/calendario';
import { duracao, porDia } from '@/domain/vida';
import { useEspaco } from '@/services/espaco';
import type { Curso, Disciplina, Sessao } from '@/services/estudos';
import { useAgora } from '@/services/usar-agora';
import { useLista } from '@/services/usar-lista';
import { Botao, Cartao, Linha, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { Colunas } from '@/ui/graficos';
import { Lista } from '@/ui/itens';
import { ProximosPrazos } from '@/ui/prazos';

const DIFICULDADES = ['muito fácil', 'fácil', 'média', 'difícil', 'muito difícil'];

export default function Estudos() {
  const { area } = useEspaco();
  const { hoje, fuso } = useAgora();
  const router = useRouter();
  const cursos = useLista<Curso>('courses', { area, ordem: 'name' });
  const disciplinas = useLista<Disciplina>('subjects', { area, ordem: 'name' });
  const sessoes = useLista<Sessao>('study_sessions', { area, ordem: 'starts_at', desc: true });
  const feitas = (sessoes.dados ?? []).filter((s) => s.completed_at).map((s) => ({ dia: noFuso(s.starts_at, fuso).dia, valor: s.duration_minutes }));
  const semana = feitas.filter((s) => s.dia > somarDias(hoje, -7) && s.dia <= hoje).reduce((t, s) => t + s.valor, 0);
  const grupos = [...(cursos.dados ?? []), null];
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Estudos</Texto>
      <TrocaArea />
      <Cartao>
        <Texto v="secao">Provas, entregas e revisões</Texto>
        <ProximosPrazos tipos={['exam', 'assignment', 'study', 'review', 'topic']} area={area} dias={60} limite={8} vazio="Nada marcado para os próximos 60 dias." />
      </Cartao>
      {semana ? <Cartao><Texto v="secao">{duracao(semana)} em sete dias</Texto><Colunas titulo="Tempo estudado por dia" dados={porDia(feitas, hoje, 7)} formatar={duracao} /></Cartao> : null}
      <Lista c={disciplinas} vazio="Nenhuma disciplina ainda. Crie uma para anotar provas, conteúdos e horas de estudo.">
        {(l) => grupos.map((c) => {
          const daqui = l.filter((d) => d.course_id === (c?.id ?? null) || (!c && d.course_id && !cursos.dados?.some((x) => x.id === d.course_id)));
          if (!daqui.length) return null;
          return (
            <Cartao key={c?.id ?? ''}>
              <Texto v="secao">{c?.name ?? (cursos.dados?.length ? 'Sem curso' : 'Disciplinas')}</Texto>
              {daqui.map((d) => <Linha key={d.id} titulo={d.name} detalhe={[d.teacher, d.difficulty ? DIFICULDADES[d.difficulty - 1] : null].filter(Boolean).join(' · ') || undefined} onPress={() => router.push({ pathname: '/estudos/[id]', params: { id: d.id } })} />)}
            </Cartao>
          );
        })}
      </Lista>
      <Botao titulo="Nova disciplina" onPress={() => router.push('/estudos/disciplina/nova')} />
      {cursos.dados?.length ? <Cartao><Texto v="secao">Cursos</Texto>{cursos.dados.map((c) => <Linha key={c.id} titulo={c.name} detalhe={c.institution ?? undefined} onPress={() => router.push({ pathname: '/estudos/curso/[id]', params: { id: c.id } })} />)}</Cartao> : null}
      <Botao titulo="Novo curso" tipo="discreto" onPress={() => router.push('/estudos/curso/novo')} />
    </Tela>
  );
}
