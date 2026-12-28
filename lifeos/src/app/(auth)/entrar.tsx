import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { erroEmail } from '@/domain/validacao';
import { entrar } from '@/services/conta';
import { Botao, Campo, Cartao, Tela, Texto } from '@/ui/componentes';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

export default function Entrar() {
  const router = useRouter();
  const { cores } = useTema();
  const { ocupado, erro, enviar } = useEnvio();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [tentou, setTentou] = useState(false);
  const erros = { email: erroEmail(email), senha: senha ? undefined : 'Digite sua senha.' };

  const confirmar = () => {
    setTentou(true);
    if (!erros.email && !erros.senha) void enviar(() => entrar(email, senha));
  };
  return (
    <Tela centro>
      <View style={{ gap: 6 }}>
        <Texto v="titulo">LifeOS</Texto>
        <Texto cor={cores.suave}>A sua vida e a vida a dois, no mesmo lugar.</Texto>
      </View>
      <Cartao>
        <Campo rotulo="E-mail" value={email} onChangeText={setEmail} erro={tentou ? erros.email : undefined}
          autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="username" />
        <Campo rotulo="Senha" value={senha} onChangeText={setSenha} erro={tentou ? erros.senha : undefined}
          secureTextEntry autoComplete="current-password" textContentType="password" onSubmitEditing={confirmar} returnKeyType="go" />
        {erro ? <Texto v="nota" cor={cores.erro} alerta>{erro}</Texto> : null}
        <Botao titulo="Entrar" onPress={confirmar} ocupado={ocupado} />
      </Cartao>
      <View>
        <Botao titulo="Criar conta" tipo="discreto" onPress={() => router.push('/criar-conta')} />
        <Botao titulo="Esqueci minha senha" tipo="discreto" onPress={() => router.push('/recuperar')} />
      </View>
    </Tela>
  );
}
