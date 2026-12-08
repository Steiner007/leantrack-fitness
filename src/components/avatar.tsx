import { itemById } from '../lib/rewards'

/** Skin tones offered for free. */
export const SKINS = ['#f1c9a5', '#d9a47a', '#b07a52', '#7a4e33']

/**
 * The player's character: an original design that slims down and builds
 * muscle with each body stage (0–5), wearing whatever is equipped.
 */
export function Avatar({ stage, equipped = {}, size = 160, label }: {
  stage: number
  equipped?: Partial<Record<string, string>>
  size?: number
  label?: string
}) {
  const s = Math.max(0, Math.min(5, stage))
  // Body shape by stage: shoulders widen, belly and waist come in, arms thicken.
  const sw = [32, 34, 37, 40, 43, 46][s] // shoulder half-width
  const bw = [50, 43, 36, 31, 28, 27][s] // belly half-width
  const ww = [44, 38, 33, 29, 26, 24][s] // waist half-width
  const arm = [13, 14, 15.5, 17.5, 19.5, 21][s]
  const skin = equipped.skin ?? SKINS[1]
  const shirt = itemById(equipped.shirt)
  const shirtColor = shirt?.color ?? '#8a94a3'
  const tank = shirt ? /tank/i.test(shirt.name) : false
  const shorts = itemById(equipped.shorts)?.color ?? '#2c3e66'
  const shoes = itemById(equipped.shoes)?.color ?? '#f2f2f2'
  const band = itemById(equipped.headband)
  const gear = itemById(equipped.gear)
  const bg = itemById(equipped.background)?.color
  const cx = 100
  const torso = `M ${cx - sw} 96 Q ${cx - sw - 4} 100 ${cx - bw} 140 Q ${cx - bw - 2} 162 ${cx - ww} 172 L ${cx + ww} 172 Q ${cx + bw + 2} 162 ${cx + bw} 140 Q ${cx + sw + 4} 100 ${cx + sw} 96 Q ${cx} 88 ${cx - sw} 96 Z`
  const shade = 'rgba(0,0,0,0.18)'

  return (
    <svg viewBox="0 0 200 260" width={size} height={size * 1.3} role="img" aria-label={label ?? 'Your character'}>
      <defs>
        <linearGradient id="av-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={bg ?? '#1c2633'} />
          <stop offset="1" stopColor={bg ? '#0b0f14' : '#0f141b'} />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="192" height="252" rx="28" fill="url(#av-bg)" />
      <ellipse cx={cx} cy="246" rx="62" ry="7" fill="rgba(0,0,0,0.35)" />

      {/* legs */}
      <rect x={cx - ww + 4} y="200" width={ww - 8} height="38" rx="8" fill={skin} />
      <rect x={cx + 4} y="200" width={ww - 8} height="38" rx="8" fill={skin} />
      {/* shoes */}
      <ellipse cx={cx - ww / 2} cy="240" rx={ww / 2 + 6} ry="7" fill={shoes} />
      <ellipse cx={cx + ww / 2} cy="240" rx={ww / 2 + 6} ry="7" fill={shoes} />

      {/* arms (behind torso at the shoulder) */}
      {[-1, 1].map(side => {
        const x = cx + side * (sw + arm / 2 - 4)
        return (
          <g key={side}>
            <rect x={x - arm / 2} y="98" width={arm} height="78" rx={arm / 2} fill={skin} transform={`rotate(${side * (s < 2 ? 10 : 6)} ${x} 100)`} />
            {!tank && <rect x={x - arm / 2 - 1} y="96" width={arm + 2} height="30" rx={arm / 2} fill={shirtColor} transform={`rotate(${side * (s < 2 ? 10 : 6)} ${x} 100)`} />}
            {s >= 3 && <path d={`M ${x - arm / 4} 132 q ${arm / 4} -8 ${arm / 2} 0`} stroke={shade} strokeWidth="2" fill="none" transform={`rotate(${side * 6} ${x} 100)`} />}
          </g>
        )
      })}

      {/* torso / shirt */}
      <path d={torso} fill={shirtColor} />
      {tank && <path d={`M ${cx - sw + 6} 96 Q ${cx} 112 ${cx + sw - 6} 96`} fill={skin} />}
      {/* muscle definition shows through the shirt as the body gets leaner */}
      {s >= 3 && <path d={`M ${cx - 20} 118 q 20 8 40 0`} stroke={shade} strokeWidth="2.5" fill="none" />}
      {s >= 4 && <g stroke={shade} strokeWidth="2" fill="none">
        <line x1={cx} y1="124" x2={cx} y2="166" />
        <path d={`M ${cx - 14} 136 h 28 M ${cx - 13} 148 h 26 M ${cx - 12} 159 h 24`} />
      </g>}
      {s <= 1 && <path d={`M ${cx - bw + 10} 150 Q ${cx} ${162 + (1 - s) * 6} ${cx + bw - 10} 150`} stroke={shade} strokeWidth="2" fill="none" />}

      {/* shorts */}
      <path d={`M ${cx - ww - 2} 170 L ${cx + ww + 2} 170 L ${cx + ww + 1} 206 L ${cx + 3} 206 L ${cx} 190 L ${cx - 3} 206 L ${cx - ww - 1} 206 Z`} fill={shorts} />
      {gear?.id === 'gear_belt' && <g>
        <rect x={cx - ww - 3} y="164" width={ww * 2 + 6} height="12" rx="3" fill="#b8871a" />
        <rect x={cx - 13} y="160" width="26" height="20" rx="5" fill={gear.color} stroke="#8a6512" strokeWidth="2" />
      </g>}

      {/* neck and head */}
      <rect x={cx - 9} y="76" width="18" height="18" rx="6" fill={skin} />
      <circle cx={cx} cy="54" r="27" fill={skin} />
      <path d={`M ${cx - 27} 52 Q ${cx - 26} 24 ${cx} 25 Q ${cx + 26} 24 ${cx + 27} 52 Q ${cx + 18} 36 ${cx} 37 Q ${cx - 18} 36 ${cx - 27} 52 Z`} fill="#2a1f19" />
      {band && <rect x={cx - 28} y="38" width="56" height="8" rx="4" fill={band.color} />}
      <circle cx={cx - 9} cy="56" r="3" fill="#1b1b1b" />
      <circle cx={cx + 9} cy="56" r="3" fill="#1b1b1b" />
      <path d={`M ${cx - 8} 66 Q ${cx} ${s >= 2 ? 72 : 70} ${cx + 8} 66`} stroke="#1b1b1b" strokeWidth="2.5" fill="none" strokeLinecap="round" />

      {/* held gear, right hand */}
      {gear?.id === 'gear_bottle' && <g transform={`translate(${cx + sw + arm - 2} 160)`}>
        <rect x="-7" y="0" width="14" height="30" rx="4" fill={gear.color} /><rect x="-4" y="-5" width="8" height="6" rx="2" fill="#e6eef6" />
      </g>}
      {gear?.id === 'gear_dumbbell' && <g transform={`translate(${cx + sw + arm - 2} 178)`}>
        <rect x="-16" y="-3" width="32" height="6" rx="2" fill="#6b7480" />
        <rect x="-20" y="-10" width="8" height="20" rx="2" fill={gear.color} /><rect x="12" y="-10" width="8" height="20" rx="2" fill={gear.color} />
      </g>}
      {gear?.id === 'gear_kettlebell' && <g transform={`translate(${cx + sw + arm - 2} 186)`}>
        <path d="M -7 -14 Q 0 -24 7 -14" stroke={gear.color} strokeWidth="5" fill="none" /><circle cx="0" cy="0" r="14" fill={gear.color} />
      </g>}
    </svg>
  )
}
