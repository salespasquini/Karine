-- LifeOS · tabelas dos módulos. Todas herdam as colunas de app_private.record_base.
-- Dinheiro é sempre bigint em centavos.

create table public.trips (like app_private.record_base including all,
  destination text not null check (btrim(destination) <> ''),
  starts_on date, ends_on date, lodging text, transport text, notes text,
  budget_cents bigint check (budget_cents >= 0),
  check (ends_on >= starts_on));
select app_private.setup_record_table('trips');

create table public.pets (like app_private.record_base including all,
  name text not null check (btrim(name) <> ''),
  species text not null, breed text, born_on date,
  weight_grams int check (weight_grams > 0), notes text);
select app_private.setup_record_table('pets');

create table public.pet_care_records (like app_private.record_base including all,
  pet_id uuid not null,
  kind text not null check (kind in ('vaccine', 'visit', 'bath', 'deworming', 'medication', 'other')),
  title text not null check (btrim(title) <> ''),
  due_at timestamptz, recurrence_rule text, dosage text, notes text);
select app_private.setup_record_table('pet_care_records', 'pet_id:pets');

create table public.events (like app_private.record_base including all,
  title text not null check (btrim(title) <> ''),
  description text, location text, category text,
  starts_at timestamptz not null, ends_at timestamptz,
  all_day boolean not null default false,
  timezone text not null default 'America/Sao_Paulo',
  recurrence_rule text, reminder_minutes int[] not null default '{}',
  trip_id uuid, pet_id uuid,
  external_source text, external_id text, external_etag text,
  check (ends_at >= starts_at),
  check ((external_source is null) = (external_id is null)),
  unique (owner_id, external_source, external_id));
create index on public.events (starts_at);
select app_private.setup_record_table('events', null, array['trip_id:trips', 'pet_id:pets']);

create table public.tasks (like app_private.record_base including all,
  parent_id uuid,
  title text not null check (btrim(title) <> ''),
  description text, category text, room text,
  due_date date, due_time time,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  recurrence_rule text, position int not null default 0,
  trip_id uuid,
  check (parent_id <> id), check (due_time is null or due_date is not null));
create index on public.tasks (due_date) where completed_at is null;
create trigger a_status before insert or update on public.tasks for each row execute function app_private.sync_status();
select app_private.setup_record_table('tasks', 'parent_id:tasks', array['trip_id:trips']);

-- ---------- financeiro ----------
create table public.accounts (like app_private.record_base including all,
  name text not null check (btrim(name) <> ''),
  kind text not null default 'checking' check (kind in ('checking', 'savings', 'cash', 'joint', 'investment', 'other')),
  institution text, opening_balance_cents bigint not null default 0, color text, archived_at timestamptz);
select app_private.setup_record_table('accounts');

create table public.credit_cards (like app_private.record_base including all,
  name text not null check (btrim(name) <> ''),
  institution text, limit_cents bigint not null default 0 check (limit_cents >= 0),
  closing_day smallint not null check (closing_day between 1 and 31),
  due_day smallint not null check (due_day between 1 and 31),
  last4 text check (last4 ~ '^[0-9]{4}$'), color text, account_id uuid, archived_at timestamptz);
select app_private.setup_record_table('credit_cards', null, array['account_id:accounts']);

create table public.invoices (like app_private.record_base including all,
  credit_card_id uuid not null,
  reference_month date not null check (extract(day from reference_month) = 1),
  closes_on date not null, due_on date not null,
  paid_cents bigint not null default 0 check (paid_cents >= 0),
  check (due_on >= closes_on),
  unique (credit_card_id, reference_month));
select app_private.setup_record_table('invoices', 'credit_card_id:credit_cards');

create table public.transactions (like app_private.record_base including all,
  kind text not null check (kind in ('income', 'expense', 'transfer')),
  description text not null check (btrim(description) <> ''),
  category text, amount_cents bigint not null check (amount_cents > 0),
  currency text not null default 'BRL' check (currency ~ '^[A-Z]{3}$'),
  occurred_on date not null, due_on date,
  payment_method text check (payment_method in ('cash', 'debit', 'credit', 'pix', 'boleto', 'transfer', 'other')),
  installments smallint not null default 1 check (installments between 1 and 120),
  recurrence_rule text, notes text,
  account_id uuid, to_account_id uuid, credit_card_id uuid, payer_id uuid, trip_id uuid,
  check (to_account_id is null or kind = 'transfer'));
create index on public.transactions (occurred_on);
select app_private.setup_record_table('transactions', null, array['account_id:accounts', 'to_account_id:accounts',
  'credit_card_id:credit_cards', 'payer_id:profiles', 'trip_id:trips']);

-- Proporção de cada pessoa, em pontos-base (10000 = 100%). Sem linhas = sem divisão definida.
create table public.transaction_splits (like app_private.record_base including all,
  transaction_id uuid not null, user_id uuid,
  share_bps int not null check (share_bps between 0 and 10000),
  unique (transaction_id, user_id));
select app_private.setup_record_table('transaction_splits', 'transaction_id:transactions', array['user_id:profiles']);

create table public.invoice_items (like app_private.record_base including all,
  invoice_id uuid not null, transaction_id uuid,
  description text not null, installment_number smallint not null default 1 check (installment_number >= 1),
  amount_cents bigint not null check (amount_cents <> 0),
  unique (transaction_id, installment_number));
select app_private.setup_record_table('invoice_items', 'invoice_id:invoices', array['transaction_id:transactions']);

create table public.budgets (like app_private.record_base including all,
  category text not null check (btrim(category) <> ''),
  month date check (extract(day from month) = 1),
  limit_cents bigint not null check (limit_cents >= 0));
select app_private.setup_record_table('budgets');

-- ---------- hábitos, metas e notas ----------
create table public.habits (like app_private.record_base including all,
  name text not null check (btrim(name) <> ''), icon text,
  weekdays smallint[] not null default '{0,1,2,3,4,5,6}'
    check (weekdays <@ array[0,1,2,3,4,5,6]::smallint[] and cardinality(weekdays) > 0),
  target_count int not null default 1 check (target_count > 0), unit text,
  reminder_times time[] not null default '{}', archived_at timestamptz);
select app_private.setup_record_table('habits');

create table public.habit_logs (like app_private.record_base including all,
  habit_id uuid not null, logged_on date not null,
  count int not null default 1 check (count > 0),
  unique (habit_id, created_by, logged_on));
select app_private.setup_record_table('habit_logs', 'habit_id:habits');

create table public.goals (like app_private.record_base including all,
  title text not null check (btrim(title) <> ''), description text,
  period text not null check (period in ('year', 'semester', 'quarter', 'month', 'week')),
  starts_on date, due_on date,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  target_value numeric check (target_value > 0), current_value numeric not null default 0, unit text,
  check (due_on >= starts_on));
select app_private.setup_record_table('goals');

create table public.goal_milestones (like app_private.record_base including all,
  goal_id uuid not null, title text not null check (btrim(title) <> ''),
  due_on date, position int not null default 0);
select app_private.setup_record_table('goal_milestones', 'goal_id:goals');

create table public.notes (like app_private.record_base including all,
  kind text not null default 'note' check (kind in ('diary', 'note', 'idea', 'list')),
  title text, body text not null default '', entry_date date, mood text,
  tags text[] not null default '{}', favorite boolean not null default false);
create index on public.notes using gin (tags);
select app_private.setup_record_table('notes');

-- ---------- compras ----------
create table public.shopping_lists (like app_private.record_base including all,
  name text not null check (btrim(name) <> ''),
  category text not null default 'market' check (category in ('market', 'pharmacy', 'home', 'pets', 'personal', 'other')));
select app_private.setup_record_table('shopping_lists');

create table public.shopping_items (like app_private.record_base including all,
  list_id uuid not null, name text not null check (btrim(name) <> ''),
  quantity numeric not null default 1 check (quantity > 0), unit text, category text,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')));
select app_private.setup_record_table('shopping_items', 'list_id:shopping_lists');

-- ---------- trabalho e estudos ----------
create table public.projects (like app_private.record_base including all,
  name text not null check (btrim(name) <> ''), description text,
  starts_on date, due_on date, color text,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  check (due_on >= starts_on));
select app_private.setup_record_table('projects');

create table public.project_tasks (like app_private.record_base including all,
  project_id uuid not null, stage text,
  title text not null check (btrim(title) <> ''), description text, due_date date,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  position int not null default 0);
create trigger a_status before insert or update on public.project_tasks for each row execute function app_private.sync_status();
select app_private.setup_record_table('project_tasks', 'project_id:projects');

create table public.courses (like app_private.record_base including all,
  name text not null check (btrim(name) <> ''), institution text, starts_on date, ends_on date,
  check (ends_on >= starts_on));
select app_private.setup_record_table('courses');

create table public.subjects (like app_private.record_base including all,
  course_id uuid, name text not null check (btrim(name) <> ''), teacher text,
  difficulty smallint check (difficulty between 1 and 5));
select app_private.setup_record_table('subjects', 'course_id:courses');

create table public.exams (like app_private.record_base including all,
  subject_id uuid not null, title text not null check (btrim(title) <> ''),
  kind text not null default 'exam' check (kind in ('exam', 'assignment')),
  scheduled_at timestamptz, topics text, weight numeric check (weight >= 0), grade numeric);
select app_private.setup_record_table('exams', 'subject_id:subjects');

create table public.study_sessions (like app_private.record_base including all,
  subject_id uuid not null, starts_at timestamptz not null,
  duration_minutes int not null check (duration_minutes between 1 and 1440),
  topic text, is_review boolean not null default false,
  difficulty smallint check (difficulty between 1 and 5));
select app_private.setup_record_table('study_sessions', 'subject_id:subjects');

-- ---------- treinos e sono ----------
create table public.workouts (like app_private.record_base including all,
  modality text not null check (btrim(modality) <> ''), starts_at timestamptz not null,
  duration_minutes int check (duration_minutes between 1 and 1440),
  exercises jsonb not null default '[]' check (jsonb_typeof(exercises) = 'array'), notes text);
select app_private.setup_record_table('workouts');

create table public.sleep_logs (like app_private.record_base including all,
  slept_at timestamptz not null, woke_at timestamptz not null,
  quality smallint check (quality between 1 and 5), notes text,
  check (woke_at > slept_at and woke_at - slept_at <= interval '24 hours'));
select app_private.setup_record_table('sleep_logs');

-- ---------- assistente ----------
create table public.assistant_memories (like app_private.record_base including all,
  category text not null default 'preference', content text not null check (btrim(content) <> ''));
select app_private.setup_record_table('assistant_memories');

-- Conversas nunca são compartilháveis: não têm coluna de visibilidade.
create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (id, user_id));
create index on public.ai_conversations (user_id, updated_at desc);
create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  user_id uuid not null default auth.uid(),
  role text not null check (role in ('user', 'assistant', 'tool')),
  content text not null default '', tool_data jsonb,
  created_at timestamptz not null default now(),
  foreign key (conversation_id, user_id) references public.ai_conversations (id, user_id) on delete cascade);
create index on public.ai_messages (conversation_id, created_at);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null, title text not null, body text,
  record_table text, record_id uuid,
  scheduled_for timestamptz, sent_at timestamptz, read_at timestamptz,
  created_at timestamptz not null default now());
create index on public.notifications (user_id, created_at desc);

do $$ declare t text; begin
  foreach t in array array['ai_conversations', 'ai_messages', 'notifications'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy proprio on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
