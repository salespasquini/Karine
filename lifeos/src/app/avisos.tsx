import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, View } from 'react-native';

import { ligado, TIPOS_DE_AVISO, type TipoDeAviso } from '@/domain/avisos';
import { diaCurto, noFuso } from '@/domain/calendario';
import { quando } from '@/domain/datas';
import { pedirPermissao } from '@/lib/avisos-do-aparelho';
import { marcarLidas, useNovidades, usePermissao, useProximosAvisos } from '@/services/avisos';
import { useConta, useSessao } from '@/services/sessao';
import { useAgora } from '@/services/usar-agora';
import { EntradaHora } from '@/ui/campo-data';
import { Botao, Cartao, Linha, Opcoes, Tela, Texto, Voltar } from '@/ui/componentes';
import { Lista } from '@/ui/itens';
import { telaDe } from '@/ui/prazos';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

const ABAS = [{ v: 'novidades', nome: 'Novidades' }, { v: 'proximos', nome: 'Próximos' }, { v: 'ajustes', nome: 'Ajustes' }] as const;

export default function Avisos() {
  const [aba, setAba] = useState<(typeof ABAS)[number]['v']>('novidades');
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Avisos</Texto>
      <Permissao />
      <Opcoes rotulo="Mostrar" semRotulo valor={aba} opcoes={ABAS} onChange={(v) => setAba(v as typeof aba)} />
      {aba === 'novidades' ? <Novidades /> : aba === 'proximos' ? <Proximos /> : <Ajustes />}
    </Tela>
  );
}

function Permissao() {
  const { valor, reler } = usePermissao();
  const envio = useEnvio();
  if (valor === null || valor === 'sim' || valor === 'indisponivel') return null;
  return (
    <Cartao>
      <Texto v="secao">Os avisos estão desligados</Texto>
      <Texto>{valor === 'instalar' ? 'No iPhone, os avisos funcionam no app da Tela de Início. No Safari, toque em Compartilhar, depois em Adicionar à Tela de Início, e abra por lá.' : valor === 'perguntar' ? 'O iPhone vai pedir sua permissão.' : 'Para receber, libere as notificações do LifeOS nos Ajustes do iPhone.'}</Texto>
      {valor === 'instalar' || (valor === 'nao' && Platform.OS === 'web') ? null : <Botao titulo={valor === 'perguntar' ? 'Ligar avisos' : 'Abrir Ajustes'} ocupado={envio.ocupado} onPress={() => void envio.enviar(async () => { if (valor === 'perguntar') await pedirPermissao(); else await Linking.openSettings(); reler(); })} />}
    </Cartao>
  );
}

function Novidades() {
  const c = useNovidades();
  const { agora, fuso } = useAgora();
  const { cores } = useTema();
  const router = useRouter();
  // Ver a lista já conta como ler; as novas continuam em destaque até a tela fechar.
  const [novas, setNovas] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const n = c.dados?.filter((x) => !x.read_at).map((x) => x.id) ?? [];
    if (!n.length) return;
    setNovas((s) => new Set([...s, ...n]));
    void marcarLidas().catch(() => undefined);
  }, [c.dados]);
  return (
    <Cartao style={{ gap: 6 }}>
      <Lista c={c} vazio="Quando seu par criar, mudar ou concluir algo de vocês dois, aparece aqui.">
        {(l) => l.map((n) => {
          const tela = n.kind !== 'deleted' && n.record_table && n.record_id ? telaDe(n.record_table, n.record_id) : null;
          return (
            <View key={n.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: novas.has(n.id) ? cores.foco : 'transparent' }} />
              <View style={{ flex: 1 }}><Linha titulo={n.title} detalhe={[n.body, quando(n.created_at, agora, fuso)].filter(Boolean).join('\n')} {...(tela ? { onPress: () => router.push(tela) } : {})} /></View>
            </View>
          );
        })}
      </Lista>
    </Cartao>
  );
}

function Proximos() {
  const c = useProximosAvisos();
  const { hoje, fuso } = useAgora();
  const router = useRouter();
  return (
    <Cartao style={{ gap: 6 }}>
      <Lista c={c} vazio="Nenhum lembrete nos próximos 14 dias.">
        {(l) => l.slice(0, 30).map((a) => {
          const q = noFuso(a.quando, fuso);
          const tela = telaDe(a.tabela, a.id);
          return <Linha key={a.chave} titulo={a.titulo} detalhe={`${diaCurto(q.dia, hoje)}, ${q.hora}\n${a.corpo}`} {...(tela ? { onPress: () => router.push(tela) } : {})} />;
        })}
      </Lista>
    </Cartao>
  );
}

function Ajustes() {
  const { preferencias } = useConta();
  const { mudarPreferencias } = useSessao();
  const { cores } = useTema();
  const envio = useEnvio();
  const atuais = (preferencias.notification_settings ?? {}) as Record<string, boolean>;
  // Dois toques seguidos partem da escolha mais recente, não da última que já voltou do banco.
  const escolhas = useRef(atuais);
  return (
    <>
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      <Cartao>
        {(Object.entries(TIPOS_DE_AVISO) as [TipoDeAviso, string][]).map(([t, nome]) => (
          <Opcoes key={t} rotulo={nome} valor={ligado(atuais, t) ? 'sim' : 'nao'} opcoes={[{ v: 'sim', nome: 'Avisar' }, { v: 'nao', nome: 'Não' }]}
            onChange={(v) => { escolhas.current = { ...escolhas.current, [t]: v === 'sim' }; envio.salvar(() => mudarPreferencias({ notification_settings: escolhas.current })); }} />
        ))}
      </Cartao>
      <Cartao>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Texto style={{ flex: 1 }}>Hora de avisar o que não tem horário</Texto>
          <EntradaHora rotulo="Hora de avisar o que não tem horário" valor={preferencias.notify_at.slice(0, 5)} onChange={(v) => envio.salvar(() => mudarPreferencias({ notify_at: v }))} />
        </View>
      </Cartao>
      <Texto v="nota">{`Os lembretes ficam ${Platform.OS === 'web' ? 'prontos no banco de vocês' : 'guardados no iPhone'}, para os próximos 14 dias, e se renovam quando você abre o app. O título do que vence aparece na tela bloqueada.`}</Texto>
    </>
  );
}
