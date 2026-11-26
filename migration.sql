-- APC proposal signing: one signature record per proposal, an event log, and a private bucket for sealed PDFs.
-- RLS on with no policies: only the Vercel server (service role key) can read or write.
create table if not exists public.apc_signatures (
  proposal_id      text primary key,
  status           text not null check (status in ('signed','declined')),
  signer_name      text, signer_position text, signer_email text,
  method           text, initials text,
  signed_at        timestamptz not null default now(),
  ip text, ua text, tz text,
  original_hash    text, final_hash text, file_path text,
  decline_reason   text
);
alter table public.apc_signatures enable row level security;
create table if not exists public.apc_events (
  id bigserial primary key,
  proposal_id text not null,
  type text not null, by_email text, note text, ip text, ua text,
  at timestamptz not null default now()
);
create index if not exists apc_events_proposal_idx on public.apc_events (proposal_id, at);
alter table public.apc_events enable row level security;
insert into storage.buckets (id, name, public, file_size_limit)
values ('apc-proposal', 'apc-proposal', false, 20971520)
on conflict (id) do nothing;
