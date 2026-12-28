import { useCallback } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { quando } from '@/domain/datas';
import { descreverEvento } from '@/domain/historico';
import { autoria, primeiroNome } from '@/domain/pessoa';
import { useEspaco } from '@/services/espaco';
import { listarHistorico, type Area, type Registro, type Visibilidade } from '@/services/registros';
import { useConta } from '@/services/sessao';
import { useConsulta } from '@/services/usar-consulta';
import { Avatar, Falha, Opcoes, Texto } from './componentes';
import { useTema } from './tema';

const areas: readonly { v: Area; nome: string }[] = [{ v: 'minha', nome: 'Minha área' }, { v: 'nossa', nome: 'Nosso Espaço' }];

export function TrocaArea() {
  const { area, mudarArea } = useEspaco();
  return <Opcoes rotulo="Área" semRotulo valor={area} opcoes={areas} onChange={mudarArea} />;
}

const NINGUEM = 'ninguem';

/** Quem vê e quem é responsável. */
export function EscolhaVisibilidade({ visibilidade, responsavel, donoId, semResponsavel, filho, onChange }: {
  /** Item de um registro maior: a visibilidade vem dele; aqui só se escolhe o responsável. */
  filho?: boolean;
  semResponsavel?: boolean;
  visibilidade: Visibilidade; responsavel: string | null; donoId: string; onChange(v: Visibilidade, responsavel: string | null): void;
}) {
  const { dados, eu, par, nomes } = useEspaco();
  const { cores } = useTema();
  if (filho && visibilidade === 'private') return null;
  if (!dados?.espaco) return <Texto cor={cores.suave}>Só você vê. Para compartilhar, crie o Nosso Espaço no seu perfil.</Texto>;
  const pessoas = par ? [eu, par] : [eu];
  return (
    <View style={{ gap: 16 }}>
      {filho ? null : donoId === eu.id ? (
        <Opcoes rotulo="Quem vê" valor={visibilidade === 'private' ? 'eu' : 'nos'}
          opcoes={[{ v: 'eu', nome: 'Só eu' }, { v: 'nos', nome: 'Nós dois' }]}
          onChange={(v) => onChange(v === 'eu' ? 'private' : 'shared', null)} />
      ) : (
        <Texto cor={cores.suave}>Vocês dois veem. Só {nomes[donoId] ?? 'quem controla'} pode tornar privado.</Texto>
      )}
      {visibilidade !== 'private' && !semResponsavel ? (
        <Opcoes rotulo="Responsável" valor={responsavel ?? NINGUEM}
          opcoes={[{ v: NINGUEM, nome: 'Ninguém' }, ...pessoas.map((p) => ({ v: p.id, nome: primeiroNome(p.display_name) }))]}
          onChange={(v) => (v === NINGUEM ? onChange('shared', null) : onChange('shared_assigned', v))} />
      ) : null}
    </View>
  );
}

export function Autoria({ registro }: { registro: Registro }) {
  const { nomes, eu, par } = useEspaco();
  const { cores } = useTema();
  const autor = [eu, par].find((p) => p?.id === registro.created_by);
  const responsavel = registro.assigned_to ? nomes[registro.assigned_to] : null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {autor ? <Avatar pessoa={autor} tamanho={32} /> : null}
      <Texto v="nota" cor={cores.suave} style={{ flex: 1 }}>
        {autoria(registro, nomes)}{responsavel ? ` Responsável: ${responsavel}.` : ''}
      </Texto>
    </View>
  );
}

const TABELAS = ['audit_logs'] as const;

export function Historico({ registro, limite, vazio }: { registro?: string; limite: number; vazio: string }) {
  const { nomes, eu, par } = useEspaco();
  const { preferencias } = useConta();
  const { cores } = useTema();
  const buscar = useCallback(() => listarHistorico(limite, registro), [limite, registro]);
  const { dados, erro, recarregar } = useConsulta(buscar, TABELAS);
  if (erro) return <Falha texto={erro} tentar={recarregar} />;
  if (!dados) return <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" />;
  if (dados.length === 0) return <Texto cor={cores.suave}>{vazio}</Texto>;
  const agora = new Date();
  return (
    <View style={{ gap: 14 }}>
      {dados.map((e) => {
        const autor = [eu, par].find((p) => p?.id === e.actor_id);
        return (
          <View key={e.id} style={{ flexDirection: 'row', gap: 12 }}>
            {autor ? <Avatar pessoa={autor} tamanho={32} /> : <View style={{ width: 32 }} />}
            <View style={{ flex: 1 }}>
              <Texto v="rotulo" style={{ fontWeight: '400' }}>{descreverEvento(e, nomes)}</Texto>
              <Texto v="nota">{quando(e.created_at, agora, preferencias.timezone)}</Texto>
            </View>
          </View>
        );
      })}
    </View>
  );
}
