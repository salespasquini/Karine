import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { diaDaSemana, nomeDoDia, somarDias } from '@/domain/calendario';
import { mensagemDeErro } from '@/domain/erros';
import { cabeNoDia, cumpriu, sequencia, taxa } from '@/domain/habitos';
import { primeiroNome } from '@/domain/pessoa';
import { useEspaco } from '@/services/espaco';
import { registrarHabito, useHabitos, type HabitoComRegistros } from '@/services/habitos';
import type { Area } from '@/services/registros';
import { useAgora } from '@/services/usar-agora';
import { Botao, Texto } from './componentes';
import { avisarErro } from './confirmar';
import { Lista, Marca } from './itens';
import { useTema } from './tema';

/** Hábito com o registro de hoje. Num hábito do casal, mostra também como está o par. */
export function LinhaHabito({ h, semana }: { h: HabitoComRegistros; semana?: boolean }) {
  const { eu, par } = useEspaco();
  const { hoje } = useAgora();
  const { cores, destaque } = useTema();
  const router = useRouter();
  const meu = h.por[eu.id] ?? {};
  const n = meu[hoje] ?? 0;
  const feito = cumpriu(h, meu, hoje);
  const seq = sequencia(h, meu, hoje);
  const pessoas = h.visibility === 'private' || !par ? [eu] : [eu, par];
  const ultimos = Array.from({ length: 7 }, (_, i) => somarDias(hoje, i - 6));
  const t30 = taxa(h, meu, somarDias(hoje, -29), hoje);
  const quantidade = h.target_count > 1 || h.unit ? `${n} de ${h.target_count}${h.unit ? ` ${h.unit}` : ''}` : null;
  const doPar = par && pessoas.length > 1 ? `${primeiroNome(par.display_name)}: ${cumpriu(h, h.por[par.id] ?? {}, hoje) ? 'feito hoje' : 'ainda não'}` : null;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Marca rotulo={`${feito ? 'Desmarcar' : 'Marcar'} ${h.name}`} feita={feito} onPress={() => registrarHabito(h.id, eu.id, hoje, feito ? 0 : n + 1)} />
        <View style={{ flex: 1 }}>
          <Texto>{h.name}</Texto>
          <Texto v="nota">{[quantidade, cabeNoDia(h, hoje) ? null : 'não é dia dele', seq > 1 ? `${seq} dias seguidos` : null, doPar].filter(Boolean).join(' · ') || (feito ? 'Feito hoje' : 'Para hoje')}</Texto>
        </View>
        {semana && n > 0 && h.target_count > 1 ? <Botao titulo="−1" rotulo={`Tirar um de ${h.name}`} tipo="discreto" estreito onPress={() => { registrarHabito(h.id, eu.id, hoje, n - 1).catch((e) => avisarErro(mensagemDeErro(e))); }} /> : null}
        {semana ? <Botao titulo="Abrir" rotulo={`Abrir ${h.name}`} tipo="discreto" estreito onPress={() => router.push({ pathname: '/habitos/[id]', params: { id: h.id } })} /> : null}
      </View>
      {semana ? pessoas.map((p) => (
        <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessible
          accessibilityLabel={`${primeiroNome(p.display_name)}, últimos sete dias: ${ultimos.filter((d) => cumpriu(h, h.por[p.id] ?? {}, d)).length} cumpridos`}>
          {pessoas.length > 1 ? <Texto v="nota" style={{ width: 64 }}>{primeiroNome(p.display_name)}</Texto> : null}
          {ultimos.map((d) => {
            const ok = cumpriu(h, h.por[p.id] ?? {}, d);
            return (
              <View key={d} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                <Texto v="nota" style={{ fontSize: 12 }}>{nomeDoDia(diaDaSemana(d)).charAt(0).toUpperCase()}</Texto>
                <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: ok ? destaque(p.accent).marca : 'transparent', borderWidth: cabeNoDia(h, d) ? 1.5 : 0, borderColor: ok ? destaque(p.accent).marca : cores.linha }} />
              </View>
            );
          })}
        </View>
      )) : null}
      {semana && t30.previstos > 0 ? <Texto v="nota">Nos últimos 30 dias: {t30.feitos} de {t30.previstos}.</Texto> : null}
    </View>
  );
}

/** Cartão da tela inicial: só o que é de hoje. */
export function HabitosDeHoje({ area }: { area?: Area }) {
  const { hoje, fuso } = useAgora();
  const router = useRouter();
  const c = useHabitos(hoje, fuso, area);
  const deHoje = c.habitos?.filter((h) => !h.archived_at && cabeNoDia(h, hoje)) ?? null;
  return (
    <View style={{ gap: 6 }}>
      <Lista c={{ ...c, dados: deHoje }} vazio="Nenhum hábito para hoje.">{(l) => l.map((h) => <LinhaHabito key={h.id} h={h} />)}</Lista>
      <Botao titulo="Ver hábitos" tipo="discreto" onPress={() => router.push('/habitos')} />
    </View>
  );
}
