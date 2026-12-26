begin;

alter table public.weekly_plans add column is_enabled boolean not null default false;

-- At most one running plan, including when two devices try to activate at once.
create unique index weekly_plans_one_enabled_per_user
  on public.weekly_plans(user_id) where is_enabled;

create function public.weekly_plan_has_sets(p_schedule jsonb, p_exercises jsonb)
returns boolean language sql immutable security invoker set search_path = '' as $$
  select exists (
    select 1
    from jsonb_array_elements(case when jsonb_typeof(p_schedule->'cards') = 'array'
      then p_schedule->'cards' else '[]'::jsonb end) as cards(card)
    cross join lateral jsonb_array_elements(case when jsonb_typeof(card->'exercises') = 'array'
      then card->'exercises' else '[]'::jsonb end) as assigned(item)
    join jsonb_array_elements(case when jsonb_typeof(p_exercises) = 'array'
      then p_exercises else '[]'::jsonb end) as targets(goal)
      on goal->>'exerciseId' = item->>'exerciseId'
    where (p_schedule->'weekdayCardIds') ? (card->>'id')
      and (item->>'sets') ~ '^[1-9][0-9]*$'
      and (goal->>'plannedSets') ~ '^[1-9][0-9]*$'
  );
$$;

-- Match the previous Today lookup before checking for an empty schedule.
-- Never fall back to a different plan, or move anyone's cycle anchor.
with previous as (
  select distinct on (user_id) id
  from public.weekly_plans
  where start_date <= (now() at time zone 'Asia/Shanghai')::date
  order by user_id, created_at desc, id desc
)
update public.weekly_plans p set is_enabled = true
from previous
where p.id = previous.id and public.weekly_plan_has_sets(p.schedule, p.exercises);

alter table public.weekly_plans add constraint enabled_plan_requires_sets
  check (not is_enabled or public.weekly_plan_has_sets(schedule, exercises));

-- NULL start stops the running plan. All updates run with the caller's RLS.
create function public.set_weekly_plan_execution(
  p_plan uuid, p_start date, p_expected_plan uuid,
  p_expected_version timestamptz, p_target_version timestamptz
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  running public.weekly_plans%rowtype;
begin
  if owner_id is null or p_plan is null then raise exception 'Invalid account or plan'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 0));
  select * into running from public.weekly_plans
    where user_id = owner_id and is_enabled for update;
  if running.id is distinct from p_expected_plan
     or running.updated_at is distinct from p_expected_version
     or not exists (
       select 1 from public.weekly_plans
       where user_id = owner_id and id = p_plan and updated_at = p_target_version for update
     ) then raise exception 'PLAN_CHANGED'; end if;

  if p_start is null then
    if p_plan is distinct from running.id then raise exception 'PLAN_CHANGED'; end if;
  elsif p_start not between (now() at time zone 'UTC')::date - 7
                         and (now() at time zone 'UTC')::date + 1 then
    raise exception 'INVALID_CYCLE';
  end if;

  if running.id is not null and (p_start is null or running.id <> p_plan) then
    update public.weekly_plans set is_enabled = false, updated_at = now()
      where id = running.id and user_id = owner_id;
    if not found then raise exception 'PLAN_CHANGED'; end if;
  end if;
  if p_start is not null then
    update public.weekly_plans set is_enabled = true, start_date = p_start, updated_at = now()
      where id = p_plan and user_id = owner_id;
    if not found then raise exception 'PLAN_CHANGED'; end if;
  end if;
end;
$$;

revoke execute on function public.set_weekly_plan_execution(uuid,date,uuid,timestamptz,timestamptz)
  from public, anon;
grant execute on function public.set_weekly_plan_execution(uuid,date,uuid,timestamptz,timestamptz)
  to authenticated;

commit;
