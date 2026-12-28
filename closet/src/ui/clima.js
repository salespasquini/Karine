import { useEffect, useState } from 'preact/hooks';
import { prever } from '../nucleo/clima.js';
import { iso } from '../nucleo/datas.js';
// dias: undefined enquanto busca, null sem cidade. Guarda por 3 horas para abrir sem espera.
export function useClima(cidade) {
  const k = cidade && `${cidade.lat},${cidade.lon}`, guard = () => { try { const c = JSON.parse(localStorage.getItem('alinho-clima')); return c?.k === k ? c : null; } catch { return null; } }, [s, set] = useState(() => { const c = k && guard(); return { dias: c?.dias?.[iso()] ? c.dias : k ? undefined : null, erro: false }; });
  useEffect(() => { if (!k) return set({ dias: null, erro: false }); const c = guard(); if (c?.dias?.[iso()]) { set({ dias: c.dias, erro: false }); if (Date.now() - c.em < 108e5) return; } let v = true; prever(cidade).then((dias) => { localStorage.setItem('alinho-clima', JSON.stringify({ k, em: Date.now(), dias })); v && set({ dias, erro: false }); }).catch(() => v && !c && set({ dias: null, erro: true })); return () => { v = false; }; }, [k]); return s;
}
