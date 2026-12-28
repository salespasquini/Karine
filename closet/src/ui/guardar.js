// Entrega um arquivo: folha de compartilhar no celular (Arquivos, Drive…), download no computador. Devolve se foi entregue.
import { aviso } from './kit.jsx';
export async function guardarArquivo(f) {
  if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer: coarse)').matches) try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name !== 'AbortError') aviso('Não consegui abrir o compartilhamento.'); return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
