import { Newsreader_400Regular } from '@expo-google-fonts/newsreader/400Regular';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Appearance, Platform } from 'react-native';

import { configurado } from '@/lib/supabase';
import { sair } from '@/services/conta';
import { cancelarTudo } from '@/lib/avisos-do-aparelho';
import { useAvisosDoAparelho } from '@/services/avisos';
import { EspacoProvider } from '@/services/espaco';
import { useGoogleEmDia } from '@/services/google';
import { SessaoProvider, useSessao } from '@/services/sessao';
import { Botao, Cartao, Tela, Texto } from '@/ui/componentes';
import { TemaProvider, useTema } from '@/ui/tema';

void SplashScreen.preventAutoHideAsync();

export default function Raiz() {
  return (
    <SessaoProvider>
      <EspacoProvider>
        <ComTema />
      </EspacoProvider>
    </SessaoProvider>
  );
}

function ComTema() {
  const preferencia = useSessao().conta?.preferencias.theme ?? 'system';
  // Leva a escolha também às partes nativas: barra de abas, teclado e alertas.
  useEffect(() => {
    if (Platform.OS !== 'web') Appearance.setColorScheme(preferencia === 'system' ? 'unspecified' : preferencia);
  }, [preferencia]);
  return (
    <TemaProvider preferencia={preferencia}>
      <Navegacao />
    </TemaProvider>
  );
}

/** Trabalho que não tem tela: lembretes do iPhone e a Google Agenda em dia. */
function EmSegundoPlano() {
  useAvisosDoAparelho();
  useGoogleEmDia();
  return null;
}

function Navegacao() {
  const { usuario, conta, erro, recarregar } = useSessao();
  const { cores, escuro } = useTema();
  const caminho = usePathname();
  const [fontes, erroFontes] = useFonts({ Newsreader_400Regular });
  const pronto = (fontes || erroFontes !== null) && usuario !== undefined;
  useEffect(() => { if (pronto) void SplashScreen.hideAsync(); }, [pronto]);
  // O acesso pode acabar sem a pessoa tocar em Sair (senha trocada em outro aparelho).
  useEffect(() => { if (usuario === null) void cancelarTudo().catch(() => undefined); }, [usuario]);
  if (!pronto) return null;

  if (!configurado) {
    return (
      <Tela centro>
        <Texto v="titulo">Falta conectar o banco</Texto>
        <Texto>Preencha o endereço e a chave pública do Supabase no arquivo .env e gere o app de novo. O passo a passo está em docs/INSTALACAO.md.</Texto>
      </Tela>
    );
  }
  // O link de recuperação abre a sessão antes de o perfil carregar. Desmontar a navegação aqui
  // faria a pessoa entrar sem passar pela tela de nova senha.
  if (usuario && !conta && caminho !== '/nova-senha') {
    return erro ? (
      <Tela centro>
        <Texto v="titulo">Não deu para abrir</Texto>
        <Cartao>
          <Texto alerta>{erro}</Texto>
          <Botao titulo="Tentar de novo" onPress={recarregar} />
          <Botao titulo="Sair da conta" tipo="discreto" onPress={() => { sair().catch(recarregar); }} />
        </Cartao>
      </Tela>
    ) : (
      <Tela centro><ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" /></Tela>
    );
  }

  const base = escuro ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, background: cores.fundo, card: cores.superficie, text: cores.tinta, border: cores.linha, primary: cores.tinta } }}>
      <StatusBar style={escuro ? 'light' : 'dark'} />
      {usuario && conta ? <EmSegundoPlano /> : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: cores.fundo } }}>
        <Stack.Protected guard={Boolean(usuario && conta)}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="espaco" />
          <Stack.Screen name="conversa/[id]" />
          <Stack.Screen name="memoria/index" />
          <Stack.Screen name="memoria/[id]" />
          <Stack.Screen name="avisos" />
          <Stack.Screen name="google" />
          <Stack.Screen name="planejar/index" />
          <Stack.Screen name="planejar/[id]" />
          <Stack.Screen name="relatorios" />
          <Stack.Screen name="revisao" />
          <Stack.Screen name="notas/index" />
          <Stack.Screen name="notas/[id]" />
          <Stack.Screen name="compromissos/[id]" />
          <Stack.Screen name="tarefas/index" />
          <Stack.Screen name="tarefas/[id]" />
          <Stack.Screen name="financas/index" />
          <Stack.Screen name="financas/[id]" />
          <Stack.Screen name="financas/carteira" />
          <Stack.Screen name="financas/conta/[id]" />
          <Stack.Screen name="financas/cartao/[id]" />
          <Stack.Screen name="financas/cartao-dados/[id]" />
          <Stack.Screen name="financas/fatura/[id]" />
          <Stack.Screen name="financas/limites" />
          <Stack.Screen name="financas/acerto" />
          <Stack.Screen name="habitos/index" />
          <Stack.Screen name="habitos/[id]" />
          <Stack.Screen name="metas/index" />
          <Stack.Screen name="metas/[id]" />
          <Stack.Screen name="diario/index" />
          <Stack.Screen name="diario/[id]" />
          <Stack.Screen name="casa/index" />
          <Stack.Screen name="compras/index" />
          <Stack.Screen name="compras/[id]" />
          <Stack.Screen name="compras/dados/[id]" />
          <Stack.Screen name="compras/item/[id]" />
          <Stack.Screen name="projetos/index" />
          <Stack.Screen name="projetos/[id]" />
          <Stack.Screen name="projetos/dados/[id]" />
          <Stack.Screen name="projetos/tarefa/[id]" />
          <Stack.Screen name="estudos/index" />
          <Stack.Screen name="estudos/[id]" />
          <Stack.Screen name="estudos/curso/[id]" />
          <Stack.Screen name="estudos/disciplina/[id]" />
          <Stack.Screen name="estudos/prova/[id]" />
          <Stack.Screen name="estudos/sessao/[id]" />
          <Stack.Screen name="estudos/conteudo/[id]" />
          <Stack.Screen name="treinos/index" />
          <Stack.Screen name="treinos/[id]" />
          <Stack.Screen name="sono/index" />
          <Stack.Screen name="sono/[id]" />
          <Stack.Screen name="viagens/index" />
          <Stack.Screen name="viagens/[id]" />
          <Stack.Screen name="viagens/dados/[id]" />
          <Stack.Screen name="viagens/item/[id]" />
          <Stack.Screen name="pets/index" />
          <Stack.Screen name="pets/[id]" />
          <Stack.Screen name="pets/dados/[id]" />
          <Stack.Screen name="pets/cuidado/[id]" />
          <Stack.Screen name="personalizar" />
          <Stack.Screen name="excluir-conta" />
          <Stack.Screen name="trocar-senha" options={{ presentation: 'modal' }} />
        </Stack.Protected>
        <Stack.Protected guard={!usuario}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Screen name="nova-senha" />
      </Stack>
    </ThemeProvider>
  );
}
