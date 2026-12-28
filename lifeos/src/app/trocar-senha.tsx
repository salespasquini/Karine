import { useRouter } from 'expo-router';
import { useState } from 'react';

import { erroSenhaNova, SENHA_MINIMA } from '@/domain/validacao';
import { trocarSenha } from '@/services/conta';
import { useConta } from '@/services/sessao';
import { Botao, Campo, Cartao, Tela, Texto } from '@/ui/componentes';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

export default function TrocarSenha() {
  const router = useRouter();
  const { cores } = useTema();
  const { email } = useConta();
  const { ocupado, erro, enviar } = useEnvio();
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [tentou, setTentou] = useState(false);
  const erros = { atual: atual ? undefined : 'Digite a senha atual.', nova: erroSenhaNova(nova) };
  const confirmar = () => {
    setTentou(true);
    if (!erros.atual && !erros.nova) void enviar(async () => { await trocarSenha(email, atual, nova); router.back(); });
  };
  return (
    <Tela>
      <Texto v="titulo">Trocar senha</Texto>
      <Cartao>
        <Campo rotulo="Senha atual" value={atual} onChangeText={setAtual} erro={tentou ? erros.atual : undefined}
          secureTextEntry autoComplete="current-password" textContentType="password" />
        <Campo rotulo={`Nova senha (${SENHA_MINIMA} caracteres ou mais)`} value={nova} onChangeText={setNova} erro={tentou ? erros.nova : undefined}
          secureTextEntry autoComplete="new-password" textContentType="newPassword" onSubmitEditing={confirmar} />
        {erro ? <Texto v="nota" cor={cores.erro} alerta>{erro}</Texto> : null}
        <Botao titulo="Salvar senha" onPress={confirmar} ocupado={ocupado} />
      </Cartao>
      <Botao titulo="Cancelar" tipo="discreto" onPress={() => router.back()} />
    </Tela>
  );
}
