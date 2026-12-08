import { useState } from 'react'
import { Check, Coins, Lock, Trophy } from 'lucide-react'
import { Avatar, SKINS } from '../components/avatar'
import { useRewards } from '../components/rewardPop'
import { Bar, Btn, Card, Empty, Header, Tabs, cx, useRun, useToast } from '../components/ui'
import { fmt, today } from '../lib/dates'
import { EARN_GUIDE, SHOP, SLOTS, STAGES, STREAK_MILESTONES, type ShopItem } from '../lib/rewards'
import { uid } from '../lib/seed'
import { useStore } from '../lib/store'

type Tab = 'earn' | 'shop' | 'badges' | 'history'

export default function Rewards() {
  const { data, profile, save } = useStore()
  const r = useRewards()
  const run = useRun()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('earn')
  const owned = new Set(data.reward_purchases.map(p => p.item_id))
  const equipped = profile.equipped ?? {}

  const equip = (slot: string, id: string | undefined) => run(() => save('profiles', { ...profile, equipped: { ...equipped, [slot]: id } }))
  async function buy(item: ShopItem) {
    if (owned.has(item.id)) return
    if (r.level.level < item.level) return toast(`Unlocks at level ${item.level}.`, 'err')
    if (r.coins < item.cost) return toast(`You need ${item.cost - r.coins} more coins.`, 'err')
    const ok = await run(() => save('reward_purchases', { id: uid(), item_id: item.id, cost: item.cost, date: today() }), `Bought ${item.name}`)
    if (ok) await equip(item.slot, item.id)
  }

  return (
    <div>
      <Header title="Rewards" right={
        <div className="flex items-center gap-1.5 rounded-full bg-card border border-line px-3 h-10 text-sm font-semibold tnum" aria-label={`${r.coins} coins`}>
          <Coins size={16} className="text-warn" /> {r.coins.toLocaleString()}
        </div>} />

      <Card className="mb-3">
        <div className="flex gap-3 items-center">
          <Avatar stage={r.stage.index} equipped={equipped} size={112} />
          <div className="flex-1 min-w-0">
            <div className="text-xs uppercase tracking-wide text-volt font-semibold">{r.stage.title}</div>
            <div className="text-3xl font-black tnum">Level {r.level.level}</div>
            <div className="text-xs text-mute tnum mb-1.5">{r.xp.toLocaleString()} XP total</div>
            <Bar value={r.level.into} max={r.level.needed} />
            <div className="text-xs text-mute mt-1.5 tnum">{r.level.toNext.toLocaleString()} XP to level {r.level.level + 1}</div>
            {r.stage.next && <div className="text-xs text-sky mt-0.5">New look at level {r.stage.next.from}</div>}
          </div>
        </div>
        <div className="flex gap-1.5 mt-3" role="radiogroup" aria-label="Skin tone">
          {SKINS.map(c => (
            <button key={c} role="radio" aria-checked={(equipped.skin ?? SKINS[1]) === c} aria-label={`Skin tone ${c}`} onClick={() => equip('skin', c)}
              className={cx('h-8 w-8 rounded-full border-2', (equipped.skin ?? SKINS[1]) === c ? 'border-volt' : 'border-line')} style={{ background: c }} />
          ))}
          <span className="text-[11px] text-mute self-center ml-1">Skin tone (free)</span>
        </div>
      </Card>

      <Tabs value={tab} onChange={setTab} options={[{ value: 'earn', label: 'Earn' }, { value: 'shop', label: 'Shop' }, { value: 'badges', label: 'Badges' }, { value: 'history', label: 'History' }]} />
      <div className="mt-3">
        {tab === 'earn' && (
          <>
            <Card className="mb-3 !p-0 divide-y divide-line/60">
              {EARN_GUIDE.map(g => (
                <div key={g.label} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm">{g.label}</div>
                    {g.note && <div className="text-[11px] text-mute">{g.note}</div>}
                  </div>
                  <div className="text-right text-xs tnum shrink-0"><div className="text-volt font-semibold">+{g.xp} XP</div><div className="text-warn">+{g.coins} coin{g.coins === 1 ? "" : "s"}</div></div>
                </div>
              ))}
            </Card>
            <Card className="mb-3">
              <div className="text-sm font-semibold mb-1">Streak bonuses</div>
              <p className="text-xs text-mute mb-2">Count scheduled workouts in a row. Recovery days never break a streak.</p>
              <div className="flex flex-wrap gap-1.5">
                {STREAK_MILESTONES.map(m => <span key={m.at} className="rounded-full bg-raised px-2.5 py-1 text-xs tnum">{m.at} in a row · <span className="text-volt">+{m.xp}</span> · <span className="text-warn">+{m.coins}</span></span>)}
              </div>
            </Card>
            <Card>
              <div className="text-sm font-semibold mb-2">Body stages</div>
              <div className="grid grid-cols-3 gap-2">
                {STAGES.map((st, i) => (
                  <div key={st.title} className={cx('rounded-xl border p-1.5 text-center', i === r.stage.index ? 'border-volt' : 'border-line/60', i > r.stage.index && 'opacity-50')}>
                    <div className="flex justify-center"><Avatar stage={i} equipped={equipped} size={64} label={`${st.title} stage`} /></div>
                    <div className="text-[11px] font-semibold leading-tight mt-1">{st.title}</div>
                    <div className="text-[10px] text-mute">Level {st.from}+</div>
                  </div>
                ))}
              </div>
            </Card>
          </>
        )}

        {tab === 'shop' && SLOTS.map(({ slot, label }) => {
          const items = SHOP.filter(i => i.slot === slot)
          const current = equipped[slot]
          return (
            <Card key={slot} className="mb-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold">{label}</span>
                {current && <button className="text-xs text-mute min-h-[32px] px-2" onClick={() => equip(slot, undefined)}>Take off</button>}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {items.map(item => {
                  const has = owned.has(item.id), on = current === item.id, locked = r.level.level < item.level
                  return (
                    <div key={item.id} className={cx('rounded-xl border p-2.5', on ? 'border-volt bg-volt/5' : 'border-line/60')}>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="h-6 w-6 rounded-md border border-line shrink-0" style={{ background: item.color }} />
                        <span className="text-sm leading-tight">{item.name}</span>
                      </div>
                      {has ? (
                        <button aria-label={on ? `${item.name} equipped` : `Equip ${item.name}`} onClick={() => equip(slot, on ? undefined : item.id)}
                          className={cx('w-full min-h-[36px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1', on ? 'bg-volt text-black' : 'bg-raised')}>
                          {on ? <><Check size={14} /> Wearing</> : 'Wear'}
                        </button>
                      ) : locked ? (
                        <div className="w-full min-h-[36px] rounded-lg bg-raised text-xs text-mute inline-flex items-center justify-center gap-1"><Lock size={12} /> Level {item.level}</div>
                      ) : (
                        <button aria-label={`Buy ${item.name}`} onClick={() => buy(item)} disabled={r.coins < item.cost}
                          className="w-full min-h-[36px] rounded-lg bg-raised text-xs font-semibold inline-flex items-center justify-center gap-1 disabled:opacity-50">
                          <Coins size={12} className="text-warn" /> {item.cost}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </Card>
          )
        })}

        {tab === 'badges' && (
          <div className="grid grid-cols-2 gap-2">
            {r.badges.map(b => (
              <Card key={b.id} className={cx('!p-3', !b.earned && 'opacity-50')}>
                <div className="flex items-center gap-2 mb-1">
                  <Trophy size={18} className={b.earned ? 'text-warn' : 'text-mute'} />
                  <span className="text-sm font-semibold leading-tight">{b.name}</span>
                </div>
                <p className="text-[11px] text-mute leading-snug">{b.desc}</p>
                <p className="text-[11px] mt-1 tnum">{b.earned ? <span className="text-volt">Earned {fmt(b.earned)}</span> : <span className="text-warn">+{b.coins} coins</span>}</p>
              </Card>
            ))}
          </div>
        )}

        {tab === 'history' && (r.events.length === 0 ? <Empty>No rewards yet. Finish a workout to earn your first.</Empty> : (
          <Card className="!p-0 divide-y divide-line/60">
            {r.events.slice(0, 100).map(e => (
              <div key={e.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="flex-1 min-w-0">
                  <div className="text-sm truncate">{e.label}</div>
                  <div className="text-[11px] text-mute">{fmt(e.date)}</div>
                </div>
                <div className="text-right text-xs tnum shrink-0">
                  {e.xp > 0 && <div className="text-volt font-semibold">+{e.xp} XP</div>}
                  {e.coins > 0 && <div className="text-warn">+{e.coins}</div>}
                </div>
              </div>
            ))}
          </Card>
        ))}
      </div>
    </div>
  )
}
