import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CATEGORIAS, reais } from '@/domain/dinheiro';
import { useOrcamentos, type Orcamento } from '@/services/financas';
import { alterar, excluir, inserir } from '@/services/registros';
import { CampoValor, EscolhaCategoria } from '@/ui/campos';
import { Botao, Cartao, Falha, Tela, Texto, Voltar } from '@/ui/componentes';
import { confirmar } from '@/ui/confirmar';
import { LinhaDinheiro } from '@/ui/financas';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

export default function Limites() {
  const nosso = useLocalSearchParams<{ visao?: string }>().visao === 'nosso';
  const { dados, erro, recarregar } = useOrcamentos(nosso);
  const { cores } = useTema();
  const envio = useEnvio();
  const [categoria, setCategoria] = useState<string | null>(null);
  const [valor, setValor] = useState(0);
  const existente = dados?.find((o) => o.category === categoria);
  const escolher = (c: string | null) => { setCategoria(c); setValor(dados?.find((o) => o.category === c)?.limit_cents ?? 0); };
  const salvar = async () => {
    if (!categoria) return;
    const deu = await envio.enviar(async () => {
      if (existente) await alterar<Orcamento>('budgets', existente, { limit_cents: valor });
      else await inserir<Orcamento>('budgets', { category: categoria, limit_cents: valor, visibility: nosso ? 'shared' : 'private' });
    });
    if (deu) escolher(null);
  };
  const tirar = async (o: Orcamento) => {
    if (!(await confirmar(`Tirar o limite de ${o.category}?`, 'Os lançamentos continuam como estão.', 'Tirar', true))) return;
    if (await envio.enviar(() => excluir('budgets', o.id))) escolher(null);
  };
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Limites por mês</Texto>
      <Texto cor={cores.suave}>{nosso ? 'Do casal. Contam todas as despesas compartilhadas.' : 'Só seus. Contam as despesas que você pagou, inclusive as compartilhadas.'}</Texto>
      {erro ? <Falha texto={erro} tentar={recarregar} /> : null}
      {dados?.length ? (
        <Cartao style={{ gap: 6 }}>
          {dados.map((o) => <LinhaDinheiro key={o.id} titulo={o.category} detalhe="por mês" valor={reais(o.limit_cents)} onPress={() => escolher(o.category)} />)}
        </Cartao>
      ) : null}
      <Cartao>
        <Texto v="secao">{existente ? 'Mudar limite' : 'Novo limite'}</Texto>
        <EscolhaCategoria valor={categoria} lista={CATEGORIAS.expense} onChange={escolher} />
        <CampoValor rotulo="Limite por mês" valor={valor} onChange={setValor} />
        {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
        <Botao titulo="Salvar limite" onPress={() => void salvar()} ocupado={envio.ocupado} desligado={!categoria || valor <= 0} />
        {existente ? <View><Botao titulo="Tirar limite" tipo="perigo" onPress={() => void tirar(existente)} desligado={envio.ocupado} /></View> : null}
      </Cartao>
    </Tela>
  );
}
