import { linkDoBanco } from '@/lib/banco';
import { chaveDoBanco, enderecoDoBanco } from '@/lib/supabase';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Share, View } from 'react-native';

import { primeiroNome } from '@/domain/pessoa';
import { erroEmail, erroNome } from '@/domain/validacao';
import { aceitarConvite, cancelarConvite, convidar, criarEspaco, renomearEspaco, sairDoEspaco, useEspaco, verConvite } from '@/services/espaco';
import { useSessao } from '@/services/sessao';
import { Avatar, Botao, Campo, Cartao, Falha, Tela, Texto, Voltar } from '@/ui/componentes';
import { Historico } from '@/ui/compartilhado';
import { confirmar } from '@/ui/confirmar';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

export default function NossoEspaco() {
  const { dados, erro, recarregar } = useEspaco();
  const { cores } = useTema();
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">{dados?.espaco?.name ?? 'Nosso Espaço'}</Texto>
      {erro && !dados ? <Falha texto={erro} tentar={recarregar} /> : null}
      {!dados && !erro ? <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" /> : null}
      {dados ? (dados.espaco ? <Dentro key={dados.espaco.id} espaco={dados.espaco} /> : <Fora />) : null}
    </Tela>
  );
}

/** Ainda sem espaço: aceitar um convite ou criar o próprio. */
function Fora() {
  const { recarregar, mudarArea } = useEspaco();
  const { cores } = useTema();
  const recebido = useSessao().usuario?.codigoConvite ?? '';
  const envio = useEnvio();
  const criacao = useEnvio();
  const [codigo, setCodigo] = useState('');
  const [convite, setConvite] = useState<{ codigo: string; espaco: string; quem: string } | null>(null);
  const [nome, setNome] = useState('Nosso Espaço');

  const abrir = async (c: string) => {
    const v = await verConvite(c);
    if (v) setConvite({ codigo: c, espaco: v.household_name, quem: v.inviter_name ?? 'Alguém' });
    return v !== null;
  };
  // Quem criou a conta com um código já o digitou; mostra o convite direto. Se já foi usado, segue sem alarde.
  useEffect(() => { if (recebido) abrir(recebido).catch(() => undefined); }, [recebido]);

  const pronto = () => { mudarArea('nossa'); recarregar(); };
  if (convite) {
    return (
      <Cartao>
        <Texto v="secao">{convite.quem} convidou você para {convite.espaco}</Texto>
        <Texto cor={cores.suave}>Ao aceitar, vocês passam a ver o que cada um compartilhar. O que é seu continua privado até você decidir o contrário.</Texto>
        {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
        <Botao titulo="Aceitar convite" ocupado={envio.ocupado}
          onPress={() => void envio.enviar(async () => { await aceitarConvite(convite.codigo); pronto(); })} />
        <Botao titulo="Agora não" tipo="discreto" onPress={() => setConvite(null)} />
      </Cartao>
    );
  }
  return (
    <>
      <Cartao>
        <Texto v="secao">Recebi um convite</Texto>
        <Campo rotulo="Código do convite" value={codigo} onChangeText={setCodigo} autoCapitalize="characters" autoCorrect={false} placeholder="ABCDE-12345" />
        {envio.erro ? <Texto v="nota" cor={cores.erro} alerta>{envio.erro}</Texto> : null}
        <Botao titulo="Ver convite" ocupado={envio.ocupado} desligado={!codigo.trim()} onPress={() => void envio.enviar(async () => {
          if (!(await abrir(codigo))) throw Object.assign(new Error('Convite inválido, vencido ou feito para outro e-mail.'), { code: 'P0001' });
        })} />
      </Cartao>
      <Cartao>
        <Texto v="secao">Começar o nosso</Texto>
        <Campo rotulo="Nome do espaço" value={nome} onChangeText={setNome} erro={erroNome(nome)} maxLength={60} />
        {criacao.erro ? <Texto v="nota" cor={cores.erro} alerta>{criacao.erro}</Texto> : null}
        <Botao titulo="Criar espaço" ocupado={criacao.ocupado} desligado={Boolean(erroNome(nome))}
          onPress={() => void criacao.enviar(async () => { await criarEspaco(nome); pronto(); })} />
      </Cartao>
    </>
  );
}

function Dentro({ espaco }: { espaco: { id: string; name: string } }) {
  const { eu, par, recarregar, mudarArea } = useEspaco();
  const { cores } = useTema();
  const envio = useEnvio();
  const [nome, setNome] = useState(espaco.name);
  const erroDoNome = erroNome(nome);

  const sair = async () => {
    const texto = par
      ? `O que é só seu continua com você. O que vocês compartilharam fica com ${primeiroNome(par.display_name)}, e você deixa de ver.`
      : 'Tudo o que está no espaço volta a ser só seu.';
    if (!(await confirmar('Sair do espaço?', texto, 'Sair', true))) return;
    await envio.enviar(async () => { await sairDoEspaco(); mudarArea('minha'); recarregar(); });
  };
  return (
    <>
      <Cartao>
        <Texto v="secao">Pessoas</Texto>
        {[eu, ...(par ? [par] : [])].map((p) => (
          <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar pessoa={p} />
            <Texto>{p.display_name}{p.id === eu.id ? ' (você)' : ''}</Texto>
          </View>
        ))}
      </Cartao>
      {par ? null : <Convidar />}
      <Cartao>
        <Texto v="secao">Atividade</Texto>
        <Historico limite={30} vazio="Quando algo for compartilhado, as mudanças aparecem aqui." />
      </Cartao>
      <Cartao>
        <Campo rotulo="Nome do espaço" value={nome} onChangeText={setNome} erro={erroDoNome} maxLength={60} />
        {nome.trim() !== espaco.name ? (
          <Botao titulo="Salvar nome" ocupado={envio.ocupado} desligado={Boolean(erroDoNome)}
            onPress={() => void envio.enviar(async () => { await renomearEspaco(espaco.id, nome.trim()); recarregar(); })} />
        ) : null}
        {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      </Cartao>
      <Botao titulo="Sair do espaço" tipo="perigo" onPress={() => void sair()} />
    </>
  );
}

function Convidar() {
  const { dados, recarregar } = useEspaco();
  const { cores } = useTema();
  const envio = useEnvio();
  const [email, setEmail] = useState('');
  const [tentou, setTentou] = useState(false);
  const [codigo, setCodigo] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const convite = dados?.convite ?? null;
  const gerar = (para: string) => envio.enviar(async () => { setCodigo(await convidar(para)); recarregar(); });

  if (convite) {
    const validade = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' }).format(new Date(convite.expires_at));
    return (
      <Cartao>
        <Texto v="secao">Convite aberto</Texto>
        <Texto cor={cores.suave}>Para {convite.email}, até {validade}.</Texto>
        {codigo ? (
          <>
            <Texto v="titulo" style={{ textAlign: 'center', letterSpacing: 2 }}>{codigo}</Texto>
            <Texto v="nota">Guarde ou envie agora: por segurança, o código não aparece de novo. Ele só funciona com esse e-mail.</Texto>
            <Botao titulo={copiado ? 'Convite copiado' : 'Enviar convite'} onPress={() => void envio.enviar(async () => {
              const link = linkDoBanco({ url: enderecoDoBanco(), chave: chaveDoBanco() });
              const message = `Seu convite para o LifeOS.\nCódigo: ${codigo}\nCrie a conta com o e-mail ${convite.email}.${link ? `\n\n1. Abra no Safari e adicione à Tela de Início: ${link}\n2. Abra o LifeOS pela Tela de Início, cole esta mensagem inteira no primeiro campo e toque em Conectar.` : ''}`;
              if (Platform.OS !== 'web') await Share.share({ message });
              else if (navigator.share) await navigator.share({ text: message }).catch((e: Error) => { if (e.name !== 'AbortError') throw e; });
              else { await navigator.clipboard.writeText(message); setCopiado(true); }
            })} />
          </>
        ) : null}
        {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
        <Botao titulo="Gerar novo código" tipo="discreto" ocupado={envio.ocupado} onPress={() => void gerar(convite.email)} />
        <Botao titulo="Cancelar convite" tipo="perigo" desligado={envio.ocupado}
          onPress={() => void envio.enviar(async () => { await cancelarConvite(convite.id); setCodigo(null); recarregar(); })} />
      </Cartao>
    );
  }
  return (
    <Cartao>
      <Texto v="secao">Convidar</Texto>
      <Campo rotulo="E-mail da pessoa" value={email} onChangeText={setEmail} erro={tentou ? erroEmail(email) : undefined}
        autoCapitalize="none" keyboardType="email-address" autoComplete="off" />
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      <Botao titulo="Gerar convite" ocupado={envio.ocupado} onPress={() => { setTentou(true); if (!erroEmail(email)) void gerar(email); }} />
    </Cartao>
  );
}
