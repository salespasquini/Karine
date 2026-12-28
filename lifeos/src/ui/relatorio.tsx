import { View } from 'react-native';

import { diaCurto, nomeDoMes } from '@/domain/calendario';
import { reais } from '@/domain/dinheiro';
import { primeiroNome } from '@/domain/pessoa';
import { duracao } from '@/domain/vida';
import { useEspaco } from '@/services/espaco';
import type { Relatorio } from '@/services/relatorios';
import { useAgora } from '@/services/usar-agora';
import { Cartao, Texto } from './componentes';
import { Barra, LinhaValor } from './financas';
import { Colunas } from './graficos';
import { useTema } from './tema';

const n = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}`;
/** Diferença dita em palavras: seta e cor sozinhas não dizem se subir é bom. */
const comparar = (x: { atual: number; antes: number }, f: (v: number) => string, antes: string) =>
  x.atual === x.antes ? `Igual ${antes}.` : `${f(Math.abs(x.atual - x.antes))} a ${x.atual > x.antes ? 'mais' : 'menos'} que ${antes.replace(/^ao /, 'o ').replace(/^à /, 'a ')}.`;

function Medida({ nome, detalhe, parte }: { nome: string; detalhe: string; parte: number }) {
  const { cores } = useTema();
  return (
    <View accessible accessibilityLabel={`${nome}: ${detalhe}`} style={{ gap: 6 }}>
      <LinhaValor nome={nome} valor={detalhe} />
      <Barra parte={parte} cor={cores.entrada} />
    </View>
  );
}

/** `antes`: “ao dia anterior”, “à semana anterior”, “ao mês anterior”. */
export function CartoesDoRelatorio({ r, antes }: { r: Relatorio; antes: string }) {
  const { eu, par } = useEspaco();
  const { cores } = useTema();
  const { hoje } = useAgora();
  const nome = (id: string) => (id === eu.id ? primeiroNome(eu.display_name) : par?.id === id ? primeiroNome(par.display_name) : 'Quem saiu');
  const t = r.tarefas;
  const umDia = r.de === r.ate;
  const d = r.dinheiro;
  const outros = [
    r.projetos.tarefas ? n(r.projetos.tarefas, 'tarefa de projeto concluída', 'tarefas de projeto concluídas') : '', ...r.projetos.concluidos.map((p) => `Projeto concluído: ${p}`),
    r.casa.compras ? n(r.casa.compras, 'item comprado', 'itens comprados') : '', r.casa.pets ? n(r.casa.pets, 'cuidado com pets', 'cuidados com pets') : '', ...r.casa.viagens.map((v) => `Viagem: ${v}`),
  ].filter(Boolean);
  const vazio = !r.compromissos && !t.atual && !t.antes && !t.abertas && !r.habitos.length && !r.estudos.atual && !r.treinos.atual && !r.sono && !r.metas.andamento.length && !r.metas.concluidas.length && !outros.length && !(d && (d.entradas || d.despesas));
  if (vazio) return <Cartao><Texto cor={cores.suave}>Nada registrado neste período.</Texto></Cartao>;
  return (
    <>
      <Cartao>
        <View>
          <Texto v="titulo">{n(t.atual, 'tarefa concluída', 'tarefas concluídas')}</Texto>
          <Texto cor={cores.suave}>{comparar(t, String, antes)}</Texto>
        </View>
        {!umDia && t.atual ? <Colunas titulo={t.serie[0]?.nome.startsWith('semana') ? 'Por semana' : 'Por dia'} dados={t.serie} formatar={(v) => n(v, 'tarefa', 'tarefas')} /> : null}
        {t.com_prazo ? <LinhaValor nome="Dentro do prazo" valor={`${t.no_prazo} de ${t.com_prazo}`} /> : null}
        <LinhaValor nome="Compromissos" valor={String(r.compromissos)} />
        <LinhaValor nome="Pendentes agora" valor={String(t.abertas)} />
        {t.atrasadas ? <LinhaValor nome="Em atraso agora" valor={String(t.atrasadas)} cor={cores.erro} /> : null}
      </Cartao>
      {r.escopo === 'nosso' && t.atual ? (
        <Cartao>
          <Texto v="secao">Quem concluiu</Texto>
          {[eu, ...(par ? [par] : [])].map((p) => <LinhaValor key={p.id} nome={primeiroNome(p.display_name)} valor={n(t.por_pessoa[p.id] ?? 0, 'tarefa', 'tarefas')} />)}
        </Cartao>
      ) : null}
      {d && (d.entradas || d.despesas || d.meses.some((m) => m.income || m.expense)) ? (
        <Cartao>
          <Texto v="secao">Dinheiro</Texto>
          <LinhaValor nome="Entrou" valor={reais(d.entradas)} />
          <LinhaValor nome="Saiu" valor={reais(d.despesas)} />
          <LinhaValor nome={d.entradas >= d.despesas ? 'Sobrou' : 'Faltou'} valor={reais(Math.abs(d.entradas - d.despesas))} forte />
          <Colunas titulo="Despesas por mês" dados={d.meses.map((m) => ({ chave: m.month, rotulo: nomeDoMes(m.month).slice(0, 3), nome: nomeDoMes(m.month), valor: m.expense }))} formatar={reais} />
          {d.categorias.slice(0, 5).map((c) => <Medida key={c.category ?? ''} nome={c.category ?? 'Sem categoria'} detalhe={reais(c.amount_cents)} parte={d.despesas ? c.amount_cents / d.despesas : 0} />)}
        </Cartao>
      ) : null}
      {r.habitos.length ? (
        <Cartao>
          <Texto v="secao">Hábitos</Texto>
          {r.habitos.map((h) => <Medida key={h.nome + h.pessoa} nome={r.escopo === 'nosso' ? `${h.nome}, ${nome(h.pessoa)}` : h.nome} detalhe={umDia ? (h.feitos ? 'feito' : 'não feito') : `${h.feitos} de ${n(h.previstos, 'dia', 'dias')}`} parte={h.feitos / h.previstos} />)}
        </Cartao>
      ) : null}
      {r.estudos.atual || r.estudos.antes ? (
        <Cartao>
          <Texto v="secao">{duracao(r.estudos.atual)} de estudo</Texto>
          <Texto cor={cores.suave}>{comparar(r.estudos, duracao, antes)}</Texto>
          {umDia ? null : <Colunas titulo="Tempo estudado" dados={r.estudos.serie} formatar={duracao} />}
        </Cartao>
      ) : null}
      {r.treinos.atual || r.sono ? (
        <Cartao>
          <Texto v="secao">Movimento e descanso</Texto>
          {r.treinos.atual ? <LinhaValor nome="Treinos" valor={[String(r.treinos.atual), r.treinos.minutos ? duracao(r.treinos.minutos) : ''].filter(Boolean).join(', ')} /> : null}
          {r.sono ? <LinhaValor nome="Média de sono" valor={`${duracao(r.sono.minutos)} em ${n(r.sono.noites, 'noite', 'noites')}`} /> : null}
        </Cartao>
      ) : null}
      {r.metas.andamento.length || r.metas.concluidas.length ? (
        <Cartao>
          <Texto v="secao">Metas</Texto>
          {r.metas.concluidas.map((m) => <LinhaValor key={m} nome={m} valor="alcançada" />)}
          {r.metas.andamento.slice(0, 8).map((m) => m.progresso === null ? <LinhaValor key={m.titulo} nome={m.titulo} valor={m.prazo ? `até ${diaCurto(m.prazo, hoje)}` : 'em andamento'} /> : <Medida key={m.titulo} nome={m.titulo} detalhe={`${Math.round(m.progresso * 100)}%`} parte={m.progresso} />)}
        </Cartao>
      ) : null}
      {outros.length ? <Cartao><Texto v="secao">Também</Texto>{outros.map((o) => <Texto key={o}>{o}</Texto>)}</Cartao> : null}
    </>
  );
}
