import { expandir, horario, type EventoBase } from '@/domain/agenda';
import { diasEntre, noFuso, somarDias } from '@/domain/calendario';
import { descreverRegra, lerRegra, primeiroDia } from '@/domain/recorrencia';
import { lerEventos } from '@/dados/eventos';
import {
  alterar, avisoDePartilha, buscar, campoData, campoHora, campoId, campoPara, campoRepetir, comSemana, criar, dataHumana, deQuem, dia, hora, instanteDe, ler, lista, para,
  quem, Recusa, regra, simNao, talvez, texto, um, type Args, type Contexto, type Ferramenta, type Linha,
} from '../base';

type Evento = Linha & EventoBase & { title: string; location: string | null; category: string | null; description: string | null };
const nome = (l: Linha) => String(l.title);
export const VISAO = um('tudo (o que a pessoa vê), meus (privados e os sob responsabilidade dela) ou nossos (compartilhados)', ['tudo', 'meus', 'nossos']);
export const naVisao = (c: Contexto, v: unknown) => (l: { visibility: string; assigned_to: string | null }): boolean =>
  v === 'nossos' ? l.visibility !== 'private' : v === 'meus' ? l.visibility === 'private' || l.assigned_to === c.eu.id : true;

const quandoEvento = (c: Contexto, e: Evento) => {
  const l = noFuso(e.starts_at, e.all_day ? e.timezone : c.fuso);
  const r = lerRegra(e.recurrence_rule);
  return dataHumana(l.dia, e.all_day ? null : l.hora) + (r ? `. ${descreverRegra(r, l.dia)}` : '');
};
const cartao = (c: Contexto, e: Evento, fez: 'criou' | 'alterou' | 'excluiu', detalhe = quandoEvento(c, e)) =>
  ({ fez, tabela: 'events', id: e.id, titulo: e.title, detalhe: e.visibility === 'private' ? detalhe : `${detalhe} · ${deQuem(c, e)}` });

/** Início e fim a partir de data e horas. Terminar “antes” de começar quer dizer no dia seguinte. */
function periodo(c: Contexto, d: string, inicio: string | null, fim: string | null, fuso = c.fuso) {
  if (!inicio) return { all_day: true, starts_at: instanteDe(d, '00:00', fuso), ends_at: instanteDe(somarDias(d, 1), '00:00', fuso) };
  const z = fim ?? `${String((+inicio.slice(0, 2) + 1) % 24).padStart(2, '0')}${inicio.slice(2)}`;
  return { all_day: false, starts_at: instanteDe(d, inicio, fuso), ends_at: instanteDe(z <= inicio ? somarDias(d, 1) : d, z, fuso) };
}

const alvo = { id: campoId, dia_da_serie: talvez(campoData('Se o compromisso se repete e só um dia muda, a data desse dia. Null para mexer na série inteira ou em um compromisso avulso')) };

export const agenda: Ferramenta[] = [
  {
    nome: 'list_events',
    descricao: 'Lista compromissos e tudo o que tem data (provas, estudos, cuidados com pets, viagens, prazos) no período. Use também para responder o que há em um dia.',
    campos: { de: campoData('Primeiro dia'), ate: campoData('Último dia'), visao: VISAO },
    async executar(c, a) {
      const [de, ate] = [dia(a.de), dia(a.ate)];
      if (ate < de || diasEntre(de, ate) > 92) throw new Recusa('Escolha um período de até três meses.');
      const [eventos, itens] = await Promise.all([
        lerEventos<Evento>(c.db, de, ate, c.fuso),
        ler<{ kind: string; record_table: string; record_id: string; title: string; day: string; at: string | null; visibility: string; assigned_to: string | null }[]>(
          c.db.rpc('day_items', { p_from: de, p_to: ate, p_tz: c.fuso })),
      ]);
      const serve = naVisao(c, a.visao);
      return { dados: {
        compromissos: expandir(eventos.filter(serve), de, ate, c.fuso).slice(0, 200).map((o) => ({
          id: o.evento.id, titulo: o.evento.title, dia: comSemana(o.de), horario: horario(o), ...(o.ate !== o.de ? { termina: comSemana(o.ate) } : {}),
          ...(o.evento.recurrence_rule ? { repete: true, dia_da_serie: o.diaDaSerie } : {}), local: o.evento.location ?? undefined,
          de_quem: deQuem(c, o.evento), criado_por: quem(c, o.evento.created_by) ?? undefined,
        })),
        outros_com_data: itens.filter(serve).slice(0, 200).map((i) => ({
          titulo: i.title, dia: comSemana(i.day), hora: i.at ? noFuso(i.at, c.fuso).hora : undefined, de_quem: deQuem(c, i), modulo: i.record_table, id: i.record_id,
        })),
      } };
    },
  },
  {
    nome: 'create_event',
    descricao: 'Cria um compromisso na agenda. Sem hora de início, vira dia inteiro. Se a pessoa não disse o dia, pergunte antes.',
    campos: {
      titulo: texto('Título curto'), data: campoData('Dia do compromisso'), inicio: talvez(campoHora('Início, ou null para dia inteiro')), fim: talvez(campoHora('Fim, ou null para uma hora de duração')),
      local: talvez(texto('Local')), descricao: talvez(texto('Detalhes ditos pela pessoa')), categoria: talvez(um('Categoria', ['Trabalho', 'Estudos', 'Saúde', 'Casa', 'Família', 'Lazer'])),
      para: campoPara, repetir: campoRepetir, lembretes_minutos: lista('Minutos antes para lembrar, por exemplo [30]. Vazio se a pessoa não pediu.', { type: 'integer' }),
    },
    async executar(c, a) {
      const r = regra(a.repetir, dia(a.data));
      const d = r ? primeiroDia(dia(a.data), lerRegra(r)!) : dia(a.data);
      const avisos = (a.lembretes_minutos as number[]).filter((n) => n >= 0 && n <= 40320).slice(0, 5);
      const e = await criar(c, 'events', {
        title: a.titulo, location: a.local, description: a.descricao, category: a.categoria, timezone: c.fuso, recurrence_rule: r, reminder_minutes: avisos,
        ...periodo(c, d, a.inicio === null ? null : hora(a.inicio), a.fim === null ? null : hora(a.fim)), ...para(c, a.para),
      }) as Evento;
      return { dados: { id: e.id, quando: quandoEvento(c, e), de_quem: deQuem(c, e) }, cartao: cartao(c, e, 'criou') };
    },
  },
  {
    nome: 'update_event',
    descricao: 'Altera um compromisso. Preencha só o que muda; o resto fica null. Mudar só a data ou o início preserva a duração.',
    campos: {
      ...alvo, titulo: talvez(texto('Novo título')), data: talvez(campoData('Novo dia')), inicio: talvez(campoHora('Novo início')), fim: talvez(campoHora('Novo fim')),
      local: talvez(texto('Novo local')), descricao: talvez(texto('Nova descrição')), para: talvez(campoPara),
    },
    sensivel: (c, a) => avisoDePartilha(c, 'events', a, nome),
    async executar(c, a) {
      let e = await buscar(c, 'events', a.id) as Evento;
      if (a.dia_da_serie && !e.recurrence_rule) throw new Recusa('Este compromisso não se repete.');
      const m: Args = {};
      if (a.titulo) m.title = a.titulo;
      if (a.local) m.location = a.local;
      if (a.descricao) m.description = a.descricao;
      if (a.para) Object.assign(m, para(c, a.para));
      if (a.data || a.inicio || a.fim) {
        const antes = noFuso(e.starts_at, e.timezone);
        const depois = noFuso(e.ends_at ?? e.starts_at, e.timezone);
        const d = a.data ? dia(a.data) : (a.dia_da_serie as string | null) ?? antes.dia;
        const h = a.inicio ? hora(a.inicio) : e.all_day ? null : antes.hora;
        if (a.fim || (e.all_day && h)) Object.assign(m, periodo(c, d, h, a.fim ? hora(a.fim) : null, e.timezone));
        else {
          const passo = diasEntre(antes.dia, d);
          m.starts_at = instanteDe(d, h ?? '00:00', e.timezone);
          // Mesma duração no relógio, inclusive quando atravessa a meia-noite.
          m.ends_at = h && h !== antes.hora
            ? new Date(Date.parse(m.starts_at as string) + Date.parse(e.ends_at ?? e.starts_at) - Date.parse(e.starts_at)).toISOString()
            : instanteDe(somarDias(depois.dia, passo), depois.hora, e.timezone);
        }
      }
      if (!Object.keys(m).length) throw new Recusa('Nada para mudar.');
      if (a.dia_da_serie) {
        const novo = await ler<string>(c.db.rpc('detach_event', { p_id: e.id, p_day: dia(a.dia_da_serie), p_updated_at: e.updated_at }));
        e = await buscar(c, 'events', novo) as Evento;
      }
      const n = await alterar(c, 'events', e, m) as Evento;
      return { dados: { id: n.id, quando: quandoEvento(c, n), de_quem: deQuem(c, n) }, cartao: cartao(c, n, 'alterou') };
    },
  },
  {
    nome: 'delete_event',
    descricao: 'Exclui um compromisso, ou só um dia de uma repetição. A pessoa confirma no aplicativo antes de acontecer.',
    campos: alvo,
    async sensivel(c, a) {
      const e = await buscar(c, 'events', a.id) as Evento;
      if (a.dia_da_serie && !e.recurrence_rule) throw new Recusa('Este compromisso não se repete.');
      const oQue = a.dia_da_serie ? `só o dia ${dataHumana(dia(a.dia_da_serie))} de “${e.title}”` : e.recurrence_rule ? `“${e.title}” e todas as repetições` : `“${e.title}”, ${quandoEvento(c, e)}`;
      return { resumo: `Excluir ${oQue}${e.visibility === 'private' ? '' : ', que também some para o par'}`, visto: { tabela: 'events', id: e.id, updated_at: e.updated_at } };
    },
    async executar(c, a) {
      const e = await buscar(c, 'events', a.id) as Evento;
      if (a.dia_da_serie) {
        const n = await alterar(c, 'events', e, { excluded_dates: [...e.excluded_dates, dia(a.dia_da_serie)] }) as Evento;
        return { dados: { ok: true }, cartao: cartao(c, n, 'alterou', `Sem o dia ${dataHumana(dia(a.dia_da_serie))}`) };
      }
      await ler(c.db.from('events').delete().eq('id', e.id).select('id').single());
      return { dados: { ok: true }, cartao: cartao(c, e, 'excluiu') };
    },
  },
];
