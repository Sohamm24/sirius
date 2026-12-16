-- Create private storage bucket for uploaded reconciliation files
insert into storage.buckets (id, name, public, file_size_limit)
values ('reconciliation-files', 'reconciliation-files', false, 52428800)
on conflict (id) do nothing;

-- Storage RLS policies: users can only access objects under <user_id>/...
drop policy if exists "Users can upload reconciliation files to own folder" on storage.objects;
create policy "Users can upload reconciliation files to own folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'reconciliation-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can read own reconciliation files" on storage.objects;
create policy "Users can read own reconciliation files"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'reconciliation-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can update own reconciliation files" on storage.objects;
create policy "Users can update own reconciliation files"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'reconciliation-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete own reconciliation files" on storage.objects;
create policy "Users can delete own reconciliation files"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'reconciliation-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Helper trigger for updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Reconciliations table (each job/run belongs to a user)
create table if not exists public.reconciliations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  team_id text not null default 'team-personal',
  template_id text not null,
  template_label text not null,
  run_name text not null,
  status text not null default 'queued',
  current_stage text not null default 'Queued',
  progress_pct integer not null default 0 check (progress_pct >= 0 and progress_pct <= 100),
  uploaded_sources jsonb not null default '[]'::jsonb,
  normalization_summary jsonb not null default '{}'::jsonb,
  metrics jsonb not null default '{}'::jsonb,
  agent_resolved_count integer not null default 0,
  total_transactions integer not null default 0,
  processed_transactions integer not null default 0,
  batches_total integer not null default 0,
  batches_completed integer not null default 0,
  stage_logs jsonb not null default '[]'::jsonb,
  matched_records jsonb not null default '[]'::jsonb,
  agent_resolved_cases jsonb not null default '[]'::jsonb,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_reconciliations_user_created
  on public.reconciliations (user_id, created_at desc);

create index if not exists idx_reconciliations_user_team
  on public.reconciliations (user_id, team_id, created_at desc);

alter table public.reconciliations enable row level security;

drop policy if exists "Users can select own reconciliations" on public.reconciliations;
create policy "Users can select own reconciliations"
  on public.reconciliations
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own reconciliations" on public.reconciliations;
create policy "Users can insert own reconciliations"
  on public.reconciliations
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own reconciliations" on public.reconciliations;
create policy "Users can update own reconciliations"
  on public.reconciliations
  for update
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own reconciliations" on public.reconciliations;
create policy "Users can delete own reconciliations"
  on public.reconciliations
  for delete
  to authenticated
  using (auth.uid() = user_id);

drop trigger if exists trg_reconciliations_updated_at on public.reconciliations;
create trigger trg_reconciliations_updated_at
  before update on public.reconciliations
  for each row
  execute procedure public.set_updated_at();

-- Exception queue cases requiring human review
create table if not exists public.review_cases (
  id uuid primary key default gen_random_uuid(),
  case_code text not null,
  reconciliation_id uuid not null references public.reconciliations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null,
  reason text not null,
  severity text not null default 'medium',
  amount_inr numeric(14, 2) not null default 0,
  status text not null default 'pending',
  ai_confidence numeric(5, 4),
  ai_suggestion text,
  threshold_reason text,
  discrepancy_summary text not null,
  expected_record jsonb not null default '{}'::jsonb,
  observed_record jsonb not null default '{}'::jsonb,
  decision_note text,
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_review_cases_recon
  on public.review_cases (reconciliation_id, created_at asc);

create index if not exists idx_review_cases_user
  on public.review_cases (user_id, status);

alter table public.review_cases enable row level security;

drop policy if exists "Users can select own review cases" on public.review_cases;
create policy "Users can select own review cases"
  on public.review_cases
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own review cases" on public.review_cases;
create policy "Users can insert own review cases"
  on public.review_cases
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own review cases" on public.review_cases;
create policy "Users can update own review cases"
  on public.review_cases
  for update
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own review cases" on public.review_cases;
create policy "Users can delete own review cases"
  on public.review_cases
  for delete
  to authenticated
  using (auth.uid() = user_id);

drop trigger if exists trg_review_cases_updated_at on public.review_cases;
create trigger trg_review_cases_updated_at
  before update on public.review_cases
  for each row
  execute procedure public.set_updated_at();

-- AI reconciliation evaluation results
create table if not exists public.reconciliation_evals (
  id uuid primary key default gen_random_uuid(),
  reconciliation_id uuid not null unique references public.reconciliations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  overall_eval_score numeric(5, 4) not null default 0,
  grounding_score numeric(5, 4) not null default 0,
  math_consistency_score numeric(5, 4) not null default 0,
  policy_compliance_score numeric(5, 4) not null default 0,
  judge_agreement_score numeric(5, 4) not null default 0,
  auto_accept_rate numeric(5, 4) not null default 0,
  hallucination_count integer not null default 0,
  total_evaluated_cases integer not null default 0,
  eval_breakdown jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_reconciliation_evals_user
  on public.reconciliation_evals (user_id, created_at desc);

alter table public.reconciliation_evals enable row level security;

drop policy if exists "Users can select own reconciliation evals" on public.reconciliation_evals;
create policy "Users can select own reconciliation evals"
  on public.reconciliation_evals
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own reconciliation evals" on public.reconciliation_evals;
create policy "Users can insert own reconciliation evals"
  on public.reconciliation_evals
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own reconciliation evals" on public.reconciliation_evals;
create policy "Users can update own reconciliation evals"
  on public.reconciliation_evals
  for update
  to authenticated
  using (auth.uid() = user_id);
