import { useRouter } from 'expo-router';

import { faltam, TIPOS_DE_LISTA, useListasDeCompras } from '@/services/compras';
import type { Area } from '@/services/registros';
import { Botao, Linha } from './componentes';
import { Lista } from './itens';

export function ListasDeCompras({ area, soPendentes }: { area?: Area; soPendentes?: boolean }) {
  const c = useListasDeCompras(area);
  const router = useRouter();
  return (
    <>
      <Lista c={{ ...c, dados: c.dados?.filter((l) => !soPendentes || faltam(l)) ?? null }} vazio={soPendentes ? 'Nada para comprar.' : 'Nenhuma lista ainda.'}>
        {(l) => l.map((x) => {
          const n = faltam(x);
          return <Linha key={x.id} titulo={x.name} detalhe={`${TIPOS_DE_LISTA.find((t) => t.v === x.category)?.nome ?? ''} · ${n ? `${n} ${n === 1 ? 'item' : 'itens'} a comprar` : x.shopping_items.length ? 'tudo comprado' : 'vazia'}`}
            onPress={() => router.push({ pathname: '/compras/[id]', params: { id: x.id } })} />;
        })}
      </Lista>
      {soPendentes ? <Botao titulo="Ver listas" tipo="discreto" onPress={() => router.push('/compras')} /> : null}
    </>
  );
}
