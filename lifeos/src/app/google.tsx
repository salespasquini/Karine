import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { quando } from '@/domain/datas';
import { concluirGoogle, desligarGoogle, enviarMeus, ligarGoogle, sincronizarGoogle, useLigacaoGoogle, type Resultado } from '@/services/google';
import { useConta } from '@/services/sessao';
import { useAgora } from '@/services/usar-agora';
import { Botao, Cartao, Falha, Opcoes, Tela, Texto, Voltar } from '@/ui/componentes';
import { confirmar } from '@/ui/confirmar';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

function contar(r: Resultado): string {
  if (r.em_andamento) return 'Já há uma sincronização em andamento.';
  const partes = [r.importados ? `${r.importados} vieram do Google` : '', r.enviados ? `${r.enviados} foram para o Google` : '', r.atualizados ? `${r.atualizados} mudaram aqui` : '', r.removidos ? `${r.removidos} saíram` : ''].filter(Boolean);
  return `${partes.length ? `${partes.join(', ')}.` : 'Tudo em dia.'}${r.completo === false ? ' Ainda falta uma parte; sincronize de novo.' : ''}`;
}

export default function Google() {
  const { dados, erro, recarregar } = useLigacaoGoogle();
  const { id } = useConta();
  const { agora, fuso } = useAgora();
  const { cores } = useTema();
  const envio = useEnvio();
  const [resultado, setResultado] = useState<string | null>(null);
  const fazer = (f: () => Promise<Resultado | null>) => { setResultado(null); void envio.enviar(async () => { const r = await f(); if (r) setResultado(contar(r)); }); };
  const router = useRouter();
  const { code, state } = useLocalSearchParams<{ code?: string; state?: string }>();
  const usado = useRef<string | null>(null);
  useEffect(() => {
    if (!code || !state || usado.current === code) return;
    usado.current = code;
    // Tira o código do endereço sem recriar a tela, que perderia o resultado.
    router.setParams({ code: undefined, state: undefined });
    fazer(() => concluirGoogle(code, state));
  });
  const desligar = async () => {
    if (!(await confirmar('Desligar a Google Agenda?', 'O LifeOS perde o acesso. O que já foi enviado continua no Google.', 'Desligar', true))) return;
    const apagar = await confirmar('Tirar do LifeOS o que veio do Google?', 'Seus compromissos continuam na Google Agenda. O que veio da agenda do casal fica, porque é de vocês dois.', 'Tirar', true);
    void envio.enviar(async () => { await desligarGoogle(apagar); setResultado(null); });
  };
  const g = dados?.g;
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Google Agenda</Texto>
      {erro && !dados ? <Falha texto={erro} tentar={recarregar} /> : !dados ? <ActivityIndicator color={cores.suave} accessibilityLabel="Carregando" /> : !g?.ligada ? (
        <Cartao>
          {g?.last_error ? <Texto cor={cores.erro}>{g.last_error}</Texto> : null}
          <Texto>Os compromissos da sua agenda principal passam a aparecer aqui, privados. Os seus daqui vão para lá. A agenda do casal, quando configurada, aparece para vocês dois.</Texto>
          <Texto>Cada pessoa liga a própria conta. Seu par não vê a sua agenda do Google, a menos que você compartilhe um compromisso.</Texto>
          <Botao titulo="Ligar minha Google Agenda" ocupado={envio.ocupado} onPress={() => fazer(ligarGoogle)} />
        </Cartao>
      ) : (
        <>
          <Cartao>
            <Texto v="secao">Ligada</Texto>
            <Texto cor={cores.suave}>{g.synced_at ? `Última sincronização: ${quando(g.synced_at, agora, fuso).toLowerCase()}` : 'Ainda não sincronizou'}</Texto>
            {g.last_error ? <Texto cor={cores.erro}>{g.last_error}</Texto> : null}
            <Botao titulo="Sincronizar agora" ocupado={envio.ocupado} onPress={() => fazer(sincronizarGoogle)} />
            {resultado ? <Texto alerta>{resultado}</Texto> : null}
          </Cartao>
          <Cartao>
            <Opcoes rotulo="Enviar meus compromissos do LifeOS" valor={g.send_mine ? 'sim' : 'nao'} opcoes={[{ v: 'sim', nome: 'Enviar' }, { v: 'nao', nome: 'Só receber' }]} onChange={(v) => envio.salvar(() => enviarMeus(v === 'sim', id))} />
            <Texto v="nota">Vão os que ainda não passaram: privados, do casal sem responsável e os que estão com você. Do Google vêm os últimos 30 dias e os próximos 6 meses.</Texto>
          </Cartao>
          <Botao titulo="Desligar" tipo="perigo" desligado={envio.ocupado} onPress={() => void desligar()} />
        </>
      )}
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
    </Tela>
  );
}
