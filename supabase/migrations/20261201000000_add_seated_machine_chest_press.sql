-- Register the catalog entry before clients sync sets for this exercise.
insert into public.exercises (id, name_zh, body_part, sort_order, is_active, created_at, updated_at)
select 'seatedMachineChestPress', '坐姿器械推胸', '胸', coalesce(max(sort_order), 0) + 1, true, now(), now()
from public.exercises
on conflict (id) do nothing;

insert into public.exercise_muscle_weights (exercise_id, muscle_id, weight, created_at, updated_at)
select 'seatedMachineChestPress', muscle_id, weight, now(), now()
from (values
  ('upper_chest', 0.50),
  ('middle_chest', 1.00),
  ('lower_chest', 0.50),
  ('anterior_deltoid', 0.25),
  ('triceps_lateral_head', 0.50),
  ('triceps_medial_head', 0.50),
  ('triceps_long_head', 0.25)
) as weights (muscle_id, weight)
on conflict (exercise_id, muscle_id) do nothing;
