// Gera src/visao/vetores.json: o vetor de cada palavra do vocabulário, comparado com a foto no aparelho.
// Uso: npm i --no-save @huggingface/transformers && node scripts/vocabulario.mjs
import { writeFileSync } from 'node:fs';
import { AutoTokenizer, SiglipTextModel } from '@huggingface/transformers';
import * as V from '../src/nucleo/vocabulario.js';
const M = 'Marqo/marqo-fashionSigLIP', D = 768;
const tok = await AutoTokenizer.from_pretrained(M), model = await SiglipTextModel.from_pretrained(M, { dtype: 'q8' });
const grupos = { categoria: V.CATEGORIAS, tipoAcessorio: V.TIPOS_ACESSORIO, estampa: V.ESTAMPAS, tecido: V.TECIDOS, gola: V.GOLAS, manga: V.MANGAS, modelagem: V.MODELAGENS, comprimento: V.COMPRIMENTOS, estilo: V.ESTILOS, salto: [{ id: 'sim', en: ['shoes with high heels'] }, { id: 'nao', en: ['flat shoes without heels'] }],
  cena: [{ id: 'pessoa', en: ['a photo of a woman wearing an outfit', 'a person modeling clothes, face and legs visible'] }, { id: 'peca', en: ['a single garment laid flat on the floor', 'a garment on a hanger', 'a product photo of shoes or a bag', 'a garment on a white background'] }] };
const linhas = Object.entries(grupos).flatMap(([g, l]) => l.flatMap((x) => x.en.map((t) => [g, x.id, t])));
const bytes = new Int8Array(linhas.length * D);
for (let i = 0; i < linhas.length; i += 16) {
  const lote = linhas.slice(i, i + 16), r = await model(tok(lote.map((l) => l[2].toLowerCase()), { padding: 'max_length', truncation: true }));
  const e = r.pooler_output ?? r.text_embeds;
  lote.forEach((_, k) => { const v = e.data.slice(k * D, (k + 1) * D), n = Math.hypot(...v); for (let j = 0; j < D; j++) bytes[(i + k) * D + j] = Math.max(-127, Math.min(127, Math.round((v[j] / n) * 512))); });
}
writeFileSync(new URL('../src/visao/vetores.json', import.meta.url), JSON.stringify({ d: D, itens: linhas.map(([g, id]) => [g, id]), v: Buffer.from(bytes.buffer).toString('base64') }));
console.log(linhas.length, 'vetores');
