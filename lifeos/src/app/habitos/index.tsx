import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useEspaco } from '@/services/espaco';
import { useHabitos } from '@/services/habitos';
import { useAgora } from '@/services/usar-agora';
import { Fichas } from '@/ui/campos';
import { Botao, Cartao, Tela, Texto, Voltar } from '@/ui/componentes';
import { TrocaArea } from '@/ui/compartilhado';
import { LinhaHabito } from '@/ui/habitos';
import { Lista } from '@/ui/itens';

const IDEIAS = ['Água', 'Skincare', 'Cabelo', 'Leitura', 'Exercícios', 'Organização', 'Estudos', 'Autocuidado'];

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
      {c.habitos && !c.habitos.length ? (
        <Cartao>
          <Texto v="secao">Ideias para começar</Texto>
          <Fichas rotulo="Toque para criar" valor={null} opcoes={IDEIAS.map((v) => ({ v, nome: v }))} onChange={(nome) => router.push({ pathname: '/habitos/[id]', params: { id: 'novo', nome: nome ?? '' } })} />
        </Cartao>
      ) : null}
      <Botao titulo="Novo hábito" onPress={() => router.push('/habitos/novo')} />
      {temArquivado ? <Botao titulo={arquivados ? 'Esconder arquivados' : 'Mostrar arquivados'} tipo="discreto" onPress={() => setArquivados(!arquivados)} /> : null}
    </Tela>
  );
}
