import { supabase } from '@/lib/supabase'

export interface ExerciseProfile {
  description: string
  legacyParametersPending?: boolean
}

interface ExerciseProfileRow {
  description: string | null
  fields: unknown
  updated_at: string
  version: number | string
}

function mergeLegacyParameters(row: ExerciseProfileRow | null): ExerciseProfile {
  const description = row?.description ?? ''
  if (!Array.isArray(row?.fields)) return { description }

  const lines = row.fields.flatMap((item) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return []

    const record = item as Record<string, unknown>
    const label = typeof record.label === 'string' ? record.label.trim() : ''
    const value = typeof record.value === 'string' ? record.value.trim() : ''

    if (!label && !value) return []
    return [label && value ? `${label}：${value}` : label || value]
  })

  if (!lines.length) return { description }

  return {
    description: [description.trimEnd(), lines.join('\n')].filter(Boolean).join('\n\n'),
    legacyParametersPending: true,
  }
}

export async function getExerciseProfile(
  userId: string,
  exerciseId: string,
): Promise<ExerciseProfile> {
  const client = supabase
  if (!client) throw new Error('尚未配置 Supabase')

  const read = () =>
    client
      .from('exercise_profiles')
      .select('description,fields,updated_at,version')
      .eq('user_id', userId)
      .eq('exercise_id', exerciseId)
      .maybeSingle<ExerciseProfileRow>()

  const { data: row, error } = await read()
  if (error) throw error

  const profile = mergeLegacyParameters(row)
  if (!row || !profile.legacyParametersPending) return profile

  // Move both values in the same write; do not overwrite a newer edit or a completed move.
  const { data: migrated, error: migrationError } = await client
    .from('exercise_profiles')
    .update({ description: profile.description, fields: [] })
    .eq('user_id', userId)
    .eq('exercise_id', exerciseId)
    .eq('updated_at', row.updated_at)
    .eq('version', row.version)
    .neq('fields', '[]')
    .select('description')
    .maybeSingle<{ description: string }>()

  if (migrationError) return profile
  if (migrated) return { description: migrated.description }

  const latest = await read()
  return latest.error ? profile : mergeLegacyParameters(latest.data)
}

export async function saveExerciseProfile(
  userId: string,
  exerciseId: string,
  description: string,
): Promise<void> {
  if (!supabase) throw new Error('尚未配置 Supabase')

  const { error } = await supabase.from('exercise_profiles').upsert(
    {
      user_id: userId,
      exercise_id: exerciseId,
      description: description.trim(),
      fields: [],
    },
    { onConflict: 'user_id,exercise_id' },
  )

  if (error) throw error
}
