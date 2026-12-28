export type Banco = { url: string; chave: string };
/** No aplicativo instalado o banco vem do arquivo .env usado para gerar o app. */
export const lerBanco = (): Banco | null => null;
export const guardarBanco = (_: Banco): void => undefined;
export const esquecerBanco = (): void => undefined;
export const bancoDoLink = (): Banco | null => null;
export const linkDoBanco = (_: Banco): string | null => null;
