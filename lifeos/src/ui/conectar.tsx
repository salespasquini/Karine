import { useState } from 'react';
import { Platform } from 'react-native';

import { arrumarBanco, bancoDoTexto, bancoValido } from '@/domain/banco';
import { bancoDoLink, guardarBanco } from '@/lib/banco';
import { Botao, Campo, Cartao, Tela, Texto } from './componentes';
import { useTema } from './tema';

/** Primeira abertura da versão web: em qual Supabase ficam os dados desta casa. */
export function Conectar() {
  const { cores } = useTema();
  const [b, setB] = useState(() => bancoDoLink() ?? { url: '', chave: '' });
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  if (Platform.OS !== 'web') {
    return <Tela centro><Texto v="titulo">Falta conectar o banco</Texto><Texto>Preencha o endereço e a chave pública do Supabase no arquivo .env e gere o app de novo. O passo a passo está em docs/INSTALACAO.md.</Texto></Tela>;
  }
  const conectar = async () => {
    const x = arrumarBanco(b);
    const problema = bancoValido(x);
    if (problema) return setErro(problema);
    setErro(null); setOcupado(true);
    const r = await fetch(`${x.url}/rest/v1/rpc/signup_mode`, { method: 'POST', headers: { apikey: x.chave, 'content-type': 'application/json' }, body: '{}' }).catch(() => null);
    setOcupado(false);
    if (r?.ok) return guardarBanco(x);
    setErro(!r ? 'Não consegui falar com esse endereço. Confira se está certo e se o projeto não está pausado no Supabase.' : r.status === 401 ? 'O Supabase não aceitou essa chave.' : 'O projeto respondeu, mas ainda não tem as tabelas do LifeOS. Veja docs/INSTALACAO.md.');
  };
  return (
    <Tela centro>
      <Texto v="titulo">Onde ficam seus dados</Texto>
      <Texto cor={cores.suave}>O LifeOS guarda tudo no Supabase de vocês, no plano gratuito. Se você recebeu um convite, cole a mensagem no primeiro campo. Se não, informe os dois dados do projeto. É só na primeira vez neste aparelho.</Texto>
      <Cartao>
        <Campo rotulo="Endereço do projeto" value={b.url} onChangeText={(url) => setB(bancoDoTexto(url) ?? { ...b, url })} autoCapitalize="none" autoCorrect={false} placeholder="https://abcdefgh.supabase.co" />
        <Campo rotulo="Chave pública" value={b.chave} onChangeText={(chave) => setB({ ...b, chave })} autoCapitalize="none" autoCorrect={false} placeholder="sb_publishable_…" />
        {erro ? <Texto cor={cores.erro} alerta>{erro}</Texto> : null}
        <Botao titulo="Conectar" ocupado={ocupado} onPress={() => void conectar()} />
      </Cartao>
    </Tela>
  );
}
