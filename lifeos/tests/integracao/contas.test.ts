import { beforeAll, describe, expect, it } from 'vitest';
import { admin, cadastrar, casal, convidar, erro, limpar, novoCliente, ok, SENHA, type Pessoa } from './apoio';

describe('contas e convite', () => {
  let karine: Pessoa, bruno: Pessoa, codigo: string;
  beforeAll(limpar);

  it('a primeira conta é livre e ganha perfil e preferências', async () => {
    expect(await ok(novoCliente().rpc('signup_mode'))).toBe('first');
    karine = await cadastrar('Karine');
    expect(await ok(karine.c.from('profiles').select('display_name').single())).toEqual({ display_name: 'Karine' });
    expect((await ok(karine.c.from('user_preferences').select('*').single()) as any).theme).toBe('system');
  });

  it('sem convite ninguém mais entra', async () => {
    await expect(cadastrar('Intruso')).rejects.toThrow();
    await expect(cadastrar('Intruso', 'AAAAA-AAAAA')).rejects.toThrow();
  });

  it('convite exige espaço criado e e-mail de outra pessoa', async () => {
    expect(await erro(karine.c.rpc('create_invitation', { p_email: 'bruno@exemplo.com' }))).toMatch(/Nosso Espaço/);
    await ok(karine.c.rpc('create_household'));
    expect(await erro(karine.c.rpc('create_invitation', { p_email: karine.email }))).toMatch(/outra pessoa/);
    expect(await erro(novoCliente().rpc('create_invitation', { p_email: 'x@y.zz' }))).toBeTruthy();
  });

  it('o código só vale para o e-mail convidado, e um novo convite invalida o anterior', async () => {
    const antigo = await convidar(karine, 'bruno@exemplo.com');
    codigo = await convidar(karine, 'bruno@exemplo.com');
    await expect(cadastrar('Intruso', codigo)).rejects.toThrow();
    await expect(cadastrar('Bruno', antigo)).rejects.toThrow();
  });

  it('convite vencido não cria conta', async () => {
    await ok(admin.from('invitations').update({ expires_at: '2020-01-01' }).is('revoked_at', null).select());
    await expect(cadastrar('Bruno', codigo)).rejects.toThrow();
    codigo = await convidar(karine, 'bruno@exemplo.com');
  });

  it('nem o hash do convite é legível', async () => {
    expect(await erro(karine.c.from('invitations').select('code_hash'))).toMatch(/permission denied/);
  });

  it('criar conta não basta: os perfis só se veem depois de aceitar', async () => {
    bruno = await cadastrar('Bruno', codigo.toLowerCase().replace('-', ' '));
    expect(await ok(bruno.c.from('profiles').select('id'))).toHaveLength(1);
    expect(await ok(bruno.c.from('households').select('id'))).toHaveLength(0);
    await ok(bruno.c.rpc('accept_invitation', { p_code: codigo }));
    expect(await ok(bruno.c.from('profiles').select('id'))).toHaveLength(2);
    expect(await erro(bruno.c.rpc('accept_invitation', { p_code: codigo }))).toMatch(/já faz parte/);
  });

  it('não existe terceira conta nem terceiro membro', async () => {
    expect(await ok(novoCliente().rpc('signup_mode'))).toBe('closed');
    expect(await erro(karine.c.rpc('create_invitation', { p_email: 'c@exemplo.com' }))).toMatch(/duas pessoas/);
    await expect(cadastrar('Terceiro', codigo)).rejects.toThrow();
  });

  it('preferências são invisíveis ao par e ninguém edita o perfil do outro', async () => {
    expect(await ok(bruno.c.from('user_preferences').select('user_id'))).toEqual([{ user_id: bruno.id }]);
    expect(await ok(bruno.c.from('profiles').update({ display_name: 'X' }).eq('id', karine.id).select())).toEqual([]);
    expect(await erro(bruno.c.from('household_members').insert({ household_id: karine.id, user_id: bruno.id }))).toMatch(/permission denied/);
  });

  it('login com senha errada falha e com a certa funciona', async () => {
    expect(await erro(novoCliente().auth.signInWithPassword({ email: karine.email, password: 'errada-errada' }))).toMatch(/Invalid/);
    expect((await novoCliente().auth.signInWithPassword({ email: karine.email, password: SENHA })).data.user?.id).toBe(karine.id);
  });

  it('dois primeiros cadastros simultâneos: só um passa', async () => {
    await limpar();
    const r = await Promise.allSettled([cadastrar('Um'), cadastrar('Dois'), cadastrar('Tres')]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
  });
});

describe('sair e excluir conta', () => {
  it('quem sai leva o privado; o compartilhado fica com a autoria original', async () => {
    const { karine, bruno } = await casal();
    const priv = await ok(karine.c.from('notes').insert({ title: 'só meu' }).select().single()) as any;
    const comum = await ok(karine.c.from('tasks').insert({ title: 'ração', visibility: 'shared_assigned', assigned_to: karine.id }).select().single()) as any;
    await ok(karine.c.rpc('leave_household'));
    expect(await ok(karine.c.from('notes').select('id'))).toEqual([{ id: priv.id }]);
    expect(await ok(karine.c.from('tasks').select('id'))).toEqual([]);
    const t = await ok(bruno.c.from('tasks').select('*').eq('id', comum.id).single()) as any;
    expect(t).toMatchObject({ owner_id: bruno.id, created_by: karine.id, visibility: 'shared', assigned_to: null });
    expect(await ok(bruno.c.from('notes').select('id'))).toEqual([]);

    // O último a sair recebe de volta tudo como privado.
    await ok(bruno.c.rpc('leave_household'));
    expect(await ok(bruno.c.from('tasks').select('*').single())).toMatchObject({ visibility: 'private', owner_id: bruno.id, created_by: karine.id });
  });

  it('excluir a conta exige senha recente e preserva o que é do casal', async () => {
    const { karine, bruno } = await casal();
    const lista = await ok(karine.c.from('shopping_lists').insert({ name: 'Mercado', visibility: 'shared' }).select().single()) as any;
    await ok(bruno.c.from('shopping_items').insert({ list_id: lista.id, name: 'Café', assigned_to: karine.id }).select());
    await ok(karine.c.from('notes').insert({ kind: 'diary', body: 'privado' }).select());

    await ok(karine.c.rpc('delete_my_account'));
    expect((await novoCliente().auth.signInWithPassword({ email: karine.email, password: SENHA })).error).toBeTruthy();
    expect(await ok(bruno.c.from('shopping_lists').select('*').single())).toMatchObject({ owner_id: bruno.id, created_by: null });
    expect(await ok(bruno.c.from('shopping_items').select('*').single())).toMatchObject({ created_by: bruno.id, assigned_to: null, visibility: 'shared' });
    expect(await ok(admin.from('notes').select('id'))).toEqual([]);
    // Com uma vaga aberta, volta a ser possível convidar.
    expect(await ok(novoCliente().rpc('signup_mode'))).toBe('invite');
  });

  it('sessão renovada sem digitar a senha não basta para excluir', async () => {
    await limpar();
    const k = await cadastrar('Karine');
    const { data } = await admin.auth.admin.generateLink({ type: 'magiclink', email: k.email });
    const c = novoCliente();
    await ok(c.auth.verifyOtp({ type: 'email', token_hash: data.properties!.hashed_token }));
    expect(await erro(c.rpc('delete_my_account'))).toMatch(/Confirme sua senha/);
  });
});
