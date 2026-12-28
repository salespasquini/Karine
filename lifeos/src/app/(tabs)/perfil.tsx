import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { erroNome } from '@/domain/validacao';
import { sair, type Destaque } from '@/services/conta';
import { useConta, useSessao } from '@/services/sessao';
import { Avatar, Botao, Campo, Cartao, Opcoes, Tela, Texto } from '@/ui/componentes';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

const destaques: { v: Destaque; nome: string }[] = [
  { v: 'lavanda', nome: 'Lavanda' }, { v: 'salvia', nome: 'Sálvia' }, { v: 'rosa', nome: 'Rosa queimado' }, { v: 'grafite', nome: 'Grafite' },
];
const temas = [{ v: 'system', nome: 'Automático' }, { v: 'light', nome: 'Claro' }, { v: 'dark', nome: 'Escuro' }] as const;
const tons = [{ v: 'natural', nome: 'Natural' }, { v: 'objetiva', nome: 'Objetiva' }, { v: 'acolhedora', nome: 'Acolhedora' }] as const;

export default function Perfil() {
  const { perfil, preferencias, email } = useConta();
  const { mudarPerfil, mudarPreferencias } = useSessao();
  const { cores, destaque } = useTema();
  const router = useRouter();
  const envio = useEnvio();
  const [nome, setNome] = useState(perfil.display_name);
  const [assistente, setAssistente] = useState(preferencias.assistant_name);
  const erroDoNome = erroNome(nome);
  const erroAssistente = assistente.trim() ? undefined : 'Digite um nome.';
  const mudou = nome.trim() !== perfil.display_name || assistente.trim() !== preferencias.assistant_name;

  const salvarNomes = () => envio.enviar(async () => {
    if (nome.trim() !== perfil.display_name) await mudarPerfil({ display_name: nome.trim() });
    if (assistente.trim() !== preferencias.assistant_name) await mudarPreferencias({ assistant_name: assistente.trim() });
  });
  return (
    <Tela>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Avatar nome={perfil.display_name} destaque={perfil.accent} tamanho={68} />
        <View style={{ flex: 1 }}>
          <Texto v="titulo" style={{ fontSize: 30, lineHeight: 36 }}>{perfil.display_name}</Texto>
          <Texto v="nota">{email}</Texto>
        </View>
      </View>
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}

      <Cartao>
        <Texto v="secao">Você e sua assistente</Texto>
        <Campo rotulo="Seu nome" value={nome} onChangeText={setNome} erro={erroDoNome} maxLength={60} />
        <Campo rotulo="Nome da assistente" value={assistente} onChangeText={setAssistente} erro={erroAssistente} maxLength={30} />
        {mudou ? <Botao titulo="Salvar nomes" onPress={() => void salvarNomes()} ocupado={envio.ocupado} desligado={Boolean(erroDoNome || erroAssistente)} /> : null}
        <Opcoes rotulo="Jeito da assistente" valor={preferencias.assistant_tone} opcoes={tons}
          onChange={(v) => void envio.enviar(() => mudarPreferencias({ assistant_tone: v }))} />
      </Cartao>

      <Cartao>
        <Texto v="secao">Aparência</Texto>
        <Opcoes rotulo="Tema" valor={preferencias.theme} opcoes={temas} onChange={(v) => void envio.enviar(() => mudarPreferencias({ theme: v }))} />
        <View style={{ gap: 8 }}>
          <Texto v="rotulo">Sua cor no espaço do casal</Texto>
          <View accessibilityRole="radiogroup" accessibilityLabel="Sua cor no espaço do casal" style={{ flexDirection: 'row', gap: 12 }}>
            {destaques.map((d) => {
              const ativo = d.v === perfil.accent;
              return (
                <Pressable key={d.v} accessibilityRole="radio" accessibilityLabel={d.nome} accessibilityState={{ checked: ativo }} aria-checked={ativo}
                  onPress={() => void envio.enviar(() => mudarPerfil({ accent: d.v }))}
                  style={{ width: 48, height: 48, borderRadius: 24, padding: 4, borderWidth: 2, borderColor: ativo ? cores.tinta : 'transparent' }}>
                  <View style={{ flex: 1, borderRadius: 20, backgroundColor: destaque(d.v).fundo }} />
                </Pressable>
              );
            })}
          </View>
        </View>
      </Cartao>

      <View>
        <Botao titulo="Trocar senha" tipo="discreto" onPress={() => router.push('/trocar-senha')} />
        <Botao titulo="Sair da conta" tipo="discreto" onPress={() => void envio.enviar(sair)} />
      </View>
    </Tela>
  );
}
