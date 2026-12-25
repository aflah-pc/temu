-- =====================================================================
-- FrameForge AI Video Generator — Optional Supabase PostgreSQL Schema
-- Run this in Supabase SQL Editor (works right from your Android browser)
-- =====================================================================

create table if not exists public.video_jobs (
  id text primary key,
  user_id text not null default 'demo-local-user',
  type text not null check (type in ('text-to-video', 'image-to-video')),
  status text not null check (status in ('queued', 'processing', 'completed', 'failed', 'cancelled')),
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  stage_label text not null default 'Queued',
  prompt text not null,
  negative_prompt text,
  aspect_ratio text not null default '16:9' check (aspect_ratio in ('16:9', '9:16', '1:1', '4:3')),
  duration integer not null default 6 check (duration in (4, 6, 8, 10)),
  provider text not null default 'demo' check (provider in ('demo', 'local', 'hosted')),
  provider_model text not null,
  is_demo boolean not null default true,
  demo_notice text,
  source_image_url text,
  source_image_name text,
  video_url text,
  thumbnail_url text,
  download_url text,
  file_size_bytes bigint,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_video_jobs_user_created
  on public.video_jobs (user_id, created_at desc);

alter table public.video_jobs enable row level security;

-- Row Level Security: authenticated users manage only their own rows.
create policy "Users can view their own jobs"
  on public.video_jobs for select
  using (auth.uid()::text = user_id);

create policy "Users can insert their own jobs"
  on public.video_jobs for insert
  with check (auth.uid()::text = user_id);

create policy "Users can update their own jobs"
  on public.video_jobs for update
  using (auth.uid()::text = user_id);

create policy "Users can delete their own jobs"
  on public.video_jobs for delete
  using (auth.uid()::text = user_id);

-- =====================================================================
-- Billing, Credits & Unlimited Plan Tables
-- =====================================================================

create table if not exists public.credit_accounts (
  user_id text primary key,
  plan_id text not null default 'free' check (plan_id in ('free', 'pro', 'unlimited')),
  balance integer not null default 25 check (balance >= 0),
  is_unlimited boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.credit_transactions (
  id text primary key,
  user_id text not null,
  type text not null check (type in ('grant', 'spend', 'refund', 'plan_upgrade')),
  amount integer not null,
  description text not null,
  mode text not null default 'sandbox' check (mode in ('sandbox', 'razorpay', 'stripe')),
  reference_id text,
  created_at timestamptz not null default now()
);

create index if not exists idx_credit_tx_user_created
  on public.credit_transactions (user_id, created_at desc);

alter table public.credit_accounts enable row level security;
alter table public.credit_transactions enable row level security;

create policy "Users can view their own credit account"
  on public.credit_accounts for select
  using (auth.uid()::text = user_id);

create policy "Users can view their own credit transactions"
  on public.credit_transactions for select
  using (auth.uid()::text = user_id);
