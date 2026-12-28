import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { diaCurto, noFuso } from '@/domain/calendario';
import { mensagemDeErro } from '@/domain/erros';
import { duracao } from '@/domain/vida';
import { marcarConteudo, revisar, type Conteudo, type Disciplina, type Prova, type Sessao } from '@/services/estudos';
import { useAgora } from '@/services/usar-agora';
import { useLista } from '@/services/usar-lista';
import { Botao, Cartao, Tela, Texto, Voltar } from '@/ui/componentes';
import { avisarErro } from '@/ui/confirmar';
import { Carregar } from '@/ui/editor';
import { Lista, Marca, marcar } from '@/ui/itens';
import { useTema } from '@/ui/tema';

export default function TelaDisciplina() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Carregar<Disciplina> key={id} tabela="subjects" id={id} sumiu="Esta disciplina foi excluída ou deixou de ser compartilhada.">{(d) => <Conteudos d={d} />}</Carregar>;
}

function Conteudos({ d }: { d: Disciplina }) {
  const { hoje, fuso } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const igual = { subject_id: d.id };
  const provas = useLista<Prova>('exams', { igual, ordem: 'scheduled_at' });
  const conteudos = useLista<Conteudo>('study_topics', { igual });
  const sessoes = useLista<Sessao>('study_sessions', { igual, ordem: 'starts_at' });
  const feitas = sessoes.dados?.filter((s) => s.completed_at) ?? [];
  const total = feitas.reduce((t, s) => t + s.duration_minutes, 0);
  const quando = (t: string) => { const x = noFuso(t, fuso); return `${diaCurto(x.dia, hoje)}, ${x.hora}`; };
  const linha = (x: { id: string; completed_at: string | null }, titulo: string, detalhe: string, abrir: () => void, onMarcar: () => Promise<unknown>, extra?: React.ReactNode) => (
    <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Marca rotulo={`Concluir ${titulo}`} feita={x.completed_at !== null} onPress={onMarcar} />
      <Pressable accessibilityRole="button" accessibilityLabel={detalhe ? `${titulo}. ${detalhe}` : titulo} onPress={abrir} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
        <Texto cor={x.completed_at ? cores.suave : cores.tinta}>{titulo}</Texto>
        {detalhe ? <Texto v="nota">{detalhe}</Texto> : null}
      </Pressable>
      {extra}
    </View>
  );
  const nova = (pathname: '/estudos/prova/[id]' | '/estudos/conteudo/[id]' | '/estudos/sessao/[id]', mais = {}) => router.push({ pathname, params: { id: 'nova', disciplina: d.id, ...mais } });
  return (
    <Tela>
      <Voltar />
      <View>
        <Texto v="titulo">{d.name}</Texto>
        <Texto cor={cores.suave}>{[d.teacher, total ? `${duracao(total)} de estudo` : null, d.visibility === 'private' ? 'só você vê' : 'dos dois'].filter(Boolean).join(' · ')}</Texto>
      </View>
      <Cartao style={{ gap: 6 }}>
        <Texto v="secao">Provas e trabalhos</Texto>
        <Lista c={provas} vazio="Nada marcado.">
          {(l) => l.map((p) => linha(p, p.title, [p.kind === 'exam' ? 'prova' : 'trabalho', p.scheduled_at ? quando(p.scheduled_at) : 'sem data', p.grade !== null ? `nota ${String(p.grade).replace('.', ',')}` : null].filter(Boolean).join(' · '),
            () => router.push({ pathname: '/estudos/prova/[id]', params: { id: p.id } }), () => marcar('exams', p)))}
        </Lista>
        <Botao titulo="Nova prova ou trabalho" tipo="discreto" onPress={() => nova('/estudos/prova/[id]')} />
      </Cartao>
      <Cartao style={{ gap: 6 }}>
        <Texto v="secao">Conteúdos</Texto>
        <Lista c={conteudos} vazio="Nenhum conteúdo listado.">
          {(l) => l.map((c) => linha(c, c.title, [c.due_on && !c.completed_at ? `até ${diaCurto(c.due_on, hoje).toLowerCase()}` : null, c.review_on ? `revisar ${diaCurto(c.review_on, hoje).toLowerCase()}` : null, c.review_count ? `${c.review_count} ${c.review_count === 1 ? 'revisão feita' : 'revisões feitas'}` : null].filter(Boolean).join(' · '),
            () => router.push({ pathname: '/estudos/conteudo/[id]', params: { id: c.id } }), () => marcarConteudo(c, hoje),
            c.completed_at && c.review_on && c.review_on <= hoje ? <Botao titulo="Revisei" rotulo={`Revisei ${c.title}`} tipo="discreto" estreito onPress={() => { revisar(c, hoje).catch((e) => avisarErro(mensagemDeErro(e))); }} /> : null))}
        </Lista>
        <Texto v="nota">Ao concluir um conteúdo, as revisões são sugeridas em 1, 7, 15, 30 e 60 dias.</Texto>
        <Botao titulo="Novo conteúdo" tipo="discreto" onPress={() => nova('/estudos/conteudo/[id]')} />
      </Cartao>
      <Cartao style={{ gap: 6 }}>
        <Texto v="secao">Cronograma</Texto>
        <Lista c={{ ...sessoes, dados: sessoes.dados?.filter((s) => !s.completed_at) ?? null }} vazio="Nenhum estudo planejado.">
          {(l) => l.map((s) => linha(s, s.topic ?? 'Estudar', `${quando(s.starts_at)} · ${duracao(s.duration_minutes)}`, () => router.push({ pathname: '/estudos/sessao/[id]', params: { id: s.id } }), () => marcar('study_sessions', s)))}
        </Lista>
        <Botao titulo="Planejar estudo" tipo="discreto" onPress={() => nova('/estudos/sessao/[id]')} />
      </Cartao>
      <Cartao style={{ gap: 6 }}>
        <Texto v="secao">Estudado</Texto>
        <Lista c={{ ...sessoes, dados: sessoes.dados ? [...feitas].reverse().slice(0, 10) : null }} vazio="Nenhuma sessão registrada.">
          {(l) => l.map((s) => linha(s, s.topic ?? 'Estudo', `${quando(s.starts_at)} · ${duracao(s.duration_minutes)}`, () => router.push({ pathname: '/estudos/sessao/[id]', params: { id: s.id } }), () => marcar('study_sessions', s)))}
        </Lista>
        <Botao titulo="Registrar estudo" tipo="discreto" onPress={() => nova('/estudos/sessao/[id]', { feita: '1' })} />
      </Cartao>
      <Botao titulo="Dados da disciplina" tipo="discreto" onPress={() => router.push({ pathname: '/estudos/disciplina/[id]', params: { id: d.id } })} />
    </Tela>
  );
}
