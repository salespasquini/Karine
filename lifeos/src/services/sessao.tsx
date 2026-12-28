import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { mensagemDeErro } from '@/domain/erros';
import { configurado, supabase } from '@/lib/supabase';
import { carregarConta, salvarPerfil, salvarPreferencias, type Perfil, type Preferencias } from './conta';

type Usuario = { id: string; email: string; codigoConvite: string | null };
type Conta = { perfil: Perfil; preferencias: Preferencias };
type Sessao = {
  /** undefined enquanto a sessão guardada é lida. */
  usuario: Usuario | null | undefined;
  conta: Conta | null;
  erro: string | null;
  recarregar(): void;
  mudarPerfil(m: Partial<Omit<Perfil, 'id'>>): Promise<void>;
  mudarPreferencias(m: Partial<Preferencias>): Promise<void>;
};
const Contexto = createContext<Sessao | null>(null);

export function useSessao(): Sessao {
  const s = use(Contexto);
  if (!s) throw new Error('useSessao fora de SessaoProvider');
  return s;
}
export function useConta(): Conta & Usuario {
  const { conta, usuario } = useSessao();
  if (!conta || !usuario) throw new Error('useConta exige sessão carregada');
  return { ...conta, ...usuario };
}

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(configurado ? undefined : null);
  const [conta, setConta] = useState<Conta | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const id = usuario?.id;

  useEffect(() => {
    if (!configurado) return;
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => {
      // Mantém a referência quando é a mesma pessoa: renovar o acesso não redesenha o app.
      setUsuario((antes) => {
        if (!s) return null;
        const email = s.user.email ?? '';
        const codigo: unknown = s.user.user_metadata.invite_code;
        return antes?.id === s.user.id && antes.email === email
          ? antes : { id: s.user.id, email, codigoConvite: typeof codigo === 'string' ? codigo : null };
      });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setConta(null);
    setErro(null);
    if (!id) return;
    let vale = true;
    carregarConta(id).then((c) => vale && setConta(c), (e) => vale && setErro(mensagemDeErro(e)));
    return () => { vale = false; };
  }, [id, tentativa]);

  const recarregar = useCallback(() => setTentativa((n) => n + 1), []);
  // A tela só muda depois que o banco confirma.
  const mudarPerfil = useCallback(async (m: Partial<Omit<Perfil, 'id'>>) => {
    if (!id) return;
    const perfil = await salvarPerfil(id, m);
    setConta((c) => (c?.perfil.id === id ? { ...c, perfil } : c));
  }, [id]);
  const mudarPreferencias = useCallback(async (m: Partial<Preferencias>) => {
    if (!id) return;
    const preferencias = await salvarPreferencias(id, m);
    setConta((c) => (c?.perfil.id === id ? { ...c, preferencias } : c));
  }, [id]);

  const valor = useMemo(() => ({ usuario, conta, erro, recarregar, mudarPerfil, mudarPreferencias }),
    [usuario, conta, erro, recarregar, mudarPerfil, mudarPreferencias]);
  return <Contexto value={valor}>{children}</Contexto>;
}
