import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Coins, Sparkles, Trophy } from 'lucide-react'
import { computeRewards } from '../lib/rewards'
import { useStore } from '../lib/store'
import { Avatar } from './avatar'
import { Btn } from './ui'

/** Rewards for the current data, recalculated whenever something is saved. */
export function useRewards() {
  const { data } = useStore()
  return useMemo(() => computeRewards(data), [data])
}

/**
 * Watches the rewards total and celebrates gains: a "+XP · +coins" pill for
 * ordinary gains, a pop-up for a new level. Nothing shows on first load or when
 * totals go down (an edit or a deleted workout).
 */
export function RewardPop() {
  const r = useRewards()
  const { profile } = useStore()
  const nav = useNavigate()
  const prev = useRef<{ xp: number; coins: number; level: number; badges: number } | null>(null)
  const [gain, setGain] = useState<{ xp: number; coins: number; badge?: string; key: number } | null>(null)
  const [levelUp, setLevelUp] = useState<number | null>(null)

  useEffect(() => {
    const badgeCount = r.badges.filter(b => b.earned).length
    const now = { xp: r.xp, coins: r.coinsEarned, level: r.level.level, badges: badgeCount }
    const p = prev.current
    prev.current = now
    if (!p) return
    const dxp = now.xp - p.xp, dc = now.coins - p.coins
    if (dxp > 0 || dc > 0) {
      const newBadge = badgeCount > p.badges ? r.badges.filter(b => b.earned).sort((a, b) => b.earned!.localeCompare(a.earned!))[0]?.name : undefined
      setGain({ xp: Math.max(0, dxp), coins: Math.max(0, dc), badge: newBadge, key: Date.now() })
    }
    if (now.level > p.level) setLevelUp(now.level)
  }, [r])

  useEffect(() => {
    if (!gain) return
    const t = setTimeout(() => setGain(null), 2600)
    return () => clearTimeout(t)
  }, [gain])

  return (
    <>
      {gain && (
        <div key={gain.key} role="status" aria-live="polite" className="fixed z-50 left-1/2 -translate-x-1/2 top-[max(16px,env(safe-area-inset-top))] pointer-events-none rise">
          <div className="flex items-center gap-2 rounded-full bg-raised border border-volt/50 shadow-xl px-4 py-2 text-sm font-semibold tnum">
            <Sparkles size={16} className="text-volt" />
            {gain.xp > 0 && <span className="text-volt">+{gain.xp} XP</span>}
            {gain.coins > 0 && <span className="text-warn inline-flex items-center gap-1"><Coins size={14} />+{gain.coins}</span>}
            {gain.badge && <span className="text-sky inline-flex items-center gap-1"><Trophy size={14} />{gain.badge}</span>}
          </div>
        </div>
      )}
      {levelUp != null && (
        <div className="fixed inset-0 z-[55] grid place-items-center p-6" role="dialog" aria-modal="true" aria-label={`Level ${levelUp}`}>
          <div className="absolute inset-0 bg-black/75" onClick={() => setLevelUp(null)} />
          <div className="rise relative w-full max-w-xs rounded-3xl bg-card border border-volt/40 p-5 text-center">
            <div className="text-xs uppercase tracking-widest text-volt font-semibold">Level up</div>
            <div className="text-4xl font-black my-1 tnum">Level {levelUp}</div>
            <div className="text-sm text-mute mb-2">{r.stage.title}</div>
            <div className="flex justify-center mb-3"><Avatar stage={r.stage.index} equipped={profile.equipped} size={130} /></div>
            <p className="text-sm text-mute mb-4">{r.stage.next ? `Your look changes again at level ${r.stage.next.from}.` : 'Top body stage reached.'} New shop items may be unlocked.</p>
            <div className="flex gap-2">
              <Btn className="flex-1" onClick={() => setLevelUp(null)}>Nice</Btn>
              <Btn className="flex-1" variant="primary" onClick={() => { setLevelUp(null); nav('/rewards') }}>Rewards</Btn>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
