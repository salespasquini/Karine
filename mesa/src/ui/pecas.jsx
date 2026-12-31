import { useEffect, useRef, useState } from 'preact/hooks';
import { estado, fecharRecado, useCasa } from '../casa.js';
import { reais } from '../nucleo/unidades.js';
const D = {
  foto: 'M4 8h3.500l1.500-2.500h6L16.500 8H20v11H4zM12 16.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400z', lapis: 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3', lixo: 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13M10.500 11v5.500M13.500 11v5.500',
  casa: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z', estoque: 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM5 10h14M8.5 6v1.5M8.5 13v3', receitas: 'M5 5a2 2 0 0 1 2-2h12v15H7a2 2 0 0 0-2 2zM5 20a2 2 0 0 0 2 1h12v-3M9 7.5h6',
  lista: 'M5 8h14l-1.2 11a1.5 1.5 0 0 1-1.5 1.3H7.7A1.5 1.5 0 0 1 6.2 19zM9 8V6.500a3 3 0 0 1 6 0V8', mais: 'M12 5v14M5 12h14', menos: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18', volta: 'M15 5l-7 7 7 7', sobe: 'M6 15l6-6 6 6', desce: 'M6 9l6 6 6-6', ok: 'M5 12.500l4.5 4.500L19 7.5', gente: 'M12 11.500a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.400zM4.5 20c.7-3.6 3.7-5.5 7.5-5.500s6.8 1.9 7.5 5.5',
  busca: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.500L20 20', amor: 'M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.3 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z', estrela: 'M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.700L7 19l1.1-5.500L4 9.7 9.6 9z', nao: 'M12 20.500a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM6 6l12 12', data: 'M5 6h14v14H5zM5 10.500h14M9 3.500V7M15 3.500V7', prato: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 16.500a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z', giro: 'M19 12a7 7 0 1 1-2.2-5.100M19 4v4h-4',
};
export const Icone = ({ n, t = 22 }) => <svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={D[n]} /></svg>;
export const Pata = ({ t = 13 }) => <svg width={t} height={t} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><ellipse cx="3" cy="9.5" rx="2" ry="2.7" /><ellipse cx="7.3" cy="4.6" rx="2.1" ry="3" /><ellipse cx="12.7" cy="4.6" rx="2.1" ry="3" /><ellipse cx="17" cy="9.5" rx="2" ry="2.7" /><path d="M10 9.500c3 0 5.5 3 5.5 5.7 0 2-1.5 2.8-3 2.8-1 0-1.6-.4-2.5-.4s-1.5.4-2.5.4c-1.5 0-3-.8-3-2.8 0-2.7 2.5-5.7 5.5-5.700z" /></svg>;
export const Serra = () => <svg class="serra" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 62L46 26l34 26L134 0l46 44 40-26 48 40L314 10l46 38 40-20v72H0z" fill="#3d5b49" /><path d="M0 84l60-26 54 22 53-34 60 30 60-28 60 34 53-14v32H0z" fill="#25382d" /></svg>;

// O gesto de voltar fecha a folha ou a página aberta, em vez de sair do app. Se `fechar` devolve false, a página fica.
const pilha = []; let ignorar = 0;
if (typeof window !== 'undefined') addEventListener('popstate', () => { if (ignorar) ignorar--; else { const f = pilha.pop(); if (f?.() === false) { pilha.push(f); history.pushState(null, ''); } } });
export function useVoltar(fechar) {
  const f = useRef(fechar); f.current = fechar;
  useEffect(() => { const meu = () => f.current(); pilha.push(meu); history.pushState(null, ''); return () => { const i = pilha.indexOf(meu); if (i >= 0) { pilha.splice(i, 1); ignorar++; history.back(); } }; }, []);
}
function useFoco() { const r = useRef(); useEffect(() => { const antes = document.activeElement; r.current?.focus({ preventScroll: true }); document.body.style.overflow = 'hidden'; return () => { antes?.focus?.({ preventScroll: true }); if (pilha.length <= 1) document.body.style.overflow = ''; }; }, []); return r; }
const teclas = (fechar) => (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); fechar(); } };
export function Folha({ titulo, fechar, children }) { useVoltar(fechar); const r = useFoco(); return <div class="veu" onClick={(ev) => ev.target === ev.currentTarget && fechar()} onKeyDown={teclas(fechar)}><section class="folha" role="dialog" aria-modal="true" aria-label={titulo} tabIndex={-1} ref={r} style="outline:none"><header><h2>{titulo}</h2><button class="redondo" aria-label="Fechar" onClick={fechar}><Icone n="x" t={20} /></button></header>{children}</section></div>; }
export function Certeza({ titulo, sim, nao = 'Cancelar', f, fechar, children }) { const [oc, setOc] = useState(false); return <Folha titulo={titulo} fechar={fechar}><div class="pilha">{children}<button class="btn larga" onClick={fechar}>{nao}</button><button class="btn perigo larga" disabled={oc} onClick={async () => { setOc(true); await f(); setOc(false); }}>{oc ? 'Um instante…' : sim}</button></div></Folha>; }
export function Pagina({ nome, fechar, children }) { useVoltar(fechar); const r = useFoco(); return <div class="pagina" role="dialog" aria-modal="true" aria-label={nome} tabIndex={-1} ref={r} style="outline:none" onKeyDown={teclas(fechar)}><div class="tela"><button class="redondo voltar" aria-label="Voltar" onClick={fechar}><Icone n="volta" /></button>{children}</div></div>; }
// O escolhido aparece inteiro, mesmo no fim da fileira.
export function Chip({ on, f, children }) { const r = useRef(); useEffect(() => { const b = r.current, l = b?.parentElement; if (on && l?.classList.contains('chips')) l.scrollLeft = b.offsetLeft - l.offsetLeft - (l.clientWidth - b.offsetWidth) / 2; }, [on]); return <button ref={r} class="chip" aria-pressed={!!on} onClick={f}>{children}</button>; }
export const Vazio = ({ icone = 'prato', titulo, children }) => <div class="vazio"><Icone n={icone} t={38} /><h3>{titulo}</h3>{children}</div>;
export const Sec = ({ titulo, acao, children }) => <section class="sec"><div class="linha entre"><h2>{titulo}</h2>{acao}</div>{children}</section>;
export function Recado() { const { recado: r } = useCasa(); return <div role="status" aria-live="polite">{r && <div class={`recado ${r.tom}`} key={r.id}><span>{r.texto}</span>{r.acoes.map((a) => <button class={a.forte ? 'forte' : ''} onClick={() => { fecharRecado(); a.f(); }}>{a.texto}</button>)}{!r.acoes.length && <button aria-label="Fechar aviso" onClick={fecharRecado}><Icone n="x" t={18} /></button>}</div>}</div>; }

export function Foto({ r }) { const f = estado().livro?.fotos?.[r.foto ?? r.id]; return f ? <img class="foto" src={f.startsWith('data:') ? f : `data:image/webp;base64,${f}`} alt="" loading="lazy" /> : <div class="foto gen"><Icone n="prato" t={44} /></div>; }
export function Receita({ a, abrir, min }) {
  const { r } = a; return <button class={`rec ${min ? 'min' : ''}`} onClick={() => abrir(r.id)}><Foto r={r} /><div class="txt"><h3>{r.t}</h3>{!min && r.s && <p class="ital suave">{r.s}</p>}
    <div class="meta"><span>{r.min} min</span>{a.completar ? <span>Falta <b>{reais(a.completar)}</b></span> : a.faltam.length === 0 && !a.motivos?.some((m) => /^Dá com/.test(m)) && <span><b>{a.trocas?.length ? `Com ${a.trocas.length} ${a.trocas.length === 1 ? 'troca' : 'trocas'}` : 'Nada a comprar'}</b></span>}{!min && <span>Custo {reais(a.total)}</span>}</div>
    {a.motivos?.length > 0 && <div class="selos">{(min ? a.motivos.slice(0, 1) : a.motivos).map((m) => <span class={`selo ${/^(?:Usa|Dá com)/.test(m) ? 'ouro' : ''}`}>{m}</span>)}</div>}</div></button>;
}
