import * as SecureStore from 'expo-secure-store';

import { emBlocos } from './blocos';

const opcoes: SecureStore.SecureStoreOptions = {
  keychainService: 'lifeos',
  // Não vai para backup nem para outro aparelho.
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

/** Sessão guardada no Keychain do iPhone. */
export const cofre = emBlocos({
  ler: (k) => SecureStore.getItemAsync(k, opcoes),
  gravar: (k, v) => SecureStore.setItemAsync(k, v, opcoes),
  apagar: (k) => SecureStore.deleteItemAsync(k, opcoes),
});
