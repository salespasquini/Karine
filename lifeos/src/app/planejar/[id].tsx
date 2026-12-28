import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { tituloDoDia } from '@/domain/calendario';
import { aplicarPlano, descartarPlano, usePlano, type Plano } from '@/services/planos';
import { useAgora } from '@/services/usar-agora';
import { Botao, Cartao, Falha, Icone, Tela, Texto, useVoltar, Voltar } from '@/ui/componentes';
import { contar } from '@/ui/planos';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

export default function TelaProposta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { cores } = useTema();
  const { dados, erro, recarregar } = usePlano(id);
  if (dados?.plano) return <Proposta key={id} p={dados.plano} />;
  return (
    <Tela>
      <Voltar />
      {dados ? <Texto>Esta proposta não existe mais.</Texto> : erro ? <Falha texto={erro} tentar={recarregar} /> : <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" />}
    </Tela>
  );
}

function Proposta({ p }: { p: Plano }) {
  const { cores } = useTema();
  const { hoje, agora } = useAgora();
  const router = useRouter();
  const voltar = useVoltar();
  const envio = useEnvio();
  const [fora, setFora] = useState(() => new Set(p.items.flatMap((i, n) => (i.opcional ? [n] : []))));
  const itens = p.items.map((i, n) => ({ i, n }));
  const dias = [...new Set(p.items.map((i) => i.dia))].sort((a, b) => (a ?? '9999').localeCompare(b ?? '9999'));
  const escolhidos = itens.filter(({ n }) => !fora.has(n)).map(({ n }) => n);
  const aberta = p.status === 'pending' && new Date(p.expires_at) > agora;
  const trocar = (n: number) => setFora((f) => { const g = new Set(f); if (!g.delete(n)) g.add(n); return g; });
  return (
    <Tela>
      <Voltar />
      <View style={{ gap: 6 }}>
        <Texto v="titulo">{p.title}</Texto>
        <Texto cor={cores.suave}>{p.status === 'applied' ? `Aprovada: ${contar(p.applied_count ?? 0)}.` : p.status === 'discarded' ? 'Descartada. Nada foi alterado.' : aberta ? 'Proposta. Nada muda até você aprovar.' : 'Esta proposta venceu. Monte outra.'}</Texto>
      </View>
      {p.notes.length ? <Cartao>{p.notes.map((n) => <Texto key={n}>{n}</Texto>)}</Cartao> : null}
      {dias.map((d) => (
        <Cartao key={d ?? ''} style={{ gap: 6 }}>
          <Texto v="secao">{d ? tituloDoDia(d, hoje) : 'Para levar e conferir'}</Texto>
          {itens.filter(({ i }) => i.dia === d).map(({ i, n }) => (
            <Pressable key={n} accessibilityRole="checkbox" accessibilityLabel={`${i.titulo}${i.detalhe ? `. ${i.detalhe}` : ''}`} accessibilityState={{ checked: !fora.has(n), disabled: !aberta }} aria-checked={!fora.has(n)} disabled={!aberta} onPress={() => trocar(n)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, opacity: pressed ? 0.6 : 1 })}>
              {aberta ? <Icone nome={fora.has(n) ? { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' } : { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} cor={fora.has(n) ? cores.suave : cores.foco} tamanho={24} /> : null}
              <View style={{ flex: 1 }}>
                <Texto cor={fora.has(n) ? cores.suave : cores.tinta}>{i.titulo}</Texto>
                {i.detalhe ? <Texto v="nota">{i.detalhe}</Texto> : null}
              </View>
            </Pressable>
          ))}
        </Cartao>
      ))}
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      {aberta ? (
        <>
          <Botao titulo={escolhidos.length ? `Aprovar ${contar(escolhidos.length)}` : 'Escolha ao menos um item'} desligado={!escolhidos.length} ocupado={envio.ocupado} onPress={() => void envio.enviar(() => aplicarPlano(p.id, escolhidos))} />
          <Botao titulo="Descartar" tipo="discreto" desligado={envio.ocupado} onPress={() => void envio.enviar(() => descartarPlano(p.id)).then((ok) => { if (ok) voltar(); })} />
        </>
      ) : p.status === 'applied' ? <Botao titulo="Ver a agenda" onPress={() => router.push('/agenda')} /> : null}
    </Tela>
  );
}
