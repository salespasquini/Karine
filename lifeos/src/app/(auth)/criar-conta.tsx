import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { mensagemDeErro } from '@/domain/erros';
import { erroEmail, erroNome, erroSenhaNova, SENHA_MINIMA } from '@/domain/validacao';
import { criarConta, modoCadastro, type ModoCadastro } from '@/services/conta';
import { Botao, Campo, Cartao, Tela, Texto } from '@/ui/componentes';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

export default function CriarConta() {
  const router = useRouter();
  const { cores } = useTema();
  const { ocupado, erro, enviar } = useEnvio();
  const [modo, setModo] = useState<ModoCadastro | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const [d, setD] = useState({ nome: '', email: '', senha: '', codigo: '' });
  const [tentou, setTentou] = useState(false);
  const [confirmarEmail, setConfirmarEmail] = useState(false);
  const mudar = (campo: keyof typeof d) => (v: string) => setD((a) => ({ ...a, [campo]: v }));

  const consultar = useCallback(() => {
    setFalha(null);
    modoCadastro().then(setModo, (e) => setFalha(mensagemDeErro(e)));
  }, []);
  useEffect(consultar, [consultar]);

  const erros = {
    nome: erroNome(d.nome), email: erroEmail(d.email), senha: erroSenhaNova(d.senha),
    codigo: modo === 'invite' && !d.codigo.trim() ? 'Digite o código do convite.' : undefined,
  };
  const confirmar = () => {
    setTentou(true);
    if (Object.values(erros).some(Boolean)) return;
    void enviar(async () => {
      const entrou = await criarConta({ ...d, codigo: modo === 'invite' ? d.codigo : undefined });
      if (!entrou) setConfirmarEmail(true);
    });
  };
  const voltar = <Botao titulo="Já tenho conta" tipo="discreto" onPress={() => router.back()} />;

  if (confirmarEmail) {
    return (
      <Tela centro>
        <Texto v="titulo">Confirme seu e-mail</Texto>
        <Texto>Enviamos um link para {d.email.trim()}. Depois de abrir, volte e entre com sua senha.</Texto>
        <Botao titulo="Ir para a entrada" onPress={() => router.back()} />
      </Tela>
    );
  }
  if (modo === 'closed') {
    return (
      <Tela centro>
        <Texto v="titulo">As duas contas já existem</Texto>
        <Texto>O LifeOS é de vocês dois e não aceita outras pessoas.</Texto>
        {voltar}
      </Tela>
    );
  }
  return (
    <Tela centro>
      <Texto v="titulo">Criar conta</Texto>
      <Cartao>
        {falha ? (
          <>
            <Texto alerta>{falha}</Texto>
            <Botao titulo="Tentar de novo" onPress={consultar} />
          </>
        ) : !modo ? <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" /> : (
          <>
            {modo === 'invite' ? (
              <Campo rotulo="Código do convite" value={d.codigo} onChangeText={mudar('codigo')} erro={tentou ? erros.codigo : undefined}
                autoCapitalize="characters" autoCorrect={false} placeholder="ABCDE-12345" />
            ) : null}
            <Campo rotulo="Como quer ser chamado(a)" value={d.nome} onChangeText={mudar('nome')} erro={tentou ? erros.nome : undefined}
              autoComplete="name" textContentType="name" maxLength={60} />
            <Campo rotulo={modo === 'invite' ? 'E-mail que recebeu o convite' : 'E-mail'} value={d.email} onChangeText={mudar('email')}
              erro={tentou ? erros.email : undefined} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="username" />
            <Campo rotulo={`Senha (${SENHA_MINIMA} caracteres ou mais)`} value={d.senha} onChangeText={mudar('senha')}
              erro={tentou ? erros.senha : undefined} secureTextEntry autoComplete="new-password" textContentType="newPassword"
              onSubmitEditing={confirmar} returnKeyType="go" />
            {erro ? <Texto v="nota" cor={cores.erro} alerta>{erro}</Texto> : null}
            <Botao titulo="Criar conta" onPress={confirmar} ocupado={ocupado} />
          </>
        )}
      </Cartao>
      {voltar}
    </Tela>
  );
}
