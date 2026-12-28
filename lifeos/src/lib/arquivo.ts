import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Abre a folha de compartilhamento do iOS e apaga a cópia temporária ao final. */
export async function entregarArquivo(nome: string, texto: string) {
  const arquivo = new File(Paths.cache, nome);
  try {
    arquivo.create({ overwrite: true });
    arquivo.write(texto);
    await Sharing.shareAsync(arquivo.uri, { mimeType: 'application/json', UTI: 'public.json' });
  } finally {
    if (arquivo.exists) arquivo.delete();
  }
}
