import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { planejarCasa, planejarDia, planejarProva, planejarSemana, planejarViagem, reorganizar, type Proposta } from '@/dados/planos';
import { diaCurto, noFuso } from '@/domain/calendario';
import { duracao } from '@/domain/vida';
import { useEspaco } from '@/services/espaco';
import type { Disciplina, Prova } from '@/services/estudos';
import { guardar, usePlanosPendentes, useQuem } from '@/services/planos';
import { useConta, useSessao } from '@/services/sessao';
import { useAgora } from '@/services/usar-agora';
import { useLista } from '@/services/usar-lista';
import type { Viagem } from '@/services/viagens';
import { EntradaHora } from '@/ui/campo-data';
import { Botao, Cartao, Linha, Opcoes, Tela, Texto, Voltar } from '@/ui/componentes';
import { contar } from '@/ui/planos';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';
import { datasDaViagem } from '@/ui/viagens';

const TEMPOS = ['60', '120', '180', '240'] as const;

export default function Planejar() {
  const { preferencias } = useConta();
  const { mudarPreferencias } = useSessao();
  const { par } = useEspaco();
  const { hoje, fuso } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const quem = useQuem();
  const envio = useEnvio();
  const pendentes = usePlanosPendentes().dados ?? [];
  const provas = useLista<Prova>('exams', { ordem: 'scheduled_at' });
  const disciplinas = useLista<Disciplina>('subjects', {});
  const viagens = useLista<Viagem>('trips', { ordem: 'starts_on' });
  const [montando, setMontando] = useState<string | null>(null);
  const montar = (chave: string, f: () => Promise<Proposta>) => {
    if (envio.ocupado) return;
    setMontando(chave);
    void envio.enviar(async () => { const id = await guardar(await f()); router.push({ pathname: '/planejar/[id]', params: { id } }); }).then(() => setMontando(null));
  };
  const linha = (chave: string, titulo: string, detalhe: string, f: () => Promise<Proposta>) =>
    <Linha key={chave} titulo={titulo} detalhe={montando === chave ? 'Montando a proposta…' : detalhe} onPress={() => montar(chave, f)} />;
  const futuras = (provas.dados ?? []).filter((p) => p.kind === 'exam' && !p.completed_at && p.scheduled_at && noFuso(p.scheduled_at, fuso).dia > hoje);
  const proximas = (viagens.dados ?? []).filter((v) => !v.completed_at && (!v.ends_on || v.ends_on >= hoje));
  const salvar = (m: { day_start?: string; day_end?: string; focus_minutes?: number }) => void envio.enviar(async () => {
    const [i, f] = [(m.day_start ?? preferencias.day_start).slice(0, 5), (m.day_end ?? preferencias.day_end).slice(0, 5)];
    if (i >= f) throw Object.assign(new Error('O dia precisa terminar depois de começar.'), { code: 'P0001' });
    await mudarPreferencias(m);
  });
  const hora = (rotulo: string, campo: 'day_start' | 'day_end') => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Texto>{rotulo}</Texto>
      <EntradaHora rotulo={rotulo} valor={preferencias[campo].slice(0, 5)} onChange={(v) => salvar({ [campo]: v })} />
    </View>
  );
  return (
    <Tela>
      <Voltar />
      <View style={{ gap: 6 }}>
        <Texto v="titulo">Planejar</Texto>
        <Texto cor={cores.suave}>Você recebe uma proposta, tira o que não quiser e aprova. Antes disso, nada muda.</Texto>
      </View>
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      {pendentes.length ? (
        <Cartao>
          <Texto v="secao">Esperando você</Texto>
          {pendentes.map((p) => <Linha key={p.id} titulo={p.title} detalhe={`${contar(p.items.length)}, de ${diaCurto(noFuso(p.created_at, fuso).dia, hoje).toLowerCase()}`} onPress={() => router.push({ pathname: '/planejar/[id]', params: { id: p.id } })} />)}
        </Cartao>
      ) : null}
      <Cartao>
        <Texto v="secao">Meu tempo</Texto>
        {linha('dia', 'Organizar meu dia', 'O que vence hoje, nos horários livres', () => planejarDia(quem()))}
        {linha('semana', 'Organizar minha semana', 'Tarefas, prazos e espaços dos próximos 7 dias', () => planejarSemana(quem()))}
        {linha('reorganizar', 'Reorganizar minha semana', 'O que ficou para trás ganha outro horário', () => reorganizar(quem()))}
      </Cartao>
      {futuras.length ? (
        <Cartao>
          <Texto v="secao">Estudar para</Texto>
          {futuras.slice(0, 6).map((p) => linha(p.id, p.title, [disciplinas.dados?.find((d) => d.id === p.subject_id)?.name, diaCurto(noFuso(p.scheduled_at!, fuso).dia, hoje)].filter(Boolean).join(' · '), () => planejarProva(quem(), { prova: p.id })))}
        </Cartao>
      ) : null}
      <Cartao>
        <Texto v="secao">Casa e viagens</Texto>
        {linha('casa', par ? 'Tarefas da casa, de vocês dois' : 'Tarefas da casa', 'Distribui pelos dias e sugere o que falta', () => planejarCasa(quem(), Boolean(par)))}
        {proximas.slice(0, 4).map((v) => linha(v.id, `Preparar ${v.destination}`, datasDaViagem(v, hoje), () => planejarViagem(quem(), v.id)))}
      </Cartao>
      {par ? <Cartao><Linha titulo="Revisão semanal do casal" detalhe="Vejam juntos como foi e combinem o que vem" onPress={() => router.push('/revisao')} /></Cartao> : null}
      <Cartao>
        <Texto v="secao">Seu dia útil para planos</Texto>
        {hora('Começa às', 'day_start')}
        {hora('Termina às', 'day_end')}
        <Opcoes rotulo="No máximo, por dia" valor={String(preferencias.focus_minutes)} opcoes={[...new Set([...TEMPOS, String(preferencias.focus_minutes)])].sort((a, b) => +a - +b).map((v) => ({ v, nome: duracao(+v) }))} onChange={(v) => salvar({ focus_minutes: +v })} />
      </Cartao>
    </Tela>
  );
}
