export type ItemFalso = { id: string; etag?: string; status?: string; summary?: string; description?: string; location?: string; start?: { date?: string; dateTime?: string; timeZone?: string }; end?: { date?: string; dateTime?: string; timeZone?: string }; recurrence?: string[]; attendees?: { self?: boolean; responseStatus?: string }[]; reminders?: unknown };
export type GoogleFalso = {
  eventos: Map<string, ItemFalso>; pedidos: { metodo: string; caminho: string; corpo: string; busca: string }[]; valido: boolean; soLeitura: Set<string>; negadas: Set<string>; falhar: number;
  por(e: ItemFalso, agenda?: string): ItemFalso; aceitar(url: string): { code: string; state: string }; limpar(): void; escritas(): { metodo: string; caminho: string; corpo: string }[]; fechar(): Promise<void>;
};
export function abrirGoogle(): Promise<GoogleFalso>;
export function abrirPush(): Promise<{ web: { caminho: string; corpo: Buffer; cabecalhos: Record<string, string> }[]; vencidos: Set<string>; recebidos: { to: string; title: string; body: string; data: { tabela: string; id: string } }[]; fechar(): Promise<void> }>;
