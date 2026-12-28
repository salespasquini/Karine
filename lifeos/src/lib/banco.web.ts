import { bancoValido, type Banco } from '@/domain/banco';

const NOME = 'lifeos.banco';
const conferir = (x: unknown): Banco | null => { const b = x as Banco | null; return b && typeof b.url === 'string' && typeof b.chave === 'string' && bancoValido(b) === null ? { url: b.url, chave: b.chave } : null; };
export function lerBanco(): Banco | null {
  try { return conferir(JSON.parse(localStorage.getItem(NOME) ?? 'null')); } catch { return null; }
}
export function guardarBanco(b: Banco): void { localStorage.setItem(NOME, JSON.stringify(b)); location.reload(); }
export function esquecerBanco(): void { localStorage.removeItem(NOME); location.reload(); }
/** O link do convite só preenche a tela; quem abre confere o endereço e toca em Conectar. */
export function bancoDoLink(): Banco | null {
  try { return conferir(JSON.parse(atob(new URLSearchParams(location.hash.slice(1)).get('banco') ?? ''))); } catch { return null; }
}
export const linkDoBanco = (b: Banco): string => `${location.origin}${process.env.EXPO_BASE_URL ?? ''}/#banco=${encodeURIComponent(btoa(JSON.stringify(b)))}`;
