import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { primeiroNome } from '@/domain/pessoa';
import { TIPOS_DE_LISTA, type ItemDeCompra, type ListaDeCompras } from '@/services/compras';
import { useEspaco } from '@/services/espaco';
import { buscar, excluir, inserir } from '@/services/registros';
import { useConsulta } from '@/services/usar-consulta';
import { useLista } from '@/services/usar-lista';
import { Botao, Campo, Cartao, Tela, Texto, Voltar } from '@/ui/componentes';
import { confirmar } from '@/ui/confirmar';
import { Lista, Marca, marcar } from '@/ui/itens';
import { useTema } from '@/ui/tema';
import { useEnvio } from '@/ui/usar-envio';

const LISTAS = ['shopping_lists'] as const;
const peso = { high: 0, medium: 1, low: 2 };
const n = (x: number) => String(x).replace('.', ',');

export default function TelaListaDeCompras() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { cores } = useTema();
  const { nomes } = useEspaco();
  const lista = useConsulta(useCallback(async () => ({ l: await buscar<ListaDeCompras>('shopping_lists', id) }), [id]), LISTAS);
  const itens = useLista<ItemDeCompra>('shopping_items', { igual: { list_id: id } });
  const envio = useEnvio();
  const [novo, setNovo] = useState('');
  const l = lista.dados?.l;
  if (lista.dados && !l) return <Tela><Voltar /><Texto>Esta lista foi excluída ou deixou de ser compartilhada.</Texto></Tela>;
  const abertos = [...(itens.dados ?? [])].filter((i) => !i.completed_at).sort((a, b) => peso[a.priority] - peso[b.priority]);
  const comprados = itens.dados?.filter((i) => i.completed_at) ?? [];
  const secoes = [...new Set(abertos.map((i) => i.category))].sort((a, b) => (a ?? '~').localeCompare(b ?? '~'));
  const incluir = () => {
    if (!novo.trim()) return;
    // “2 leite” vira quantidade 2; “2kg arroz” fica como foi escrito.
    const m = /^(\d{1,4}) +(?=\D)(.+)$/.exec(novo.trim());
    void envio.enviar(async () => { await inserir<ItemDeCompra>('shopping_items', { list_id: id, name: m ? m[2]! : novo.trim(), quantity: m ? Math.max(1, Number(m[1])) : 1 }); setNovo(''); });
  };
  const limpar = async () => {
    if (await confirmar('Tirar os comprados?', `${comprados.length} ${comprados.length === 1 ? 'item sai' : 'itens saem'} da lista. Não dá para desfazer.`, 'Tirar', true)) {
      await envio.enviar(async () => { for (const i of comprados) await excluir('shopping_items', i.id); });
    }
  };
  const linha = (i: ItemDeCompra) => {
    const quanto = i.quantity !== 1 || i.unit ? `${n(i.quantity)}${i.unit ? ` ${i.unit}` : ''}` : null;
    const quem = i.completed_at && i.visibility !== 'private' ? `comprado por ${primeiroNome((i.completed_by && nomes[i.completed_by]) || 'conta removida')}` : i.assigned_to ? `com ${primeiroNome(nomes[i.assigned_to] ?? 'conta removida')}` : null;
    const d = [quanto, i.priority === 'high' && !i.completed_at ? 'prioridade alta' : null, quem].filter(Boolean).join(' · ');
    return (
      <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Marca rotulo={`Comprado: ${i.name}`} feita={i.completed_at !== null} onPress={() => marcar('shopping_items', i)} />
        <Pressable accessibilityRole="button" accessibilityLabel={d ? `${i.name}. ${d}` : i.name} onPress={() => router.push({ pathname: '/compras/item/[id]', params: { id: i.id } })} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
          <Texto cor={i.completed_at ? cores.suave : cores.tinta} style={{ textDecorationLine: i.completed_at ? 'line-through' : 'none' }}>{i.name}</Texto>
          {d ? <Texto v="nota">{d}</Texto> : null}
        </Pressable>
      </View>
    );
  };
  return (
    <Tela>
      <Voltar />
      <View>
        <Texto v="titulo">{l?.name ?? ' '}</Texto>
        {l ? <Texto cor={cores.suave}>{TIPOS_DE_LISTA.find((t) => t.v === l.category)?.nome}, {l.visibility === 'private' ? 'só você vê' : 'dos dois'}</Texto> : null}
      </View>
      <Campo rotulo="Novo item" value={novo} onChangeText={setNovo} onSubmitEditing={incluir} returnKeyType="done" submitBehavior="submit" maxLength={200} />
      {envio.erro ? <Texto cor={cores.erro} alerta>{envio.erro}</Texto> : null}
      {novo.trim() ? <Botao titulo="Incluir na lista" onPress={incluir} ocupado={envio.ocupado} /> : null}
      <Lista c={{ ...itens, dados: itens.dados }} vazio="A lista está vazia.">
        {() => (
          <>
            {abertos.length ? null : <Texto cor={cores.suave}>Tudo comprado.</Texto>}
            {secoes.map((s) => <Cartao key={s ?? ''} style={{ gap: 4 }}>{s || secoes.length > 1 ? <Texto v="secao">{s ?? 'Sem categoria'}</Texto> : null}{abertos.filter((i) => i.category === s).map(linha)}</Cartao>)}
            {comprados.length ? (
              <Cartao style={{ gap: 4 }}>
                <Texto v="secao">Comprados</Texto>
                {comprados.map(linha)}
                <Botao titulo="Tirar os comprados da lista" tipo="discreto" onPress={() => void limpar()} ocupado={envio.ocupado} />
              </Cartao>
            ) : null}
          </>
        )}
      </Lista>
      <Botao titulo="Dados da lista" tipo="discreto" onPress={() => router.push({ pathname: '/compras/dados/[id]', params: { id } })} />
    </Tela>
  );
}
