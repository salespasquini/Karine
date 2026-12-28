import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { diaCurto, noFuso } from '@/domain/calendario';
import { primeiroNome } from '@/domain/pessoa';
import { idade } from '@/domain/vida';
import { useEspaco } from '@/services/espaco';
import { marcarCuidado, TIPOS_DE_CUIDADO, type Cuidado, type Pet } from '@/services/pets';
import { useAgora } from '@/services/usar-agora';
import { useLista } from '@/services/usar-lista';
import { Botao, Cartao, Tela, Texto, Voltar } from '@/ui/componentes';
import { Carregar } from '@/ui/editor';
import { Lista, Marca } from '@/ui/itens';
import { useTema } from '@/ui/tema';

export default function TelaPet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Carregar<Pet> key={id} tabela="pets" id={id} sumiu="Este pet foi excluído ou deixou de ser compartilhado.">{(p) => <Conteudo p={p} />}</Carregar>;
}
function Conteudo({ p }: { p: Pet }) {
  const { hoje, fuso, agora } = useAgora();
  const { nomes } = useEspaco();
  const { cores } = useTema();
  const router = useRouter();
  const c = useLista<Cuidado>('pet_care_records', { igual: { pet_id: p.id }, ordem: 'due_at' });
  const linha = (x: Cuidado) => {
    const q = x.due_at ? noFuso(x.due_at, fuso) : null;
    const atrasado = !x.completed_at && x.due_at !== null && new Date(x.due_at) < agora;
    const d = [TIPOS_DE_CUIDADO.find((t) => t.v === x.kind)?.nome.toLowerCase(), x.completed_at ? `feito ${diaCurto(noFuso(x.completed_at, fuso).dia, hoje).toLowerCase()}${x.visibility !== 'private' ? ` por ${primeiroNome((x.completed_by && nomes[x.completed_by]) || 'conta removida')}` : ''}` : q ? `${diaCurto(q.dia, hoje)}, ${q.hora}` : 'sem data',
      x.dosage, x.recurrence_rule && !x.completed_at ? 'repete' : null, x.assigned_to && !x.completed_at ? `com ${primeiroNome(nomes[x.assigned_to] ?? 'conta removida')}` : null].filter(Boolean).join(' · ');
    return (
      <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Marca rotulo={`Feito: ${x.title}`} feita={x.completed_at !== null} onPress={() => marcarCuidado(x, hoje, fuso)} />
        <Pressable accessibilityRole="button" accessibilityLabel={`${x.title}. ${d}`} onPress={() => router.push({ pathname: '/pets/cuidado/[id]', params: { id: x.id } })} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
          <Texto cor={x.completed_at ? cores.suave : cores.tinta}>{x.title}</Texto>
          <Texto v="nota" cor={atrasado ? cores.erro : cores.suave}>{d}</Texto>
        </Pressable>
      </View>
    );
  };
  const feitos = (c.dados ?? []).filter((x) => x.completed_at).sort((a, b) => b.completed_at!.localeCompare(a.completed_at!));
  return (
    <Tela>
      <Voltar />
      <View>
        <Texto v="titulo">{p.name}</Texto>
        <Texto cor={cores.suave}>{[p.species, p.breed, p.born_on ? idade(p.born_on, hoje) : null, p.weight_grams ? `${String(p.weight_grams / 1000).replace('.', ',')} kg` : null].filter(Boolean).join(' · ')}</Texto>
        {p.notes ? <Texto style={{ marginTop: 8 }}>{p.notes}</Texto> : null}
      </View>
      <Cartao style={{ gap: 6 }}>
        <Texto v="secao">Próximos cuidados</Texto>
        <Lista c={{ ...c, dados: c.dados?.filter((x) => !x.completed_at) ?? null }} vazio="Nada marcado.">{(l) => l.map(linha)}</Lista>
      </Cartao>
      <Botao titulo="Novo cuidado" onPress={() => router.push({ pathname: '/pets/cuidado/[id]', params: { id: 'novo', pet: p.id } })} />
      {feitos.length ? <Cartao style={{ gap: 6 }}><Texto v="secao">Já feitos</Texto>{feitos.slice(0, 30).map(linha)}</Cartao> : null}
      <Botao titulo="Dados do pet" tipo="discreto" onPress={() => router.push({ pathname: '/pets/dados/[id]', params: { id: p.id } })} />
    </Tela>
  );
}
