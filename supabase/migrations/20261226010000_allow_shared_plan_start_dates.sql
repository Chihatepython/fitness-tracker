-- A cycle anchor is not a plan identifier. Drafts and inactive plans may
-- share it; weekly_plans_one_enabled_per_user still limits execution.
begin;
set local lock_timeout = '5s';

alter table public.weekly_plans
  drop constraint if exists weekly_plans_user_id_start_date_key;

commit;
