export const SENHA_MINIMA = 10;

export function erroEmail(v: string): string | undefined {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim())) return 'Digite um e-mail válido.';
}
export function erroSenhaNova(v: string): string | undefined {
  if (v.length < SENHA_MINIMA) return `Use pelo menos ${SENHA_MINIMA} caracteres.`;
}
export function erroNome(v: string): string | undefined {
  const n = v.trim().length;
  if (n < 1) return 'Digite um nome.';
  if (n > 60) return 'Use até 60 caracteres.';
}
