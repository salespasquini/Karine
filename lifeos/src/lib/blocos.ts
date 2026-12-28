/** Guarda textos longos em um cofre com limite de tamanho por item (o Keychain recomenda até 2 KB). */
export type Cofre = {
  ler(chave: string): Promise<string | null>;
  gravar(chave: string, valor: string): Promise<void>;
  apagar(chave: string): Promise<void>;
};
const TAMANHO = 1800;

export function emBlocos(cofre: Cofre) {
  type Indice = { v: string; n: number };
  const indice = async (chave: string): Promise<Indice | null> => {
    const bruto = await cofre.ler(chave);
    try { return bruto ? (JSON.parse(bruto) as Indice) : null; } catch { return null; }
  };
  const limpar = async (chave: string, i: Indice | null) => {
    for (let k = 0; i && k < i.n; k++) await cofre.apagar(`${chave}.${i.v}.${k}`);
  };
  // Uma operação por vez: duas gravações simultâneas não se misturam.
  let fila: Promise<unknown> = Promise.resolve();
  const emFila = <T>(f: () => Promise<T>): Promise<T> => {
    const r = fila.then(f, f);
    fila = r.catch(() => undefined);
    return r;
  };
  return {
    getItem: (chave: string) => emFila(async () => {
      const i = await indice(chave);
      if (!i) return null;
      let texto = '';
      for (let k = 0; k < i.n; k++) {
        const parte = await cofre.ler(`${chave}.${i.v}.${k}`);
        if (parte === null) return null;
        texto += parte;
      }
      return decodeURIComponent(texto);
    }),
    // O índice só muda depois que todos os blocos novos existem: fechar o app no meio não corrompe a sessão.
    setItem: (chave: string, valor: string) => emFila(async () => {
      const antigo = await indice(chave);
      const texto = encodeURIComponent(valor);
      const v = antigo?.v === 'a' ? 'b' : 'a';
      const n = Math.ceil(texto.length / TAMANHO);
      for (let k = 0; k < n; k++) await cofre.gravar(`${chave}.${v}.${k}`, texto.slice(k * TAMANHO, (k + 1) * TAMANHO));
      await cofre.gravar(chave, JSON.stringify({ v, n }));
      await limpar(chave, antigo);
    }),
    removeItem: (chave: string) => emFila(async () => {
      const i = await indice(chave);
      await cofre.apagar(chave);
      await limpar(chave, i);
    }),
  };
}
