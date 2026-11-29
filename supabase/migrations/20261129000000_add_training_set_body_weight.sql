-- Apply this additive migration before deploying the client that reads the new column.
-- Existing records keep their original weight and have no recorded body weight.
alter table public.training_sets
  add column if not exists body_weight_kg numeric
    check (body_weight_kg > 0 and body_weight_kg < 'Infinity'::numeric);
