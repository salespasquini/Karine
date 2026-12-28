import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { diaExiste, primeiroDoMes } from '@/domain/calendario';
import { reais } from '@/domain/dinheiro';
import { primeiroNome } from '@/domain/pessoa';
import { useEspaco } from '@/services/espaco';
import { gravarLancamento, useAcerto, useCarteira } from '@/services/financas';
import type { Perfil } from '@/services/conta';
import { useAgora } from '@/services/usar-agora';
import { EntradaData } from '@/ui/campo-data';
import { CampoValor, Fichas, LinhaCampo } from '@/ui/campos';
import { Botao, Cartao, Falha, Tela, Texto, useVoltar, Voltar } from '@/ui/componentes';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

export default function TelaAcerto() {
  const p = useLocalSearchParams<{ mes?: string }>();
  const { hoje } = useAgora();
  const { eu, par } = useEspaco();
  const { cores } = useTema();
  const { dados, erro, recarregar } = useAcerto(p.mes && diaExiste(p.mes) ? p.mes : primeiroDoMes(hoje));
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Acerto</Texto>
      {erro ? <Falha texto={erro} tentar={recarregar} /> : !dados ? <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" />
        : !par || dados.net_cents === 0 ? <Texto>Tudo certo, ninguém deve a ninguém.</Texto>
          : <Formulario key={dados.net_cents} deve={dados.net_cents > 0 ? par : eu} recebe={dados.net_cents > 0 ? eu : par} total={Math.abs(dados.net_cents)} />}
    </Tela>
  );
}

function Formulario({ deve, recebe, total }: { deve: Perfil; recebe: Perfil; total: number }) {
  const { eu } = useEspaco();
  const { hoje } = useAgora();
  const { cores } = useTema();
  const carteira = useCarteira();
  const envio = useEnvio();
  const voltar = useVoltar();
  const [valor, setValor] = useState(total);
  const [dia, setDia] = useState(hoje);
  const [conta, setConta] = useState<string | null>(null);
  // O dinheiro sai de quem deve; se não for eu, não há conta minha para descontar.
  const contas = deve.id === eu.id ? (carteira.dados?.contas ?? []).filter((c) => !c.archived_at).map((c) => ({ v: c.id, nome: c.name })) : [];
  const salvar = async () => {
    if (await envio.enviar(() => gravarLancamento(null, {
      kind: 'transfer', description: 'Acerto entre vocês', amount_cents: valor, occurred_on: dia, account_id: conta, payer_id: deve.id, to_user_id: recebe.id, visibility: 'shared',
    }))) voltar();
  };
  return (
    <Cartao>
      <Texto>{primeiroNome(deve.display_name)} deve {reais(total)} a {primeiroNome(recebe.display_name)}.</Texto>
      <CampoValor rotulo="Valor pago" valor={valor} onChange={setValor} />
      <LinhaCampo rotulo="Data"><EntradaData rotulo="Data do acerto" valor={dia} onChange={setDia} /></LinhaCampo>
      {contas.length ? <Fichas rotulo="Sai de" valor={conta} opcoes={contas} onChange={setConta} /> : null}
      <Texto v="nota">Isto registra o acerto aqui. O app não movimenta dinheiro no banco.</Texto>
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      <Botao titulo="Registrar acerto" onPress={() => void salvar()} ocupado={envio.ocupado} desligado={valor <= 0} />
    </Cartao>
  );
}
