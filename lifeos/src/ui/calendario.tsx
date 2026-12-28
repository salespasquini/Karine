import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { blocosDoDia, horario, type Ocorrencia } from '@/domain/agenda';
import { diaDaSemana, gradeDoMes, nomeDoDia, diaCurto, type Dia } from '@/domain/calendario';
import { primeiroNome } from '@/domain/pessoa';
import type { Perfil } from '@/services/conta';
import { useEspaco } from '@/services/espaco';
import type { Evento } from '@/services/eventos';
import type { Area, Registro } from '@/services/registros';
import { Texto } from './componentes';
import { useTema } from './tema';

/** De quem é: privado é meu; com responsável é dele; do casal leva as duas cores. */
export function usePessoasDe() {
  const { eu, par } = useEspaco();
  return (r: Pick<Registro, 'visibility' | 'assigned_to'>): Perfil[] => {
    if (r.visibility === 'private') return [eu];
    const todos = par ? [eu, par] : [eu];
    const dono = todos.find((p) => p.id === r.assigned_to);
    return dono ? [dono] : todos;
  };
}
function Barra({ pessoas }: { pessoas: Perfil[] }) {
  const { destaque } = useTema();
  return (
    <View style={{ width: 5, alignSelf: 'stretch', borderRadius: 3, overflow: 'hidden' }}>
      {pessoas.map((p) => <View key={p.id} style={{ flex: 1, backgroundColor: destaque(p.accent).marca }} />)}
    </View>
  );
}
function quemVai(r: Registro, pessoas: Perfil[]): string {
  return r.visibility === 'private' ? '' : pessoas.map((p) => primeiroNome(p.display_name)).join(' e ');
}
function useAbrir() {
  const router = useRouter();
  return (o: Ocorrencia<Evento>) => router.push({ pathname: '/compromissos/[id]', params: { id: o.evento.id, dia: o.diaDaSerie } });
}

export function LinhaEvento({ o, comDia }: { o: Ocorrencia<Evento>; comDia?: Dia }) {
  const pessoas = usePessoasDe()(o.evento);
  const abrir = useAbrir();
  const quem = quemVai(o.evento, pessoas);
  const texto = [comDia ? `${diaCurto(o.de < comDia ? comDia : o.de, comDia)}, ${horario(o).toLowerCase()}` : horario(o), o.evento.location, quem].filter(Boolean).join(' · ');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${o.evento.title}. ${texto}`} onPress={() => abrir(o)}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 12, minHeight: 48, opacity: pressed ? 0.6 : 1 })}>
      <Barra pessoas={pessoas} />
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Texto>{o.evento.title}</Texto>
        <Texto v="nota">{texto}</Texto>
      </View>
    </Pressable>
  );
}

/** Marcas por dia: até três pontos, na cor de quem participa. */
export function Mes({ dia, hoje, marcas, onChange }: { dia: Dia; hoje: Dia; marcas(d: Dia): { chave: string; pessoa: Perfil }[]; onChange(d: Dia): void }) {
  const { cores, destaque } = useTema();
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row' }} accessible={false} aria-hidden>
        {[0, 1, 2, 3, 4, 5, 6].map((n) => <Texto key={n} v="nota" style={{ flex: 1, textAlign: 'center' }}>{nomeDoDia(n).charAt(0).toUpperCase()}</Texto>)}
      </View>
      {gradeDoMes(dia).map((s) => (
        <View key={s[0]} style={{ flexDirection: 'row' }}>
          {s.map((d) => {
            const fora = d.slice(0, 7) !== dia.slice(0, 7);
            const ativo = d === dia;
            const m = marcas(d);
            return (
              <Pressable key={d} accessibilityRole="button" onPress={() => onChange(d)} accessibilityState={{ selected: ativo }} aria-selected={ativo}
                accessibilityLabel={`${+d.slice(8, 10)}, ${nomeDoDia(diaDaSemana(d))}${m.length ? `, ${m.length === 1 ? '1 item' : `${m.length} itens`}` : ''}`}
                style={{ flex: 1, height: 48, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: ativo ? cores.acao : 'transparent', borderWidth: d === hoje ? 1.5 : 0, borderColor: cores.foco }}>
                  <Texto v="rotulo" cor={ativo ? cores.sobreAcao : fora ? cores.suave : cores.tinta} style={{ fontWeight: d === hoje ? '700' : '400' }}>{+d.slice(8, 10)}</Texto>
                </View>
                <View style={{ flexDirection: 'row', gap: 3, height: 5 }}>
                  {m.slice(0, 3).map((x) => <View key={x.chave} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: destaque(x.pessoa.accent).marca }} />)}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const ALTURA_HORA = 56;
/** Linha do tempo de um dia. Mostra das 7h às 22h e se estende quando há algo fora disso. */
export function LinhaDoTempo({ dia, ocorrencias, area }: { dia: Dia; ocorrencias: Ocorrencia<Evento>[]; area: Area }) {
  const { cores, destaque } = useTema();
  const router = useRouter();
  const abrir = useAbrir();
  const pessoasDe = usePessoasDe();
  const blocos = blocosDoDia(ocorrencias, dia);
  const primeira = Math.min(7, ...blocos.map((b) => Math.floor(b.topo / 60)));
  const ultima = Math.max(22, ...blocos.map((b) => Math.ceil((b.topo + b.altura) / 60)));
  const horas = Array.from({ length: ultima - primeira }, (_, i) => primeira + i);
  return (
    <View style={{ height: horas.length * ALTURA_HORA }}>
      {horas.map((h, i) => (
        <Pressable key={h} accessible={false} testID={`hora-${h}`}
          onPress={() => router.push({ pathname: '/compromissos/[id]', params: { id: 'novo', dia, hora: `${String(h).padStart(2, '0')}:00`, area } })}
          style={{ position: 'absolute', top: i * ALTURA_HORA, left: 0, right: 0, height: ALTURA_HORA, borderTopWidth: 1, borderColor: cores.linha }}>
          <Texto v="nota" style={{ fontSize: 12 }}>{h}h</Texto>
        </Pressable>
      ))}
      <View style={{ position: 'absolute', left: 36, right: 0, top: 0, bottom: 0, pointerEvents: 'box-none' }}>
        {blocos.map((b) => {
          const e = b.ocorrencia.evento;
          const pessoas = pessoasDe(e);
          const cor = destaque(pessoas[0]!.accent);
          const altura = (b.altura / 60) * ALTURA_HORA - 2;
          const quem = quemVai(e, pessoas);
          return (
            <Pressable key={b.ocorrencia.chave} accessibilityRole="button" accessibilityLabel={`${e.title}. ${[horario(b.ocorrencia), quem].filter(Boolean).join(' · ')}`}
              onPress={() => abrir(b.ocorrencia)}
              style={{
                position: 'absolute', top: (b.topo / 60 - primeira) * ALTURA_HORA + 1, height: altura,
                left: `${(b.coluna / b.colunas) * 100}%`, width: `${100 / b.colunas - 1}%`,
                flexDirection: 'row', gap: 8, padding: 4, borderRadius: 10, overflow: 'hidden', backgroundColor: cor.fundo,
              }}>
              <Barra pessoas={pessoas} />
              <View style={{ flex: 1 }}>
                <Texto v="nota" cor={cor.texto} style={{ fontWeight: '600', lineHeight: 18 }}>{e.title}</Texto>
                {altura > 44 ? <Texto v="nota" cor={cor.texto} style={{ fontSize: 12, lineHeight: 16 }}>{horario(b.ocorrencia)}</Texto> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
