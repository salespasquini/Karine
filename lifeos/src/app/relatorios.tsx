import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { inicioDaSemana, primeiroDoMes, somarDias, somarMeses, tituloDoDia, tituloDoMes, type Dia } from '@/domain/calendario';
import { novoId } from '@/domain/id';
import { useEspaco } from '@/services/espaco';
import { useRelatorioDeVida } from '@/services/relatorios';
import { useConta } from '@/services/sessao';
import { useAgora } from '@/services/usar-agora';
import { Botao, Cartao, Falha, Opcoes, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { CartoesDoRelatorio } from '@/ui/relatorio';
import { useTema } from '@/ui/tema';

const PERIODOS = [{ v: 'dia', nome: 'Dia' }, { v: 'semana', nome: 'Semana' }, { v: 'mes', nome: 'Mês' }] as const;
type Periodo = (typeof PERIODOS)[number]['v'];
const antes = { dia: 'ao dia anterior', semana: 'à semana anterior', mes: 'ao mês anterior' };
const curto = (d: Dia) => `${+d.slice(8, 10)}/${d.slice(5, 7)}`;

export default function Relatorios() {
  const { area, dados: espaco } = useEspaco();
  const { preferencias } = useConta();
  const { hoje } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const [dia, setDia] = useState(hoje);
  const de = periodo === 'dia' ? dia : periodo === 'semana' ? inicioDaSemana(dia) : primeiroDoMes(dia);
  const ate = periodo === 'dia' ? dia : periodo === 'semana' ? somarDias(de, 6) : somarDias(somarMeses(de, 1), -1);
  const nosso = area === 'nossa' && Boolean(espaco?.espaco);
  const { dados, erro, recarregar } = useRelatorioDeVida(de, ate, nosso ? 'nosso' : 'meu', periodo === 'mes');
  const andar = (n: number) => setDia(periodo === 'dia' ? somarDias(dia, n) : periodo === 'semana' ? somarDias(dia, 7 * n) : somarMeses(de, n));
  const titulo = periodo === 'dia' ? tituloDoDia(dia, hoje) : periodo === 'semana' ? `${curto(de)} a ${curto(ate)}` : tituloDoMes(de);
  const explicar = () => router.push({ pathname: '/conversa/[id]', params: { id: novoId(), mensagem: novoId(), texto: `Explique o relatório ${nosso ? 'do casal' : 'meu'} ${periodo === 'dia' ? `do dia ${curto(de)}/${de.slice(0, 4)}` : periodo === 'semana' ? `da semana de ${curto(de)}/${de.slice(0, 4)}` : `de ${tituloDoMes(de).toLowerCase()}`}: o que andou bem e o que merece atenção?` } });
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Relatórios</Texto>
      <TrocaArea />
      <Opcoes rotulo="Período" semRotulo valor={periodo} opcoes={PERIODOS} onChange={(v) => { setPeriodo(v); setDia(hoje); }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: -8 }}>
        <Texto v="secao" style={{ flex: 1 }}>{titulo}</Texto>
        <Botao titulo="‹" rotulo="Período anterior" tipo="discreto" onPress={() => andar(-1)} />
        <Botao titulo="›" rotulo="Próximo período" tipo="discreto" desligado={ate >= hoje} onPress={() => andar(1)} />
      </View>
      {nosso ? <Texto v="nota">Só entra o que é de vocês dois. Nada privado aparece aqui.</Texto> : null}
      {erro && !dados ? <Falha texto={erro} tentar={recarregar} /> : !dados ? <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" /> : <CartoesDoRelatorio r={dados} antes={antes[periodo]} />}
      {dados ? <Cartao><Texto cor={cores.suave}>{preferencias.assistant_name} pode comentar estes números. Eles são enviados à OpenAI.</Texto><Botao titulo={`Pedir a ${preferencias.assistant_name} para explicar`} tipo="discreto" onPress={explicar} /></Cartao> : null}
    </Tela>
  );
}
