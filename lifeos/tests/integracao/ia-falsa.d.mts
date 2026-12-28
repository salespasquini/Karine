export type Passo = { texto: string } | { chamar: [string, unknown][] } | { status: number; code?: string };
export type Pedido = { model: string; store: boolean; instructions: string; input: { type?: string; role?: string; content?: string; [k: string]: unknown }[]; tools: { name: string; strict: boolean; parameters: { required: string[]; additionalProperties: boolean; properties: Record<string, unknown> } }[]; safety_identifier: string; autorizacao: string };
export const PORTA_IA: number;
export function abrirIA(): Promise<{ pedidos: Pedido[]; roteiro(...p: (Passo | ((p: Pedido) => Passo))[]): void; saidas(): Record<string, any>[]; fechar(): Promise<void> }>;
