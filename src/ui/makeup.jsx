import { useEffect, useMemo, useState } from 'preact/hooks';
import { useEnv, useMod, Page, Icon, Photo, Sheet, Field, Chips, Seg, Menu, STATUS, ask, toast, shrink, useBlobUrl } from './kit.jsx';
import { AddSheet } from './products.jsx';
import { Pending } from './home.jsx';
import { HEADS } from './art.jsx';
import { db, T, useLive, savePhoto, setStatus, deleteProduct, setKV, uid, saveLook, deleteLook } from '../db.js';
import { norm } from '../engine/assistant.js';
import { expiryStatus } from '../engine/expiry.js';
import { dow, fmt, fmtFull, iso, listPt } from '../engine/dates.js';
import { BRUSHES, CONDITIONS, COVERAGE, FINISHES, MCATS, OCCASIONS, ONE, PURPOSES, SECTIONS, STYLES, SUBTONES, TEXTURES, TONES, brushInfo, brushesOf, guessTones, hexOf, howOf, isTool, missingMake, needsColor, oldEye, purposesOf, sectionOf, toneName, tonesOf, usable, usesOf, washStatus } from '../makeup/catalog.js';
import { EFFECTS, alike, bestFor, forEffect, match, rankFor } from '../makeup/combos.js';
import { ALL_LESSONS, LESSONS, lessonById, productsFor } from '../makeup/lessons.js';
import { KITS, buildLook, lookOptions, suggestKit } from '../makeup/studio.js';
import { colorsOf, makePending } from '../makeup/reminders.js';

// O estúdio lê a coleção de skincare só para a preparação da pele
function useStudio() { const e = useEnv(), m = e.make; return { ...m, products: m.ctx.products, skin: e.ctx.products, today: e.today, now: e.now, prefs: m.profile, byId: m.ctx.byId, skinById: e.ctx.byId }; }
const Dots = ({ p, max = 5 }) => { const t = tonesOf(p); return t.length > 0 && <span class="dots" aria-hidden="true">{t.slice(0, max).map((x) => <i key={x} style={{ background: hexOf(x) }} />)}</span>; };
const lc = (t) => /\d/.test(t) ? t : t.toLowerCase();
const refP = (e, r) => (r.mod === 'make' ? e.byId : e.skinById)[r.id];
const Mini = ({ p, go, sm, sub }) => <button class={`mini ${sm ? 'sm' : ''}`} onClick={() => go('m-produto', { id: p.id })}><Photo p={p} /><b>{p.name}</b>{sub && <small>{sub}</small>}</button>;
const Rows = ({ list, go }) => <ul class="rows">{list.map(({ p, text }) => <li key={p.id}><button onClick={() => go('m-produto', { id: p.id })}><Photo p={p} cls="sm" /><span><b>{p.name}</b><small>{text}</small></span><Icon n="next" s={18} /></button></li>)}</ul>;

// ---------- Área
const MENU = [['paleta', 'Coleção', 'm-produtos'], ['make', 'Meu estúdio', 'm-estudio'], ['coracao', 'Lookbook', 'm-lookbook'], ['livro', 'Aprender', 'm-aulas'], ['mix', 'Combinar', 'm-combinar'], ['pincel', 'Pincéis', 'm-pinceis'], ['bolsa', 'Nécessaire', 'm-necessaire'], ['pele', 'Meu estilo', 'm-perfil']];
export function MakeArea({ go }) {
  const e = useStudio(), { products, now, today, looks, lessons } = e, d = dow(today), night = now.getHours() >= 17, occ = night ? (d >= 5 || d === 0 ? 'jantar' : 'encontro') : d === 0 || d === 6 ? 'almoco' : 'dia', [v, setV] = useState(d);
  const look = useMemo(() => buildLook({ occasion: occ, variant: v }, e), [products, occ, v, e.prefs]), next = ALL_LESSONS.find((l) => !lessons.includes(l.id)), fav = looks.filter((l) => l.fav).concat(looks.filter((l) => !l.fav)).slice(0, 6);
  if (!products.length) return <div class="tab"><header class="top"><h1>Makeup</h1></header><Menu label="Makeup" go={go} items={MENU} /><p class="empty">Cadastre suas maquiagens para o estúdio montar looks com elas.</p><button class="btn wide" onClick={() => go('m-editar', { draft: {} })}>Cadastrar produto</button></div>;
  const sw = colorsOf(products, 6);
  return <div class="tab home"><header class="hero m-hero"><svg class="smears" viewBox="0 0 390 190" preserveAspectRatio="none" aria-hidden="true">{sw.map((c, i) => <path key={c} d={`M${18 + i * 62} ${150 - (i % 3) * 12}c10-34 6-70 24-104 8-14 26-8 26 6-2 34-14 66-20 100-4 18-34 16-30-2`} fill={c} style={{ '--i': i }} />)}</svg>
      <div class="hero-top"><span><small>{fmt(today, { weekday: 'long', day: 'numeric', month: 'long' })}</small><h1>Makeup</h1></span><button class="ib" onClick={() => go('config')} aria-label="Ajustes"><Icon n="gear" /></button></div>
      <div class="hero-mid"><strong>{products.filter((p) => p.status === 'em_uso' && !isTool(p)).length} maquiagens</strong><span>prontas para virar look</span></div>
      <button class="next" onClick={() => go('m-estudio')}><Icon n="assistente" /><span>Meu estúdio<b>Montar um look para hoje</b></span><Icon n="next" s={20} /></button></header>
    <Menu label="Makeup" go={go} items={MENU} />
    {look && <section><h2>Sugestão para {{ dia: 'o seu dia', almoco: 'o almoço', jantar: 'o jantar', encontro: 'a noite' }[occ]}</h2><LookCard look={look} open={() => go('m-look', { look })} /><button class="link" onClick={() => setV(v + 1)}>Ver outra</button></section>}
    <section><h2>Minha coleção</h2><div class="shelves">{Object.entries(SECTIONS).map(([k, [t, cats]]) => { const l = products.filter((p) => cats[p.category] && p.status === 'em_uso'), ph = [...l].sort((a, b) => e.withPhoto.has(b.id) - e.withPhoto.has(a.id)).slice(0, 3); return l.length > 0 && <button key={k} class="shelf" onClick={() => go('m-produtos', { section: k })}><span class="stack">{ph.map((p) => <Photo key={p.id} p={p} />)}</span><b>{t}</b><small>{l.length} {l.length === 1 ? 'item' : 'itens'}</small></button>; })}</div></section>
    {fav.length > 0 && <section><h2>Do seu lookbook</h2><div class="scroller">{fav.map((l) => <LookTile key={l.id} l={l} go={go} />)}</div></section>}
    {next && <section><h2>Para praticar</h2><ul class="rows"><li><button onClick={() => go('m-aula', { id: next.id })}><span class="ri"><Icon n="livro" s={20} /></span><span><b>{next.title}</b><small>{next.m.title}, {next.min} min</small></span><Icon n="next" s={18} /></button></li></ul></section>}
    <Pending list={makePending(now, e)} go={go} today={today} /></div>;
}
export function LookCard({ look, open }) {
  const e = useStudio(), ps = [...new Map(look.steps.filter((s) => s.ref.mod === 'make').map((s) => [s.ref.id, refP(e, s.ref)])).values()].filter(Boolean), star = [...ps].sort((a, b) => ['batom', 'gloss', 'blush', 'paleta', 'sombra', 'lapis_labial', 'contorno', 'base'].indexOf(b.category) < 0 ? -1 : 0).slice(0, 5);
  return <button class="lcard" onClick={open}><span class="l-pal">{(look.palette || []).slice(0, 6).map((c) => <i key={c.tone} style={{ background: c.hex }} />)}</span><b>{look.name}</b><p>{look.desc}</p><span class="rc-ph">{star.map((p) => <Photo key={p.id} p={p} cls="xs" />)}{ps.length > star.length && <em class="more">+{ps.length - star.length}</em>}</span></button>;
}

// ---------- Coleção
export function Collection({ go, back, section = 'todas' }) {
  const { ctx, today } = useMod('make'), [sec, setSec] = useState(section), [q, setQ] = useState(''), [f, setF] = useState({ st: 'em_uso' }), [sheet, setSheet] = useState(false), [add, setAdd] = useState(false), w = norm(q);
  const all = ctx.products, base = all.filter((p) => sec === 'todas' || sectionOf(p.category) === sec);
  const T1 = { brand: (p, v) => p.brand === v, cat: (p, v) => p.category === v, tone: (p, v) => tonesOf(p).includes(v), fin: (p, v) => p.finish === v, use: (p, v) => purposesOf(p).includes(v), st: (p, v) => v === 'todos' || p.status === v };
  const pass = (p) => Object.entries(f).every(([k, v]) => !v || T1[k](p, v)), list = (w ? all.filter((p) => norm(`${p.name} ${p.brand} ${p.color || ''} ${ONE[p.category]}`).includes(w)) : base.filter(pass)), n = Object.entries(f).filter(([k, v]) => v && !(k === 'st' && v === 'em_uso')).length;
  const groups = Object.entries(MCATS).map(([k, t]) => [k, t, list.filter((p) => p.category === k)]).filter(([, , l]) => l.length);
  const Sel = ({ id, t, k, items }) => <Field label={t}><select id={id} value={f[k] || ''} onChange={(e) => setF({ ...f, [k]: e.target.value })}><option value="">Todas</option>{items.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>;
  const uniq = (fn) => [...new Set(all.flatMap(fn).filter(Boolean))];
  return <Page title="Minha coleção" onBack={back} right={<button class="ib" aria-label="Adicionar maquiagem" onClick={() => setAdd(true)}><Icon n="plus" /></button>}>
    <div class="s-line"><label class="search"><Icon n="search" s={20} /><input id="mq" type="search" value={q} onInput={(e) => setQ(e.target.value)} placeholder="Buscar nome, marca ou cor" aria-label="Buscar" /></label><button class={`ib filt ${n ? 'on' : ''}`} aria-label={n ? `Filtros, ${n} ativos` : 'Filtros'} onClick={() => setSheet(true)}><Icon n="filtro" />{n > 0 && <em>{n}</em>}</button></div>
    {!w && <Chips label="Seção" value={sec} set={setSec} items={[['todas', 'Tudo'], ...Object.entries(SECTIONS).filter(([, [, c]]) => all.some((p) => c[p.category])).map(([k, [t]]) => [k, t])]} />}
    {groups.map(([k, t, l]) => <section key={k}><h2 class="g-h">{t}<small>{l.length}</small></h2><div class="grid">{l.map((p) => { const e = expiryStatus(p, today); return <button class="pcard" key={p.id} onClick={() => go('m-produto', { id: p.id })}><Photo p={p} />{p.status !== 'em_uso' ? <span class="tag">{STATUS[p.status]}</span> : e && e.level !== 'ok' && <span class={`tag ${e.level}`}>{e.days < 0 ? 'Vencido' : 'Vence logo'}</span>}{p.favorite && <span class="heart"><Icon n="coracao" s={18} /></span>}<small>{p.brand}</small><b>{p.name}</b>{(p.color || tonesOf(p).length > 0) && <em><Dots p={p} max={3} />{p.color}</em>}</button>; })}</div></section>)}
    {!list.length && <p class="empty">Nada por aqui com esses filtros.</p>}
    {sheet && <Sheet title="Filtrar" onClose={() => setSheet(false)} foot={<><button class="btn ghost" onClick={() => setF({ st: 'em_uso' })}>Limpar</button><button class="btn" onClick={() => setSheet(false)}>Ver {list.length}</button></>}>
      <Seg label="Status" value={f.st} set={(st) => setF({ ...f, st })} items={[['em_uso', 'Em uso'], ['pausado', 'Pausado'], ['finalizado', 'Finalizado'], ['todos', 'Todos']]} />
      <div class="two"><Sel id="fl-b" t="Marca" k="brand" items={uniq((p) => p.brand).sort((a, b) => a.localeCompare(b, 'pt')).map((x) => [x, x])} /><Sel id="fl-c" t="Categoria" k="cat" items={Object.entries(MCATS).filter(([k]) => all.some((p) => p.category === k))} /></div>
      <div class="two"><Sel id="fl-f" t="Acabamento" k="fin" items={Object.entries(FINISHES).filter(([k]) => all.some((p) => p.finish === k))} /><Sel id="fl-u" t="Finalidade" k="use" items={Object.entries(PURPOSES).filter(([k]) => all.some((p) => purposesOf(p).includes(k))).map(([k, [t]]) => [k, t])} /></div>
      <p class="lab">Cor</p><Tones value={f.tone ? [f.tone] : []} set={(t) => setF({ ...f, tone: t.at(-1) === f.tone ? '' : t.at(-1) || '' })} only={uniq(tonesOf)} /></Sheet>}
    {add && <AddSheet mod="make" go={go} close={() => setAdd(false)} />}</Page>;
}
const Tones = ({ value, set, only }) => <div class="tones" role="group" aria-label="Cores">{Object.entries(TONES).filter(([k]) => !only || only.includes(k)).map(([k, [t, , , h]]) => <button type="button" key={k} aria-pressed={value.includes(k)} onClick={() => set(value.includes(k) ? value.filter((x) => x !== k) : [...value, k])}><i style={{ background: h }} />{t}</button>)}</div>;

export function MakeProduct({ id, back, go }) {
  const e = useStudio(), { products, today, looks } = e, p = e.byId[id], ev = useLive(() => db.makeEvents.where('productId').equals(id).reverse().sortBy('id'), [id], []);
  if (!p) return <Page title="Produto" onBack={back}><p class="empty">Este produto foi excluído.</p></Page>;
  const x = expiryStatus(p, today), tool = isTool(p), live = products.filter((o) => usable(o, today)), pairs = bestFor(p, live), same = alike(p, live).slice(0, 6), inLooks = looks.filter((l) => l.steps.some((s) => s.ref.id === id)), miss = missingMake(p), wash = washStatus(p, today), up = (o) => db.makeProducts.update(id, o), br = brushesOf(p);
  const goodWith = tool ? [] : products.filter((t) => t.status === 'em_uso' && brushesOf(t).some((b) => brushInfo(b)[6].some((c) => usesOf(p).includes(c)))), Info = ({ t, children }) => children ? <><dt>{t}</dt><dd>{children}</dd></> : null;
  const canLook = ['batom', 'gloss', 'tint', 'blush', 'paleta', 'sombra', 'contorno', 'base', 'delineador', 'lapis_labial'].includes(p.category) && usable(p, today), edit = () => go('m-editar', { id });
  return <Page title={p.brand} onBack={back} cls="prod" right={<button class="ib" aria-label="Editar produto" onClick={edit}><Icon n="edit" /></button>}>
    <Photo p={p} cls="big" />{p.photoNote && <p class="ph-n">{p.photoNote}</p>}<h2 class="pname">{p.name}</h2>{(p.color || p.description) && <p class="sub">{p.color && <><Dots p={p} />{p.color}. </>}{p.description}{p.sizeText ? ` ${p.sizeText}.` : ''}</p>}
    <Seg label="Status" items={Object.entries(STATUS)} value={p.status} set={async (s) => { await setStatus(p, s); toast(STATUS[s]); }} />
    <button class={`btn ghost wide favb ${p.favorite ? 'on' : ''}`} aria-pressed={!!p.favorite} onClick={() => up({ favorite: !p.favorite })}><Icon n="coracao" s={20} />{p.favorite ? 'Favorito' : 'Marcar como favorito'}</button>
    {canLook && <button class="btn wide" onClick={() => go('m-estudio', { anchor: id })}>Montar look com ele</button>}
    {p.shades && <><h3>Cores da paleta</h3><ul class="shades">{p.shades.map(([n, t, f]) => <li key={n}><i class={f} style={{ background: hexOf(t) }} /><b>{n}</b><small>{FINISHES[f]}</small></li>)}</ul></>}
    {!tool && <div class="facts"><button onClick={edit}><small>Validade</small><b class={x?.level || ''}>{x ? fmtFull(x.date) : 'Informar'}</b></button><button onClick={edit}><small>Aberto em</small><b>{p.openedAt ? fmtFull(p.openedAt) : 'Informar'}</b></button><button onClick={edit}><small>Estado</small><b>{CONDITIONS[p.condition] || 'Informar'}</b></button></div>}
    {oldEye(p, today) && <div class="note"><b>Fora dos looks por enquanto</b><p>Achei a compra em {fmtFull(p.boughtAt)}. Produto de olho costuma durar poucos meses depois de aberto. Se abriu há pouco, informe a data.</p></div>}
    {p.autoNote && <div class="note"><b>Quando ele entra nos looks</b><p>{p.autoNote}</p></div>}
    {tool && wash && <div class="line wash"><span><b>{wash.never ? 'Nenhuma lavagem registrada' : wash.late ? 'Hora de lavar' : `Próxima em ${fmt(wash.next)}`}</b><br /><small>A cada {wash.every} dias{p.washedAt ? `, última em ${fmt(p.washedAt)}` : ''}</small></span><button class="btn sm" onClick={async () => { await up({ washedAt: today }); await db.makeEvents.add({ date: today, productId: id, type: 'lavado', text: 'Lavado' }); toast('Lavagem registrada'); }}>Lavei hoje</button></div>}
    {!tool && <label class="qty"><span>Quanto resta <b>{p.remaining == null ? 'não informado' : `${p.remaining}%`}</b></span><input id="mqty" type="range" min="0" max="100" step="5" value={p.remaining ?? 100} class={p.remaining == null ? 'unset' : ''} onChange={(v) => up({ remaining: +v.target.value })} /></label>}
    {p.category === 'pincel' && br.length > 0 && <BrushArt list={br} />}
    <dl><Info t="Categoria">{MCATS[p.category]}{p.uses?.length ? `. Também serve como ${listPt(p.uses.map((u) => ONE[u]))}` : ''}</Info><Info t="Modelo">{p.model}</Info><Info t="Cor">{listPt(tonesOf(p).map(toneName))}</Info><Info t="Subtom">{SUBTONES[p.subtone]}</Info><Info t="Acabamento">{FINISHES[p.finish]}</Info><Info t="Textura">{TEXTURES[p.texture]}</Info><Info t="Cobertura">{COVERAGE[p.coverage]}</Info>
      {br.map((b) => <Info key={b} t={brushInfo(b)[0]}>{brushInfo(b)[2]}. Região: {brushInfo(b)[3].toLowerCase()}.</Info>)}<Info t="Para quê">{p.benefits}</Info><Info t="Como usar">{p.howTo || (br[0] && brushInfo(br[0])[4]) || howOf(p)}</Info>{Object.entries(p.useTips || {}).map(([k, t]) => <Info key={k} t={`Como ${{ corretivo: 'corretivo', blush: 'blush', contorno: 'bronzer', boca: 'batom', sombra: 'sombra' }[k] || k}`}>{t}</Info>)}<Info t="Cuidados">{p.cautions}</Info><Info t="Ingredientes em destaque">{p.ingredients?.length ? listPt(p.ingredients) : null}</Info></dl>
    {miss.length > 0 && <button class="note tap" onClick={edit}><b>Falta na ficha</b><p>{listPt(miss)}. Toque para completar.</p></button>}
    {pairs.length > 0 && <><h3>Melhores combinações</h3><Rows go={go} list={pairs.map((r) => ({ p: r.p, text: r.m.why }))} /></>}
    {tool && br.length > 0 && <Compat p={p} go={go} products={products} />}
    {goodWith.length > 0 && <><h3>Aplique com</h3><div class="scroller">{goodWith.map((t) => <Mini key={t.id} p={t} go={go} sm />)}</div></>}
    {same.length > 0 && <><h3>Mesmo acabamento</h3><div class="scroller">{same.map((t) => <Mini key={t.id} p={t} go={go} sm />)}</div></>}
    {inLooks.length > 0 && <><h3>No seu lookbook</h3><div class="scroller">{inLooks.map((l) => <LookTile key={l.id} l={l} go={go} />)}</div></>}
    <h3>Histórico</h3><ul class="hist">{ev.map((v) => <li key={v.id}><b>{fmtFull(v.date)}</b>{v.text}</li>)}</ul></Page>;
}
const Compat = ({ p, go, products }) => { const cats = new Set(brushesOf(p).flatMap((b) => brushInfo(b)[6])), l = products.filter((x) => x.status === 'em_uso' && !isTool(x) && usesOf(x).some((c) => cats.has(c))); return l.length > 0 && <><h3>Produtos compatíveis</h3><div class="scroller">{l.map((x) => <Mini key={x.id} p={x} go={go} sm />)}</div></>; };

const PAO = [3, 6, 9, 12, 18, 24, 36];
export function MakeEdit({ id, draft, back, go }) {
  const { ctx, today } = useMod('make'), cur = id && ctx.byId[id], [f, set] = useState(() => cur ? { ...cur, tones: tonesOf(cur) } : { name: '', brand: '', category: 'batom', color: '', tones: [], uses: [], brushes: [], description: '', benefits: '', howTo: '', cautions: '', openedAt: '', paoMonths: null, expiresAt: '', ingredients: [], ...draft });
  const [blob, setBlob] = useState(draft?.photo || null), [url, setUrl] = useState(null), up = (k) => (e) => set((x) => ({ ...x, [k]: e.target.value })), tog = (k, v) => set((x) => ({ ...x, [k]: (x[k] || []).includes(v) ? x[k].filter((y) => y !== v) : [...(x[k] || []), v] }));
  useEffect(() => { if (!blob) return; const u = URL.createObjectURL(blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [blob]);
  const tool = isTool(f), pick = async (e) => { const x = e.target.files[0]; if (x) try { setBlob(await shrink(x, 800)); } catch { toast('Não consegui ler essa foto'); } };
  const save = async (e) => {
    e.preventDefault(); if (!f.name.trim()) return toast('Dê um nome ao produto');
    const nid = id || 'u-' + uid(), { photo, ingredientsText, ...r } = f, n = (v) => v || null;
    const row = { status: 'em_uso', remaining: null, createdAt: today, ...r, id: nid, mod: 'make', name: f.name.trim(), brand: f.brand.trim() || 'Marca não informada', openedAt: n(f.openedAt), expiresAt: n(f.expiresAt), paoMonths: n(f.paoMonths), subtone: n(f.subtone), finish: n(f.finish), texture: n(f.texture), coverage: n(f.coverage), condition: n(f.condition), uses: (f.uses || []).filter((u) => u !== f.category) };
    if (cur && JSON.stringify(f.brushes) !== JSON.stringify(cur.brushes)) row.brushesUnsure = false;
    // Mudou nome ou foto: o aviso antigo deixa de valer
    if (blob) delete row.photoNote; if (cur?.missing && f.name.trim() !== cur.name) delete row.missing;
    await db.makeProducts.put(row); if (blob) await savePhoto(blob, 'produto', nid, {}, 'make');
    if (!id) await db.makeEvents.add({ date: today, productId: nid, type: 'cadastrado', text: 'Cadastrado' });
    if (f.openedAt && f.openedAt !== cur?.openedAt) await db.makeEvents.add({ date: f.openedAt, productId: nid, type: 'aberto', text: 'Aberto' });
    toast('Produto salvo'); back(); if (!id) go('m-produto', { id: nid });
  };
  const del = async () => { if (await ask({ title: 'Excluir produto?', text: 'Ele sai da coleção e das nécessaires. Os looks salvos guardam o nome dele.', ok: 'Excluir', danger: true })) { await deleteProduct(id, 'make'); back(2); } };
  const Sel = (t, k, items, none = 'Não sei') => <Field label={t}><select id={`mk-${k}`} value={f[k] || ''} onChange={up(k)}><option value="">{none}</option>{Object.entries(items).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>;
  const multi = ['blush', 'contorno', 'batom', 'sombra', 'corretivo', 'iluminador', 'base', 'lapis_labial'];
  return <Page title={id ? 'Editar maquiagem' : 'Nova maquiagem'} onBack={() => back()}><form onSubmit={save} class="form">
    <label class="ph-edit">{url ? <span class="photo big"><img src={url} alt="" /></span> : <Photo p={cur || { ...f, mod: 'make' }} cls="big" />}<span class="link">{cur || url ? 'Trocar foto' : 'Adicionar foto'}</span><input id="mk-ph" type="file" accept="image/*" hidden onChange={pick} /></label>
    <Field label="Nome"><input id="mk-n" value={f.name} onInput={up('name')} required /></Field><Field label="Marca"><input id="mk-b" value={f.brand} onInput={up('brand')} /></Field>
    <Field label="Categoria"><select id="mk-c" value={f.category} onChange={up('category')}>{Object.entries(SECTIONS).map(([k, [t, c]]) => <optgroup key={k} label={t}>{Object.entries(c).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</optgroup>)}</select></Field>
    <Field label="Cor ou tom" hint="Como está escrito na embalagem."><input id="mk-col" value={f.color || ''} onInput={(e) => { const v = e.target.value; set((x) => { const g = guessTones(x.color); return { ...x, color: v, tones: !x.tones?.length || String(x.tones) === String(g) ? guessTones(v) : x.tones }; }); }} /></Field>
    {(needsColor(f) || f.tones?.length > 0) && <div class="field"><span>Família da cor</span><Tones value={f.tones || []} set={(tones) => set({ ...f, tones })} /><small>É o que uso para combinar os produtos.</small></div>}
    {f.category === 'pincel' && <div class="field"><span>Formatos</span><div class="days wrap">{Object.entries(BRUSHES).map(([k, [t]]) => <button type="button" key={k} aria-pressed={(f.brushes || []).includes(k)} onClick={() => tog('brushes', k)}>{t}</button>)}</div><small>Num kit, marque todos os que vieram.</small></div>}
    {f.category === 'esponja' && <div class="line"><span>É um puff, para usar seco com pó</span><button type="button" class="switch" role="switch" aria-checked={!!f.puff} aria-label="Puff" onClick={() => set({ ...f, puff: !f.puff })}><i /></button></div>}
    {!tool && <><div class="two">{Sel('Acabamento', 'finish', FINISHES)}{Sel('Textura', 'texture', TEXTURES)}</div><div class="two">{Sel('Subtom', 'subtone', SUBTONES)}{Sel('Cobertura', 'coverage', COVERAGE)}</div>
      <div class="field"><span>Também uso como</span><div class="days wrap">{multi.filter((k) => k !== f.category).map((k) => <button type="button" key={k} aria-pressed={(f.uses || []).includes(k)} onClick={() => tog('uses', k)}>{ONE[k].replace(/^./, (c) => c.toUpperCase())}</button>)}</div></div>
      <div class="two"><Field label="Aberto em"><input id="mk-o" type="date" value={f.openedAt || ''} onInput={up('openedAt')} /></Field><Field label="Validade impressa"><input id="mk-e" type="date" value={f.expiresAt || ''} onInput={up('expiresAt')} /></Field></div>
      <div class="field"><span>Dura depois de aberto</span><div class="days pao">{PAO.map((m) => <button type="button" key={m} aria-pressed={f.paoMonths === m} onClick={() => set({ ...f, paoMonths: f.paoMonths === m ? null : m })}>{m}M</button>)}</div><small>É o número no desenho do potinho aberto, na embalagem.</small></div></>}
    {Sel('Estado de conservação', 'condition', CONDITIONS, 'Não informado')}
    <Field label="Para que serve"><textarea id="mk-be" rows="2" value={f.benefits || ''} onInput={up('benefits')} /></Field><Field label="Como usar" hint="Em branco, uso a orientação geral da categoria."><textarea id="mk-h" rows="2" value={f.howTo || ''} onInput={up('howTo')} /></Field><Field label="Cuidados"><textarea id="mk-ca" rows="2" value={f.cautions || ''} onInput={up('cautions')} /></Field>
    <button class="btn wide">Salvar</button>{id && <button type="button" class="link red" onClick={del}>Excluir produto</button>}</form></Page>;
}
export function Missing({ back, go }) {
  const { ctx } = useMod('make'), l = ctx.products.map((p) => ({ p, m: missingMake(p) })).filter((x) => x.m.length), date = /abertura|validade/, first = l.filter((x) => x.m.some((m) => !date.test(m))), rest = l.filter((x) => !first.includes(x));
  const List = ({ l }) => <ul class="rows">{l.map(({ p, m }) => <li key={p.id}><button onClick={() => go('m-editar', { id: p.id })}><Photo p={p} cls="sm" /><span><b>{p.name}</b><small>Falta {listPt(m)}</small></span><Icon n="next" s={18} /></button></li>)}</ul>;
  return <Page title="Completar dados" onBack={back}><p class="sub">Não inventei nada: o que não consegui confirmar está aqui.</p>{first.length > 0 && <><h2>Muda os looks</h2><List l={first} /></>}{rest.length > 0 && <><h2>Datas</h2><p class="sub">Comece pelas máscaras de cílios e delineadores, que duram menos.</p><List l={rest} /></>}{!l.length && <p class="empty">Tudo preenchido.</p>}</Page>;
}

// ---------- Estúdio
let lastStudio = { occasion: 'dia', style: '', focus: null, few: false };
export function Studio({ back, go, anchor, init }) {
  const e = useStudio(), [o, setO] = useState({ ...lastStudio, ...init }), [an, setAn] = useState(anchor || null), [page, setPage] = useState(0), set = (x) => { const n = { ...o, ...x }; lastStudio = n; setO(n); setPage(0); }, a = an && e.byId[an];
  const list = useMemo(() => lookOptions({ ...o, style: o.style || undefined, anchor: an || undefined, variant: page * 3 }, e, 3), [o, an, page, e.products, e.prefs]);
  return <Page title="Meu estúdio" onBack={back}><p class="sub">Monto o look só com o que você tem, em uso e dentro da validade.</p>
    {a && <div class="anchor"><Photo p={a} cls="sm" /><span><small>Partindo de</small><b>{a.name}</b></span><button class="ib" aria-label="Tirar produto de partida" onClick={() => setAn(null)}><Icon n="close" s={20} /></button></div>}
    <h3>Para onde?</h3><Chips label="Ocasião" value={o.occasion} set={(occasion) => set({ occasion })} items={Object.entries(OCCASIONS)} />
    <h3>Qual estilo?</h3><Chips label="Estilo" value={o.style} set={(style) => set({ style })} items={[['', 'Escolha por mim'], ...Object.entries(STYLES)]} />
    <div class="days wrap opt"><button aria-pressed={o.focus === 'olhos'} onClick={() => set({ focus: o.focus === 'olhos' ? null : 'olhos' })}>Destacar os olhos</button><button aria-pressed={o.few} onClick={() => set({ few: !o.few })}>Poucos produtos</button></div>
    <h2>{list.length > 1 ? `${list.length} opções para você` : 'Seu look'}</h2><div class="lcards" key={JSON.stringify(o) + page + an}>{list.map((l) => <LookCard key={l.steps.map((s) => s.ref.id).join()} look={l} open={() => go('m-look', { look: l })} />)}</div>
    {!list.length && <p class="empty">Nenhuma maquiagem liberada. Confira status e validade na coleção.</p>}
    {list.length === 3 && <button class="btn ghost wide" onClick={() => setPage(page + 1)}>Ver outras opções</button>}</Page>;
}
const Stars = ({ v, set }) => <div class="stars" role="group" aria-label="Nota">{[1, 2, 3, 4, 5].map((n) => <button key={n} aria-label={`${n} de 5`} aria-pressed={v >= n} onClick={() => set(v === n ? 0 : n)}><Icon n="estrela" s={28} /></button>)}</div>;
export function LookView({ look: given, id: sid, back, go }) {
  const e = useStudio(), [id, setId] = useState(sid), saved = id && e.looks.find((l) => l.id === id), look = saved || given, [done, setDone] = useState([]), [notes, setNotes] = useState(saved?.notes || ''), photos = useLive(() => id ? db.makePhotos.where('ref').equals(id).toArray() : [], [id], []);
  if (!look) return <Page title="Look" onBack={back}><p class="empty">Este look foi excluído.</p></Page>;
  const save = async () => { setId(await saveLook(look)); toast('Salvo no lookbook'); }, up = (o) => db.makeLooks.update(id, o), steps = look.steps, doneToday = saved?.done?.includes(e.today);
  const addPhoto = async (x) => { const f = x.target.files[0]; x.target.value = ''; if (!f) return; try { await savePhoto(await shrink(f, 1200), 'look', id, {}, 'make'); toast('Foto salva'); } catch { toast('Não consegui ler essa foto'); } };
  return <Page title={OCCASIONS[look.occasion] || 'Look'} onBack={back} right={saved ? <button class="ib" aria-label="Editar look" onClick={() => go('m-novolook', { id })}><Icon n="edit" /></button> : null}>
    <div class="l-head"><span class="l-pal big">{(look.palette || []).map((c) => <i key={c.tone} style={{ background: c.hex }} />)}</span><h2>{look.name}</h2>{look.desc && <p>{look.desc}</p>}<p class="tags"><i>{STYLES[look.style]}</i><i>{OCCASIONS[look.occasion]}</i>{look.few && <i>Poucos produtos</i>}</p></div>
    {!saved ? <button class="btn wide" onClick={save}><Icon n="coracao" s={20} />Salvar no lookbook</button> : <div class="two"><button class={`btn ghost favb ${saved.fav ? 'on' : ''}`} aria-pressed={saved.fav} onClick={() => up({ fav: !saved.fav })}><Icon n="coracao" s={20} />{saved.fav ? 'Favorito' : 'Favoritar'}</button><button class="btn" disabled={doneToday} onClick={async () => { await up({ done: [...(saved.done || []), e.today] }); toast('Registrado no lookbook'); }}>{doneToday ? 'Feito hoje' : 'Fiz hoje'}</button></div>}
    {saved && <><div class="looks-ph">{photos.map((x) => <LookPhoto key={x.id} row={x} />)}<label class="add-p photo"><Icon n="camera" /><small>Foto</small><input id="lk-ph" type="file" accept="image/*" hidden onChange={addPhoto} /></label></div><Stars v={saved.rating} set={(rating) => up({ rating })} />
      <Field label="Observações"><textarea id="lk-n" rows="2" value={notes} onInput={(x) => { setNotes(x.target.value); up({ notes: x.target.value }); }} placeholder="O que funcionou, o que mudar" /></Field>{saved.done?.length > 0 && <p class="sub">Feito {saved.done.length === 1 ? 'uma vez' : `${saved.done.length} vezes`}, a última em {fmtFull([...saved.done].sort().at(-1))}.</p>}</>}
    {look.missing?.length > 0 && <div class="note"><b>O que faltou na coleção</b>{look.missing.map((m) => <p key={m.slot}><b>{m.title}.</b> {m.alt}</p>)}</div>}
    <h2>{steps.some((s) => s.how) ? 'Passo a passo' : 'Produtos'}</h2><ol class="lsteps">{steps.map((s, i) => { const p = refP(e, s.ref), on = done.includes(i), t = s.toolRef && refP(e, s.toolRef); return <li key={i} class={on ? 'done' : ''}><div class="s-row"><button class="s-main" onClick={() => p && go(s.ref.mod === 'make' ? 'm-produto' : 'produto', { id: p.id })}><Photo p={p || { ...s.ref, category: 'batom' }} cls="md" /><span><small>{i + 1}. {s.title}</small><b>{s.ref.name}</b>{(p?.color || !p || p.status !== 'em_uso') && <em>{!p ? 'Saiu da coleção' : p.status !== 'em_uso' ? STATUS[p.status] : p.color}</em>}</span></button><button class="tick" role="checkbox" aria-checked={on} aria-label={`Feito: ${s.title}`} onClick={() => setDone(on ? done.filter((x) => x !== i) : [...done, i])}><Icon n="check" /></button></div>
      {s.how && !on && <div class="l-how"><p>{s.how}</p>{s.technique && s.technique !== s.how && <p class="tec"><b>Técnica</b> {s.technique}</p>}{s.tool && <p class="tec"><b>Ferramenta</b> {t ? <button class="link in" onClick={() => go('m-produto', { id: t.id })}>{s.tool}</button> : s.tool}</p>}{s.note && <p class="s-note">{s.note}</p>}</div>}</li>; })}</ol>
    {look.palette?.length > 0 && <><h2>Cores do look</h2><ul class="pal-l">{look.palette.map((c) => <li key={c.tone}><i style={{ background: c.hex }} /><span><b>{c.name}</b><small>{c.from}</small></span></li>)}</ul></>}
    {look.colors?.length > 0 && <><h2>Por que combina</h2>{look.colors.map((c) => <div class="issue" key={c}>{c}</div>)}</>}
    {look.finish?.length > 0 && <><h2>Acabamento</h2><ul class="tips">{look.finish.map((c) => <li key={c}>{c}</li>)}</ul></>}
    {look.fix?.length > 0 && <><h2>Para durar</h2><ul class="tips">{look.fix.map((c) => <li key={c}>{c}</li>)}</ul></>}
    {saved && done.length > 0 && <button class="btn ghost wide" onClick={() => setDone([])}>Recomeçar passo a passo</button>}
    {saved && <button class="link red" onClick={async () => { if (await ask({ title: 'Excluir look?', text: 'O look, as fotos e as observações saem do lookbook.', ok: 'Excluir', danger: true })) { back(); await deleteLook(id); } }}>Excluir look</button>}</Page>;
}
const LookPhoto = ({ row }) => { const u = useBlobUrl(row); return <span class="photo">{u && <img src={u} alt="Foto do look" />}<button class="ib" aria-label="Excluir foto" onClick={async () => { if (await ask({ title: 'Excluir foto?', text: 'Ela sai deste look.', ok: 'Excluir', danger: true })) await db.makePhotos.delete(row.id); }}><Icon n="close" s={18} /></button></span>; };

// ---------- Lookbook
function LookTile({ l, go }) {
  const e = useStudio(), ph = useLive(() => db.makePhotos.where('ref').equals(l.id).first(), [l.id]), u = useBlobUrl(ph), ps = l.steps.map((s) => refP(e, s.ref)).filter((p) => p && p.mod === 'make' && !isTool(p)), best = [...new Set(ps)].sort((a, b) => (needsColor(b) ? 1 : 0) - (needsColor(a) ? 1 : 0)).slice(0, 4);
  return <button class="ltile" onClick={() => go('m-look', { id: l.id })}>{u ? <span class="photo"><img src={u} alt="" /></span> : <span class="photo mos">{best.map((p) => <Photo key={p.id} p={p} />)}</span>}{l.fav && <span class="heart"><Icon n="coracao" s={18} /></span>}<b>{l.name}</b><small>{l.rating ? `${l.rating} de 5, ` : ''}{OCCASIONS[l.occasion]}</small></button>;
}
export function Lookbook({ back, go }) {
  const { looks } = useStudio(), [oc, setOc] = useState(''), [st, setSt] = useState(''), has = (k, v) => looks.some((l) => l[k] === v), list = looks.filter((l) => (!oc || (oc === 'fav' ? l.fav : oc === 'feito' ? l.done?.length : l.occasion === oc)) && (!st || l.style === st));
  return <Page title="Meu lookbook" onBack={back} right={<button class="ib" aria-label="Novo look" onClick={() => go('m-novolook')}><Icon n="plus" /></button>}>
    {!looks.length ? <><p class="empty">Salve um look do estúdio ou registre uma maquiagem que você já fez.</p><button class="btn wide" onClick={() => go('m-estudio')}>Abrir o estúdio</button><button class="btn ghost wide" onClick={() => go('m-novolook')}>Registrar um look meu</button></>
      : <><Chips label="Ocasião" value={oc} set={setOc} items={[['', 'Todos'], ['fav', 'Favoritos'], ['feito', 'Já fiz'], ...Object.entries(OCCASIONS).filter(([k]) => has('occasion', k))]} /><Chips label="Estilo" value={st} set={setSt} items={[['', 'Todos os estilos'], ...Object.entries(STYLES).filter(([k]) => has('style', k))]} /><div class="grid">{list.map((l) => <LookTile key={l.id} l={l} go={go} />)}</div>{!list.length && <p class="empty">Nenhum look com esse filtro.</p>}</>}</Page>;
}
export function LookEdit({ id, back, go }) {
  const e = useStudio(), cur = id && e.looks.find((l) => l.id === id), [f, set] = useState(() => cur ? { name: cur.name, desc: cur.desc, occasion: cur.occasion, style: cur.style, notes: cur.notes, ids: cur.steps.map((s) => s.ref.id) } : { name: '', desc: '', occasion: 'dia', style: 'natural', notes: '', ids: [] }), [blob, setBlob] = useState(null), [url, setUrl] = useState(null), [sheet, setSheet] = useState(false);
  useEffect(() => { if (!blob) return; const u = URL.createObjectURL(blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [blob]);
  const up = (k) => (x) => set({ ...f, [k]: x.target.value }), pool = e.products.filter((p) => p.status !== 'finalizado' && !isTool(p)), order = Object.keys(MCATS);
  const save = async (x) => {
    x.preventDefault(); if (!f.name.trim()) return toast('Dê um nome ao look');
    const { ids, ...r } = f, keep = (cur?.steps || []).filter((s) => ids.includes(s.ref.id)), seen = new Set(keep.map((s) => s.ref.id)), add = ids.filter((i) => !seen.has(i)).map((i) => e.byId[i]).filter(Boolean).sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category)).map((p) => ({ slot: p.category, title: ONE[p.category].replace(/^./, (c) => c.toUpperCase()), ref: { id: p.id, name: p.name, brand: p.brand, mod: 'make' }, how: howOf(p), technique: '', tool: '', toolRef: null, note: '' }));
    const steps = [...keep, ...add], pal = [...new Map(steps.map((s) => e.byId[s.ref.id]).filter((p) => p && ['batom', 'gloss', 'blush', 'paleta', 'sombra', 'contorno', 'lapis_labial'].includes(p.category)).flatMap((p) => tonesOf(p).map((t) => [t, { tone: t, name: toneName(t), hex: hexOf(t), from: p.name }]))).values()].slice(0, 9);
    const nid = await saveLook({ ...(cur || { missing: [], colors: [], finish: [], fix: [], own: true, done: [] }), ...r, name: f.name.trim(), steps, palette: cur && !add.length && keep.length === cur.steps.length ? cur.palette : pal });
    if (blob) await savePhoto(blob, 'look', nid, {}, 'make'); toast('Look salvo'); back(); if (!id) go('m-look', { id: nid });
  };
  return <Page title={id ? 'Editar look' : 'Registrar look'} onBack={() => back()}><form class="form" onSubmit={save}>
    {!id && <label class="ph-edit"><span class="photo big">{url ? <img src={url} alt="" /> : <Icon n="camera" s={30} />}</span><span class="link">{url ? 'Trocar foto' : 'Foto do look ou da referência'}</span><input id="le-ph" type="file" accept="image/*" hidden onChange={async (x) => { const y = x.target.files[0]; if (y) try { setBlob(await shrink(y, 1200)); } catch { toast('Não consegui ler essa foto'); } }} /></label>}
    <Field label="Nome do look"><input id="le-n" value={f.name} onInput={up('name')} required /></Field><div class="two"><Field label="Ocasião"><select id="le-o" value={f.occasion} onChange={up('occasion')}>{Object.entries(OCCASIONS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field><Field label="Estilo"><select id="le-s" value={f.style} onChange={up('style')}>{Object.entries(STYLES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field></div>
    <Field label="Descrição"><textarea id="le-d" rows="2" value={f.desc} onInput={up('desc')} /></Field>
    <h3>Produtos usados</h3>{f.ids.length > 0 && <div class="scroller">{f.ids.map((i) => e.byId[i] || e.skinById[i]).filter(Boolean).map((p) => <span class="mini sm" key={p.id}><Photo p={p} /><b>{p.name}</b></span>)}</div>}<button type="button" class="btn ghost wide" onClick={() => setSheet(true)}>{f.ids.length ? 'Alterar produtos' : 'Escolher produtos'}</button>
    <Field label="Observações"><textarea id="le-no" rows="2" value={f.notes} onInput={up('notes')} /></Field><button class="btn wide">Salvar look</button></form>
    {sheet && <PickSheet title="Produtos do look" pool={pool} value={f.ids} set={(ids) => set({ ...f, ids })} close={() => setSheet(false)} />}</Page>;
}
function PickSheet({ title, pool, value, set, close }) {
  const [q, setQ] = useState(''), w = norm(q), l = pool.filter((p) => norm(`${p.name} ${p.brand} ${ONE[p.category]}`).includes(w)).sort((a, b) => Object.keys(MCATS).indexOf(a.category) - Object.keys(MCATS).indexOf(b.category));
  return <Sheet title={title} onClose={close} foot={<button class="btn" onClick={close}>Pronto, {value.length} {value.length === 1 ? 'item' : 'itens'}</button>}><label class="search in-s"><Icon n="search" s={20} /><input id="ps-q" type="search" value={q} onInput={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar produto" /></label><div class="opts">{l.map((p) => { const on = value.includes(p.id); return <button type="button" key={p.id} aria-pressed={on} onClick={() => set(on ? value.filter((x) => x !== p.id) : [...value, p.id])}><Photo p={p} cls="xs" /><span class="grow"><b>{p.name}</b><br /><small>{MCATS[p.category]}{p.color ? `, ${lc(p.color)}` : ''}</small></span>{on && <Icon n="check" s={20} />}</button>; })}</div></Sheet>;
}

// ---------- Aulas
export function Learn({ back, go }) {
  const { lessons } = useStudio(), [m, setM] = useState(LESSONS[0].id), cur = LESSONS.find((x) => x.id === m), n = ALL_LESSONS.filter((l) => lessons.includes(l.id)).length;
  return <Page title="Aprenda a se maquiar" onBack={back}><div class="learn"><b>{n ? `${n} de ${ALL_LESSONS.length} aulas vistas` : `${ALL_LESSONS.length} aulas curtas, com os seus produtos`}</b><div class="bar-p"><i style={{ width: `${n / ALL_LESSONS.length * 100}%` }} /></div></div>
    <Chips label="Módulo" value={m} set={setM} items={LESSONS.map((x) => [x.id, x.title])} /><h2>{cur.title}</h2><ul class="rows" key={m}>{cur.lessons.map((l, i) => <li key={l.id}><button onClick={() => go('m-aula', { id: l.id })}><span class="ri num">{lessons.includes(l.id) ? <Icon n="check" s={20} /> : i + 1}</span><span><b>{l.title}</b><small>{l.min} min</small></span><Icon n="next" s={18} /></button></li>)}</ul></Page>;
}
export function Lesson({ id, back, go }) {
  const e = useStudio(), r = lessonById(id), l = r?.l, seen = e.lessons.includes(id), mine = l ? productsFor(l, e.products) : [], i = ALL_LESSONS.findIndex((x) => x.id === id), next = ALL_LESSONS[i + 1], brushes = l ? [].concat(l.brush || []) : [], tools = e.products.filter((p) => p.status === 'em_uso' && brushesOf(p).some((b) => brushes.includes(b)));
  const skin = l?.skin ? e.skin.filter((p) => p.status === 'em_uso' && [].concat(l.skin).includes(p.category)).slice(0, 6) : [];
  if (!l) return <Page title="Aula" onBack={back}><p class="empty">Aula não encontrada.</p></Page>;
  return <Page title={r.m.title} onBack={back}><h2 class="big-h">{l.title}</h2><p class="sub">{l.why}</p>
    <ol class="nums">{l.steps.map((s) => <li key={s}>{s}</li>)}</ol><div class="note"><b>Erro comum</b><p>{l.err}</p></div>
    {brushes.length > 0 && <><h3>Ferramenta certa</h3><BrushArt list={brushes} />{tools.length > 0 ? <div class="scroller">{tools.map((p) => <Mini key={p.id} p={p} go={go} sm />)}</div> : <p class="sub">Nenhum dos seus está marcado com esse formato. Dedos limpos ou a esponja resolvem.</p>}</>}
    {(mine.length > 0 || skin.length > 0) && <><h3>Pratique com os seus</h3><Rows go={go} list={mine.map((p) => ({ p, text: howOf(p) }))} />{skin.length > 0 && <div class="scroller">{skin.map((p) => <button class="mini sm" key={p.id} onClick={() => go('produto', { id: p.id })}><Photo p={p} /><b>{p.name}</b></button>)}</div>}</>}
    <button class={`btn wide ${seen ? 'ghost' : ''}`} onClick={async () => { await setKV('makeLessons', seen ? e.lessons.filter((x) => x !== id) : [...e.lessons, id]); if (!seen) toast('Aula concluída'); }}>{seen ? 'Marcar como não vista' : 'Concluir aula'}</button>{next && <button class="link" onClick={() => { back(); go('m-aula', { id: next.id }); }}>Próxima: {next.title}</button>}</Page>;
}

// ---------- Combinação
export function Combine({ back, go }) {
  const e = useStudio(), live = e.products.filter((p) => usable(p, e.today) && needsColor(p)), start = live.find((p) => p.category === 'batom' && tonesOf(p).length) || live[0], [mode, setMode] = useState('produto'), [a, setA] = useState(start?.id), [eff, setEff] = useState('rosada'), A = e.byId[a];
  const groups = A ? [['blush', 'Blushes'], ['batom', 'Batons'], ['gloss', 'Glosses'], ['lapis_labial', 'Lápis labiais'], ['paleta', 'Paletas'], ['sombra', 'Sombras'], ['contorno', 'Contorno e bronzer']].filter(([c]) => c !== A.category).map(([c, t]) => [t, rankFor(A, live.filter((p) => usesOf(p).includes(c)))]).filter(([, l]) => l.length) : [], same = A ? alike(A, live) : [], el = forEffect(eff, live);
  if (!live.length) return <Page title="Combinar" onBack={back}><p class="empty">Cadastre produtos com cor para comparar.</p></Page>;
  return <Page title="Combinar" onBack={back}><Seg label="Modo" value={mode} set={setMode} items={[['produto', 'Por produto'], ['efeito', 'Por efeito']]} />
    {mode === 'produto' ? <><div class="cmb"><Photo p={A} /><label class="field"><span>O que combina com</span><select id="cb-a" value={a} onChange={(x) => setA(x.target.value)}>{Object.entries(MCATS).filter(([k]) => live.some((p) => p.category === k)).map(([k, t]) => <optgroup key={k} label={t}>{live.filter((p) => p.category === k).map((p) => <option key={p.id} value={p.id}>{p.name}, {p.brand}</option>)}</optgroup>)}</select></label></div>
      {A && !tonesOf(A).length ? <div class="note"><b>Falta a cor</b><p>Informe a família da cor de {A.name} para eu comparar.</p><button class="link" onClick={() => go('m-editar', { id: a })}>Informar cor</button></div> : groups.map(([t, l]) => <section key={t}><h3>{t}</h3><ul class="rows">{l.slice(0, 4).map(({ p, m }) => <li key={p.id}><button onClick={() => go('m-produto', { id: p.id })}><Photo p={p} cls="sm" /><span><b>{p.name}</b><small>{m.why}</small></span><em class={`fit ${m.score >= 4 ? 'top' : m.score < 2 ? 'low' : ''}`}>{m.score >= 4 ? 'Ótimo' : m.score >= 2 ? 'Bom' : 'Com cuidado'}</em></button></li>)}</ul></section>)}
      {same.length > 0 && <><h3>Acabamento parecido</h3><div class="scroller">{same.map((p) => <Mini key={p.id} p={p} go={go} sm />)}</div></>}<button class="btn wide" onClick={() => go('m-estudio', { anchor: a })}>Montar look com ele</button></>
      : <><Chips label="Efeito" value={eff} set={setEff} items={Object.entries(EFFECTS).map(([k, [t]]) => [k, t])} /><p class="sub">{EFFECTS[eff][3]}</p><Rows go={go} list={el.map((x) => ({ p: x.p, text: x.why.replace(/^./, (c) => c.toUpperCase()) }))} />{!el.length && <p class="empty">Nenhum produto com essas características na ficha.</p>}<button class="btn wide" onClick={() => go('m-estudio', { init: { style: { rosada: 'romantica', softglam: 'softglam', natural: 'natural', iluminada: 'clean' }[eff] } })}>Montar look com esse efeito</button></>}</Page>;
}

// ---------- Pincéis
const ZONES = { base: [[60, 68, 38, 50]], corretivo: [[42, 72, 9, 5], [78, 72, 9, 5]], po: [[60, 34, 22, 9], [60, 74, 6, 16], [60, 112, 11, 7]], blush: [[34, 82, 10, 7], [86, 82, 10, 7]], contorno: [[25, 92, 5, 15], [95, 92, 5, 15], [27, 44, 5, 9], [93, 44, 5, 9]], iluminador: [[33, 72, 8, 3.500], [87, 72, 8, 3.500], [60, 95, 4, 2]], depositar: [[42, 58, 8, 3.500], [78, 58, 8, 3.500]], esfumar: [[42, 54, 10, 3], [78, 54, 10, 3]], delineado: [[42, 61, 9, 1.500], [78, 61, 9, 1.500]], sobrancelha: [[42, 47, 11, 2.500], [78, 47, 11, 2.500]], labios: [[60, 101, 11, 5]], esponja: [[60, 68, 38, 50]], puff: [[60, 34, 22, 9], [42, 73, 9, 5], [78, 73, 9, 5], [60, 112, 11, 7]] };
const BrushIcon = ({ k, h = 62 }) => <svg viewBox="0 0 48 96" height={h} aria-hidden="true"><path d={HEADS[k]} fill="var(--blush)" stroke="var(--guava)" stroke-width="1.500" stroke-linejoin="round" />{!['esponja', 'puff'].includes(k) && <><path d="M19 34h10l1 14H18z" fill="#D9B98C" /><path d="M20 48h8l-1.500 42q-2.500 4-5 0z" fill="var(--ink)" /></>}</svg>;
const Face = ({ k }) => <svg viewBox="0 0 120 136" class="face" role="img" aria-label={`Região: ${brushInfo(k)[3]}`}><path d="M60 10c30 0 42 22 41 52-1 36-22 64-41 64S20 98 19 62C18 32 30 10 60 10" fill="#FBE3D6" stroke="#D8B4A4" />{ZONES[k].map(([x, y, a, b], i) => <ellipse key={i} cx={x} cy={y} rx={a} ry={b} fill="var(--guava)" opacity=".5" />)}<path d="M31 47q11-6 22-1M67 46q11-5 22 1M33 61q9-7 18 0M69 61q9-7 18 0M60 62l-4 21q4 3 8 1M49 101q6-5 11-2 5-3 11 2-11 9-22 0M49 101h22" fill="none" stroke="#7A4B4B" stroke-width="1.300" stroke-linecap="round" stroke-linejoin="round" /></svg>;
const BrushArt = ({ list }) => <div class="b-art">{list.slice(0, 4).map((k) => <div key={k}><BrushIcon k={k} h={78} /><b>{brushInfo(k)[0]}</b><small>{brushInfo(k)[1]}</small></div>)}</div>;
const ORDER = [['Base', 'base', 'esponja'], ['Corretivo', 'corretivo', 'esponja'], ['Pó', 'po', 'puff'], ['Contorno e bronzer', 'contorno'], ['Blush', 'blush'], ['Iluminador', 'iluminador'], ['Sobrancelhas', 'sobrancelha'], ['Sombra na pálpebra', 'depositar'], ['Esfumado', 'esfumar'], ['Delineado', 'delineado'], ['Lábios', 'labios']];
export function BrushMap({ back, go }) {
  const e = useStudio(), [k, setK] = useState('base'), [tab, setTab] = useState('guia'), tools = e.products.filter((p) => ['pincel', 'esponja'].includes(p.category) && p.status === 'em_uso'), of = (b) => tools.filter((p) => brushesOf(p).includes(b)), i = brushInfo(k), unsure = tools.filter((p) => p.category === 'pincel' && missingMake(p).includes('formatos'));
  const wash = async (l) => { await db.transaction('rw', db.makeProducts, db.makeEvents, async () => { for (const p of l) { await db.makeProducts.update(p.id, { washedAt: e.today }); await db.makeEvents.add({ date: e.today, productId: p.id, type: 'lavado', text: 'Lavado' }); } }); toast(l.length === 1 ? 'Lavagem registrada' : 'Lavagens registradas'); };
  return <Page title="Mapa de pincéis" onBack={back}><Seg label="Ver" value={tab} set={setTab} items={[['guia', 'Qual usar'], ['meus', 'Meus'], ['lavar', 'Lavar']]} />
    {tab === 'guia' && <><div class="b-row" role="group" aria-label="Formato">{[...Object.keys(BRUSHES), 'esponja', 'puff'].map((b) => <button key={b} aria-pressed={k === b} onClick={() => setK(b)}><BrushIcon k={b} /><small>{brushInfo(b)[0]}</small>{of(b).length > 0 && <em aria-label="Você tem" />}</button>)}</div>
      <div class="b-det"><Face k={k} /><div><h2>{i[0]}</h2><p>{i[2]}.</p><small>{i[1]}</small></div></div><dl class="card dl"><div><dt>Região</dt><dd>{i[3]}</dd></div><div><dt>Como usar</dt><dd>{i[4]}</dd></div><div><dt>Lavar</dt><dd>A cada {i[5]} dias</dd></div></dl>
      {of(k).length > 0 ? <><h3>Os seus</h3><div class="scroller">{of(k).map((p) => <Mini key={p.id} p={p} go={go} sm />)}</div></> : <p class="sub">Você não tem esse formato marcado. {k === 'labios' ? 'O aplicador do batom resolve.' : ['base', 'corretivo', 'blush', 'iluminador'].includes(k) ? 'A esponja ou os dedos resolvem.' : 'Dedos limpos resolvem para um efeito mais suave.'}</p>}
      <h2>Na ordem da maquiagem</h2><ol class="b-ord">{ORDER.map(([t, ...bs]) => { const mine = bs.flatMap(of); return <li key={t}><button onClick={() => { setK(bs[0]); document.querySelector('.page:last-of-type')?.scrollTo({ top: 0, behavior: 'smooth' }); }}><BrushIcon k={bs[0]} h={44} /><span><b>{t}</b><small>{mine.length ? listPt(mine.slice(0, 2).map((p) => p.name)) : brushInfo(bs[0])[1]}</small></span></button></li>; })}</ol></>}
    {tab === 'meus' && <>{unsure.length > 0 && <div class="note"><b>Preciso de você aqui</b><p>Não sei os formatos de {listPt(unsure.map((p) => p.name))}. Toque em cada um e marque: assim eles entram no passo a passo.</p></div>}<div class="grid gap">{tools.map((p) => <button class="pcard" key={p.id} onClick={() => go('m-produto', { id: p.id })}><Photo p={p} /><small>{p.brand}</small><b>{p.name}</b><em>{listPt(brushesOf(p).map((b) => brushInfo(b)[0])) || 'Informar formato'}</em></button>)}</div>{!tools.length && <p class="empty">Nenhum pincel cadastrado ainda.</p>}<button class="btn ghost wide" onClick={() => go('m-editar', { draft: { category: 'pincel' } })}>Adicionar pincel</button></>}
    {tab === 'lavar' && <><p class="sub">Água morna e sabonete neutro. Enxágue com a ponta para baixo, esprema na toalha e seque deitado.</p><ul class="rows">{[...tools].sort((a, b) => (washStatus(a, e.today).days ?? -999) - (washStatus(b, e.today).days ?? -999)).map((p) => { const w = washStatus(p, e.today); return <li key={p.id}><div class="r-in"><Photo p={p} cls="sm" /><span><b>{p.name}</b><small>{w.never ? `Sem registro. A cada ${w.every} dias` : w.late ? `Passou da hora. Última em ${fmt(p.washedAt)}` : `Próxima em ${fmt(w.next)}`}</small></span><button class="btn sm ghost" disabled={p.washedAt === e.today} aria-label={`Lavei ${p.name}`} onClick={() => wash([p])}>{p.washedAt === e.today ? 'Feito' : 'Lavei'}</button></div></li>; })}</ul>{tools.length > 0 && <button class="btn wide" onClick={() => wash(tools.filter((p) => p.washedAt !== e.today))}>Lavei tudo hoje</button>}</>}</Page>;
}

// ---------- Nécessaire
export function Kits({ back, go, kind = 'faculdade' }) {
  const e = useStudio(), [k, setK] = useState(kind), [sheet, setSheet] = useState(false), kit = e.kits[k] || { id: k, items: [], packed: [] }, put = (o) => db.makeKits.put({ ...kit, ...o }), items = kit.items.map((i) => e.byId[i]).filter(Boolean), sug = useMemo(() => suggestKit(k, e), [k, e.products, e.prefs]), pack = items.filter((p) => kit.packed.includes(p.id)).length;
  const apply = async () => { if (items.length && !(await ask({ title: 'Trocar pela sugestão?', text: 'Os itens que estão nessa nécessaire serão substituídos.', ok: 'Trocar' }))) return; await put({ items: sug.items.map((x) => x.id), packed: [] }); };
  return <Page title="Minha nécessaire" onBack={back}><Chips label="Nécessaire" value={k} set={setK} items={Object.entries(KITS).map(([id, [t]]) => [id, t])} />
    {items.length > 0 ? <><div class="bagh"><Icon n="bolsa" s={40} /><span><b>{pack === items.length ? 'Tudo na bolsa' : `${pack} de ${items.length} na bolsa`}</b><div class="bar-p"><i style={{ width: `${pack / items.length * 100}%` }} /></div></span></div>
      <ul class="rows bagl">{items.map((p) => { const on = kit.packed.includes(p.id); return <li key={p.id}><div class={`r-in ${on ? 'on' : ''}`}><Photo p={p} cls="sm" /><span><b>{p.name}</b><small>{p.status !== 'em_uso' ? STATUS[p.status] : sug.items.find((x) => x.id === p.id)?.why || MCATS[p.category]}</small></span><button class="tick" role="checkbox" aria-checked={on} aria-label={`Na bolsa: ${p.name}`} onClick={() => put({ packed: on ? kit.packed.filter((x) => x !== p.id) : [...kit.packed, p.id] })}><Icon n="check" /></button></div></li>; })}</ul>
      <div class="two gap"><button class="btn ghost" onClick={() => setSheet(true)}>Editar itens</button><button class="btn ghost" disabled={!pack} onClick={() => put({ packed: [] })}>Desmarcar</button></div><button class="link" onClick={apply}>Usar a sugestão</button></>
      : <><h2>Sugestão compacta</h2><p class="sub">{sug.items.length} {sug.items.length === 1 ? 'item' : 'itens'}, começando pelos que servem para mais de uma coisa.</p><ul class="rows">{sug.items.map(({ id, why }) => { const p = e.byId[id]; return <li key={id}><button onClick={() => go('m-produto', { id })}><Photo p={p} cls="sm" /><span><b>{p.name}</b><small>{why}</small></span><Icon n="next" s={18} /></button></li>; })}</ul><button class="btn wide" onClick={apply}>Usar esta sugestão</button><button class="btn ghost wide" onClick={() => setSheet(true)}>Montar do meu jeito</button></>}
    {sug.lacks.length > 0 && <p class="sub">Não achei {listPt(sug.lacks)} na sua coleção. Dá para ir sem.</p>}
    {sheet && <PickSheet title={`Nécessaire: ${KITS[k][0].toLowerCase()}`} pool={e.products.filter((p) => p.status === 'em_uso')} value={kit.items} set={(ids) => put({ items: ids, packed: kit.packed.filter((x) => ids.includes(x)) })} close={() => setSheet(false)} />}</Page>;
}
export function MakePrefs({ back }) {
  const { profile: p } = useMod('make'), [notes, setN] = useState(p.notes || ''), up = (o) => setKV('makeProfile', { ...p, notes, ...o }), st = p.styles || [];
  return <Page title="Meu estilo" onBack={back}><p class="sub">O estúdio e a assistente dão preferência ao que você marcar aqui.</p><h2>Estilos de que gosto</h2><div class="days wrap">{Object.entries(STYLES).map(([k, t]) => <button key={k} aria-pressed={st.includes(k)} onClick={() => up({ styles: st.includes(k) ? st.filter((x) => x !== k) : [...st, k] })}>{t}</button>)}</div>
    <h2>Acabamento preferido</h2><div class="days wrap">{Object.entries(FINISHES).map(([k, t]) => <button key={k} aria-pressed={p.finish === k} onClick={() => up({ finish: p.finish === k ? null : k })}>{t}</button>)}</div>
    <Field label="Sobre mim"><textarea id="mp-n" rows="4" value={notes} onInput={(e) => { setN(e.target.value); up({ notes: e.target.value }); }} /></Field></Page>;
}
