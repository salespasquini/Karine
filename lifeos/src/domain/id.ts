/** Identificador criado no aparelho (UUID v4). Só evita repetição; quem protege o registro é a RLS, não o segredo do id. */
export function novoId(): string {
  const nativo = (globalThis as { crypto?: { randomUUID?(): string } }).crypto?.randomUUID?.();
  return nativo ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const n = Math.floor(Math.random() * 16);
    return (c === 'x' ? n : (n & 3) | 8).toString(16);
  });
}
