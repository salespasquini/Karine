import { Stack } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { ActivityIndicator } from 'react-native';

import { primeiroNome } from '@/domain/pessoa';
import { useEspaco } from '@/services/espaco';
import { buscar, excluir, type Area, type Registro, type Visibilidade } from '@/services/registros';
import { useConsulta } from '@/services/usar-consulta';
import { Botao, Cartao, Falha, Tela, Texto, useVoltar, Voltar } from './componentes';
import { Autoria, EscolhaVisibilidade, Historico } from './compartilhado';
import { confirmar } from './confirmar';
import { useTema } from './tema';
import { useEnvio } from './usar-envio';

/** Abre um registro pelo id e o mantém em dia com o banco. */
export function Carregar<T extends Registro>({ tabela, id, colunas, sumiu, children }: {
  tabela: string; colunas?: string; id: string; sumiu: string; children(r: T): ReactNode;
}) {
  const { cores } = useTema();
  const ler = useCallback(async () => ({ registro: await buscar<T>(tabela, id, colunas) }), [tabela, id, colunas]);
  const { dados, erro, recarregar } = useConsulta(ler, [tabela]);
  if (dados?.registro) return children(dados.registro);
  return (
    <Tela>
      <Voltar />
      {dados ? (
        <>
          <Texto v="titulo">Não está mais aqui</Texto>
          <Texto>{sumiu}</Texto>
        </>
      ) : erro ? <Falha texto={erro} tentar={recarregar} /> : <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" />}
    </Tela>
  );
}

export type Partilha = { visibility: Visibilidade; assigned_to: string | null };

/**
 * Visibilidade inicial de algo novo: segue a área que a pessoa está vendo na tela.
 * Telas sem o seletor de área precisam dizer qual vale; senão algo pessoal nasceria compartilhado sem aviso.
 */
export function usePartilhaInicial(naTela?: Area): Partilha {
  const { area: escolhida, dados } = useEspaco();
  const area = naTela ?? escolhida;
  return { visibility: area === 'nossa' && dados?.espaco ? 'shared' : 'private', assigned_to: null };
}

/** `atual` é a versão do banco; `base` é a versão sobre a qual a pessoa está escrevendo. */
export function useRascunho<T extends Registro, R extends Partilha>(atual: T | null, vazio: R, ler: (t: T) => R) {
  const [inicial] = useState(vazio);
  const [base, setBase] = useState(atual);
  const [r, setR] = useState<R>(atual ? ler(atual) : vazio);
  const sujo = JSON.stringify(r) !== JSON.stringify(base ? ler(base) : inicial);
  const novidade = Boolean(atual && base && atual.updated_at !== base.updated_at);
  const usarAtual = () => { if (atual) { setBase(atual); setR(ler(atual)); } };
  const mudar = (m: Partial<R>) => setR((a) => ({ ...a, ...m }));
  return { atual, base, r, mudar, sujo, novidade, usarAtual };
}

type Textos = { novo: string; editar: string; este: string; excluir: string };

/** Moldura comum de edição: descarte, conflito, visibilidade, autoria, histórico e exclusão. */
export function Editor<T extends Registro, R extends Partilha>({ tabela, textos, rascunho, valido, gravar, children, depois, semResponsavel, filho, semPartilha, aposPartilha }: {
  filho?: boolean; /** Texto no lugar da escolha, para o que nunca é compartilhado. */ semPartilha?: string;
  /** Campos que só fazem sentido depois de escolher quem vê. */
  semResponsavel?: boolean; aposPartilha?: ReactNode;
  tabela: string; textos: Textos; rascunho: ReturnType<typeof useRascunho<T, R>>; valido: boolean;
  gravar(base: T | null, r: R): Promise<unknown>; children: ReactNode; depois?: ReactNode;
}) {
  const { atual, base, r, mudar, sujo, novidade, usarAtual } = rascunho;
  const { eu, par, nomes } = useEspaco();
  const { cores } = useTema();
  const voltar = useVoltar();
  const envio = useEnvio();
  // Sem nada digitado, acompanha o banco sozinho. Com rascunho, avisa e deixa a pessoa decidir.
  if (novidade && !sujo && !envio.ocupado) usarAtual();

  const salvar = async () => {
    if (!filho && base?.visibility === 'private' && r.visibility !== 'private') {
      const quem = par ? primeiroNome(par.display_name) : 'Quem entrar no espaço';
      if (!(await confirmar('Compartilhar?', `${quem} vai poder ver, editar e excluir ${textos.este}.`, 'Compartilhar'))) return;
    }
    if (await envio.enviar(async () => { await gravar(base, r); })) voltar();
  };
  const apagar = async () => {
    if (!base) return;
    const texto = base.visibility === 'private' ? 'Não dá para desfazer.' : 'Some para vocês dois. Não dá para desfazer.';
    if (!(await confirmar(`${textos.excluir}?`, texto, 'Excluir', true))) return;
    if (await envio.enviar(() => excluir(tabela, base.id))) voltar();
  };
  const sair = async () => {
    if (!sujo || (await confirmar('Descartar alterações?', 'O que você escreveu ainda não foi salvo.', 'Descartar', true))) voltar();
  };
  return (
    <Tela>
      <Stack.Screen options={{ gestureEnabled: !sujo }} />
      <Voltar onPress={() => void sair()} />
      <Texto v="titulo">{base ? textos.editar : textos.novo}</Texto>
      {novidade && sujo ? (
        <Cartao>
          <Texto alerta>{(atual?.updated_by && nomes[atual.updated_by]) || 'Outra pessoa'} alterou {textos.este} enquanto você escrevia.</Texto>
          <Botao titulo="Ver a versão atual" tipo="discreto" onPress={async () => {
            if (await confirmar('Trocar pela versão atual?', 'O que você escreveu aqui será descartado.', 'Trocar', true)) usarAtual();
          }} />
        </Cartao>
      ) : null}
      <Cartao>
        {children}
        {semPartilha ? <Texto v="nota">{semPartilha}</Texto> : <EscolhaVisibilidade semResponsavel={semResponsavel} filho={filho} visibilidade={r.visibility} responsavel={r.assigned_to} donoId={base?.owner_id ?? eu.id}
          onChange={(visibility, assigned_to) => mudar({ visibility, assigned_to } as Partial<R>)} />}
        {aposPartilha}
        {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
        <Botao titulo="Salvar" onPress={() => void salvar()} ocupado={envio.ocupado} desligado={(Boolean(base) && !sujo) || !valido} />
      </Cartao>
      {depois}
      {base && base.visibility !== 'private' ? (
        <Cartao>
          <Autoria registro={base} />
          <Texto v="secao">Histórico</Texto>
          <Historico registro={base.id} limite={30} vazio="Nenhuma mudança registrada." />
        </Cartao>
      ) : null}
      {base ? <Botao titulo={textos.excluir} tipo="perigo" onPress={() => void apagar()} desligado={envio.ocupado} /> : null}
    </Tela>
  );
}
