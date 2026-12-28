type Bruto = { message?: string; code?: string; name?: string; status?: number };

/** Traduz erros do Supabase. Regras do nosso banco (P0001) já vêm escritas para a pessoa. */
export function mensagemDeErro(e: unknown): string {
  const { message = '', code = '', name = '', status } = (e ?? {}) as Bruto;
  if (code === 'P0001') return message;
  if (code === '23505') return 'Já existe um registro igual a este.';
  if (code === 'invalid_credentials') return 'E-mail ou senha incorretos.';
  if (code === 'email_not_confirmed') return 'Confirme seu e-mail pelo link que enviamos.';
  if (code === 'user_already_exists' || code === 'email_exists') return 'Já existe uma conta com esse e-mail.';
  if (code === 'weak_password') return 'Escolha uma senha mais forte.';
  if (code === 'same_password') return 'A nova senha precisa ser diferente da atual.';
  if (code === 'signup_disabled') return 'O cadastro está desligado no painel do Supabase.';
  if (code.startsWith('over_') || status === 429) return 'Muitas tentativas. Espere alguns minutos.';
  if (/database error saving new user/i.test(message)) return 'Convite inválido, vencido ou feito para outro e-mail.';
  if (/code verifier|flow_state/i.test(message + code)) return 'Abra o link no mesmo iPhone em que pediu a recuperação.';
  if (name === 'AuthRetryableFetchError' || /network|failed to fetch|load failed/i.test(message)) return 'Sem conexão. Tente de novo.';
  return 'Não foi possível concluir. Tente de novo.';
}
