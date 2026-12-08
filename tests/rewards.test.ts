import { describe, expect, it } from 'vitest'
import { addDays, range } from '../src/lib/dates'
import { PAY, computeRewards, levelFor, stageFor, xpForLevel } from '../src/lib/rewards'
import { buildSeed } from '../src/lib/seed'
import type { Data, SetRow } from '../src/lib/types'

const MON = '2026-11-16' // a Monday
let n = 0
function withWorkout(d: Data, date: string, opts: { done?: boolean; sets?: Partial<SetRow>[] } = {}): Data {
  const tpl = d.workout_templates.find(t => t.weekday === new Date(date + 'T12:00').getDay())!
  const id = `sess${++n}`
  return {
    ...d,
    workout_sessions: [...d.workout_sessions, { id, date, template_id: tpl.id, name: tpl.name, kind: tpl.kind, started_at: `${date}T17:00`, completed_at: opts.done === false ? null : `${date}T18:00`, notes: null, exercise_notes: {} }],
    exercise_sets: [...d.exercise_sets, ...(opts.sets ?? []).map((s, i) => ({ id: `${id}-${i}`, session_id: id, exercise_id: null, exercise_name: 'Leg press', position: 0, set_number: i + 1, target: null, unit: 'reps' as const, weight_lb: 200, reps: 10, completed: true, ...s }))],
  }
}

describe('levels', () => {
  it('needs 50 more XP for each level', () => {
    expect([1, 2, 3, 4].map(xpForLevel)).toEqual([0, 100, 250, 450])
    expect(levelFor(0)).toMatchObject({ level: 1, into: 0, needed: 100, toNext: 100 })
    expect(levelFor(99).level).toBe(1)
    expect(levelFor(100)).toMatchObject({ level: 2, into: 0, needed: 150 })
    expect(levelFor(260)).toMatchObject({ level: 3, into: 10, toNext: 190 })
  })
  it('changes body stage at the set levels', () => {
    expect([1, 3, 4, 8, 12, 17, 22, 40].map(l => stageFor(l).index)).toEqual([0, 0, 1, 2, 3, 4, 5, 5])
  })
})

describe('earning', () => {
  const seed = buildSeed()
  it('starts at zero', () => {
    const r = computeRewards(seed, MON)
    expect(r).toMatchObject({ xp: 0, coins: 0 })
    expect(r.badges.every(b => !b.earned)).toBe(true)
  })

  it('pays workouts far more than habits', () => {
    const d = withWorkout(seed, MON, { sets: Array(3).fill({}) })
    const r = computeRewards(d, MON)
    // lifting 100 + 3 sets x 5 = 115 XP; coins 40 + 3 + first-workout badge 25
    expect(r.xp).toBe(PAY.lifting.xp + 3 * PAY.set.xp)
    expect(r.coins).toBe(PAY.lifting.coins + 3 * PAY.set.coins + 25)
    expect(r.badges.find(b => b.id === 'first_workout')?.earned).toBe(MON)
    const habits = computeRewards({ ...seed, weight_entries: [{ id: 'w', date: MON, weight_lb: 175 }] }, MON)
    expect(habits.xp).toBe(PAY.weigh_in.xp)
    expect(r.xp).toBeGreaterThan(habits.xp * 10)
  })

  it('pays for sets in an unfinished workout but not the finish bonus', () => {
    const r = computeRewards(withWorkout(seed, MON, { done: false, sets: [{}, {}, { completed: false }] }), MON)
    expect(r.xp).toBe(2 * PAY.set.xp)
  })

  it('awards a PR once per exercise when an earlier best is beaten', () => {
    let d = withWorkout(seed, MON, { sets: [{ weight_lb: 200 }] })
    d = withWorkout(d, addDays(MON, 1), { sets: [{ weight_lb: 210 }, { weight_lb: 220 }] })
    const r = computeRewards(d, addDays(MON, 1))
    expect(r.events.filter(e => e.kind === 'pr')).toHaveLength(1)
    // Matching the best isn't a PR.
    const same = computeRewards(withWorkout(withWorkout(seed, MON, { sets: [{}] }), addDays(MON, 1), { sets: [{}] }), addDays(MON, 1))
    expect(same.events.filter(e => e.kind === 'pr')).toHaveLength(0)
  })

  it('gives streak bonuses and a perfect week, and recovery Sunday does not break it', () => {
    let d = seed
    for (const day of range(MON, addDays(MON, 5))) d = withWorkout(d, day) // Mon–Sat, all six scheduled days
    const r = computeRewards(d, addDays(MON, 6))
    expect(r.events.filter(e => e.kind === 'streak').map(e => e.label)).toEqual(['6-workout streak', '3-workout streak'])
    expect(r.events.filter(e => e.kind === 'perfect_week')).toHaveLength(1)
    expect(r.badges.find(b => b.id === 'perfect_1')?.earned).toBe(addDays(MON, 5))
    // Monday after: streak continues to 7, not reset by the recovery Sunday.
    const r2 = computeRewards(withWorkout(d, addDays(MON, 7)), addDays(MON, 7))
    expect(r2.events.filter(e => e.kind === 'streak')).toHaveLength(2)
  })

  it('resets the streak after a missed workout day', () => {
    let d = seed
    for (const day of [MON, addDays(MON, 1), addDays(MON, 3), addDays(MON, 4), addDays(MON, 5)]) d = withWorkout(d, day) // missed Wednesday
    const r = computeRewards(d, addDays(MON, 5))
    expect(r.events.filter(e => e.kind === 'streak').map(e => e.label)).toEqual(['3-workout streak'])
    expect(r.events.filter(e => e.kind === 'perfect_week')).toHaveLength(0)
  })

  it('pays waist once per week and steps/water only when the target is hit', () => {
    const d: Data = {
      ...seed,
      body_measurements: [MON, addDays(MON, 2)].map((date, i) => ({ id: `m${i}`, date, waist_in: 34, chest_in: null, arms_in: null, hips_in: null, thighs_in: null })),
      daily_notes: [
        { id: 'a', date: MON, note: null, water_oz: 96, steps: 8000 },
        { id: 'b', date: addDays(MON, 1), note: null, water_oz: 40, steps: 5000 },
      ],
    }
    const r = computeRewards(d, addDays(MON, 2))
    expect(r.xp).toBe(PAY.waist.xp + PAY.steps.xp + PAY.water.xp)
  })

  it('subtracts shop purchases from coins but never from XP', () => {
    const d = { ...withWorkout(seed, MON), reward_purchases: [{ id: 'p', item_id: 'band_red', cost: 40, date: MON }] }
    const r = computeRewards(d, MON)
    expect(r.coins).toBe(r.coinsEarned - 40)
    expect(r.xp).toBe(PAY.lifting.xp)
  })

  it('ignores future-dated entries and follows edits', () => {
    expect(computeRewards(withWorkout(seed, addDays(MON, 3)), MON).xp).toBe(0)
    const d = withWorkout(seed, MON)
    const removed = { ...d, workout_sessions: [] }
    expect(computeRewards(removed, MON).xp).toBe(0)
  })

  it('uses the 7-day average for weight-loss badges', () => {
    const entries = range(MON, addDays(MON, 6)).map((date, i) => ({ id: date, date, weight_lb: i === 6 ? 168 : 175 }))
    // One low day (168) shouldn't count as 5 lb down.
    expect(computeRewards({ ...seed, weight_entries: entries }, addDays(MON, 6)).badges.find(b => b.id === 'lost_5')?.earned).toBeNull()
    const lower = range(MON, addDays(MON, 6)).map(date => ({ id: date, date, weight_lb: 169.5 }))
    expect(computeRewards({ ...seed, weight_entries: lower }, addDays(MON, 6)).badges.find(b => b.id === 'lost_5')?.earned).toBe(MON)
  })
})
