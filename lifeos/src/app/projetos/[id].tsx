import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { diaCurto } from '@/domain/calendario';
import { mensagemDeErro } from '@/domain/erros';
import { primeiroNome } from '@/domain/pessoa';
import { useEspaco } from '@/services/espaco';
import type { Projeto, TarefaDeProjeto } from '@/services/projetos';
import { alterar, inserir } from '@/services/registros';
import { useAgora } from '@/services/usar-agora';
import { useLista } from '@/services/usar-lista';
import type { Situacao } from '@/services/tarefas';
import { Botao, Campo, Cartao, Opcoes, Tela, Texto, Voltar } from '@/ui/componentes';
import { avisarErro } from '@/ui/confirmar';
import { Carregar } from '@/ui/editor';
import { Lista, Marca, marcar } from '@/ui/itens';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

const colunas = [{ v: 'todo', nome: 'A fazer' }, { v: 'doing', nome: 'Fazendo' }, { v: 'done', nome: 'Feito' }] as const;

export default function TelaProjeto() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Carregar<Projeto> key={id} tabela="projects" id={id} sumiu="Este projeto foi excluído ou deixou de ser compartilhado.">{(p) => <Conteudo p={p} />}</Carregar>;
}

function Conteudo({ p }: { p: Projeto }) {
  const { hoje } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const envio = useEnvio();
  const [modo, setModo] = useState<'etapas' | 'quadro'>('etapas');
  const [novo, setNovo] = useState('');
  const c = useLista<TarefaDeProjeto>('project_tasks', { igual: { project_id: p.id } });
  const incluir = () => {
    if (novo.trim()) void envio.enviar(async () => { await inserir<TarefaDeProjeto>('project_tasks', { project_id: p.id, title: novo.trim() }); setNovo(''); });
  };
  return (
    <Tela>
      <Voltar />
      <View>
        <Texto v="titulo">{p.name}</Texto>
        <Texto cor={cores.suave}>{[p.visibility === 'private' ? 'Só você vê' : 'Dos dois', p.due_on ? `até ${diaCurto(p.due_on, hoje).toLowerCase()}` : null, p.completed_at ? 'encerrado' : null].filter(Boolean).join(' · ')}</Texto>
        {p.description ? <Texto style={{ marginTop: 8 }}>{p.description}</Texto> : null}
      </View>
      <Opcoes rotulo="Visualização" semRotulo valor={modo} opcoes={[{ v: 'etapas', nome: 'Etapas' }, { v: 'quadro', nome: 'Quadro' }]} onChange={(v) => setModo(v)} />
      <Campo rotulo="Nova tarefa" value={novo} onChangeText={setNovo} onSubmitEditing={incluir} returnKeyType="done" submitBehavior="submit" maxLength={200} />
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      {novo.trim() ? <Botao titulo="Incluir tarefa" onPress={incluir} ocupado={envio.ocupado} /> : null}
      <Lista c={c} vazio="Nenhuma tarefa neste projeto.">
        {(l) => modo === 'quadro' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -22 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 22 }}>
            {colunas.map((k, i) => {
              const daqui = l.filter((t) => t.status === k.v);
              return (
                <Cartao key={k.v} style={{ width: 260, gap: 10 }}>
                  <Texto v="secao">{k.nome} ({daqui.length})</Texto>
                  {daqui.map((t) => (
                    <View key={t.id} style={{ backgroundColor: cores.fundo, borderRadius: 14, padding: 12 }}>
                      <LinhaT t={t} semMarca />
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        {([-1, 1] as const).map((s) => {
                          const alvo = colunas[i + s];
                          return alvo ? <Botao key={s} titulo={s < 0 ? `‹ ${alvo.nome}` : `${alvo.nome} ›`} rotulo={`Mover ${t.title} para ${alvo.nome}`} tipo="discreto" estreito onPress={() => mover(t, alvo.v)} /> : <View key={s} />;
                        })}
                      </View>
                    </View>
                  ))}
                </Cartao>
              );
            })}
          </ScrollView>
        ) : [...new Set(l.map((t) => t.stage))].sort((a, b) => (a === null ? 1 : b === null ? -1 : 0)).map((s) => (
          <Cartao key={s ?? ''} style={{ gap: 6 }}>
            {s || l.some((t) => t.stage) ? <Texto v="secao">{s ?? 'Sem etapa'}</Texto> : null}
            {l.filter((t) => t.stage === s).sort((a, b) => Number(Boolean(a.completed_at)) - Number(Boolean(b.completed_at))).map((t) => <LinhaT key={t.id} t={t} />)}
          </Cartao>
        ))}
      </Lista>
      <Botao titulo="Nova tarefa com detalhes" tipo="discreto" onPress={() => router.push({ pathname: '/projetos/tarefa/[id]', params: { id: 'nova', projeto: p.id } })} />
      <Botao titulo={p.completed_at ? 'Reabrir projeto' : 'Encerrar projeto'} tipo="discreto" ocupado={envio.ocupado} onPress={() => void envio.enviar(async () => { await marcar('projects', p); })} />
      <Botao titulo="Dados do projeto" tipo="discreto" onPress={() => router.push({ pathname: '/projetos/dados/[id]', params: { id: p.id } })} />
    </Tela>
  );
}
function mover(t: TarefaDeProjeto, status: Situacao) {
  alterar<TarefaDeProjeto>('project_tasks', t, { status }).catch((e) => avisarErro(mensagemDeErro(e)));
}
function LinhaT({ t, semMarca }: { t: TarefaDeProjeto; semMarca?: boolean }) {
  const { hoje } = useAgora();
  const { nomes } = useEspaco();
  const { cores } = useTema();
  const router = useRouter();
  const atrasada = !t.completed_at && t.due_date !== null && t.due_date < hoje;
  const d = [t.due_date ? diaCurto(t.due_date, hoje) : null, t.priority === 'high' ? 'prioridade alta' : null, t.status === 'doing' ? 'fazendo' : null,
    t.completed_at && t.visibility !== 'private' ? `feita por ${primeiroNome((t.completed_by && nomes[t.completed_by]) || 'conta removida')}` : t.assigned_to ? `com ${primeiroNome(nomes[t.assigned_to] ?? 'conta removida')}` : null].filter(Boolean).join(' · ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {semMarca ? null : <Marca rotulo={`Concluir ${t.title}`} feita={t.completed_at !== null} onPress={() => marcar('project_tasks', t)} />}
      <Pressable accessibilityRole="button" accessibilityLabel={d ? `${t.title}. ${d}` : t.title} onPress={() => router.push({ pathname: '/projetos/tarefa/[id]', params: { id: t.id } })} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
        <Texto cor={t.completed_at ? cores.suave : cores.tinta} style={{ textDecorationLine: t.completed_at ? 'line-through' : 'none' }}>{t.title}</Texto>
        {d ? <Texto v="nota" cor={atrasada ? cores.erro : cores.suave}>{d}</Texto> : null}
      </Pressable>
    </View>
  );
}
