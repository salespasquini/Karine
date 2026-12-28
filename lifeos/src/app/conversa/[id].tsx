import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { novoId } from '@/domain/id';
import { enviarMensagem, ErroDaAssistente, useConversa } from '@/services/assistente';
import { useConta } from '@/services/sessao';
import { Ativar, Confirmacao, Escrever, Feito } from '@/ui/assistente';
import { Botao, Falha, Texto, Voltar } from '@/ui/componentes';
import { CartaoProposta } from '@/ui/planos';
import { useTema } from '@/ui/tema';

type Pendente = { mensagem: string; texto: string; estado: 'enviando' | 'falhou' | 'recusada'; motivo?: string };

export default function TelaConversa() {
  const p = useLocalSearchParams<{ id: string; texto?: string; mensagem?: string }>();
  return <Conversa key={p.id} id={p.id} primeira={p.texto && p.mensagem ? { texto: p.texto, mensagem: p.mensagem } : null} />;
}

function Conversa({ id, primeira }: { id: string; primeira: { texto: string; mensagem: string } | null }) {
  const { cores } = useTema();
  const { preferencias } = useConta();
  const margem = useSafeAreaInsets();
  const { dados, erro, recarregar } = useConversa(id);
  const [pendente, setPendente] = useState<Pendente | null>(null);
  const rolagem = useRef<ScrollViewInstance>(null);
  const nome = preferencias.assistant_name;

  const enviar = useCallback((texto: string, mensagem: string) => {
    setPendente({ texto, mensagem, estado: 'enviando' });
    enviarMensagem({ conversa: id, mensagem, texto }).then(
      () => setPendente(null),
      (e: unknown) => {
        const codigo = e instanceof ErroDaAssistente ? e.codigo : 'rede';
        // Já recebida antes: a resposta está na conversa ou a caminho.
        if (codigo === 'repetida') { setPendente(null); return; }
        setPendente({ texto, mensagem, estado: codigo === 'rede' ? 'falhou' : 'recusada', motivo: (e as Error).message });
      },
    );
  }, [id]);
  const comecou = useRef(false);
  useEffect(() => {
    if (comecou.current || !primeira) return;
    comecou.current = true;
    enviar(primeira.texto, primeira.mensagem);
  }, [primeira, enviar]);

  const mensagens = dados?.mensagens ?? [];
  const gravada = pendente !== null && mensagens.some((m) => m.id === pendente.mensagem);
  // A conexão pode cair depois de o servidor receber. Nesse caso a resposta chega pelo tempo real.
  const pensando = pendente?.estado === 'enviando' || (gravada && mensagens.at(-1)?.role === 'user');
  const respondida = gravada && mensagens.at(-1)?.role === 'assistant';
  const total = mensagens.length + (pendente ? 1 : 0);
  useEffect(() => { const t = setTimeout(() => rolagem.current?.scrollToEnd({ animated: false }), 50); return () => clearTimeout(t); }, [total, pensando]);

  const balao = (chave: string, texto: string, minha: boolean) => (
    <View key={chave} style={{ alignSelf: minha ? 'flex-end' : 'stretch', maxWidth: minha ? '85%' : '100%', backgroundColor: minha ? cores.linha : 'transparent', borderRadius: 20, borderCurve: 'continuous', paddingHorizontal: minha ? 16 : 0, paddingVertical: minha ? 10 : 0 }}>
      <Texto>{texto}</Texto>
    </View>
  );
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: cores.fundo }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingTop: margem.top + 12, paddingBottom: 8, paddingHorizontal: 22, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <View style={{ marginBottom: 12 }}><Voltar /></View>
        <Texto v="secao">{nome}</Texto>
      </View>
      <ScrollView ref={rolagem} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentInsetAdjustmentBehavior="never" style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, gap: 16, paddingHorizontal: 22, paddingVertical: 12, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        {erro && !dados ? <Falha texto={erro} tentar={recarregar} /> : null}
        {mensagens.map((m) => (
          <View key={m.id} style={{ gap: 10 }}>
            {m.content ? balao(m.id, m.content, m.role === 'user') : null}
            {m.tool_data?.marcas?.map((x, i) => {
              if (x.tipo === 'feito') return <Feito key={i} c={x.cartao} />;
              if (x.tipo === 'plano') return <CartaoProposta key={i} id={x.plano.id} titulo={x.plano.titulo} />;
              const a = dados?.acoes[x.acao];
              return a ? <Confirmacao key={a.id} a={a} /> : null;
            })}
          </View>
        ))}
        {pendente && !gravada ? balao('pendente', pendente.texto, true) : null}
        {pensando ? <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><ActivityIndicator color={cores.suave} /><Texto v="nota">{nome} está cuidando disso</Texto></View> : null}
        {pendente && pendente.estado !== 'enviando' && !respondida && !gravada ? (
          <View style={{ gap: 4 }}>
            <Texto v="nota" cor={cores.erro} alerta>{pendente.motivo}</Texto>
            <View style={{ alignSelf: 'flex-start', marginLeft: -12 }}><Botao titulo="Tentar de novo" tipo="discreto" estreito onPress={() => enviar(pendente.texto, pendente.mensagem)} /></View>
          </View>
        ) : null}
        {!preferencias.assistant_enabled_at ? <Ativar nome={nome} /> : null}
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: Math.max(margem.bottom, 12), width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <Escrever nome={nome} ocupado={pendente?.estado === 'enviando'} onEnviar={(t) => enviar(t, novoId())} />
      </View>
    </KeyboardAvoidingView>
  );
}
