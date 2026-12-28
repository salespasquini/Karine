import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';

import { cancelarAcao, confirmarAcao, type Acao, type CartaoFeito } from '@/services/assistente';
import { useSessao } from '@/services/sessao';
import { Botao, Cartao, Icone, Texto } from './componentes';
import { telaDe } from './prazos';
import { raio, useTema } from './tema';
import { useEnvio } from './usar-envio';

/** Caixa de escrever, igual na aba e na conversa. */
export function Escrever({ nome, ocupado, onEnviar }: { nome: string; ocupado?: boolean; onEnviar(texto: string): void }) {
  const { cores, escuro } = useTema();
  const [texto, setTexto] = useState('');
  const pode = Boolean(texto.trim()) && !ocupado;
  const enviar = () => { if (pode) { onEnviar(texto.trim()); setTexto(''); } };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', backgroundColor: cores.superficie, borderRadius: 26, borderCurve: 'continuous', borderWidth: 1.5, borderColor: cores.linha, paddingLeft: 18, paddingRight: 4, paddingVertical: 4 }}>
      <TextInput accessibilityLabel={`Mensagem para ${nome}`} placeholder={`Fale com ${nome}`} placeholderTextColor={cores.suave} value={texto} onChangeText={setTexto} multiline rows={Platform.OS === 'web' ? 1 : undefined} maxLength={4000}
        keyboardAppearance={escuro ? 'dark' : 'light'} selectionColor={cores.foco}
        // No teclado do computador, Enter envia; no iPhone, o botão.
        onKeyPress={Platform.OS === 'web' ? (e) => { const k = e.nativeEvent as unknown as KeyboardEvent; if (k.key === 'Enter' && !k.shiftKey) { e.preventDefault(); enviar(); } } : undefined}
        style={{ flex: 1, minHeight: 44, maxHeight: 140, paddingTop: 11, paddingBottom: 11, fontSize: 16, lineHeight: 22, color: cores.tinta, ...(Platform.OS === 'web' ? { outlineStyle: 'none' as never } : null) }} />
      <Pressable accessibilityRole="button" accessibilityLabel="Enviar" accessibilityState={{ disabled: !pode }} disabled={!pode} onPress={enviar}
        style={({ pressed }) => ({ width: 44, height: 44, borderRadius: raio.pilula, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.acao, opacity: pode ? (pressed ? 0.7 : 1) : 0.3 })}>
        <Icone nome={{ ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' }} cor={cores.sobreAcao} tamanho={20} />
      </Pressable>
    </View>
  );
}

/** Ninguém conversa antes de saber para onde vai o que escreve. */
export function Ativar({ nome }: { nome: string }) {
  const { mudarPreferencias } = useSessao();
  const { cores } = useTema();
  const envio = useEnvio();
  return (
    <Cartao>
      <Texto v="secao">Antes de começar</Texto>
      <Texto>{nome} entende pedidos diretos, como “dentista amanhã às 10h” ou “quanto gastei este mês?”. Isso funciona dentro do LifeOS, sem custo e sem mandar nada para outra empresa.</Texto>
      <Texto>Para conversar com frases livres, vocês podem ligar uma inteligência gratuita no computador de casa. É opcional e fica em Memória e permissões.</Texto>
      <Texto>Ela enxerga o mesmo que você: suas coisas e o que é de vocês dois. Nunca o que é privado do seu par. Diário e anotações ficam de fora até você liberar.</Texto>
      <Texto>Excluir algo, mudar um valor ou mostrar algo privado ao seu par só acontece quando você toca em Confirmar.</Texto>
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      <Botao titulo={`Ativar ${nome}`} ocupado={envio.ocupado} onPress={() => void envio.enviar(() => mudarPreferencias({ assistant_enabled_at: new Date().toISOString() }))} />
    </Cartao>
  );
}

const verbos: Record<CartaoFeito['fez'], string> = { criou: 'Criado', alterou: 'Alterado', concluiu: 'Concluído', reabriu: 'Reaberto', excluiu: 'Excluído', registrou: 'Registrado' };
export function Feito({ c }: { c: CartaoFeito }) {
  const { cores } = useTema();
  const router = useRouter();
  const tela = c.fez === 'excluiu' ? null : telaDe(c.tabela, c.id);
  return (
    <Pressable accessibilityRole={tela ? 'button' : undefined} accessibilityLabel={`${verbos[c.fez]}: ${c.titulo}${c.detalhe ? `. ${c.detalhe}` : ''}`} disabled={!tela} onPress={() => { if (tela) router.push(tela); }}
      style={({ pressed }) => ({ backgroundColor: cores.superficie, borderRadius: 18, borderCurve: 'continuous', padding: 14, gap: 2, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icone nome={{ ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' }} cor={cores.foco} tamanho={16} />
        <Texto v="nota">{verbos[c.fez]}</Texto>
      </View>
      <Texto style={{ fontWeight: '500' }}>{c.titulo}</Texto>
      {c.detalhe ? <Texto v="nota">{c.detalhe}</Texto> : null}
    </Pressable>
  );
}

const respostas: Partial<Record<Acao['status'], string>> = { done: 'Confirmado', cancelled: 'Cancelado', running: 'Em andamento' };
export function Confirmacao({ a }: { a: Acao }) {
  const { cores } = useTema();
  const envio = useEnvio();
  const [falha, setFalha] = useState<string | null>(null);
  const venceu = a.status === 'pending' && new Date(a.expires_at) < new Date();
  const texto = venceu ? 'Este pedido venceu. Peça de novo.' : a.status === 'failed' ? a.result ?? 'Não foi feito.' : respostas[a.status];
  return (
    <View style={{ backgroundColor: cores.superficie, borderRadius: 18, borderCurve: 'continuous', padding: 14, gap: 8, borderWidth: 1.5, borderColor: a.status === 'pending' && !venceu ? cores.foco : 'transparent' }}>
      <Texto style={{ fontWeight: '500' }}>{a.summary}</Texto>
      {falha ? <Texto v="nota" cor={cores.erro} alerta>{falha}</Texto> : null}
      {texto ? <Texto v="nota">{texto}</Texto> : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Botao titulo="Confirmar" ocupado={envio.ocupado} onPress={() => void envio.enviar(async () => { setFalha(null); await confirmarAcao(a.id).catch((e: Error) => setFalha(e.message)); })} /></View>
          <View style={{ flex: 1, justifyContent: 'center' }}><Botao titulo="Cancelar" tipo="discreto" desligado={envio.ocupado} onPress={() => void envio.enviar(() => cancelarAcao(a.id))} /></View>
        </View>
      )}
      {envio.erro ? <Texto v="nota" cor={cores.erro} alerta>{envio.erro}</Texto> : null}
    </View>
  );
}
