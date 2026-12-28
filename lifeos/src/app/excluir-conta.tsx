import { useState } from 'react';

import { primeiroNome } from '@/domain/pessoa';
import { excluirConta } from '@/services/conta';
import { useEspaco } from '@/services/espaco';
import { apagarFoto } from '@/services/fotos';
import { useConta } from '@/services/sessao';
import { Botao, Campo, Cartao, Tela, Texto, Voltar } from '@/ui/componentes';
import { confirmar } from '@/ui/confirmar';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

export default function ExcluirConta() {
  const { id, email } = useConta();
  const { par } = useEspaco();
  const { cores } = useTema();
  const { ocupado, erro, enviar } = useEnvio();
  const [senha, setSenha] = useState('');
  const excluir = async () => {
    if (!(await confirmar('Excluir sua conta?', 'É definitivo e não dá para desfazer.', 'Excluir', true))) return;
    await enviar(() => excluirConta(email, senha, () => apagarFoto(id)));
  };
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Excluir conta</Texto>
      <Cartao>
        <Texto>Tudo o que é só seu será apagado: anotações, foto, preferências e conversas.</Texto>
        {par ? <Texto>O que vocês compartilharam fica com {primeiroNome(par.display_name)}, sem o seu nome.</Texto> : null}
        <Texto>Se quiser guardar uma cópia, volte e use “Exportar meus dados” antes.</Texto>
        <Campo rotulo="Sua senha" value={senha} onChangeText={setSenha} secureTextEntry autoComplete="current-password" textContentType="password" />
        {erro ? <Texto cor={cores.erro} alerta>{erro}</Texto> : null}
        <Botao titulo="Excluir minha conta" tipo="perigo" ocupado={ocupado} desligado={!senha} onPress={() => void excluir()} />
      </Cartao>
    </Tela>
  );
}
