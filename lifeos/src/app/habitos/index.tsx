import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useEspaco } from '@/services/espaco';
import { useHabitos } from '@/services/habitos';
import { useAgora } from '@/services/usar-agora';
import { Botao, Cartao, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { LinhaHabito } from '@/ui/habitos';
import { Lista } from '@/ui/itens';

export default function Habitos() {
  const { area } = useEspaco();
  const { hoje, fuso } = useAgora();
  const router = useRouter();
  const c = useHabitos(hoje, fuso, area);
  const [arquivados, setArquivados] = useState(false);
  const temArquivado = c.habitos?.some((h) => h.archived_at);
  return (
    <Tela>
      <Voltar />
      <Texto v="titulo">Hábitos</Texto>
      <TrocaArea />
      <Lista c={{ ...c, dados: c.habitos?.filter((h) => arquivados || !h.archived_at) ?? null }} vazio={area === 'nossa' ? 'Nenhum hábito do casal ainda.' : 'Nenhum hábito ainda. Comece por um só.'}>
        {(l) => l.map((h) => <Cartao key={h.id}><LinhaHabito h={h} semana /></Cartao>)}
      </Lista>
      <Botao titulo="Novo hábito" onPress={() => router.push('/habitos/novo')} />
      {temArquivado ? <Botao titulo={arquivados ? 'Esconder arquivados' : 'Mostrar arquivados'} tipo="discreto" onPress={() => setArquivados(!arquivados)} /> : null}
    </Tela>
  );
}
