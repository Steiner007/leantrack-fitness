export type Unit = 'reps' | 'sec' | 'min'
export type Kind = 'lifting' | 'cardio' | 'recovery'

interface Base { id: string; user_id?: string; created_at?: string }

export interface Profile extends Base {
  sex: string; age_range: string; height_in: number
  start_weight_lb: number; goal_weight_lb: number
  later_goal_low_lb: number | null; later_goal_high_lb: number | null
  activity_level: string; experience: string; gym: string
  workout_duration: string; training_schedule: string; main_goal: string
  weight_unit: 'lb' | 'kg'
  water_target_oz: number; step_target: number
  /** Shop items currently worn by the avatar, by slot. */
  equipped?: Partial<Record<string, string>>
}
export interface Program extends Base { name: string; start_date: string; weeks: number; is_active: boolean }
export interface Template extends Base { program_id: string | null; weekday: number; name: string; kind: Kind; archived: boolean }
export interface Exercise extends Base {
  template_id: string; name: string; sets: number; rep_low: number | null; rep_high: number | null
  unit: Unit; per_side: boolean; optional: boolean; instructions: string | null; position: number; archived: boolean
  /** Suggested weight for the first session, before any history exists (lb; per dumbbell for dumbbell lifts, assistance for assisted pull-ups). */
  start_weight_lb?: number | null
}
export interface Session extends Base {
  date: string; template_id: string | null; name: string; kind: Kind
  started_at: string; completed_at: string | null; notes: string | null
  exercise_notes: Record<string, string>
}
export interface SetRow extends Base {
  session_id: string; exercise_id: string | null; exercise_name: string; position: number
  set_number: number; target: string | null; unit: Unit
  weight_lb: number | null; reps: number | null; completed: boolean
}
export interface WeightEntry extends Base { date: string; weight_lb: number }
export interface Measurement extends Base {
  date: string; waist_in: number | null; chest_in: number | null; arms_in: number | null
  hips_in: number | null; thighs_in: number | null
}
export interface DailyNote extends Base { date: string; note: string | null; water_oz: number; steps: number | null }
export type ReminderKind = 'weigh_in' | 'workout' | 'waist' | 'review'
export interface Reminder extends Base { kind: ReminderKind; enabled: boolean; time_of_day: string; weekday: number | null }
export interface Checkin extends Base {
  date: string; week_number: number; avg_weight_lb: number | null; weekly_change_lb: number | null
  notes: string | null
}
/** A shop item bought with coins. */
export interface Purchase extends Base { item_id: string; cost: number; date: string }

export interface Tables {
  profiles: Profile; programs: Program; workout_templates: Template; exercises: Exercise
  workout_sessions: Session; exercise_sets: SetRow
  weight_entries: WeightEntry; body_measurements: Measurement
  daily_notes: DailyNote; reminder_preferences: Reminder; weekly_checkins: Checkin; reward_purchases: Purchase
}
export type TableName = keyof Tables
// Order matters: parents before children (used for inserts; reversed for deletes).
export const TABLES: TableName[] = [
  'profiles', 'programs', 'workout_templates', 'exercises', 'workout_sessions', 'exercise_sets',
  'weight_entries', 'body_measurements',
  'daily_notes', 'reminder_preferences', 'weekly_checkins', 'reward_purchases',
]
export type Data = { [K in TableName]: Tables[K][] }
export const emptyData = (): Data => Object.fromEntries(TABLES.map(t => [t, []])) as unknown as Data
