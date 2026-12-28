import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { mensagemDeErro } from '@/domain/erros';
import { erroSenhaNova, SENHA_MINIMA } from '@/domain/validacao';
import { abrirRecuperacao, definirSenha, trocarCodigoPorSessao } from '@/services/conta';
import { Botao, Campo, Cartao, Tela, Texto } from '@/ui/componentes';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

/** Destino do link de recuperação: lifeos://nova-senha?code=… */
export default function NovaSenha() {
  const router = useRouter();
  const { cores } = useTema();
  const { code, token } = useLocalSearchParams<{ code?: string; token?: string }>();
  const chave = code ?? token;
  const { ocupado, erro, enviar } = useEnvio();
  const [estado, setEstado] = useState<'abrindo' | 'pronto' | 'falhou'>('abrindo');
  const [motivo, setMotivo] = useState('Este link venceu ou já foi usado. Peça outro.');
  const [senha, setSenha] = useState('');
  const [tentou, setTentou] = useState(false);
  const usado = useRef<string | null>(null);

  useEffect(() => {
    if (!chave) { setEstado('falhou'); return; }
    if (usado.current === chave) return; // o código só vale uma vez
    usado.current = chave;
    setEstado('abrindo');
    (code ? trocarCodigoPorSessao(code) : abrirRecuperacao(chave)).then(() => setEstado('pronto'), (e) => {
      const m = mensagemDeErro(e);
      if (!m.startsWith('Não foi possível')) setMotivo(m);
      setEstado('falhou');
    });
  }, [code, chave]);

  const invalida = erroSenhaNova(senha);
  const confirmar = () => {
    setTentou(true);
    if (!invalida) void enviar(async () => { await definirSenha(senha); router.replace('/'); });
  };
  return (
    <Tela centro>
      <Texto v="titulo">Nova senha</Texto>
      <Cartao>
        {estado === 'abrindo' ? <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" /> : null}
        {estado === 'falhou' ? (
          <>
            <Texto alerta>{motivo}</Texto>
            <Botao titulo="Voltar ao início" onPress={() => router.replace('/')} />
          </>
        ) : null}
        {estado === 'pronto' ? (
          <>
            <Campo rotulo={`Nova senha (${SENHA_MINIMA} caracteres ou mais)`} value={senha} onChangeText={setSenha}
              erro={tentou ? invalida : undefined} secureTextEntry autoComplete="new-password" textContentType="newPassword" onSubmitEditing={confirmar} />
            {erro ? <Texto v="nota" cor={cores.erro} alerta>{erro}</Texto> : null}
            <Botao titulo="Salvar senha" onPress={confirmar} ocupado={ocupado} />
          </>
        ) : null}
      </Cartao>
    </Tela>
  );
}
