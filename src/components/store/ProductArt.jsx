import { useId } from 'react'

/**
 * Ilustrações vetoriais com linhas de camada, coloridas pelo filamento escolhido.
 * Cada parte é [caminho SVG, sombra]: sombra < 0 escurece, > 0 clareia.
 */
const poly = (...points) => `M${points.map((p) => p.join(' ')).join('L')}Z`
const rect = (x, y, w, h, r = 8) =>
  `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${-(w - 2 * r)}q${-r} 0 ${-r} ${-r}v${-(h - 2 * r)}q0 ${-r} ${r} ${-r}Z`
const oval = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`

function vase() {
  const rows = [
    [90, [140, 168, 232, 260]],
    [170, [102, 160, 250, 298]],
    [268, [122, 150, 242, 278]],
    [332, [148, 174, 226, 252]],
  ]
  const shades = [[-0.18, 0.12, -0.08], [0.06, -0.04, -0.28], [-0.26, 0.16, -0.14]]
  const parts = []
  for (let r = 0; r < 3; r += 1) {
    const [y1, a] = rows[r]
    const [y2, b] = rows[r + 1]
    for (let c = 0; c < 3; c += 1) {
      parts.push([poly([a[c], y1], [a[c + 1], y1], [b[c + 1], y2], [b[c], y2]), shades[r][c]])
    }
  }
  parts.push([oval(200, 90, 60, 13), -0.45])
  return parts
}

const headset = () => [
  [oval(200, 322, 104, 24), -0.2],
  [oval(200, 312, 104, 24), 0.08],
  [rect(180, 118, 40, 198, 10), -0.06],
  [rect(204, 118, 16, 198, 6), -0.24],
  ['M104 128Q110 66 200 64Q290 66 296 128L272 138Q262 100 200 98Q138 100 128 138Z', 0.1],
  ['M128 138Q138 100 200 98Q262 100 272 138L262 142Q250 116 200 114Q150 116 138 142Z', -0.25],
]

const robot = () => [
  [rect(154, 64, 92, 74, 20), 0.06],
  [rect(170, 84, 60, 26, 12), -0.55],
  [oval(186, 97, 6, 6), 0.9],
  [oval(214, 97, 6, 6), 0.9],
  [rect(188, 136, 24, 18, 4), -0.35],
  [rect(146, 152, 108, 96, 18), -0.04],
  [rect(172, 172, 56, 40, 8), -0.2],
  [oval(134, 170, 16, 16), -0.3],
  [oval(266, 170, 16, 16), -0.3],
  [rect(106, 182, 32, 52, 14), 0.08],
  [rect(262, 182, 32, 52, 14), -0.16],
  [oval(122, 250, 17, 17), -0.05],
  [oval(278, 250, 17, 17), -0.22],
  [rect(164, 248, 30, 20, 5), -0.35],
  [rect(206, 248, 30, 20, 5), -0.35],
  [rect(154, 268, 40, 52, 12), 0.06],
  [rect(206, 268, 40, 52, 12), -0.14],
  [rect(142, 316, 56, 24, 10), -0.08],
  [rect(202, 316, 56, 24, 10), -0.24],
]

function hexCup(cx, top, height, r = 52) {
  const dx = r * 0.5
  const dy = r * 0.38
  const hex = (y, k = 1) =>
    poly(
      [cx - r * k, y], [cx - dx * k, y - dy * k], [cx + dx * k, y - dy * k],
      [cx + r * k, y], [cx + dx * k, y + dy * k], [cx - dx * k, y + dy * k],
    )
  const bottom = top + height
  return [
    [poly([cx - r, top], [cx - dx, top + dy], [cx - dx, bottom + dy], [cx - r, bottom]), 0.08],
    [poly([cx - dx, top + dy], [cx + dx, top + dy], [cx + dx, bottom + dy], [cx - dx, bottom + dy]), -0.08],
    [poly([cx + dx, top + dy], [cx + r, top], [cx + r, bottom], [cx + dx, bottom + dy]), -0.26],
    [hex(top), 0.18],
    [hex(top, 0.76), -0.42],
  ]
}

const hexOrganizer = () => [...hexCup(200, 108, 196), ...hexCup(122, 188, 124), ...hexCup(278, 224, 88)]

function lamp() {
  const parts = [[oval(200, 330, 66, 16), -0.35], [rect(138, 308, 124, 22, 6), -0.28]]
  for (let i = 0; i < 20; i += 1) {
    const t = i / 19
    const y = 306 - i * 12
    const half = 54 + Math.sin(t * Math.PI) * 48
    const skew = Math.sin(i * 0.55) * 13
    parts.push([
      poly([200 - half + skew, y - 12], [200 + half + skew, y - 12], [200 + half - skew * 0.4, y], [200 - half - skew * 0.4, y]),
      Math.cos(i * 0.55) * 0.2,
    ])
  }
  parts.push([oval(200 + Math.sin(19 * 0.55) * 13, 66, 54, 11), -0.4])
  return parts
}

const stand = () => [
  [poly([86, 292], [262, 252], [332, 288], [154, 336]), 0.14],
  [poly([86, 292], [154, 336], [154, 354], [86, 310]), -0.12],
  [poly([154, 336], [332, 288], [332, 306], [154, 354]), -0.28],
  [poly([150, 272], [196, 86], [304, 112], [262, 290]), -0.02],
  [poly([304, 112], [318, 120], [276, 296], [262, 290]), -0.3],
  [oval(236, 168, 24, 30), -0.35],
  [poly([112, 292], [244, 262], [270, 276], [138, 310]), -0.18],
  [poly([112, 276], [138, 294], [138, 310], [112, 292]), 0.04],
  [poly([138, 294], [270, 260], [270, 276], [138, 310]), 0.2],
]

export const ART_SHAPES = { vase, headset, robot, hex: hexOrganizer, lamp, stand }
export const ART_LABELS = {
  vase: 'Vaso facetado',
  headset: 'Suporte de headset',
  robot: 'Robô articulado',
  hex: 'Organizador hexagonal',
  lamp: 'Luminária espiral',
  stand: 'Suporte inclinado',
}

const VIEWS = { front: '0 0 400 400', detail: '110 130 180 180', plate: '-60 -40 520 520' }

export default function ProductArt({ art, view = 'front', color = '#2f62d9', finish = 'fosco', printing = false, label }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const parts = (ART_SHAPES[art] ?? ART_SHAPES.vase)()
  const glossy = finish === 'brilho'

  return (
    <svg viewBox={VIEWS[view] ?? VIEWS.front} role="img" aria-label={label} className="size-full">
      <defs>
        <pattern id={`${id}-layers`} width="8" height="6" patternUnits="userSpaceOnUse">
          <rect y="4.4" width="8" height="1.6" fill="#000" opacity={glossy ? 0.04 : 0.17} />
          <rect y="0" width="8" height="1" fill="#fff" opacity={glossy ? 0.08 : 0.2} />
        </pattern>
        <pattern id={`${id}-carbon`} width="11" height="9" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.9" fill="#fff" opacity="0.35" />
          <circle cx="7" cy="6" r="0.7" fill="#fff" opacity="0.22" />
        </pattern>
        <linearGradient id={`${id}-gloss`} x1="0" x2="1">
          <stop offset="0.2" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.36" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        {printing && (
          <clipPath id={`${id}-clip`}>
            <rect className="print-reveal" x="0" y="45" width="400" height="320" />
          </clipPath>
        )}
      </defs>

      <ellipse cx="200" cy="348" rx="128" ry="17" fill="#000" opacity="0.14" />

      <g clipPath={printing ? `url(#${id}-clip)` : undefined}>
        {parts.map(([d, shade], index) => (
          <g key={index} opacity={glossy ? 0.9 : 1}>
            <path d={d} fill={color} />
            {shade !== 0 && <path d={d} fill={shade > 0 ? '#fff' : '#000'} opacity={Math.abs(shade)} />}
            <path d={d} fill={`url(#${id}-layers)`} />
            {finish === 'carbono' && <path d={d} fill={`url(#${id}-carbon)`} />}
            {glossy && <path d={d} fill={`url(#${id}-gloss)`} />}
            <path d={d} fill="none" stroke="var(--art-edge)" strokeWidth="1" />
          </g>
        ))}
      </g>

      {printing && (
        <g className="print-head">
          <rect x="40" y="346" width="320" height="2" fill="var(--brand-secondary)" opacity="0.8" />
          <path d="M318 320h28v14l-10 11h-8l-10-11Z" fill="var(--brand-secondary)" />
        </g>
      )}
    </svg>
  )
}
