import { useId, type CSSProperties } from 'react'

/**
 * The BrightArk seven-ray sun mascot as the assistant's avatar. Each state moves a different part of the sun
 * (styles in globals.css, `.ba-sun`):
 * - idle: gentle bob and blink
 * - listening (the user is typing): leans in, eyes look down at the input, rays stretch
 * - thinking (waiting for the reply): rays turn and pulse one after another, eyes look up
 * - talking (a reply just arrived): mouth opens and closes, small bounce
 * - error: rays droop and dim, frown, small shake
 * Reduced motion keeps each state's pose without the movement. Keep the ray count at seven, evenly spaced.
 */
export type AssistantAvatarState = 'idle' | 'listening' | 'thinking' | 'talking' | 'error'

const RAY = 'M500 42 C542 130 570 216 580 322 L420 322 C430 216 458 130 500 42 Z'
const RAY_ANGLES = Array.from({ length: 7 }, (_, i) => (360 / 7) * i)

export function AssistantAvatar({ state = 'idle', size = 40, className = '' }: { state?: AssistantAvatarState; size?: number; className?: string }) {
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '')
  return <svg viewBox="0 0 1000 1000" width={size} height={size} aria-hidden="true" focusable="false" data-state={state} className={`ba-sun ${className}`}>
    <defs>
      <radialGradient id={`${id}-face`} cx="42%" cy="36%" r="75%">
        <stop offset="0%" stopColor="#FFE7A8" /><stop offset="55%" stopColor="#FFCB57" /><stop offset="100%" stopColor="#FFAE2E" />
      </radialGradient>
      <linearGradient id={`${id}-ray`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFD166" /><stop offset="100%" stopColor="#F59A23" />
      </linearGradient>
    </defs>
    <g className="ba-sun-body">
      <g className="ba-sun-rays">
        {RAY_ANGLES.map((angle, i) => <g key={i} transform={`rotate(${angle.toFixed(3)} 500 500)`}>
          <path className="ba-sun-ray" d={RAY} fill={`url(#${id}-ray)`} style={{ '--ray': i } as CSSProperties} />
        </g>)}
      </g>
      <circle cx="500" cy="500" r="288" fill={`url(#${id}-face)`} />
      <ellipse cx="352" cy="562" rx="50" ry="29" fill="#FF9E7A" opacity="0.55" />
      <ellipse cx="648" cy="562" rx="50" ry="29" fill="#FF9E7A" opacity="0.55" />
      <g className="ba-sun-eyes">
        <g className="ba-sun-eye"><circle cx="398" cy="498" r="23" fill="#2B2118" /><circle cx="406" cy="490" r="7" fill="#fff" /></g>
        <g className="ba-sun-eye"><circle cx="602" cy="498" r="23" fill="#2B2118" /><circle cx="610" cy="490" r="7" fill="#fff" /></g>
      </g>
      <path className="ba-sun-smile" d="M452 552 Q500 592 548 552" fill="none" stroke="#3A2A1A" strokeWidth="11" strokeLinecap="round" />
      <path className="ba-sun-frown" d="M462 578 Q500 550 538 578" fill="none" stroke="#3A2A1A" strokeWidth="11" strokeLinecap="round" />
      <ellipse className="ba-sun-mouth" cx="500" cy="568" rx="30" ry="24" fill="#3A2A1A" />
    </g>
  </svg>
}
