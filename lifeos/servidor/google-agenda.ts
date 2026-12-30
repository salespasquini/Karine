import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { diaExiste, instante, noFuso, somarDias } from '@/domain/calendario';
import { lerRegra } from '@/domain/recorrencia';
import { ler, lerTudo } from '@/dados/paginas';

export type AmbienteGoogle = { SUPABASE_URL: string; SUPABASE_ANON_KEY: string; GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string; GOOGLE_REDIRECT_URL?: string; GOOGLE_AGENDA_CASAL?: string; LIFEOS_WEB_URL?: string; GOOGLE_AUTH_BASE?: string; GOOGLE_TOKEN_BASE?: string; GOOGLE_API_BASE?: string };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-supabase-api-version', 'access-control-allow-methods': 'POST, GET, OPTIONS' };
const responder = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...cors, 'content-type': 'application/json' } });
class Recusa extends Error { constructor(m: string, public codigo = 'recusa', public status = 400) { super(m); } }

const ESCOPO = 'https://www.googleapis.com/auth/calendar.events';
const VOLTA = 'lifeos://google';
/** Quem começou pela versão web volta para ela. O endereço é fixo: vindo do pedido, serviria para desviar o código. */
const VOLTA_WEB = 'https://salespasquini.github.io/Karine/lifeos/google';
const FERIADOS = 'pt.brazilian#holiday@group.v.calendar.google.com';
/** Marca de que agenda veio. "casal0" é a do casal enquanto não há Nosso Espaço: privada até lá, e trocada pela compartilhada depois. */
const DO_CASAL = /^casal0?\|/;
const PASSADO = 30;
const FUTURO = 180;
const TEMPO = 45_000;

const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64 = (t: string) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const sorteio = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const sha = async (t: string) => b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))));

/** O acesso ao Google só fica legível dentro desta função: a chave nasce do segredo do cliente, que o banco não conhece. */
async function cofre(segredo: string, dono: string) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(segredo), 'HKDF', false, ['deriveKey']);
  const chave = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: new TextEncoder().encode(`lifeos-google:${dono}`) }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return {
    async fechar(t: string) { const iv = crypto.getRandomValues(new Uint8Array(12)); return `${b64(iv)}.${b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, new TextEncoder().encode(t))))}`; },
    async abrir(t: string) { const [iv = '', c = ''] = t.split('.'); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(iv) }, chave, deB64(c))); },
  };
}

type Conexao = { user_id: string; state_hash: string | null; verifier: string | null; state_expires_at: string | null; token: string | null; calendar_id: string; send_mine: boolean };
type Data = { date?: string; dateTime?: string; timeZone?: string };
type Item = { id: string; etag: string; status: string; summary?: string; description?: string; location?: string; start?: Data; end?: Data; attendees?: { self?: boolean; responseStatus?: string }[] };
type Evento = { id: string; owner_id: string; visibility: string; assigned_to: string | null; title: string; description: string | null; location: string | null; starts_at: string; ends_at: string | null; all_day: boolean; timezone: string; recurrence_rule: string | null; excluded_dates: string[]; external_source: string | null; external_id: string | null; updated_at: string };
type Elo = { google_id: string; event_id: string | null; origin: 'google' | 'lifeos'; local_version: string | null; etag: string | null; ignored: boolean };
type Campos = Pick<Evento, 'title' | 'description' | 'location' | 'starts_at' | 'ends_at' | 'all_day' | 'timezone'>;

const NOSSO = /^lifeos[0-9a-f]{32}(_.*)?$/;
/** O Google aceita ids escolhidos por quem cria (letras a–v e números). Id fixo: reenviar nunca duplica. */
export const idNoGoogle = (evento: string) => `lifeos${evento.replace(/-/g, '')}`;
const fusoValido = (f: string | undefined, padrao: string) => { if (!f) return padrao; try { new Intl.DateTimeFormat('en', { timeZone: f }); return f; } catch { return padrao; } };
const limpar = (t: string | undefined, max: number) => t?.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim().slice(0, max) || null;

/** O mesmo compromisso do casal tem o mesmo id aqui, venha pela conta de quem vier: os dois sincronizando juntos não duplicam. */
async function idDoCasal(espaco: string, chave: string) {
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`lifeos-casal:${espaco}:${chave}`)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export function deGoogle(g: Item, fuso: string): Campos | null {
  const [i, f] = [g.start, g.end];
  const textos = { title: limpar(g.summary, 200) ?? 'Sem título', description: limpar(g.description, 4000), location: limpar(g.location, 300) };
  if (i?.date && diaExiste(i.date)) {
    const fim = f?.date && f.date > i.date ? f.date : somarDias(i.date, 1);
    return { ...textos, all_day: true, timezone: fuso, starts_at: instante(i.date, '00:00', fuso).toISOString(), ends_at: instante(fim, '00:00', fuso).toISOString() };
  }
  if (!i?.dateTime || !Number.isFinite(Date.parse(i.dateTime))) return null;
  const fim = f?.dateTime && Date.parse(f.dateTime) >= Date.parse(i.dateTime) ? f.dateTime : i.dateTime;
  return { ...textos, all_day: false, timezone: fusoValido(i.timeZone, fuso), starts_at: new Date(i.dateTime).toISOString(), ends_at: new Date(fim).toISOString() };
}
export function paraGoogle(e: Evento) {
  const a = noFuso(e.starts_at, e.timezone);
  const z = noFuso(e.ends_at ?? e.starts_at, e.timezone);
  const quando = (d: string, iso: string): Data => (e.all_day ? { date: d } : { dateTime: new Date(iso).toISOString(), timeZone: e.timezone });
  const regra = lerRegra(e.recurrence_rule);
  const compacto = (iso: Date) => iso.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const partes = e.recurrence_rule?.split(';').filter((p) => !p.startsWith('UNTIL=')) ?? [];
  // Pelo padrão, com horário o limite é um instante em UTC; em dia inteiro, uma data.
  if (regra?.ate) partes.push(`UNTIL=${e.all_day ? regra.ate.replace(/-/g, '') : compacto(new Date(instante(somarDias(regra.ate, 1), '00:00', e.timezone).getTime() - 1000))}`);
  const fora = e.excluded_dates.map((d) => d.replace(/-/g, ''));
  return {
    summary: e.title, description: e.description ?? '', location: e.location ?? '', start: quando(a.dia, e.starts_at), end: quando(e.all_day && z.dia === a.dia ? somarDias(a.dia, 1) : z.dia, e.ends_at ?? e.starts_at),
    recurrence: regra ? [`RRULE:${partes.join(';')}`, ...(fora.length ? [e.all_day ? `EXDATE;VALUE=DATE:${fora.join(',')}` : `EXDATE;TZID=${e.timezone}:${fora.map((d) => `${d}T${a.hora.replace(':', '')}00`).join(',')}`] : [])] : [],
    // Quem lembra é o LifeOS; sem isto a pessoa seria avisada duas vezes.
    reminders: { useDefault: false, overrides: [] },
  };
}
const iguais = (a: Campos, b: Campos) => a.title === b.title && (a.description ?? '') === (b.description ?? '') && (a.location ?? '') === (b.location ?? '') && a.all_day === b.all_day
  && Date.parse(a.starts_at) === Date.parse(b.starts_at) && Date.parse(a.ends_at ?? a.starts_at) === Date.parse(b.ends_at ?? b.starts_at);
const assinatura = (e: Campos) => `${e.title.trim().toLowerCase()}|${Date.parse(e.starts_at)}|${e.all_day}`;

class ErroGoogle extends Error { constructor(public status: number, public motivo: string) { super(`Google ${status} ${motivo}`); } }

class Google {
  constructor(private amb: AmbienteGoogle, private acesso: string, private agenda: string) {}
  private async pedir<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
    for (let n = 0; ; n++) {
      const r = await fetch(`${this.amb.GOOGLE_API_BASE ?? 'https://www.googleapis.com'}/calendar/v3/calendars/${encodeURIComponent(this.agenda)}/events${caminho}`, {
        method: metodo, signal: AbortSignal.timeout(15_000), headers: { authorization: `Bearer ${this.acesso}`, ...(corpo ? { 'content-type': 'application/json' } : {}) }, ...(corpo ? { body: JSON.stringify(corpo) } : {}),
      });
      if (r.ok) return (r.status === 204 ? null : await r.json()) as T;
      const motivo = String(((await r.json().catch(() => null)) as { error?: { errors?: { reason?: string }[] } } | null)?.error?.errors?.[0]?.reason ?? '');
      // Excesso de pedidos e tropeços do servidor passam sozinhos.
      if (n < 3 && (r.status === 429 || r.status >= 500 || /rateLimitExceeded/i.test(motivo))) { await new Promise((ok) => setTimeout(ok, 400 * 2 ** n)); continue; }
      throw new ErroGoogle(r.status, motivo);
    }
  }
  async listar(de: string, ate: string): Promise<Item[]> {
    const tudo: Item[] = [];
    for (let pagina = ''; ;) {
      const q = new URLSearchParams({ singleEvents: 'true', showDeleted: 'false', maxResults: '2500', timeMin: de, timeMax: ate });
      for (const t of ['default', 'fromGmail']) q.append('eventTypes', t);
      if (pagina) q.set('pageToken', pagina);
      const r = await this.pedir<{ items?: Item[]; nextPageToken?: string }>('GET', `?${q}`);
      tudo.push(...(r.items ?? []));
      if (!r.nextPageToken) return tudo;
      pagina = r.nextPageToken;
    }
  }
  async gravar(id: string, corpo: object, existe: boolean): Promise<Item> {
    if (!existe) {
      try { return await this.pedir<Item>('POST', '?sendUpdates=none', { id, ...corpo }); } catch (e) { if (!(e instanceof ErroGoogle && e.status === 409)) throw e; }
    }
    return this.pedir<Item>('PUT', `/${id}?sendUpdates=none`, corpo);
  }
  corrigir(id: string, corpo: object) { return this.pedir<Item>('PATCH', `/${encodeURIComponent(id)}?sendUpdates=none`, corpo); }
  async apagar(id: string) { try { await this.pedir('DELETE', `/${id}?sendUpdates=none`); } catch (e) { if (!(e instanceof ErroGoogle && (e.status === 404 || e.status === 410))) throw e; } }
}

async function trocar(amb: AmbienteGoogle, dados: Record<string, string>): Promise<{ access_token: string; refresh_token?: string; scope?: string }> {
  const r = await fetch(`${amb.GOOGLE_TOKEN_BASE ?? 'https://oauth2.googleapis.com'}/token`, { method: 'POST', signal: AbortSignal.timeout(15_000), headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: amb.GOOGLE_CLIENT_ID!, client_secret: amb.GOOGLE_CLIENT_SECRET!, ...dados }) });
  const d = await r.json().catch(() => ({})) as { access_token?: string; refresh_token?: string; scope?: string; error?: string };
  if (!r.ok || !d.access_token) throw new ErroGoogle(r.status, d.error ?? '');
  return d as { access_token: string };
}
const redirecionamento = (amb: AmbienteGoogle) => amb.GOOGLE_REDIRECT_URL ?? `${amb.SUPABASE_URL}/functions/v1/google`;

async function emLotes<T>(l: readonly T[], f: (x: T) => Promise<void>, fim: number): Promise<boolean> {
  for (let i = 0; i < l.length; i += 5) {
    if (Date.now() > fim) return false;
    await Promise.all(l.slice(i, i + 5).map(f));
  }
  return true;
}

/**
 * Deixa os dois lados iguais. Cada par fica em google_links; o que nasceu lá é importado como privado,
 * o que nasceu aqui vai com um id fixo. Mudou dos dois lados: vale o lado em que nasceu.
 */
async function sincronizar(db: SupabaseClient, eu: string, g: Google, extras: { casal: Google | null; feriados: Google }, espaco: string | null, enviar: boolean, fuso: string) {
  const fim = Date.now() + TEMPO;
  const agora = Date.now();
  const [de, ate] = [agora - PASSADO * 864e5, agora + FUTURO * 864e5];
  const dentro = (e: Evento) => Date.parse(e.ends_at ?? e.starts_at) > de && Date.parse(e.starts_at) < ate;
  const listar = (x: Google) => x.listar(new Date(de).toISOString(), new Date(ate).toISOString());
  // Sem acesso a uma agenda extra, a principal segue; null impede que o que já veio dela seja tomado por excluído.
  const extra = (x: Google | null) => (x ? listar(x).catch((e: unknown) => { if (e instanceof ErroGoogle && [400, 403, 404].includes(e.status)) return null; throw e; }) : null);
  const [itens, itensCasal, itensFeriados, elosLista, eventos] = await Promise.all([
    listar(g), extra(extras.casal), extra(extras.feriados),
    lerTudo<Elo>((x, y) => db.from('google_links').select('*').order('google_id').range(x, y)),
    lerTudo<Evento>((x, y) => db.from('events').select('*').order('id').range(x, y)),
  ]);
  const elos = new Map(elosLista.map((l) => [l.google_id, l]));
  const comElo = new Set(elosLista.flatMap((l) => (l.event_id ? [l.event_id] : [])));
  const porId = new Map(eventos.map((e) => [e.id, e]));
  const porExterno = new Map(eventos.filter((e) => e.external_source === 'google' && (e.owner_id === eu || DO_CASAL.test(e.external_id ?? ''))).map((e) => [e.external_id!, e]));
  const soltos = new Map(eventos.filter((e) => !e.external_source && !e.recurrence_rule && e.owner_id === eu && !comElo.has(e.id)).map((e) => [assinatura(e), e]));
  const conta = { importados: 0, atualizados: 0, enviados: 0, removidos: 0 };
  const elo = async (l: Omit<Elo, 'ignored'> & { ignored?: boolean }) => { await ler(db.from('google_links').upsert({ user_id: eu, ignored: false, ...l }).select('google_id')); };
  const mudar = async (e: Evento, m: object): Promise<Evento | null> => { const n = await ler<Evento | null>(db.from('events').update(m).eq('id', e.id).eq('updated_at', e.updated_at).select('*').maybeSingle()); if (n) porId.set(n.id, n); return n; };

  const valendo = (l: Item[] | null) => (l ?? []).filter((i) => i.status !== 'cancelled' && !i.attendees?.some((a) => a.self && a.responseStatus === 'declined'));
  const vivos = valendo(itens);
  type Vindo = { chave: string; i: Item; g: Google; casal: boolean };
  const vindos = (l: Item[], x: Google, marca = '') => l.map((i): [string, Vindo] => [marca + i.id, { chave: marca + i.id, i, g: x, casal: DO_CASAL.test(marca) }]);
  const deLa = new Map([
    ...vindos(vivos.filter((i) => !NOSSO.test(i.id)), g),
    ...(extras.casal ? vindos(valendo(itensCasal), extras.casal, espaco ? 'casal|' : 'casal0|') : []),
    ...vindos(valendo(itensFeriados), extras.feriados, 'feriado|'),
  ]);
  const lida = (chave: string) => (DO_CASAL.test(chave) ? itensCasal !== null : chave.startsWith('feriado|') ? itensFeriados !== null : true);
  const daqui = new Map(vivos.filter((i) => NOSSO.test(i.id)).map((i) => [i.id, i]));
  const novos: { v: Vindo; c: Campos }[] = [];

  let tudo = await emLotes([...deLa.values()], async (v) => {
    const { chave, i } = v;
    const c = deGoogle(i, fuso);
    if (!c) return;
    const l = elos.get(chave);
    if (l?.ignored) return;
    const local = l?.event_id ? porId.get(l.event_id) : porExterno.get(chave);
    if (l && !local) { await elo({ ...l, event_id: null, ignored: true }); return; }
    if (!local) {
      const achado = soltos.get(assinatura(c));
      // Uma anotação privada não pode se ligar à agenda que o par também vê.
      const igual = achado && (!v.casal || achado.visibility === 'shared') ? achado : undefined;
      if (!igual) { novos.push({ v, c }); return; }
      // Já anotado à mão aqui: liga os dois em vez de repetir.
      soltos.delete(assinatura(c));
      const n = await mudar(igual, { external_source: 'google', external_id: chave, external_etag: i.etag });
      if (n) { comElo.add(n.id); await elo({ google_id: chave, event_id: n.id, origin: 'google', local_version: n.updated_at, etag: i.etag }); }
      return;
    }
    if (l && l.etag === i.etag && l.local_version === local.updated_at) return;
    const base = { google_id: chave, event_id: local.id, origin: 'google' as const };
    if (iguais(local, c)) { await elo({ ...base, local_version: local.updated_at, etag: i.etag }); return; }
    if (l && l.etag === i.etag) {
      try {
        const { summary, description, location, start, end } = paraGoogle(local);
        const r = await v.g.corrigir(i.id, { summary, description, location, start, end });
        await elo({ ...base, local_version: local.updated_at, etag: r.etag });
        conta.enviados++;
        return;
      } catch (e) {
        // Compromisso de outra pessoa, que não dá para alterar: volta a valer o que está lá.
        if (!(e instanceof ErroGoogle && [400, 403, 404].includes(e.status))) throw e;
      }
    }
    const n = await mudar(local, { ...c, external_etag: i.etag });
    if (n) { await elo({ ...base, local_version: n.updated_at, etag: i.etag }); conta.atualizados++; }
  }, fim);

  for (let k = 0; k < novos.length && Date.now() < fim; k += 200) {
    const parte = novos.slice(k, k + 200);
    const linha = ({ v, c }: (typeof novos)[number]) => ({ ...c, external_source: 'google', external_id: v.chave, external_etag: v.i.etag });
    const juntos = espaco ? await Promise.all(parte.filter((x) => x.v.casal).map(async (x) => ({ ...linha(x), id: await idDoCasal(espaco, x.v.chave), visibility: 'shared' }))) : [];
    const meus = parte.filter((x) => !espaco || !x.v.casal).map((x) => ({ ...linha(x), visibility: 'private' }));
    const criados = [
      ...(meus.length ? await ler<Evento[]>(db.from('events').upsert(meus, { onConflict: 'owner_id,external_source,external_id', ignoreDuplicates: true }).select('*')) : []),
      ...(juntos.length ? await ler<Evento[]>(db.from('events').upsert(juntos, { onConflict: 'id', ignoreDuplicates: true }).select('*')) : []),
    ];
    for (const e of criados) { porId.set(e.id, e); comElo.add(e.id); }
    if (criados.length) await ler(db.from('google_links').upsert(criados.map((e) => ({ user_id: eu, google_id: e.external_id!, event_id: e.id, origin: 'google', local_version: e.updated_at, etag: deLa.get(e.external_id!)!.i.etag, ignored: false }))).select('google_id'));
    conta.importados += criados.length;
    if (k + 200 < novos.length && Date.now() >= fim) tudo = false;
  }

  // Sumiu de lá (excluído ou recusado): sai daqui também. Só o que deveria ter vindo na lista.
  tudo = await emLotes(elosLista.filter((l) => l.origin === 'google' && !l.ignored && lida(l.google_id) && !deLa.has(l.google_id)), async (l) => {
    const e = l.event_id ? porId.get(l.event_id) : undefined;
    if (e && !dentro(e)) return;
    if (e) { await ler(db.from('events').delete().eq('id', e.id).select('id')); porId.delete(e.id); conta.removidos++; }
    await ler(db.from('google_links').delete().eq('google_id', l.google_id).select('google_id'));
  }, fim) && tudo;

  const meu = (e: Evento) => e.visibility === 'private' || !e.assigned_to || e.assigned_to === eu;
  const vaiParaLa = (e: Evento) => meu(e) && !(e.external_source === 'google' && (e.owner_id === eu || DO_CASAL.test(e.external_id ?? '')));
  if (enviar) {
    const existentes = new Set([...deLa.values()].flatMap(({ i }) => { const c = deGoogle(i, fuso); return c ? [assinatura(c)] : []; }));
    tudo = await emLotes([...porId.values()].filter(vaiParaLa), async (e) => {
      const id = idNoGoogle(e.id);
      const l = elos.get(id);
      if (l?.ignored) return;
      const la = daqui.get(id);
      const base = { google_id: id, event_id: e.id, origin: 'lifeos' as const };
      if (!l) {
        const regra = lerRegra(e.recurrence_rule);
        const acabou = regra ? Boolean(regra.ate && regra.ate < noFuso(new Date(), e.timezone).dia) : Date.parse(e.ends_at ?? e.starts_at) < agora;
        if (acabou || (!regra && existentes.has(assinatura(e)))) return;
      } else if (!e.recurrence_rule && !la && dentro(e) && l.local_version === e.updated_at) {
        await elo({ ...l, ignored: true });
        return;
      } else if (la && l.etag !== la.etag && l.local_version === e.updated_at) {
        const c = deGoogle(la, fuso);
        const n = c && !iguais(e, c) ? await mudar(e, c) : e;
        if (n) { await elo({ ...base, local_version: n.updated_at, etag: la.etag }); if (n !== e) conta.atualizados++; }
        return;
      } else if (l.local_version === e.updated_at) return;
      const r = await g.gravar(id, paraGoogle(e), Boolean(l));
      await elo({ ...base, local_version: e.updated_at, etag: r.etag });
      conta.enviados++;
    }, fim) && tudo;
  }
  // Excluído aqui, ou deixou de ser da pessoa: sai da agenda dela no Google.
  tudo = await emLotes(elosLista.filter((l) => l.origin === 'lifeos' && !l.ignored), async (l) => {
    const e = l.event_id ? porId.get(l.event_id) : undefined;
    if (e && meu(e)) return;
    await g.apagar(l.google_id);
    await ler(db.from('google_links').delete().eq('google_id', l.google_id).select('google_id'));
    conta.removidos++;
  }, fim) && tudo;
  return { ...conta, completo: tudo, semCasal: extras.casal !== null && itensCasal === null };
}

export async function atenderGoogle(req: Request, amb: AmbienteGoogle): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method === 'GET') {
    // O navegador volta do Google sem a sessão do app. Aqui só se devolve o código ao app, que o conclui já identificado.
    const p = new URL(req.url).searchParams;
    const q = new URLSearchParams();
    for (const k of ['code', 'state', 'error']) { const v = p.get(k); if (v) q.set(k, v.slice(0, 2000)); }
    return new Response(null, { status: 302, headers: { location: `${q.get('state')?.endsWith('.w') ? amb.LIFEOS_WEB_URL ?? VOLTA_WEB : VOLTA}?${q}`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
  }
  try {
    const token = req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? '';
    const db = createClient(amb.SUPABASE_URL, amb.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data } = await db.auth.getUser(token);
    if (!data.user) throw new Recusa('Entre na sua conta.', 'sessao', 401);
    const eu = data.user.id;
    if (!amb.GOOGLE_CLIENT_ID || !amb.GOOGLE_CLIENT_SECRET) throw new Recusa('Falta a credencial do Google no Supabase. O passo a passo está em docs/INSTALACAO.md.', 'sem_chave', 503);
    const corpo = await req.json().catch(() => ({})) as { acao?: string; code?: unknown; state?: unknown; apagar?: unknown; web?: unknown };
    const v = await cofre(amb.GOOGLE_CLIENT_SECRET, eu);
    const conexao = () => ler<Conexao | null>(db.from('google_connections').select('*').eq('user_id', eu).maybeSingle());
    const salvar = (m: object) => ler(db.from('google_connections').upsert({ user_id: eu, ...m }).select('user_id'));

    if (corpo.acao === 'iniciar') {
      const [state, verifier] = [sorteio() + (corpo.web === true ? '.w' : ''), sorteio()];
      await salvar({ state_hash: await sha(state), verifier: await v.fechar(verifier), state_expires_at: new Date(Date.now() + 10 * 60_000).toISOString() });
      const q = new URLSearchParams({ client_id: amb.GOOGLE_CLIENT_ID, redirect_uri: redirecionamento(amb), response_type: 'code', scope: ESCOPO, access_type: 'offline', prompt: 'consent', state, code_challenge: await sha(verifier), code_challenge_method: 'S256' });
      return responder({ url: `${amb.GOOGLE_AUTH_BASE ?? 'https://accounts.google.com'}/o/oauth2/v2/auth?${q}` });
    }
    const c = await conexao();
    if (corpo.acao === 'desligar') {
      if (c?.token) {
        // Se o Google não responder, a ligação some daqui do mesmo jeito.
        await v.abrir(c.token).then((t) => fetch(`${amb.GOOGLE_TOKEN_BASE ?? 'https://oauth2.googleapis.com'}/revoke`, { method: 'POST', signal: AbortSignal.timeout(8000), headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: t }) })).catch(() => undefined);
      }
      // A agenda do casal é dos dois: desligar a conta de um não tira nada do outro.
      if (corpo.apagar === true) await ler(db.from('events').delete().eq('owner_id', eu).eq('external_source', 'google').not('external_id', 'like', 'casal|%').select('id'));
      await ler(db.from('google_links').delete().eq('user_id', eu).select('google_id'));
      await ler(db.from('google_connections').delete().eq('user_id', eu).select('user_id'));
      return responder({ ok: true });
    }
    let acesso: string;
    if (corpo.acao === 'concluir') {
      const vale = c?.state_hash && c.verifier && c.state_expires_at && Date.parse(c.state_expires_at) > Date.now() && typeof corpo.state === 'string' && await sha(corpo.state) === c.state_hash;
      if (!vale || typeof corpo.code !== 'string') throw new Recusa('Este pedido de ligação venceu. Comece de novo.');
      await salvar({ state_hash: null, verifier: null, state_expires_at: null });
      let t;
      try { t = await trocar(amb, { grant_type: 'authorization_code', code: corpo.code, redirect_uri: redirecionamento(amb), code_verifier: await v.abrir(c.verifier!) }); } catch (e) { console.error(e); throw new Recusa('O Google não aceitou a ligação. Tente de novo.'); }
      if (!t.refresh_token || (t.scope && !t.scope.split(' ').includes(ESCOPO))) throw new Recusa('Para ligar, marque a permissão de ver e editar os compromissos.');
      await salvar({ token: await v.fechar(t.refresh_token), connected_at: new Date().toISOString(), last_error: null });
      acesso = t.access_token;
    } else if (corpo.acao === 'sincronizar') {
      if (!c?.token) throw new Recusa('A Google Agenda não está ligada.', 'desligada');
      try { acesso = (await trocar(amb, { grant_type: 'refresh_token', refresh_token: await v.abrir(c.token) })).access_token; } catch (e) {
        if (!(e instanceof ErroGoogle && e.motivo === 'invalid_grant') && !(e instanceof Error && e.name === 'OperationError')) throw e;
        const aviso = 'O acesso ao Google venceu ou foi retirado. Ligue de novo.';
        await salvar({ token: null, last_error: aviso });
        throw new Recusa(aviso, 'desligada');
      }
    } else throw new Recusa('Pedido desconhecido.');

    // Uma sincronização por pessoa: duas ao mesmo tempo disputariam os mesmos compromissos.
    if (!(await ler<boolean>(db.rpc('google_take_turn')))) return responder({ ok: true, em_andamento: true });
    try {
      const [atual, prefs, membro] = await Promise.all([conexao(), ler<{ timezone: string }>(db.from('user_preferences').select('timezone').eq('user_id', eu).single()), ler<{ household_id: string } | null>(db.from('household_members').select('household_id').eq('user_id', eu).maybeSingle())]);
      const idCasal = amb.GOOGLE_AGENDA_CASAL?.trim();
      const { semCasal, ...r } = await sincronizar(db, eu, new Google(amb, acesso, atual!.calendar_id), { casal: idCasal ? new Google(amb, acesso, idCasal) : null, feriados: new Google(amb, acesso, FERIADOS) }, membro?.household_id ?? null, atual!.send_mine, prefs.timezone);
      await salvar({ synced_at: new Date().toISOString(), syncing_until: null, last_error: semCasal ? 'Esta conta do Google não conseguiu abrir a agenda do casal. Confira se ela está compartilhada com esta conta.' : null });
      return responder({ ok: true, ...r });
    } catch (e) {
      await salvar({ syncing_until: null, last_error: 'Não deu para sincronizar. O app tenta de novo sozinho.' }).catch(() => undefined);
      throw e;
    }
  } catch (e) {
    if (e instanceof Recusa) return responder({ erro: e.message, codigo: e.codigo }, e.status);
    console.error(e);
    return responder({ erro: 'Não deu para falar com o Google agora. Tente de novo em alguns minutos.', codigo: 'google' }, 502);
  }
}
