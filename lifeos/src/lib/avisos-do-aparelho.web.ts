// No navegador não há lembrete agendado; as telas mostram a mesma lista.
export const LIMITE = 60;
export const disponivel = false;
export type Permissao = 'sim' | 'nao' | 'perguntar';
export const permissao = async (): Promise<Permissao> => 'nao';
export const pedirPermissao = permissao;
export const agendar = async () => undefined;
export const cancelarTudo = async () => undefined;
export const enderecoDePush = async (): Promise<string | null> => null;
export const aoTocar = () => () => undefined;
