const PAGINA = 1000;
/** O Supabase devolve no máximo mil linhas por vez; aqui vêm todas. */
export async function lerTudo<T>(pagina: (de: number, ate: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const tudo: T[] = [];
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await pagina(de, de + PAGINA - 1);
    if (error) throw error;
    const linhas = data as T[];
    tudo.push(...linhas);
    if (linhas.length < PAGINA) return tudo;
  }
}
export async function ler<T>(q: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await q;
  if (error) throw error;
  return data as T;
}
