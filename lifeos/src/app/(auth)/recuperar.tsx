import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';

import { erroEmail } from '@/domain/validacao';
import { codigoDoLink, pedirNovaSenha } from '@/services/conta';
import { Botao, Campo, Cartao, Tela, Texto } from '@/ui/componentes';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

export default function Recuperar() {
  const router = useRouter();
  const { cores } = useTema();
  const { ocupado, erro, enviar } = useEnvio();
  const [email, setEmail] = useState('');
  const [tentou, setTentou] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [link, setLink] = useState('');
  const codigo = codigoDoLink(link);
  const invalido = erroEmail(email);
  const confirmar = () => {
    setTentou(true);
    if (!invalido) void enviar(async () => { await pedirNovaSenha(email); setEnviado(true); });
  };
  return (
    <Tela centro>
      <Texto v="titulo">Recuperar senha</Texto>
      <Cartao>
        {enviado && Platform.OS === 'web' ? (
          <>
            <Texto alerta>Se houver uma conta com esse e-mail, o link chega em alguns minutos. Não abra: segure o dedo sobre ele, toque em Copiar link e cole aqui.</Texto>
            <Campo rotulo="Link do e-mail" value={link} onChangeText={setLink} erro={link && !codigo ? 'Este não é o link de recuperação.' : undefined} autoCapitalize="none" autoCorrect={false} />
            <Botao titulo="Continuar" desligado={!codigo} onPress={() => { if (codigo) router.push({ pathname: '/nova-senha', params: { token: codigo } }); }} />
          </>
        ) : enviado ? (
          <Texto alerta>Se houver uma conta com esse e-mail, o link chega em alguns minutos. Abra-o neste mesmo iPhone.</Texto>
        ) : (
          <>
            <Campo rotulo="E-mail" value={email} onChangeText={setEmail} erro={tentou ? invalido : undefined} autoCapitalize="none"
              autoComplete="email" keyboardType="email-address" textContentType="username" onSubmitEditing={confirmar} returnKeyType="send" />
            {erro ? <Texto v="nota" cor={cores.erro} alerta>{erro}</Texto> : null}
            <Botao titulo="Enviar link" onPress={confirmar} ocupado={ocupado} />
          </>
        )}
      </Cartao>
      <Botao titulo="Voltar" tipo="discreto" onPress={() => router.back()} />
    </Tela>
  );
}
