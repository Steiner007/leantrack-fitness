/**
 * Rewards: XP, coins, levels and badges, all worked out from what's logged.
 *
 * Nothing here is stored except coin purchases, so rewards always match the
 * history: edit or delete a workout and its rewards follow. Workouts pay far
 * more than anything else; a full lifting day is worth about ten days of
 * weigh-ins.
 */
import { lowerIsBetter, rollingAvg } from './calc'
import { addDays, range, today, weekStart, weekday } from './dates'
import type { Data, Kind } from './types'

export type RewardKind =
  | 'workout' | 'sets' | 'pr' | 'weigh_in' | 'waist' | 'steps' | 'water'
  | 'checkin' | 'perfect_week' | 'streak' | 'badge'

export interface RewardEvent {
  /** Stable id, so the same event is recognised across recalculations. */
  id: string
  date: string
  kind: RewardKind
  label: string
  xp: number
  coins: number
}

/** What each action is worth. */
export const PAY = {
  lifting: { xp: 100, coins: 40 },
  cardio: { xp: 70, coins: 30 },
  recovery: { xp: 30, coins: 10 },
  set: { xp: 5, coins: 1 },
  pr: { xp: 30, coins: 15 },
  weigh_in: { xp: 10, coins: 3 },
  waist: { xp: 25, coins: 10 },
  steps: { xp: 15, coins: 5 },
  water: { xp: 10, coins: 3 },
  checkin: { xp: 30, coins: 15 },
  perfect_week: { xp: 200, coins: 100 },
} as const

/** Workout-streak milestones and their bonuses. Recovery days never break a streak. */
export const STREAK_MILESTONES: { at: number; xp: number; coins: number }[] = [
  { at: 3, xp: 50, coins: 25 }, { at: 6, xp: 100, coins: 50 }, { at: 12, xp: 200, coins: 100 },
  { at: 24, xp: 300, coins: 150 }, { at: 36, xp: 400, coins: 200 }, { at: 48, xp: 500, coins: 250 },
  { at: 72, xp: 750, coins: 400 },
]

/** Plain-language list for the "How to earn" card, biggest first. */
export const EARN_GUIDE: { label: string; xp: number; coins: number; note?: string }[] = [
  { label: 'Perfect week (every scheduled workout)', ...PAY.perfect_week },
  { label: 'Finish a lifting workout', ...PAY.lifting, note: 'plus every set below' },
  { label: 'Finish a cardio & abs workout', ...PAY.cardio, note: 'plus every set below' },
  { label: 'New personal record', ...PAY.pr, note: 'per exercise' },
  { label: 'Recovery walk or stretch', ...PAY.recovery },
  { label: 'Weekly check-in', ...PAY.checkin },
  { label: 'Log your waist', ...PAY.waist, note: 'once a week' },
  { label: 'Hit your step target', ...PAY.steps },
  { label: 'Log your weight', ...PAY.weigh_in },
  { label: 'Hit your water target', ...PAY.water },
  { label: 'Each set checked off', ...PAY.set },
]

// ---------- Levels ----------
/** Total XP needed to reach `level` (level 1 starts at 0; each level needs 50 more XP than the last). */
export const xpForLevel = (level: number) => 25 * (level - 1) * (level + 2)
export function levelFor(xp: number) {
  let level = 1
  while (xpForLevel(level + 1) <= xp) level++
  const floor = xpForLevel(level), next = xpForLevel(level + 1)
  return { level, into: xp - floor, needed: next - floor, toNext: next - xp }
}

/** Body stages for the avatar. It gets leaner and stronger as you level up. */
export const STAGES = [
  { from: 1, title: 'Couch Starter' },
  { from: 4, title: 'Gym Regular' },
  { from: 8, title: 'Getting Lean' },
  { from: 12, title: 'Strong & Steady' },
  { from: 17, title: 'Cut' },
  { from: 22, title: 'Shredded' },
] as const
export const stageFor = (level: number) => {
  let i = 0
  STAGES.forEach((s, n) => { if (level >= s.from) i = n })
  return { index: i, ...STAGES[i], next: STAGES[i + 1] ?? null }
}

// ---------- Badges ----------
export interface Badge { id: string; name: string; desc: string; coins: number; earned: string | null }
interface BadgeDef { id: string; name: string; desc: string; coins: number; test: (s: Stats) => string | null }
interface Stats {
  workoutDates: string[] // completed workouts (not recovery), oldest first
  prDates: string[]
  perfectWeeks: string[]
  bestStreakDates: Map<number, string> // streak length -> first date reached
  weighInDates: string[]
  waistDates: string[]
  lostByDate: { lost5: string | null; lost10: string | null; goal: string | null }
}
const nth = (arr: string[], n: number) => arr[n - 1] ?? null
const BADGES: BadgeDef[] = [
  { id: 'first_workout', name: 'First Rep', desc: 'Finish your first workout', coins: 25, test: s => nth(s.workoutDates, 1) },
  { id: 'workouts_10', name: 'Ten Down', desc: 'Finish 10 workouts', coins: 50, test: s => nth(s.workoutDates, 10) },
  { id: 'workouts_25', name: 'Quarter Century', desc: 'Finish 25 workouts', coins: 100, test: s => nth(s.workoutDates, 25) },
  { id: 'workouts_50', name: 'Fifty Strong', desc: 'Finish 50 workouts', coins: 200, test: s => nth(s.workoutDates, 50) },
  { id: 'workouts_72', name: 'Program Complete', desc: 'Finish 72 workouts — the full 12 weeks', coins: 400, test: s => nth(s.workoutDates, 72) },
  { id: 'first_pr', name: 'Personal Best', desc: 'Set your first personal record', coins: 25, test: s => nth(s.prDates, 1) },
  { id: 'prs_10', name: 'Record Breaker', desc: 'Set 10 personal records', coins: 75, test: s => nth(s.prDates, 10) },
  { id: 'prs_25', name: 'Getting Stronger', desc: 'Set 25 personal records', coins: 150, test: s => nth(s.prDates, 25) },
  { id: 'streak_6', name: 'On a Roll', desc: 'Reach a 6-workout streak', coins: 50, test: s => s.bestStreakDates.get(6) ?? null },
  { id: 'streak_24', name: 'Unstoppable', desc: 'Reach a 24-workout streak', coins: 150, test: s => s.bestStreakDates.get(24) ?? null },
  { id: 'perfect_1', name: 'Perfect Week', desc: 'Finish every scheduled workout in a week', coins: 50, test: s => nth(s.perfectWeeks, 1) },
  { id: 'perfect_4', name: 'Perfect Month', desc: 'Get 4 perfect weeks', coins: 150, test: s => nth(s.perfectWeeks, 4) },
  { id: 'weighins_30', name: 'Scale Regular', desc: 'Log your weight on 30 days', coins: 50, test: s => nth(s.weighInDates, 30) },
  { id: 'waist_4', name: 'Measured Up', desc: 'Log your waist 4 times', coins: 40, test: s => nth(s.waistDates, 4) },
  { id: 'lost_5', name: '5 Pounds Down', desc: '7-day average 5 lb below your start', coins: 100, test: s => s.lostByDate.lost5 },
  { id: 'lost_10', name: '10 Pounds Down', desc: '7-day average 10 lb below your start', coins: 200, test: s => s.lostByDate.lost10 },
  { id: 'goal', name: 'Goal Reached', desc: '7-day average at or below your goal weight', coins: 300, test: s => s.lostByDate.goal },
]

// ---------- Shop ----------
export type Slot = 'shirt' | 'shorts' | 'headband' | 'shoes' | 'gear' | 'background'
export interface ShopItem { id: string; slot: Slot; name: string; cost: number; level: number; color: string }
export const SLOTS: { slot: Slot; label: string }[] = [
  { slot: 'shirt', label: 'Shirt' }, { slot: 'shorts', label: 'Shorts' }, { slot: 'shoes', label: 'Shoes' },
  { slot: 'headband', label: 'Headband' }, { slot: 'gear', label: 'Gear' }, { slot: 'background', label: 'Background' },
]
/** The avatar starts in a plain grey shirt, navy shorts and white shoes. */
export const SHOP: ShopItem[] = [
  { id: 'shirt_red', slot: 'shirt', name: 'Red tee', cost: 60, level: 1, color: '#e5484d' },
  { id: 'shirt_blue', slot: 'shirt', name: 'Blue tee', cost: 60, level: 1, color: '#3e8ed0' },
  { id: 'shirt_black', slot: 'shirt', name: 'Black tank', cost: 150, level: 5, color: '#16181d' },
  { id: 'shirt_volt', slot: 'shirt', name: 'Volt tank', cost: 300, level: 10, color: '#b9f04a' },
  { id: 'shirt_gold', slot: 'shirt', name: 'Gold tank', cost: 800, level: 18, color: '#e6b422' },
  { id: 'shorts_black', slot: 'shorts', name: 'Black shorts', cost: 50, level: 1, color: '#1b1d22' },
  { id: 'shorts_red', slot: 'shorts', name: 'Red shorts', cost: 120, level: 4, color: '#c2353a' },
  { id: 'shorts_camo', slot: 'shorts', name: 'Olive shorts', cost: 200, level: 8, color: '#5e6b3a' },
  { id: 'shoes_red', slot: 'shoes', name: 'Red trainers', cost: 80, level: 2, color: '#e5484d' },
  { id: 'shoes_volt', slot: 'shoes', name: 'Volt trainers', cost: 250, level: 9, color: '#b9f04a' },
  { id: 'shoes_gold', slot: 'shoes', name: 'Gold trainers', cost: 600, level: 16, color: '#e6b422' },
  { id: 'band_red', slot: 'headband', name: 'Red headband', cost: 40, level: 1, color: '#e5484d' },
  { id: 'band_white', slot: 'headband', name: 'White headband', cost: 40, level: 1, color: '#f2f2f2' },
  { id: 'band_volt', slot: 'headband', name: 'Volt headband', cost: 150, level: 6, color: '#b9f04a' },
  { id: 'gear_bottle', slot: 'gear', name: 'Water bottle', cost: 70, level: 2, color: '#4db8f0' },
  { id: 'gear_dumbbell', slot: 'gear', name: 'Dumbbell', cost: 200, level: 6, color: '#9aa4b2' },
  { id: 'gear_kettlebell', slot: 'gear', name: 'Kettlebell', cost: 350, level: 11, color: '#2b2f36' },
  { id: 'gear_belt', slot: 'gear', name: 'Champion belt', cost: 1500, level: 22, color: '#e6b422' },
  { id: 'bg_sunset', slot: 'background', name: 'Sunset', cost: 120, level: 3, color: '#f08a4b' },
  { id: 'bg_ocean', slot: 'background', name: 'Ocean', cost: 120, level: 3, color: '#2f7fb5' },
  { id: 'bg_forest', slot: 'background', name: 'Forest', cost: 200, level: 7, color: '#2f6b45' },
  { id: 'bg_gold', slot: 'background', name: 'Gold arena', cost: 700, level: 15, color: '#c9971b' },
]
export const itemById = (id: string | undefined) => SHOP.find(i => i.id === id)

// ---------- Calculation ----------
const kindOn = (d: Data, date: string): Kind =>
  d.workout_templates.find(t => !t.archived && t.weekday === weekday(date))?.kind ?? 'recovery'

export interface RewardSummary {
  events: RewardEvent[] // newest first
  xp: number
  coinsEarned: number
  coinsSpent: number
  coins: number
  level: ReturnType<typeof levelFor>
  stage: ReturnType<typeof stageFor>
  badges: Badge[]
  todayXp: number
}

export function computeRewards(d: Data, asOf = today()): RewardSummary {
  const ev: RewardEvent[] = []
  const add = (e: RewardEvent) => { if (e.date <= asOf) ev.push(e) }
  const profile = d.profiles[0]

  // Workouts and sets.
  const sessions = [...d.workout_sessions].filter(s => s.date <= asOf).sort((a, b) => a.date.localeCompare(b.date) || a.started_at.localeCompare(b.started_at))
  const sessionById = new Map(sessions.map(s => [s.id, s]))
  const setsBySession = new Map<string, typeof d.exercise_sets>()
  for (const s of d.exercise_sets) {
    if (!sessionById.has(s.session_id)) continue
    const list = setsBySession.get(s.session_id) ?? []
    list.push(s)
    setsBySession.set(s.session_id, list)
  }
  const workoutDates: string[] = []
  const prDates: string[] = []
  const best = new Map<string, { w: number; r: number }>()
  const doneDates = new Set<string>()
  for (const s of sessions) {
    const sets = (setsBySession.get(s.id) ?? []).filter(x => x.completed)
    if (s.completed_at) {
      doneDates.add(s.date)
      const pay = PAY[s.kind]
      add({ id: `w:${s.id}`, date: s.date, kind: 'workout', label: `Finished ${s.name}`, ...pay })
      if (s.kind !== 'recovery') workoutDates.push(s.date)
    }
    if (sets.length) add({ id: `s:${s.id}`, date: s.date, kind: 'sets', label: `${sets.length} set${sets.length === 1 ? '' : 's'} · ${s.name}`, xp: sets.length * PAY.set.xp, coins: sets.length * PAY.set.coins })
    // Personal records: beating the best from an earlier session, once per exercise per session.
    const prsHere = new Set<string>()
    const sessionBest = new Map<string, { w: number; r: number }>()
    for (const x of sets) {
      if (x.weight_lb == null || x.reps == null || x.weight_lb <= 0) continue
      const inv = lowerIsBetter(x.exercise_name)
      const prior = best.get(x.exercise_name)
      const beats = (a: { w: number; r: number }, b: { w: number; r: number }) => (inv ? a.w < b.w : a.w > b.w) || (a.w === b.w && a.r > b.r)
      const cand = { w: x.weight_lb, r: x.reps }
      if (prior && beats(cand, prior)) prsHere.add(x.exercise_name)
      const sb = sessionBest.get(x.exercise_name)
      if (!sb || beats(cand, sb)) sessionBest.set(x.exercise_name, cand)
    }
    for (const name of prsHere) {
      add({ id: `pr:${s.id}:${name}`, date: s.date, kind: 'pr', label: `New PR · ${name}`, ...PAY.pr })
      prDates.push(s.date)
    }
    for (const [name, v] of sessionBest) {
      const prior = best.get(name)
      const inv = lowerIsBetter(name)
      if (!prior || (inv ? v.w < prior.w : v.w > prior.w) || (v.w === prior.w && v.r > prior.r)) best.set(name, v)
    }
  }

  // Streaks and perfect weeks, walking day by day from the first workout.
  const firstDay = [...doneDates].sort()[0]
  const bestStreakDates = new Map<number, string>()
  const perfectWeeks: string[] = []
  if (firstDay) {
    let streak = 0
    for (const day of range(firstDay, asOf)) {
      const kind = kindOn(d, day)
      if (doneDates.has(day) && kind !== 'recovery') {
        streak++
        // Each milestone pays once per streak run, so it can be earned again after a break.
        for (const m of STREAK_MILESTONES) if (streak === m.at) add({ id: `st:${m.at}:${day}`, date: day, kind: 'streak', label: `${m.at}-workout streak`, xp: m.xp, coins: m.coins })
        if (!bestStreakDates.has(streak)) bestStreakDates.set(streak, day)
      } else if (kind !== 'recovery' && day !== asOf) streak = 0
    }
    // Perfect weeks: every non-recovery day of a Monday–Sunday week done.
    for (let wk = weekStart(firstDay); wk <= asOf; wk = addDays(wk, 7)) {
      const days = range(wk, addDays(wk, 6))
      const scheduled = days.filter(x => kindOn(d, x) !== 'recovery')
      if (!scheduled.length || !scheduled.every(x => doneDates.has(x))) continue
      const when = scheduled[scheduled.length - 1]
      if (when > asOf) continue
      perfectWeeks.push(when)
      add({ id: `pw:${wk}`, date: when, kind: 'perfect_week', label: 'Perfect week', ...PAY.perfect_week })
    }
  }

  // Daily habits.
  const weighInDates = [...new Set(d.weight_entries.map(w => w.date))].filter(x => x <= asOf).sort()
  for (const date of weighInDates) add({ id: `wi:${date}`, date, kind: 'weigh_in', label: 'Logged weight', ...PAY.weigh_in })
  const waistDates = [...new Set(d.body_measurements.filter(m => m.waist_in != null).map(m => m.date))].filter(x => x <= asOf).sort()
  const waistWeeks = new Set<string>()
  for (const date of waistDates) {
    const wk = weekStart(date)
    if (waistWeeks.has(wk)) continue
    waistWeeks.add(wk)
    add({ id: `wa:${wk}`, date, kind: 'waist', label: 'Logged waist', ...PAY.waist })
  }
  if (profile) {
    for (const n of d.daily_notes) {
      if (n.steps != null && profile.step_target > 0 && n.steps >= profile.step_target) add({ id: `sp:${n.date}`, date: n.date, kind: 'steps', label: `${n.steps.toLocaleString()} steps`, ...PAY.steps })
      if (profile.water_target_oz > 0 && n.water_oz >= profile.water_target_oz) add({ id: `wt:${n.date}`, date: n.date, kind: 'water', label: 'Hit water target', ...PAY.water })
    }
  }
  const checkinWeeks = new Set<string>()
  for (const c of [...d.weekly_checkins].sort((a, b) => a.date.localeCompare(b.date))) {
    const wk = weekStart(c.date)
    if (checkinWeeks.has(wk)) continue
    checkinWeeks.add(wk)
    add({ id: `ci:${wk}`, date: c.date, kind: 'checkin', label: 'Weekly check-in', ...PAY.checkin })
  }

  // Weight milestones use the 7-day average, not a single low day.
  const lostByDate = { lost5: null as string | null, lost10: null as string | null, goal: null as string | null }
  if (profile) {
    for (const date of weighInDates) {
      const avg = rollingAvg(d.weight_entries, date)
      if (avg == null) continue
      if (!lostByDate.lost5 && avg <= profile.start_weight_lb - 5) lostByDate.lost5 = date
      if (!lostByDate.lost10 && avg <= profile.start_weight_lb - 10) lostByDate.lost10 = date
      if (!lostByDate.goal && avg <= profile.goal_weight_lb) lostByDate.goal = date
    }
  }

  const stats: Stats = { workoutDates, prDates, perfectWeeks, bestStreakDates, weighInDates, waistDates, lostByDate }
  const badges: Badge[] = BADGES.map(b => ({ id: b.id, name: b.name, desc: b.desc, coins: b.coins, earned: b.test(stats) }))
  for (const b of badges) if (b.earned) add({ id: `b:${b.id}`, date: b.earned, kind: 'badge', label: `Badge · ${b.name}`, xp: 0, coins: b.coins })

  ev.sort((a, b) => b.date.localeCompare(a.date))
  const xp = ev.reduce((t, e) => t + e.xp, 0)
  const coinsEarned = ev.reduce((t, e) => t + e.coins, 0)
  const coinsSpent = d.reward_purchases.reduce((t, p) => t + p.cost, 0)
  const level = levelFor(xp)
  return {
    events: ev, xp, coinsEarned, coinsSpent, coins: coinsEarned - coinsSpent,
    level, stage: stageFor(level.level), badges,
    todayXp: ev.filter(e => e.date === asOf).reduce((t, e) => t + e.xp, 0),
  }
}
