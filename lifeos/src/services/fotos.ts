import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import { salvarPerfil } from './conta';

const bucket = () => supabase.storage.from('avatars');
const VALIDADE = 3600;
const links = new Map<string, { url: string; ate: number }>();

async function link(caminho: string): Promise<string> {
  const guardado = links.get(caminho);
  if (guardado && guardado.ate > Date.now()) return guardado.url;
  const { data, error } = await bucket().createSignedUrl(caminho, VALIDADE);
  if (error) throw error;
  links.set(caminho, { url: data.signedUrl, ate: Date.now() + (VALIDADE - 300) * 1000 });
  return data.signedUrl;
}

/** Endereço temporário da foto. Sem foto ou sem rede devolve null, e o avatar mostra as iniciais. */
export function useFoto(caminho: string | null): string | null {
  const [foto, setFoto] = useState<{ caminho: string; url: string } | null>(null);
  useEffect(() => {
    if (!caminho) return;
    let vale = true;
    link(caminho).then((url) => vale && setFoto({ caminho, url }), () => undefined);
    return () => { vale = false; };
  }, [caminho]);
  return foto && foto.caminho === caminho ? foto.url : null;
}

/** Devolve o caminho novo, ou null se a pessoa desistiu. */
export async function escolherEEnviarFoto(id: string): Promise<string | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1] });
  const original = r.assets?.[0];
  if (!original) return null;
  // Reduz e regrava: sobe pouco dado e sem a localização embutida na foto original.
  const lado = Math.min(original.width, original.height);
  const imagem = await ImageManipulator.manipulate(original.uri)
    .crop({ originX: Math.floor((original.width - lado) / 2), originY: Math.floor((original.height - lado) / 2), width: lado, height: lado })
    .resize({ width: 512 }).renderAsync();
  const { uri } = await imagem.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  const conteudo = await (await fetch(uri)).arrayBuffer();
  const caminho = `${id}/${Date.now()}.jpg`;
  const { error } = await bucket().upload(caminho, conteudo, { contentType: 'image/jpeg' });
  if (error) throw error;
  return caminho;
}

/** Apaga tudo da pasta da pessoa, menos o arquivo indicado. */
export async function limparFotos(id: string, menos?: string) {
  const { data, error } = await bucket().list(id);
  if (error) throw error;
  const velhas = data.map((f) => `${id}/${f.name}`).filter((c) => c !== menos);
  if (velhas.length === 0) return;
  const r = await bucket().remove(velhas);
  if (r.error) throw r.error;
}

export async function apagarFoto(id: string) {
  await salvarPerfil(id, { avatar_path: null });
  await limparFotos(id);
}
