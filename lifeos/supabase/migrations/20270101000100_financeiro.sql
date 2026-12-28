-- LifeOS · Fase 4: financeiro. Todo cálculo é inteiro, em centavos, feito aqui.
--
-- Lançamento sem vencimento (due_on) já aconteceu. Com vencimento, só conta depois de pago (completed_at).
-- Compra no cartão vira parcelas em faturas por gatilho; ninguém grava fatura direto.
-- Relatórios contam cada parcela no mês dela: compra em janeiro, em 3x, pesa em janeiro, fevereiro e março.

alter table public.transactions
  add column settled boolean generated always as (due_on is null or completed_at is not null) stored,
  add column invoice_shift smallint not null default 0 check (invoice_shift between -1 and 1),
  add column invoice_id uuid references public.invoices (id) on delete set null,
  add column to_user_id uuid references public.profiles (id) on delete set null,
  add column repeated_from uuid references public.transactions (id) on delete set null,
  add constraint parcela_minima check (amount_cents >= installments),
  add constraint regra_valida check (recurrence_rule is null or (app_private.valid_rule(recurrence_rule) and due_on is not null and kind <> 'transfer'));
create index on public.transactions (invoice_id) where invoice_id is not null;
create index on public.transactions (to_user_id) where to_user_id is not null;
create unique index on public.transactions (repeated_from) where repeated_from is not null;
drop trigger b_stamp on public.transactions;
create trigger b_stamp before insert or update on public.transactions for each row execute function app_private.stamp('', '',
  'account_id:accounts', 'to_account_id:accounts', 'credit_card_id:credit_cards', 'payer_id:profiles', 'trip_id:trips',
  'invoice_id:invoices', 'to_user_id:profiles', 'repeated_from:transactions');

-- A parte de cada um é guardada em centavos exatos. share_bps só lembra que a escolha foi por porcentagem.
alter table public.transaction_splits alter column share_bps drop not null, add column amount_cents bigint not null check (amount_cents >= 0);

-- Pagamento de fatura é um lançamento (transferência); o total pago é sempre a soma deles.
alter table public.invoices drop column paid_cents;
-- A descrição fica só na compra. Assim a fatura nunca mostra um texto que a pessoa não poderia ver.
alter table public.invoice_items drop column description, alter column transaction_id set not null;
alter table public.invoice_items drop constraint invoice_items_transaction_id_fkey,
  add constraint invoice_items_transaction_id_fkey foreign key (transaction_id) references public.transactions (id) on delete cascade;
-- Só o gatilho escreve faturas; o histórico relevante é o da compra e o do pagamento.
revoke insert, update, delete on public.invoices, public.invoice_items from authenticated;
drop trigger d_audit on public.invoices;
drop trigger d_audit on public.invoice_items;
drop trigger d_audit on public.transaction_splits;

-- Um limite por categoria em cada visão.
create unique index on public.budgets (owner_id, category, month) nulls not distinct where visibility = 'private';
create unique index on public.budgets (household_id, category, month) nulls not distinct where visibility <> 'private';

create or replace function app_private.leave(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare hid uuid; fica uuid; t text;
begin
  select household_id into hid from public.household_members where user_id = p_user;
  if hid is null then return; end if;
  perform 1 from public.households where id = hid for update;
  select user_id into fica from public.household_members where household_id = hid and user_id <> p_user;
  if fica is null then
    -- Os orçamentos do casal voltam a ser só de quem sai; onde já houver um privado da mesma categoria, vale o privado.
    delete from public.budgets b where b.household_id = hid and exists (select 1 from public.budgets p
      where p.owner_id = p_user and p.visibility = 'private' and p.category = b.category and p.month is not distinct from b.month);
  end if;
  for t in select name from app_private.record_tables loop
    if fica is not null then
      execute format($q$update public.%I set
          owner_id = case when owner_id = $1 then $2 else owner_id end,
          visibility = case when assigned_to = $1 then 'shared' else visibility end,
          assigned_to = nullif(assigned_to, $1)
        where household_id = $3 and (owner_id = $1 or assigned_to = $1)$q$, t) using p_user, fica, hid;
    else
      execute format($q$update public.%I set owner_id = $1, visibility = 'private', household_id = null, assigned_to = null
        where household_id = $2$q$, t) using p_user, hid;
    end if;
  end loop;
  update public.invitations set revoked_at = now() where household_id = hid and accepted_at is null and revoked_at is null;
  delete from public.household_members where user_id = p_user;
  if fica is null then delete from public.households where id = hid; end if;
end $$;

-- ---------- coerência ----------
-- Como stamp, só vale para o que vem do aplicativo. Roda depois dele (ordem alfabética).
create function app_private.transaction_guard() returns trigger
language plpgsql set search_path = '' as $$
declare destinos int;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if new.visibility = 'private' then
    new.payer_id := new.owner_id;
    if new.to_user_id is not null then raise exception 'Um acerto entre vocês precisa ser compartilhado.'; end if;
    if exists (select 1 from public.accounts where id in (new.account_id, new.to_account_id) and visibility <> 'private')
       or exists (select 1 from public.credit_cards where id = new.credit_card_id and visibility <> 'private')
       or exists (select 1 from public.invoices where id = new.invoice_id and visibility <> 'private') then
      raise exception 'Conta ou cartão do casal só recebe lançamento compartilhado. Compartilhe este ou escolha uma conta sua.';
    end if;
  elsif new.payer_id is not null and (tg_op = 'INSERT' or new.payer_id is distinct from old.payer_id)
     and app_private.is_member(new.household_id, new.payer_id) is not true then
    raise exception 'Quem pagou precisa fazer parte do Nosso Espaço.';
  end if;

  if new.kind = 'transfer' then
    destinos := num_nonnulls(new.to_account_id, new.invoice_id, new.to_user_id);
    if tg_op = 'INSERT' and destinos <> 1 then raise exception 'Escolha para onde vai a transferência.'; end if;
    if new.to_account_id = new.account_id then raise exception 'Escolha duas contas diferentes.'; end if;
    if new.to_account_id is not null and new.account_id is null then raise exception 'Escolha a conta de onde sai o dinheiro.'; end if;
    if new.to_user_id is not null and (new.payer_id is null or new.payer_id = new.to_user_id
       or app_private.is_member(new.household_id, new.to_user_id) is not true) then
      raise exception 'O acerto é de uma pessoa do espaço para a outra.';
    end if;
    if new.credit_card_id is not null then raise exception 'Transferência não usa cartão de crédito.'; end if;
  elsif new.invoice_id is not null or new.to_user_id is not null or new.to_account_id is not null then
    raise exception 'Só transferência tem destino.';
  end if;

  if new.credit_card_id is not null then
    new.payment_method := 'credit'; new.account_id := null;
  elsif new.payment_method = 'credit' and (tg_op = 'INSERT' or old.credit_card_id is null) then
    raise exception 'Escolha o cartão de crédito.';
  end if;
  if new.credit_card_id is null and new.payment_method is distinct from 'credit' then
    if new.installments > 1 then raise exception 'Parcelamento é só para cartão de crédito.'; end if;
    new.invoice_shift := 0;
  end if;
  if new.due_on is not null and new.completed_at is null then new.occurred_on := new.due_on; end if;
  return new;
end $$;
create trigger c_guard before insert or update on public.transactions for each row execute function app_private.transaction_guard();

-- Compartilhar uma conta não pode expor lançamentos privados, e excluir não pode apagar o passado.
create function app_private.wallet_guard() returns trigger
language plpgsql set search_path = '' as $$
declare eh_conta boolean := tg_table_name = 'accounts'; usado boolean;
begin
  if current_user not in ('authenticated', 'anon') then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' and not (old.visibility = 'private' and new.visibility <> 'private') then return new; end if;
  select exists (select 1 from public.transactions t
    where (tg_op = 'DELETE' or t.visibility = 'private')
      and case when eh_conta then old.id in (t.account_id, t.to_account_id)
        else t.credit_card_id = old.id or t.invoice_id in (select i.id from public.invoices i where i.credit_card_id = old.id) end) into usado;
  if usado and tg_op = 'DELETE' then
    raise exception 'Há lançamentos aqui. Arquive em vez de excluir, para não perder o passado.';
  elsif usado then
    raise exception 'Há lançamentos privados aqui, e compartilhar mostraria os valores. Compartilhe-os antes ou crie outra conta para vocês.';
  end if;
  return coalesce(new, old);
end $$;
create trigger c_guard before update or delete on public.accounts for each row execute function app_private.wallet_guard();
create trigger c_guard before update or delete on public.credit_cards for each row execute function app_private.wallet_guard();

-- ---------- faturas ----------
create function app_private.day_in_month(p_month date, p_day int) returns date
language sql immutable set search_path = '' as $$
  select least(p_month + (p_day - 1), (p_month + interval '1 month - 1 day')::date)
$$;

-- A fatura leva o nome do mês em que vence. Compra feita no dia do fechamento já entra na seguinte.
create function app_private.invoice_month(p_date date, p_closing int, p_due int) returns date
language sql immutable set search_path = '' as $$
  select (date_trunc('month', p_date)
    + make_interval(months => (p_date >= app_private.day_in_month(date_trunc('month', p_date)::date, p_closing))::int
      + (p_due <= p_closing)::int))::date
$$;

create function app_private.sync_invoice_items() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c public.credit_cards; ref date; fat uuid; valor bigint;
begin
  if tg_op = 'UPDATE' and (new.kind, new.amount_cents, new.occurred_on, new.credit_card_id, new.installments, new.invoice_shift, new.settled)
     is not distinct from (old.kind, old.amount_cents, old.occurred_on, old.credit_card_id, old.installments, old.invoice_shift, old.settled) then return null; end if;
  if tg_op = 'UPDATE' then delete from public.invoice_items where transaction_id = new.id; end if;
  if new.credit_card_id is null or not new.settled or new.kind = 'transfer' then return null; end if;
  select * into c from public.credit_cards where id = new.credit_card_id for share;
  for i in 0 .. new.installments - 1 loop
    ref := (app_private.invoice_month(new.occurred_on, c.closing_day, c.due_day) + make_interval(months => new.invoice_shift + i))::date;
    insert into public.invoices (owner_id, household_id, visibility, created_by, credit_card_id, reference_month, closes_on, due_on)
      values (c.owner_id, c.household_id, case when c.visibility = 'private' then 'private' else 'shared' end::public.visibility, new.created_by, c.id, ref,
        app_private.day_in_month((ref - make_interval(months => (c.due_day <= c.closing_day)::int))::date, c.closing_day),
        app_private.day_in_month(ref, c.due_day))
      on conflict (credit_card_id, reference_month) do nothing;
    select id into fat from public.invoices where credit_card_id = c.id and reference_month = ref;
    -- Os centavos que sobram da divisão vão para as primeiras parcelas. Estorno entra negativo.
    valor := new.amount_cents / new.installments + (i < new.amount_cents % new.installments)::int;
    insert into public.invoice_items (owner_id, household_id, visibility, created_by, invoice_id, transaction_id, installment_number, amount_cents)
      values (c.owner_id, c.household_id, case when c.visibility = 'private' then 'private' else 'shared' end::public.visibility, new.created_by, fat, new.id, i + 1,
        case when new.kind = 'income' then -valor else valor end);
  end loop;
  return null;
end $$;
create trigger e_invoice after insert or update on public.transactions for each row execute function app_private.sync_invoice_items();

-- Corrigir os dias do cartão acerta as faturas ainda abertas; as fechadas ficam como foram.
create function app_private.sync_invoice_dates() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.invoices i set
      closes_on = app_private.day_in_month((i.reference_month - make_interval(months => (new.due_day <= new.closing_day)::int))::date, new.closing_day),
      due_on = app_private.day_in_month(i.reference_month, new.due_day), updated_at = now()
    where i.credit_card_id = new.id and i.closes_on > current_date;
  return null;
end $$;
create trigger e_dates after update on public.credit_cards for each row
  when ((old.closing_day, old.due_day) is distinct from (new.closing_day, new.due_day)) execute function app_private.sync_invoice_dates();

-- ---------- divisão ----------
-- Conferida no fim da operação: ou não há divisão, ou as partes somam exatamente o valor.
create function app_private.check_splits() returns trigger
language plpgsql security definer set search_path = '' as $$
declare alvo uuid; soma bigint; valor bigint;
begin
  if tg_table_name = 'transactions' then alvo := new.id;
  elsif tg_op = 'DELETE' then alvo := old.transaction_id;
  else alvo := new.transaction_id; end if;
  select amount_cents into valor from public.transactions where id = alvo;
  select sum(amount_cents) into soma from public.transaction_splits where transaction_id = alvo;
  if valor is not null and soma is not null and soma <> valor then
    raise exception 'As partes de cada um precisam somar o valor da despesa.';
  end if;
  return null;
end $$;
create constraint trigger f_splits after insert or update or delete on public.transaction_splits
  deferrable initially deferred for each row execute function app_private.check_splits();
create constraint trigger f_splits after update on public.transactions
  deferrable initially deferred for each row when (old.amount_cents is distinct from new.amount_cents) execute function app_private.check_splits();

create function app_private.drop_splits() returns trigger
language plpgsql security definer set search_path = '' as $$
begin delete from public.transaction_splits where transaction_id = new.id; return null; end $$;
create trigger e_splits after update on public.transactions for each row
  when (new.visibility = 'private' and old.visibility <> 'private') execute function app_private.drop_splits();

-- ---------- operações ----------
-- Lançamento e divisão gravados juntos, com as permissões de quem chamou (RLS e stamp valem aqui).
create function public.save_transaction(p_id uuid, p_updated_at timestamptz, p_data jsonb, p_splits jsonb default '[]') returns public.transactions
language plpgsql set search_path = '' as $$
declare n public.transactions := jsonb_populate_record(null::public.transactions, p_data); r public.transactions;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if p_id is null then
    insert into public.transactions (kind, description, category, amount_cents, occurred_on, due_on, payment_method, installments, invoice_shift,
        recurrence_rule, notes, account_id, to_account_id, credit_card_id, invoice_id, to_user_id, payer_id, visibility)
      values (n.kind, n.description, n.category, n.amount_cents, n.occurred_on, n.due_on, n.payment_method, coalesce(n.installments, 1), coalesce(n.invoice_shift, 0),
        n.recurrence_rule, n.notes, n.account_id, n.to_account_id, n.credit_card_id, n.invoice_id, n.to_user_id, n.payer_id, coalesce(n.visibility, 'private'))
      returning * into r;
  else
    update public.transactions t set kind = n.kind, description = n.description, category = n.category, amount_cents = n.amount_cents,
        occurred_on = n.occurred_on, due_on = n.due_on, payment_method = n.payment_method, installments = coalesce(n.installments, 1),
        invoice_shift = coalesce(n.invoice_shift, 0), recurrence_rule = n.recurrence_rule, notes = n.notes, account_id = n.account_id,
        to_account_id = n.to_account_id, credit_card_id = n.credit_card_id, invoice_id = n.invoice_id, to_user_id = n.to_user_id,
        payer_id = n.payer_id, visibility = coalesce(n.visibility, 'private')
      where t.id = p_id and t.updated_at = p_updated_at returning * into r;
    if r.id is null then raise exception 'Este lançamento mudou em outro aparelho. Veja a versão atual antes de salvar.'; end if;
    delete from public.transaction_splits where transaction_id = p_id;
  end if;
  if r.visibility = 'private' or r.kind <> 'expense' or r.payer_id is null then
    if jsonb_array_length(p_splits) > 0 then raise exception 'Só despesa compartilhada, paga por um de vocês, tem divisão.'; end if;
  else
    insert into public.transaction_splits (transaction_id, user_id, amount_cents, share_bps)
      select r.id, s.user_id, s.amount_cents, s.share_bps from jsonb_to_recordset(p_splits) s (user_id uuid, amount_cents bigint, share_bps int);
  end if;
  set constraints all immediate;
  return r;
end $$;

-- Paga (ou recebe) uma conta pendente e, se ela se repete, cria a próxima com o mesmo autor e a mesma divisão.
create function public.pay_transaction(p_id uuid, p_date date, p_next date default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.transactions; nova uuid;
begin
  select * into t from public.transactions where id = p_id for update;
  if not found or uid is null or app_private.can_access(t.owner_id, t.household_id, t.visibility) is not true then
    raise exception 'Lançamento não encontrado.';
  end if;
  if t.settled then return null; end if;
  if p_date is null then raise exception 'Informe a data do pagamento.'; end if;
  update public.transactions set completed_at = now(), completed_by = uid, updated_by = uid, updated_at = now(), occurred_on = p_date where id = p_id;
  if p_next is null or t.recurrence_rule is null or p_next <= t.due_on
     or exists (select 1 from public.transactions where repeated_from = p_id) then return null; end if;
  insert into public.transactions (owner_id, household_id, visibility, assigned_to, created_by, kind, description, category, amount_cents, currency,
      occurred_on, due_on, payment_method, installments, invoice_shift, recurrence_rule, notes, account_id, credit_card_id, payer_id, trip_id, repeated_from)
    values (t.owner_id, t.household_id, t.visibility, t.assigned_to, t.created_by, t.kind, t.description, t.category, t.amount_cents, t.currency,
      p_next, p_next, t.payment_method, t.installments, t.invoice_shift, t.recurrence_rule, t.notes, t.account_id, t.credit_card_id, t.payer_id, t.trip_id, p_id)
    returning id into nova;
  insert into public.transaction_splits (owner_id, household_id, visibility, created_by, transaction_id, user_id, share_bps, amount_cents)
    select owner_id, household_id, visibility, created_by, nova, user_id, share_bps, amount_cents from public.transaction_splits where transaction_id = p_id;
  return nova;
end $$;

create function public.unpay_transaction(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.transactions;
begin
  select * into t from public.transactions where id = p_id for update;
  if not found or uid is null or app_private.can_access(t.owner_id, t.household_id, t.visibility) is not true then
    raise exception 'Lançamento não encontrado.';
  end if;
  if t.completed_at is null or t.due_on is null then return; end if;
  update public.transactions set completed_at = null, completed_by = null, updated_by = uid, updated_at = now(), occurred_on = due_on where id = p_id;
  delete from public.transactions where repeated_from = p_id and updated_by is null and completed_at is null;
end $$;

-- ---------- leituras ----------
create view public.invoice_totals with (security_invoker = true) as
  select i.id, i.credit_card_id, i.reference_month, i.closes_on, i.due_on, i.visibility,
    coalesce((select sum(x.amount_cents) from public.invoice_items x where x.invoice_id = i.id), 0)::bigint as total_cents,
    coalesce((select sum(p.amount_cents) from public.transactions p where p.invoice_id = i.id and p.settled), 0)::bigint as paid_cents
  from public.invoices i;
revoke all on public.invoice_totals from public, anon, authenticated;
grant select on public.invoice_totals to authenticated;

-- Definer porque o saldo é da conta inteira, mesmo depois que alguém sai do espaço. Só devolve contas que a pessoa vê.
create function public.account_balances() returns table (account_id uuid, balance_cents bigint)
language sql stable security definer set search_path = '' as $$
  select a.id, (a.opening_balance_cents
    + coalesce((select sum(case when t.kind = 'income' then t.amount_cents else -t.amount_cents end)
        from public.transactions t where t.account_id = a.id and t.settled), 0)
    + coalesce((select sum(t.amount_cents) from public.transactions t where t.to_account_id = a.id and t.settled), 0))::bigint
  from public.accounts a where auth.uid() is not null and app_private.can_access(a.owner_id, a.household_id, a.visibility)
$$;

-- Parcelas por mês. mine: saiu do meu bolso; partner: o que o par compartilhou e pagou; ours: tudo que é dos dois.
create function app_private.entries(p_scope text) returns table (
  id uuid, kind text, category text, payer_id uuid, settled boolean, month date, amount_cents bigint, first_installment boolean)
language sql stable set search_path = '' as $$
  select t.id, t.kind, t.category, t.payer_id, t.settled,
    (date_trunc('month', t.occurred_on) + make_interval(months => k))::date,
    t.amount_cents / t.installments + (k < t.amount_cents % t.installments)::int, k = 0
  from public.transactions t cross join lateral generate_series(0, t.installments - 1) k
  where t.kind in ('income', 'expense') and case p_scope
    when 'mine' then t.payer_id = auth.uid()
    when 'partner' then t.visibility <> 'private' and t.payer_id <> auth.uid()
    when 'ours' then t.visibility <> 'private' else false end
$$;

create function public.finance_report(p_month date, p_scope text) returns jsonb
language plpgsql stable set search_path = '' as $$
declare m date := date_trunc('month', p_month)::date; r jsonb;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if p_scope not in ('mine', 'partner', 'ours') then raise exception 'Visão desconhecida.'; end if;
  with e as materialized (select * from app_private.entries(p_scope) x where x.month between (m - interval '5 months')::date and m),
  mes as (select * from e where month = m)
  select jsonb_build_object(
    'income', coalesce(sum(amount_cents) filter (where kind = 'income' and settled), 0),
    'expense', coalesce(sum(amount_cents) filter (where kind = 'expense' and settled), 0),
    'income_pending', coalesce(sum(amount_cents) filter (where kind = 'income' and not settled), 0),
    'expense_pending', coalesce(sum(amount_cents) filter (where kind = 'expense' and not settled), 0),
    'by_category', (select coalesce(jsonb_agg(jsonb_build_object('category', c.category, 'amount_cents', c.total) order by c.total desc, c.category), '[]')
      from (select category, sum(amount_cents) total from mes where kind = 'expense' and settled group by category) c),
    'by_payer', (select coalesce(jsonb_agg(jsonb_build_object('payer_id', c.payer_id, 'amount_cents', c.total) order by c.total desc), '[]')
      from (select payer_id, sum(amount_cents) total from mes where kind = 'expense' and settled group by payer_id) c),
    'months', (select jsonb_agg(jsonb_build_object('month', g::date,
        'income', coalesce((select sum(amount_cents) from e where month = g::date and kind = 'income' and settled), 0),
        'expense', coalesce((select sum(amount_cents) from e where month = g::date and kind = 'expense' and settled), 0)) order by g)
      from generate_series(m - interval '5 months', m, interval '1 month') g)
  ) into r from mes;
  return r;
end $$;

-- Acerto acumulado até o mês. Positivo: o par me deve. Despesa sem divisão definida não entra, só é contada.
create function public.couple_balance(p_month date) returns table (net_cents bigint, unsplit_count bigint, unsplit_cents bigint)
language sql stable set search_path = '' as $$
  with fim as (select (date_trunc('month', p_month) + interval '1 month - 1 day')::date d),
  desp as (select t.* from public.transactions t, fim
    where t.kind = 'expense' and t.visibility <> 'private' and t.settled and t.payer_id is not null and t.occurred_on <= fim.d),
  partes as (
    select case when d.payer_id = auth.uid() then 1 else -1 end * (s.amount_cents / d.installments + (k < s.amount_cents % d.installments)::int) v
    from desp d join public.transaction_splits s on s.transaction_id = d.id and s.user_id <> d.payer_id
      cross join lateral generate_series(0, d.installments - 1) k, fim
    where (date_trunc('month', d.occurred_on) + make_interval(months => k))::date <= fim.d),
  acertos as (
    select case when t.payer_id = auth.uid() then t.amount_cents else -t.amount_cents end v from public.transactions t, fim
    where t.kind = 'transfer' and t.to_user_id is not null and t.visibility <> 'private' and t.settled and t.occurred_on <= fim.d),
  sem as (select amount_cents from desp d where not exists (select 1 from public.transaction_splits s where s.transaction_id = d.id))
  select (coalesce((select sum(v) from partes), 0) + coalesce((select sum(v) from acertos), 0))::bigint,
    (select count(*) from sem), coalesce((select sum(amount_cents) from sem), 0)::bigint
$$;

revoke execute on function app_private.transaction_guard(), app_private.wallet_guard(), app_private.day_in_month(date, int),
  app_private.invoice_month(date, int, int), app_private.sync_invoice_items(), app_private.sync_invoice_dates(),
  app_private.check_splits(), app_private.drop_splits(), app_private.entries(text) from public;
grant execute on function app_private.entries(text) to authenticated;
revoke execute on function public.save_transaction(uuid, timestamptz, jsonb, jsonb), public.pay_transaction(uuid, date, date), public.unpay_transaction(uuid),
  public.account_balances(), public.finance_report(date, text), public.couple_balance(date) from public, anon;
grant execute on function public.save_transaction(uuid, timestamptz, jsonb, jsonb), public.pay_transaction(uuid, date, date), public.unpay_transaction(uuid),
  public.account_balances(), public.finance_report(date, text), public.couple_balance(date) to authenticated;
