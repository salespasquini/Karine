import { beforeAll, describe, expect, it } from 'vitest';
import { admin, cadastrar, casal, convidar, erro, limpar, novoCliente, ok, type Pessoa } from './apoio';

describe('prévia do convite', () => {
  it('mostra quem convidou só para o e-mail convidado', async () => {
    await limpar();
    const karine = await cadastrar('Karine');
    await ok(karine.c.rpc('create_household', { p_name: 'Casa' }));
    const codigo = await convidar(karine, 'bruno@exemplo.com');
    expect(await ok(karine.c.rpc('invitation_preview', { p_code: codigo }))).toEqual([]);
    expect(await erro(novoCliente().rpc('invitation_preview', { p_code: codigo }))).toMatch(/permission denied/);
    const bruno = await cadastrar('Bruno', codigo);
    expect(await ok(bruno.c.rpc('invitation_preview', { p_code: codigo }))).toMatchObject([{ household_name: 'Casa', inviter_name: 'Karine' }]);
    expect(await ok(bruno.c.rpc('invitation_preview', { p_code: 'AAAAA-AAAAA' }))).toEqual([]);
    const [{ id }] = await ok(karine.c.from('invitations').select('id')) as any[];
    await ok(karine.c.rpc('revoke_invitation', { p_id: id }));
    expect(await erro(bruno.c.rpc('accept_invitation', { p_code: codigo }))).toMatch(/inválido/);
  });
});

describe('fotos e exportação', () => {
  let karine: Pessoa, bruno: Pessoa;
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  const tipo = { contentType: 'image/jpeg' };
  beforeAll(async () => { ({ karine, bruno } = await casal()); });

  it('cada um grava só na própria pasta; o par vê enquanto dividem o espaço', async () => {
    const foto = `${karine.id}/1.jpg`;
    await ok(karine.c.storage.from('avatars').upload(foto, jpg, tipo));
    await erro(bruno.c.storage.from('avatars').upload(`${karine.id}/2.jpg`, jpg, tipo));
    await erro(karine.c.storage.from('avatars').upload(`${karine.id}/3.html`, 'x', { contentType: 'text/html' }));
    await ok(bruno.c.storage.from('avatars').createSignedUrl(foto, 60));
    await erro(novoCliente().storage.from('avatars').createSignedUrl(foto, 60));
    await bruno.c.storage.from('avatars').remove([foto]);
    await ok(karine.c.storage.from('avatars').download(foto));
    await erro(karine.c.from('profiles').update({ avatar_path: `${bruno.id}/1.jpg` }).eq('id', karine.id));
    await ok(karine.c.from('profiles').update({ avatar_path: foto }).eq('id', karine.id).select());
  });

  it('a exportação traz o meu e o nosso, nunca o privado do outro', async () => {
    await ok(karine.c.from('notes').insert({ title: 'segredo-da-karine' }).select());
    await ok(karine.c.from('notes').insert({ title: 'do-casal', visibility: 'shared' }).select());
    await ok(bruno.c.from('notes').insert({ title: 'segredo-do-bruno' }).select());
    const texto = JSON.stringify(await ok(bruno.c.rpc('export_my_data')));
    expect(texto).toMatch(/segredo-do-bruno/);
    expect(texto).toMatch(/do-casal/);
    expect(texto).not.toMatch(/segredo-da-karine/);
    expect(await erro(novoCliente().rpc('export_my_data'))).toMatch(/permission denied/);
  });

  it('depois de sair, a foto e o perfil deixam de ser vistos', async () => {
    await ok(bruno.c.rpc('leave_household'));
    await erro(bruno.c.storage.from('avatars').createSignedUrl(`${karine.id}/1.jpg`, 60));
    expect(await ok(bruno.c.from('profiles').select('id'))).toHaveLength(1);
    // Voltar exige convite novo, mesmo com a conta já criada.
    const codigo = await convidar(karine, bruno.email);
    await ok(bruno.c.rpc('accept_invitation', { p_code: codigo }));
    expect(await ok(bruno.c.from('profiles').select('id'))).toHaveLength(2);
    expect((await admin.from('household_members').select('user_id')).data).toHaveLength(2);
  });
});
