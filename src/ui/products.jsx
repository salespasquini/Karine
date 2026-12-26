import { useEffect, useRef, useState } from 'preact/hooks';
import { scanCamera, scanFile } from '../barcode.js';
import { useEnv, useMod, px, Page, Screen, Icon, Photo, Sheet, Field, Chips, Seg, Level, CATS as SKIN_CATS, STATUS, ask, toast, shrink } from './kit.jsx';
import { db, useLive, savePhoto, setStatus, deleteProduct, uid } from '../db.js';
import { CLEAN_RULES, defaultCleaning } from '../engine/cleaning.js';
import { ACTIVES, detectActives, pair, overlaps, RANK, isStrong } from '../engine/actives.js';
import { expiryStatus, missingInfo } from '../engine/expiry.js';
import { missingHair } from '../hair/reminders.js';
import { HCATS } from '../hair/catalog.js';
import { weekIssues, stepsFor, suggestDays } from '../engine/schedule.js';
import { fmtFull, addDays, DAYS, dow, listPt, iso } from '../engine/dates.js';
import { norm } from '../engine/assistant.js';
import { StepEdit } from './routine.jsx';

export function Products({ go, back, mod }) {
  const CATS = mod === 'hair' ? HCATS : SKIN_CATS, { ctx, today } = useMod(mod), [cat, setCat] = useState('todos'), [st, setSt] = useState('em_uso'), [q, setQ] = useState(''), [add, setAdd] = useState(false);
  const w = norm(q), list = ctx.products.filter((p) => (w ? norm(`${p.name} ${p.brand} ${p.ingredients.join(' ')}`).includes(w) : p.status === st) && (cat === 'todos' || p.category === cat));
  const cats = [['todos', 'Todos'], ...Object.entries(CATS).filter(([k]) => ctx.products.some((p) => p.category === k))], cnt = (s) => ctx.products.filter((p) => p.status === s).length;
  return <Screen title={mod === 'hair' ? 'Coleção capilar' : 'Coleção skincare'} back={back} right={<>{mod !== 'hair' && <button class="ib" aria-label="Combinações" onClick={() => go('combinacoes')}><Icon n="mix" /></button>}<button class="ib solid" aria-label="Adicionar produto" onClick={() => setAdd(true)}><Icon n="plus" /></button></>}>
    <label class="search"><Icon n="search" s={20} /><input id={px(mod) + 'q'} type="search" placeholder="Produto, marca ou ingrediente" aria-label="Buscar" value={q} onInput={(e) => setQ(e.target.value)} /></label>
    {!w && <Seg label="Status" items={Object.entries(STATUS).map(([k, t]) => [k, `${t} ${cnt(k)}`])} value={st} set={setSt} />}
    <Chips label="Categoria" items={cats} value={cat} set={setCat} />
    <div class="grid">{list.map((p) => { const e = expiryStatus(p, today); return <button key={p.id} class="pcard" onClick={() => go(px(mod) + 'produto', { id: p.id })}><Photo p={p} />{e && e.level !== 'ok' && <span class={`tag ${e.level}`}>{e.level === 'vencido' ? 'Vencido' : `${e.days} dias`}</span>}<small>{p.brand}</small><b>{p.name}</b><em>{p.frequency}</em></button>; })}</div>
    {!list.length && <p class="empty">{w ? 'Nada encontrado.' : 'Nenhum produto aqui.'}</p>}
    {add && <AddSheet close={() => setAdd(false)} go={go} mod={mod} />}</Screen>;
}

export function AddSheet({ close, go, mod }) {
  const { ctx } = useMod(mod), edit = px(mod) + 'editar', [scan, setScan] = useState(false), [busy, setBusy] = useState('');
  const photo = async (e) => { const f = e.target.files[0]; if (!f) return; try { const b = await shrink(f, 800); close(); go(edit, { draft: { photo: b } }); } catch { toast('Não consegui ler essa foto'); } };
  const code = async (barcode) => {
    setScan(false); const own = ctx.products.find((p) => p.barcode === barcode); if (own) { close(); toast('Você já tem esse produto'); return go(px(mod) + 'produto', { id: own.id }); }
    setBusy(`Buscando ${barcode}…`); const draft = await lookup(barcode); setBusy(''); close(); toast(draft.name ? 'Encontrei. Confira os dados' : 'Código lido, mas o produto não está na base aberta. Complete os dados'); go(edit, { draft });
  };
  if (scan) return <Scanner onCode={code} onClose={() => setScan(false)} />;
  return <Sheet title="Adicionar produto" onClose={close}>{busy ? <p class="empty">{busy}</p> : <div class="add"><label><Icon n="camera" s={30} /><span><b>Fotografar</b><small>Foto do produto e dados à mão</small></span><input id="add-ph" type="file" accept="image/*" hidden onChange={photo} /></label><button onClick={() => setScan(true)}><Icon n="barcode" s={30} /><span><b>Ler código de barras</b><small>Busca na base aberta Open Beauty Facts</small></span></button><button onClick={() => { close(); go(edit, { draft: {} }); }}><Icon n="edit" s={30} /><span><b>Cadastrar manualmente</b><small>Nome, marca e ingredientes</small></span></button></div>}</Sheet>;
}

// Só o número do código sai do aparelho.
export async function lookup(barcode) {
  try {
    const r = await fetch(`https://world.openbeautyfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=product_name,brands,ingredients_text,ingredients_text_pt,quantity`, { signal: AbortSignal.timeout(9000) });
    const p = (await r.json())?.product; if (!p) return { barcode };
    const t = String(p.ingredients_text_pt || p.ingredients_text || '');
    return { barcode, name: String(p.product_name || ''), brand: String(p.brands || '').split(',')[0], ingredientsText: t, sizeText: String(p.quantity || '') };
  } catch { return { barcode }; }
}

function Scanner({ onCode, onClose }) {
  const v = useRef(), [err, setErr] = useState(''), [man, setMan] = useState(''), stop = useRef(() => {}), done = useRef(false);
  const got = (c) => { if (done.current) return; done.current = true; stop.current(); onCode(c); };
  useEffect(() => { let dead = false; scanCamera(v.current, got).then((s) => { if (dead) s(); else stop.current = s; }).catch(() => { if (!dead) setErr('Sem acesso à câmera. Use uma foto do código ou digite o número.'); }); return () => { dead = true; stop.current(); }; }, []);
  const file = async (e) => { const f = e.target.files[0]; if (!f) return; const c = await scanFile(f).catch(() => null); if (c) got(c); else setErr('Não achei um código nessa foto. Tente mais perto e com luz.'); };
  return <Sheet title="Código de barras" onClose={onClose}><div class="cam"><video ref={v} playsinline muted /><i /></div>{err && <p class="err" role="alert">{err}</p>}<label class="btn ghost wide">Usar uma foto do código<input id="bc-file" type="file" accept="image/*" hidden onChange={file} /></label><form class="inline" onSubmit={(e) => { e.preventDefault(); if (/^\d{8,14}$/.test(man)) got(man); else setErr('O código tem de 8 a 14 números.'); }}><input id="bc-n" inputmode="numeric" placeholder="Digitar o número" aria-label="Número do código" value={man} onInput={(e) => setMan(e.target.value.replace(/\D/g, ''))} /><button class="btn">Buscar</button></form></Sheet>;
}

export function Product({ id, back, go }) {
  const { ctx, today, logs } = useEnv(), p = ctx.byId[id], ev = useLive(() => db.events.where('productId').equals(id).reverse().sortBy('id'), [id], []), [st, setSt] = useState(null);
  if (!p) return <Page title="Produto" onBack={back}><p class="empty">Este produto foi excluído.</p></Page>;
  const e = expiryStatus(p, today), uses = logs.filter((l) => l.productId === id), steps = ctx.steps.filter((s) => s.active && s.options.includes(id)), next = Array.from({ length: 28 }, (_, i) => addDays(today, i)).find((d) => ['manha', 'noite'].some((x) => stepsFor(d, x, ctx).some((s) => s.product.id === id)));
  const rel = ctx.products.filter((o) => o.id !== id && o.status === 'em_uso').flatMap((o) => pair(p, o).filter((r) => r.level !== 'ok').map((r) => ({ ...r, o }))).sort((a, b) => RANK[b.level] - RANK[a.level]);
  const Info = ({ t, children }) => children ? <><dt>{t}</dt><dd>{children}</dd></> : null;
  const addStep = () => setSt({ id: null, period: p.periods?.includes('noite') || !p.periods?.length ? 'noite' : 'manha', options: [id], selected: id, title: p.name, how: p.howTo, amount: '', active: true, order: isStrong(p) ? 50 : 60, days: isStrong(p) ? suggestDays(p, ctx, today, 1).best : [0, 1, 2, 3, 4, 5, 6] });
  return <Page title={p.brand} onBack={back} cls="prod" right={<button class="ib" aria-label="Editar produto" onClick={() => go('editar', { id })}><Icon n="edit" /></button>}>
    <Photo p={p} cls="big" /><h2 class="pname">{p.name}</h2><p class="sub">{p.description}{p.sizeText ? ` ${p.sizeText}.` : ''}</p>
    <Seg label="Status" items={Object.entries(STATUS)} value={p.status} set={async (s) => { await setStatus(p, s); toast(STATUS[s]); }} />
    {p.needsConfirm && <div class="note"><b>Você ainda tem este produto?</b><p>Ele estava no levantamento de novembro, mas não no catálogo de dezembro. Deixei pausado até você confirmar.</p><div class="two"><button class="btn ghost" onClick={() => db.products.update(id, { needsConfirm: false })}>Ainda tenho</button><button class="btn ghost" onClick={() => setStatus(p, 'finalizado')}>Acabou</button></div></div>}
    <div class="facts"><button onClick={() => go('editar', { id })}><small>Validade</small><b class={e?.level || ''}>{e ? fmtFull(e.date) : 'Informar'}</b></button><button onClick={() => go('editar', { id })}><small>Aberto em</small><b>{p.openedAt ? fmtFull(p.openedAt) : 'Informar'}</b></button><div><small>Usos</small><b>{uses.length}</b></div></div>
    {p.category !== 'aparelhos' && <label class="qty"><span>Quanto resta <b>{p.remaining == null ? 'não informado' : `${p.remaining}%`}</b></span><input id="qty" type="range" min="0" max="100" step="5" value={p.remaining ?? 100} class={p.remaining == null ? 'unset' : ''} onChange={(x) => db.products.update(id, { remaining: +x.target.value })} /></label>}
    <dl><Info t="Para quê">{p.benefits}</Info><Info t="Como usar">{p.howTo}</Info><Info t="Frequência">{p.frequency}</Info><Info t="Horário">{listPt((p.periods || []).map((x) => ({ manha: 'Manhã', noite: 'Noite' }[x])))}</Info><Info t="Próximo uso">{next && p.status === 'em_uso' ? (next === today ? 'Hoje' : `${DAYS[dow(next)]}, ${fmtFull(next)}`) : null}</Info><Info t="Cuidados">{p.cautions}</Info></dl>
    <h3>Ingredientes principais</h3>{p.ingredients.length ? <ul class="ing">{p.ingredients.map((i) => <li key={i}>{i}</li>)}</ul> : <p class="sub">Não informados.</p>}
    {p.actives.length > 0 && <ul class="acts">{p.actives.map((a) => ACTIVES[a] && <li key={a}><b>{ACTIVES[a].name}</b><span>{ACTIVES[a].role}</span></li>)}</ul>}
    {rel.length > 0 && <><h3>Combinações que pedem atenção</h3>{rel.slice(0, 5).map((r) => <div class="issue" key={r.o.id + r.why}><Level l={r.level} /><p><b>{r.o.name}.</b> {r.why}</p></div>)}</>}
    <h3>Na rotina</h3>{steps.length ? <ul class="rows">{steps.map((s) => <li key={s.id}><button onClick={() => setSt(s)}><span class="ri"><Icon n={s.period === 'manha' ? 'sun' : 'moon'} s={20} /></span><span><b>{s.title}</b><small>{s.days.length === 7 ? 'Todo dia' : listPt(s.days.map((d) => DAYS[d]))}</small></span><Icon n="next" s={18} /></button></li>)}</ul> : <p class="sub">Ainda não está em nenhuma etapa.</p>}
    {p.status === 'em_uso' && <button class="btn ghost wide" onClick={addStep}>Adicionar à rotina</button>}
    <h3>Histórico</h3><ul class="hist">{uses.length > 0 && <li><b>{fmtFull(uses.map((u) => u.date).sort().at(-1))}</b>Último uso</li>}{ev.map((x) => <li key={x.id}><b>{fmtFull(x.date)}</b>{x.text}</li>)}</ul>
    {st && <StepEdit step={st} close={() => setSt(null)} />}</Page>;
}

const PAO = [3, 6, 9, 12, 18, 24, 36];
export function EditProduct({ id, draft, back, go }) {
  const { ctx } = useEnv(), cur = id && ctx.byId[id];
  const [f, set] = useState(() => cur ? { ...cur, ingredientsText: cur.ingredients.join(', ') } : { name: '', brand: '', category: 'tratamento', description: '', benefits: '', howTo: '', frequency: '', cautions: '', periods: ['noite'], openedAt: '', paoMonths: null, expiresAt: '', ingredientsText: '', sizeText: '', ...draft });
  const [blob, setBlob] = useState(draft?.photo || null), [url, setUrl] = useState(null), up = (k) => (e) => set((x) => ({ ...x, [k]: e.target.value }));
  useEffect(() => { if (!blob) return; const u = URL.createObjectURL(blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [blob]);
  const changed = !cur || f.ingredientsText !== cur.ingredients.join(', '), acts = changed ? detectActives(f.ingredientsText) : cur.actives;
  const auto = defaultCleaning({ ...f, actives: acts });
  const pick = async (e) => { const x = e.target.files[0]; if (x) try { setBlob(await shrink(x, 800)); } catch { toast('Não consegui ler essa foto'); } };
  const save = async (e) => {
    e.preventDefault(); if (!f.name.trim()) return toast('Dê um nome ao produto');
    const nid = id || 'u-' + uid(), { ingredientsText, photo, ...r } = f;
    const manual = cur && changed ? cur.actives.filter((a) => !detectActives(cur.ingredients.join(', ')).includes(a)) : [];
    await db.products.put({ remaining: null, status: 'em_uso', createdAt: iso(), ...r, id: nid, name: f.name.trim(), brand: f.brand.trim() || 'Marca não informada', openedAt: f.openedAt || null, expiresAt: f.expiresAt || null, paoMonths: f.paoMonths || null, ingredients: ingredientsText.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean), actives: [...new Set([...acts, ...manual])] });
    if (blob) await savePhoto(blob, 'produto', nid);
    if (!id) await db.events.add({ date: iso(), productId: nid, type: 'cadastrado', text: 'Cadastrado' });
    if (f.openedAt && f.openedAt !== cur?.openedAt) await db.events.add({ date: f.openedAt, productId: nid, type: 'aberto', text: 'Aberto' });
    toast('Produto salvo'); back(); if (!id) go('produto', { id: nid });
  };
  const del = async () => { if (await ask({ title: 'Excluir produto?', text: 'Ele sai da coleção e da rotina. Para guardar o histórico, prefira marcar como finalizado.', ok: 'Excluir', danger: true })) { await deleteProduct(id); back(2); } };
  return <Page title={id ? 'Editar produto' : 'Novo produto'} onBack={() => back()}><form onSubmit={save} class="form">
    <label class="ph-edit">{url ? <span class="photo big"><img src={url} alt="" /></span> : <Photo p={cur || { category: f.category }} cls="big" />}<span class="link">{cur || url ? 'Trocar foto' : 'Adicionar foto'}</span><input id="f-ph" type="file" accept="image/*" hidden onChange={pick} /></label>
    <Field label="Nome"><input id="f-n" value={f.name} onInput={up('name')} required /></Field><Field label="Marca"><input id="f-b" value={f.brand} onInput={up('brand')} /></Field>
    <Field label="Categoria"><select id="f-c" value={f.category} onChange={up('category')}>{Object.entries(SKIN_CATS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>
    <div class="two"><Field label="Aberto em"><input id="f-o" type="date" value={f.openedAt || ''} onInput={up('openedAt')} /></Field><Field label="Validade impressa"><input id="f-e" type="date" value={f.expiresAt || ''} onInput={up('expiresAt')} /></Field></div>
    <div class="field"><span>Dura depois de aberto</span><div class="days pao">{PAO.map((m) => <button type="button" key={m} aria-pressed={f.paoMonths === m} onClick={() => set({ ...f, paoMonths: f.paoMonths === m ? null : m })}>{m}M</button>)}</div><small>É o número no desenho do potinho aberto, na embalagem.</small></div>
    <Field label="Ingredientes" hint="No iPhone, toque no campo e use Digitalizar Texto para ler o rótulo com a câmera."><textarea id="f-i" rows="4" value={f.ingredientsText} onInput={up('ingredientsText')} /></Field>
    <p class="found" aria-live="polite">{acts.length ? <>Ativos reconhecidos: <b>{listPt(acts.map((a) => ACTIVES[a]?.name).filter(Boolean))}</b></> : 'Nenhum ativo reconhecido ainda.'}</p>
    <Field label="Descrição"><input id="f-d" value={f.description} onInput={up('description')} /></Field><Field label="Para que serve"><textarea id="f-be" rows="2" value={f.benefits} onInput={up('benefits')} /></Field><Field label="Como usar"><textarea id="f-h" rows="2" value={f.howTo} onInput={up('howTo')} /></Field>
    <Field label="Frequência"><input id="f-f" value={f.frequency} onInput={up('frequency')} placeholder="Ex.: 2x por semana" /></Field>
    <div class="field"><span>Horário</span><div class="days">{[['manha', 'Manhã'], ['noite', 'Noite']].map(([k, t]) => <button type="button" key={k} aria-pressed={f.periods.includes(k)} onClick={() => set({ ...f, periods: f.periods.includes(k) ? f.periods.filter((x) => x !== k) : [...f.periods, k] })}>{t}</button>)}</div></div>
    <div class="field"><span>Na limpeza de pele</span><div class="days clean">{Object.entries(CLEAN_RULES).map(([k, t]) => <button type="button" key={k} aria-pressed={(f.limpezaPro || auto) === k} onClick={() => set({ ...f, limpezaPro: k === auto ? undefined : k })}>{t}</button>)}</div><small>{{ livre: 'Continua na rotina durante a pausa.', antes_depois: 'Sai no dia da limpeza e no dia seguinte.', bloqueado: 'Sai de 3 dias antes a 3 dias depois.' }[f.limpezaPro || auto]}{f.limpezaPro ? '' : ' Sugerido pelos ativos.'}</small></div>
    <Field label="Cuidados"><textarea id="f-ca" rows="2" value={f.cautions} onInput={up('cautions')} /></Field>
    <button class="btn wide">Salvar produto</button>{id && <button type="button" class="link red" onClick={del}>Excluir produto</button>}</form></Page>;
}

export function Missing({ back, go, mod }) {
  const { ctx } = useMod(mod), info = mod === 'hair' ? missingHair : missingInfo, l = ctx.products.filter((p) => info(p).length);
  return <Page title="Completar dados" onBack={back}><p class="sub">Com essas datas eu aviso antes de vencer. Não inventei nenhuma: pegue os produtos e preencha aos poucos.</p><ul class="rows">{l.map((p) => <li key={p.id}><button onClick={() => go(px(mod) + 'editar', { id: p.id })}><Photo p={p} cls="sm" /><span><b>{p.name}</b><small>Falta {listPt(info(p))}</small></span><Icon n="next" s={18} /></button></li>)}</ul>{!l.length && <p class="empty">Tudo preenchido.</p>}</Page>;
}

export function Combos({ back, go }) {
  const { ctx, today } = useEnv(), live = ctx.products.filter((p) => p.status !== 'finalizado'), def = live.filter((p) => p.actives.includes('retinoide')), [a, setA] = useState(def[0]?.id || live[0]?.id || ''), [b, setB] = useState(def[1]?.id || live[1]?.id || '');
  const A = ctx.byId[a], B = ctx.byId[b], r = A && B ? pair(A, B) : [], iss = weekIssues(today, ctx), ov = overlaps(ctx.products);
  const Sel = ({ id, v, set, t }) => <label class="pick"><Photo p={ctx.byId[v]} /><select id={id} aria-label={t} value={v} onChange={(e) => set(e.target.value)}>{live.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>;
  return <Page title="Combinações" onBack={back}><h2>Posso usar juntos?</h2><div class="pair"><Sel id="ca" v={a} set={setA} t="Primeiro produto" /><Icon n="plus" /><Sel id="cb" v={b} set={setB} t="Segundo produto" /></div>
    <div class="verdict" aria-live="polite">{a === b ? <p>Escolha dois produtos diferentes.</p> : r.length ? r.map((x, i) => <div key={i}><Level l={x.level} /><p>{x.why}</p></div>) : <div><Level l="ok" /><p>Não encontrei motivo de alerta entre eles. Mesmo assim, introduza um produto por vez.</p></div>}</div>
    <h2>Sua semana</h2>{iss.length ? iss.map((x, i) => <div class="issue" key={i}><Level l={x.level} /><p><b>{x.a.name} + {x.b.name}</b>, {listPt([...new Set(x.dates.map((d) => DAYS[dow(d)]))])}. {x.why}</p></div>) : <p class="sub">Nenhum alerta nas próximas 4 semanas.</p>}
    <h2>Funções parecidas</h2>{ov.map((g) => <section class="ovl" key={g.title}><h3>{g.title}</h3><div class="scroller">{g.items.map((p) => <button class="mini" key={p.id} onClick={() => go('produto', { id: p.id })}><Photo p={p} /><b>{p.name}</b></button>)}</div><p>{g.why}</p></section>)}
    <p class="disc">Orientação geral. Concentração, fórmula e estado da pele mudam o resultado. Não substitui dermatologista.</p></Page>;
}
