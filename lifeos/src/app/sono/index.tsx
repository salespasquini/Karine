import { useRouter } from 'expo-router';

import { diaCurto, noFuso, somarDias } from '@/domain/calendario';
import { diaDaNoite, duracao, minutosEntre, porDia, resumoDoSono } from '@/domain/vida';
import type { Noite } from '@/services/corpo';
import { useEspaco } from '@/services/espaco';
import { useAgora } from '@/services/usar-agora';
import { useLista } from '@/services/usar-lista';
import { Botao, Cartao, Linha, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { useDeQuem } from '@/ui/de-quem';
import { Colunas } from '@/ui/graficos';
import { Lista } from '@/ui/itens';

export default function Sono() {
  const { area } = useEspaco();
  const { hoje, fuso } = useAgora();
  const router = useRouter();
  const c = useLista<Noite>('sleep_logs', { area, ordem: 'woke_at', desc: true });
  const { escolha, lista } = useDeQuem(c.dados);
  const recentes = (lista ?? []).filter((n) => diaDaNoite(n, fuso) > somarDias(hoje, -14));
  const r = resumoDoSono(recentes);
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Sono</Texto>
      <TrocaArea />
      {escolha}
      <Botao titulo="Registrar noite" onPress={() => router.push('/sono/nova')} />
      {r ? (
        <Cartao>
          <Texto v="secao">Média de {duracao(r.minutos)}</Texto>
          <Texto v="nota">{r.noites} {r.noites === 1 ? 'noite registrada' : 'noites registradas'} nas últimas duas semanas{r.qualidade ? `, qualidade ${r.qualidade.toFixed(1).replace('.', ',')} de 5` : ''}.</Texto>
          <Colunas titulo="Horas por noite" dados={porDia(recentes.map((n) => ({ dia: diaDaNoite(n, fuso), valor: minutosEntre(n.slept_at, n.woke_at) })), hoje, 14)} formatar={(v) => (v ? duracao(v) : 'sem registro')} />
          <Texto v="nota">São só os seus registros, sem avaliação médica.</Texto>
        </Cartao>
      ) : null}
      <Cartao>
        <Texto v="secao">Noites</Texto>
        <Lista c={{ ...c, dados: lista }} vazio="Nenhuma noite registrada.">
          {(l) => l.slice(0, 60).map((n) => <Linha key={n.id} titulo={duracao(minutosEntre(n.slept_at, n.woke_at))}
            detalhe={[diaCurto(diaDaNoite(n, fuso), hoje), `${noFuso(n.slept_at, fuso).hora} às ${noFuso(n.woke_at, fuso).hora}`, n.quality ? `qualidade ${n.quality}` : null].filter(Boolean).join(' · ')}
            onPress={() => router.push({ pathname: '/sono/[id]', params: { id: n.id } })} />)}
        </Lista>
      </Cartao>
    </Tela>
  );
}
