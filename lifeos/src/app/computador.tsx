import { useState } from 'react';
import { Platform, View } from 'react-native';

import { quando } from '@/domain/datas';
import { desligarComputador, gerarCodigoDoComputador, useComputadores } from '@/services/assistente';
import { useConta, useSessao } from '@/services/sessao';
import { useAgora } from '@/services/usar-agora';
import { Botao, Cartao, Opcoes, Tela, Texto, Voltar } from '@/ui/componentes';
import { confirmar } from '@/ui/confirmar';
import { Lista } from '@/ui/itens';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

const simNao = [{ v: 'nao', nome: 'Não' }, { v: 'sim', nome: 'Sim' }] as const;

export default function TelaComputador() {
  const { cores } = useTema();
  const { preferencias, perfil } = useConta();
  const { mudarPreferencias } = useSessao();
  const { agora, fuso } = useAgora();
  const envio = useEnvio();
  const c = useComputadores();
  const [codigo, setCodigo] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const nome = preferencias.assistant_name;
  const gerar = async () => {
    if (c.dados?.some((x) => x.user_id === perfil.id) && !await confirmar('Gerar outro código?', 'O computador ligado agora para de funcionar até receber o código novo.', 'Gerar')) return;
    await envio.enviar(async () => { setCopiado(false); setCodigo(await gerarCodigoDoComputador()); });
  };
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Computador de casa</Texto>
      <Texto cor={cores.suave}>Um programa gratuito roda no computador de vocês e ajuda {nome} a entender frases livres. Sem ele, ou com ele desligado, {nome} continua entendendo pedidos diretos.</Texto>
      <Cartao>
        <Opcoes rotulo="Usar nas minhas conversas" valor={preferencias.assistant_home_ai ? 'sim' : 'nao'} opcoes={simNao} onChange={(v) => void envio.enviar(() => mudarPreferencias({ assistant_home_ai: v === 'sim' }))} />
        <Texto v="nota">Com Sim, as mensagens que {nome} não entende sozinha, e os textos que você pedir para resumir, passam por esse computador e são apagados da fila logo depois. Eles não vão para nenhuma empresa de inteligência artificial. Quem tem acesso ao computador poderia, com conhecimento técnico, ver o que passa por ele.</Texto>
      </Cartao>
      <Cartao>
        <Texto v="secao">Computadores ligados</Texto>
        <Lista c={c} vazio="Nenhum ainda.">
          {(l) => l.map((x) => {
            const ativo = x.seen_at !== null && Date.now() - Date.parse(x.seen_at) < 60_000;
            return (
              <View key={x.id} style={{ gap: 4 }}>
                <Texto style={{ fontWeight: '500' }}>{x.user_id === perfil.id ? 'Seu computador' : 'Computador do seu par'}</Texto>
                <Texto v="nota">{ativo ? 'Ligado agora' : x.seen_at ? `Visto ${quando(x.seen_at, agora, fuso)}` : 'Esperando o código ser colado no computador'}</Texto>
                {x.user_id === perfil.id ? <Botao titulo="Desligar este computador" tipo="discreto" onPress={() => void envio.enviar(async () => { await desligarComputador(x.id); setCodigo(null); })} /> : null}
              </View>
            );
          })}
        </Lista>
      </Cartao>
      <Cartao>
        <Texto v="secao">Ligar um computador</Texto>
        <Texto>1. Instale o programa no computador e rode o teste.{'\n'}2. Gere o código aqui.{'\n'}3. No computador, abra “3-conectar” e cole o código.</Texto>
        <Botao titulo="Gerar código" ocupado={envio.ocupado} onPress={() => void gerar()} />
        {codigo ? (
          <>
            <Texto v="nota">Vale como uma senha: cole só no seu computador. Ele não aparece de novo.</Texto>
            <Texto copiavel style={{ fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 13 }}>{codigo}</Texto>
            {Platform.OS === 'web' ? <Botao titulo={copiado ? 'Copiado' : 'Copiar código'} tipo="discreto" onPress={() => void navigator.clipboard.writeText(codigo).then(() => setCopiado(true))} /> : null}
          </>
        ) : null}
        {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      </Cartao>
    </Tela>
  );
}
