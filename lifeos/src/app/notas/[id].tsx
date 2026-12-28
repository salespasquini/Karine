import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { primeiroNome } from '@/domain/pessoa';
import { useEspaco } from '@/services/espaco';
import type { Nota } from '@/services/notas';
import { alterar, buscar, excluir, inserir, type Visibilidade } from '@/services/registros';
import { useConsulta } from '@/services/usar-consulta';
import { Botao, Campo, Cartao, Falha, Tela, Texto, useVoltar, Voltar } from '@/ui/componentes';
import { Autoria, EscolhaVisibilidade, Historico } from '@/ui/compartilhado';
import { confirmar } from '@/ui/confirmar';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

const TABELAS = ['notes'] as const;

export default function TelaNota() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return id === 'nova' ? <Editor atual={null} /> : <Existente key={id} id={id} />;
}

function Existente({ id }: { id: string }) {
  const { cores } = useTema();
  const ler = useCallback(async () => ({ nota: await buscar<Nota>('notes', id) }), [id]);
  const { dados, erro, recarregar } = useConsulta(ler, TABELAS);
  if (dados?.nota) return <Editor atual={dados.nota} />;
  return (
    <Tela>
      <Voltar />
      {dados ? (
        <>
          <Texto v="titulo">Não está mais aqui</Texto>
          <Texto>Esta anotação foi excluída ou deixou de ser compartilhada.</Texto>
        </>
      ) : erro ? <Falha texto={erro} tentar={recarregar} /> : <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" />}
    </Tela>
  );
}

type Rascunho = { title: string; body: string; visibility: Visibilidade; assigned_to: string | null };
const rascunhoDe = (n: Nota): Rascunho => ({ title: n.title ?? '', body: n.body, visibility: n.visibility, assigned_to: n.assigned_to });

/** `atual` é sempre a versão do banco; `base` é a versão sobre a qual a pessoa está escrevendo. */
function Editor({ atual }: { atual: Nota | null }) {
  const { eu, par, area, dados, nomes } = useEspaco();
  const { cores } = useTema();
  const voltar = useVoltar();
  const envio = useEnvio();
  const vazio: Rascunho = { title: '', body: '', visibility: area === 'nossa' && dados?.espaco ? 'shared' : 'private', assigned_to: null };
  const [inicial] = useState(vazio);
  const [base, setBase] = useState(atual);
  const [r, setR] = useState(atual ? rascunhoDe(atual) : vazio);
  const original = base ? rascunhoDe(base) : inicial;
  const sujo = (Object.keys(r) as (keyof Rascunho)[]).some((k) => r[k] !== original[k]);

  const novidade = atual && base && atual.updated_at !== base.updated_at;
  const usarAtual = () => { if (atual) { setBase(atual); setR(rascunhoDe(atual)); } };
  // Sem nada digitado, acompanha o banco sozinho. Com rascunho, avisa e deixa a pessoa decidir.
  if (novidade && !sujo && !envio.ocupado) usarAtual();

  const salvar = async () => {
    if (base?.visibility === 'private' && r.visibility !== 'private') {
      const quem = par ? primeiroNome(par.display_name) : 'Quem entrar no espaço';
      if (!(await confirmar('Compartilhar?', `${quem} vai poder ver, editar e excluir esta anotação.`, 'Compartilhar'))) return;
    }
    const valores = { ...r, title: r.title.trim() || null };
    const ok = await envio.enviar(async () => {
      if (base) await alterar<Nota>('notes', base, valores);
      else await inserir<Nota>('notes', { ...valores, kind: 'note' });
    });
    if (ok) voltar();
  };
  const apagar = async () => {
    if (!base || !(await confirmar('Excluir anotação?', base.visibility === 'private' ? 'Não dá para desfazer.' : 'Ela some para vocês dois. Não dá para desfazer.', 'Excluir', true))) return;
    if (await envio.enviar(() => excluir('notes', base.id))) voltar();
  };
  const sair = async () => {
    if (!sujo || (await confirmar('Descartar alterações?', 'O que você escreveu ainda não foi salvo.', 'Descartar', true))) voltar();
  };
  const quemMudou = atual?.updated_by ? nomes[atual.updated_by] : null;

  return (
    <Tela>
      <Stack.Screen options={{ gestureEnabled: !sujo }} />
      <Voltar onPress={() => void sair()} />
      <Texto v="titulo">{base ? 'Anotação' : 'Nova anotação'}</Texto>
      {novidade && sujo ? (
        <Cartao>
          <Texto alerta>{quemMudou ?? 'Outra pessoa'} alterou esta anotação enquanto você escrevia.</Texto>
          <Botao titulo="Ver a versão atual" tipo="discreto" onPress={async () => {
            if (await confirmar('Trocar pela versão atual?', 'O que você escreveu aqui será descartado.', 'Trocar', true)) usarAtual();
          }} />
        </Cartao>
      ) : null}
      <Cartao>
        <Campo rotulo="Título" value={r.title} onChangeText={(title) => setR((a) => ({ ...a, title }))} maxLength={200} />
        <Campo rotulo="Texto" value={r.body} onChangeText={(body) => setR((a) => ({ ...a, body }))} multiline textAlignVertical="top" linhas={6} />
        <EscolhaVisibilidade visibilidade={r.visibility} responsavel={r.assigned_to} donoId={base?.owner_id ?? eu.id}
          onChange={(visibility, assigned_to) => setR((a) => ({ ...a, visibility, assigned_to }))} />
        {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
        <Botao titulo="Salvar" onPress={() => void salvar()} ocupado={envio.ocupado} desligado={!sujo || !(r.title.trim() || r.body.trim())} />
      </Cartao>
      {base && base.visibility !== 'private' ? (
        <Cartao>
          <Autoria registro={base} />
          <Texto v="secao">Histórico</Texto>
          <Historico registro={base.id} limite={30} vazio="Nenhuma mudança registrada." />
        </Cartao>
      ) : null}
      {base ? <Botao titulo="Excluir anotação" tipo="perigo" onPress={() => void apagar()} desligado={envio.ocupado} /> : null}
    </Tela>
  );
}
