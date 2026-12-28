import { View } from 'react-native';

import { CARTOES, cartoesDe, mover, nomeDoCartao } from '@/domain/painel';
import { useEspaco } from '@/services/espaco';
import { useConta, useSessao } from '@/services/sessao';
import { Botao, Cartao, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

export default function Personalizar() {
  const { area } = useEspaco();
  const { preferencias } = useConta();
  const { mudarPreferencias } = useSessao();
  const { cores } = useTema();
  const envio = useEnvio();
  const visiveis = cartoesDe(area, preferencias.home_cards);
  const escondidos = Object.keys(CARTOES[area]).filter((c) => !visiveis.includes(c));
  const outra = area === 'minha' ? 'nossa' : 'minha';
  const salvar = (lista: string[]) => void envio.enviar(() =>
    mudarPreferencias({ home_cards: { [outra]: cartoesDe(outra, preferencias.home_cards), [area]: lista } }));
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Tela inicial</Texto>
      <TrocaArea />
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      <Cartao style={{ gap: 4 }}>
        <Texto v="secao">Aparecem</Texto>
        {visiveis.length ? null : <Texto cor={cores.suave}>Nenhum cartão.</Texto>}
        {visiveis.map((c, i) => {
          const nome = nomeDoCartao(area, c);
          return (
            <View key={c} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Texto style={{ flex: 1 }}>{nome}</Texto>
              <Botao titulo="↑" rotulo={`Subir ${nome}`} tipo="discreto" estreito desligado={envio.ocupado || i === 0} onPress={() => salvar(mover(visiveis, c, -1))} />
              <Botao titulo="↓" rotulo={`Descer ${nome}`} tipo="discreto" estreito desligado={envio.ocupado || i === visiveis.length - 1} onPress={() => salvar(mover(visiveis, c, 1))} />
              <Botao titulo="Ocultar" rotulo={`Ocultar ${nome}`} tipo="discreto" estreito desligado={envio.ocupado} onPress={() => salvar(visiveis.filter((x) => x !== c))} />
            </View>
          );
        })}
      </Cartao>
      {escondidos.length ? (
        <Cartao style={{ gap: 4 }}>
          <Texto v="secao">Ocultos</Texto>
          {escondidos.map((c) => (
            <View key={c} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Texto style={{ flex: 1 }}>{nomeDoCartao(area, c)}</Texto>
              <Botao titulo="Mostrar" rotulo={`Mostrar ${nomeDoCartao(area, c)}`} tipo="discreto" estreito desligado={envio.ocupado} onPress={() => salvar([...visiveis, c])} />
            </View>
          ))}
        </Cartao>
      ) : null}
    </Tela>
  );
}
