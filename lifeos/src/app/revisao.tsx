import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { inicioDaSemana, somarDias, type Dia } from '@/domain/calendario';
import { ordenar } from '@/domain/tarefas';
import { useEspaco } from '@/services/espaco';
import { useEventos } from '@/services/eventos';
import { inserir, type Registro } from '@/services/registros';
import { useRelatorioDeVida } from '@/services/relatorios';
import { useTarefas } from '@/services/tarefas';
import { useAgora } from '@/services/usar-agora';
import { LinhaEvento } from '@/ui/calendario';
import { Botao, Campo, Cartao, Falha, Linha, Tela, Texto, Voltar } from '@/ui/componentes';
import { LinhaTarefa } from '@/ui/linha-tarefa';
import { CartoesDoRelatorio } from '@/ui/relatorio';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

const curto = (d: Dia) => `${+d.slice(8, 10)}/${d.slice(5, 7)}`;

/** Para fazerem juntos, uma vez por semana. Só mostra o que é dos dois. */
export default function Revisao() {
  const { dados: espaco } = useEspaco();
  const { hoje, fuso } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  // De quinta em diante revisa a semana que está acabando; antes disso, a que passou.
  const base = somarDias(hoje, -4);
  const de = inicioDaSemana(base);
  const ate = somarDias(de, 6);
  const proxima: [Dia, Dia] = [somarDias(ate, 1), somarDias(ate, 7)];
  const r = useRelatorioDeVida(de, ate, 'nosso', false);
  const eventos = useEventos(proxima[0], proxima[1], fuso);
  const tarefas = useTarefas();
  const envio = useEnvio();
  const [texto, setTexto] = useState('');
  const [salvo, setSalvo] = useState(false);
  const oc = (eventos.ocorrencias ?? []).filter((o) => o.evento.visibility !== 'private');
  const comuns = ordenar((tarefas.dados ?? []).filter((t) => !t.completed_at && t.visibility !== 'private'));
  const semDono = comuns.filter((t) => !t.assigned_to);
  const vencem = comuns.filter((t) => t.assigned_to && t.due_date && t.due_date <= proxima[1]);
  if (espaco && !espaco.espaco) return <Tela><Voltar /><Texto v="titulo">Revisão da semana</Texto><Texto>Ela é feita no Nosso Espaço, com as duas pessoas.</Texto></Tela>;
  const guardar = () => void envio.enviar(async () => {
    await inserir<Registro & { title: string; body: string }>('notes', { title: `Combinados da semana de ${curto(proxima[0])}`, body: texto.trim(), visibility: 'shared' });
    setTexto(''); setSalvo(true);
  });
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Revisão da semana</Texto>
      <Texto v="secao">Como foi, {curto(de)} a {curto(ate)}</Texto>
      {r.dados ? <CartoesDoRelatorio r={r.dados} antes="à semana anterior" /> : r.erro ? <Falha texto={r.erro} tentar={r.recarregar} /> : <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" />}
      <Texto v="secao">O que vem, {curto(proxima[0])} a {curto(proxima[1])}</Texto>
      <Cartao>
        <Texto v="rotulo">Compromissos</Texto>
        {oc.length ? oc.slice(0, 12).map((o) => <LinhaEvento key={o.chave} o={o} comDia={hoje} />) : <Texto cor={cores.suave}>Nada marcado para os dois.</Texto>}
      </Cartao>
      {semDono.length ? <Cartao style={{ gap: 6 }}><Texto v="rotulo">Ainda sem responsável</Texto>{semDono.slice(0, 10).map((t) => <LinhaTarefa key={t.id} tarefa={t} />)}</Cartao> : null}
      {vencem.length ? <Cartao style={{ gap: 6 }}><Texto v="rotulo">Vencem até lá</Texto>{vencem.slice(0, 10).map((t) => <LinhaTarefa key={t.id} tarefa={t} />)}</Cartao> : null}
      <Cartao>
        <Linha titulo="Distribuir tarefas da casa" onPress={() => router.push('/planejar')} />
        <Linha titulo="Ver o acerto do mês" onPress={() => router.push('/financas/acerto')} />
      </Cartao>
      <Cartao>
        <Campo rotulo="Combinados" placeholder="O que ficou decidido para a semana" value={texto} onChangeText={(t) => { setTexto(t); setSalvo(false); }} multiline linhas={4} maxLength={4000} />
        {salvo ? <Texto v="nota">Salvo nas anotações de vocês dois.</Texto> : null}
        {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
        <Botao titulo="Salvar combinados" desligado={!texto.trim()} ocupado={envio.ocupado} onPress={guardar} />
      </Cartao>
    </Tela>
  );
}
