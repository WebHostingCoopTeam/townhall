-- Townhall beta signups + forum (Supabase / PostgREST data plane).
--
-- Canonical copy: supabase/migrations/20261213000000_beta_signups_forum.sql
-- The Helm chart embeds an identical copy at
-- charts/townhall/files/supabase-migration.sql and applies it with a
-- post-install/post-upgrade Job when the bundled Supabase is enabled.
-- For an external Supabase project, apply this file once with the
-- Supabase SQL editor or `supabase db push`. It is idempotent.
--
-- Scope boundary: ONLY beta signups and forum threads/replies live in
-- Supabase. Governance proposals, votes (including who voted on which
-- proposal/document), documents and the member roster stay in the
-- local LegitBlock ledger only and intentionally have no tables here.
-- forum_threads.linked_proposal_id is only the existing ID reference
-- to a LegitBlock proposal (the promote bridge), not vote data.
--
-- Access model: the Townhall server talks to PostgREST with the
-- service-role key (bypasses RLS). RLS is enabled with NO policies and
-- anon/authenticated grants are revoked, so the anon key can read and
-- write nothing. Beta signup is anonymous only through the Townhall
-- API (validation + honeypot + rate limit), never directly to PostgREST.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Beta signups: pending requests for review. No account is created by
-- a signup; on approval an administrator creates the LDAP account.
-- ---------------------------------------------------------------------
create table if not exists public.beta_signups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 254),
  organization text check (organization is null or char_length(organization) <= 160),
  desired_username text check (
    desired_username is null
    or desired_username ~ '^[a-z][a-z0-9._-]{1,63}$'
  ),
  use_case text check (use_case is null or char_length(use_case) <= 2000),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  source text not null default 'townhall-beta',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by text,
  notes text
);

create unique index if not exists beta_signups_email_unique
  on public.beta_signups (lower(email));
create index if not exists beta_signups_status_created_idx
  on public.beta_signups (status, created_at desc);

-- ---------------------------------------------------------------------
-- Forum threads/replies (mirrors @townhall/forum-core shapes).
-- author is the LDAP session identity snapshot the API resolved;
-- upvotes are forum likes only, not governance votes.
-- ---------------------------------------------------------------------
create table if not exists public.forum_threads (
  id text primary key,
  title text not null check (char_length(title) between 1 and 200),
  content text not null check (char_length(content) between 1 and 50000),
  category text not null default 'general'
    check (category in ('help', 'proposal_idea', 'general')),
  author jsonb not null,
  tags text[] not null default '{}',
  upvotes text[] not null default '{}',
  status text not null default 'open'
    check (status in ('open', 'solved', 'promoted_to_proposal', 'closed')),
  linked_proposal_id text,
  promoted_at timestamptz,
  promoted_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists forum_threads_updated_idx
  on public.forum_threads (updated_at desc);
create index if not exists forum_threads_category_status_idx
  on public.forum_threads (category, status);
create index if not exists forum_threads_tags_idx
  on public.forum_threads using gin (tags);
create unique index if not exists forum_threads_linked_proposal_unique
  on public.forum_threads (linked_proposal_id)
  where linked_proposal_id is not null;

create table if not exists public.forum_replies (
  id text primary key,
  thread_id text not null references public.forum_threads (id) on delete cascade,
  author jsonb not null,
  content text not null check (char_length(content) between 1 and 50000),
  upvotes text[] not null default '{}',
  is_accepted_answer boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists forum_replies_thread_created_idx
  on public.forum_replies (thread_id, created_at);

-- Deny-by-default: RLS on, no policies, no anon/authenticated grants.
-- The service role (server-only) bypasses RLS; nobody else gets in.
alter table public.beta_signups enable row level security;
alter table public.forum_threads enable row level security;
alter table public.forum_replies enable row level security;

revoke all on public.beta_signups from anon, authenticated;
revoke all on public.forum_threads from anon, authenticated;
revoke all on public.forum_replies from anon, authenticated;

grant all on public.beta_signups to service_role;
grant all on public.forum_threads to service_role;
grant all on public.forum_replies to service_role;

-- Ask PostgREST to reload its schema cache (bundled deployment).
notify pgrst, 'reload schema';
