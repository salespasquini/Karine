import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { cofre } from './cofre';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const chave = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

export const configurado = Boolean(url && chave);

export const supabase = createClient(url || 'http://localhost', chave || 'ausente', {
  auth: { storage: cofre, flowType: 'pkce', persistSession: true, autoRefreshToken: configurado, detectSessionInUrl: false },
});

// Em segundo plano o iOS congela os temporizadores; renova o acesso só com o app aberto.
if (Platform.OS !== 'web' && configurado) {
  AppState.addEventListener('change', (estado) => {
    if (estado === 'active') void supabase.auth.startAutoRefresh();
    else void supabase.auth.stopAutoRefresh();
  });
}
