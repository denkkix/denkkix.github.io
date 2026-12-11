/** QR Code apenas ilustrativo: não é legível por aplicativos de banco. */
export default function FakeQr({ seed }) {
  const size = 29
  let state = [...seed].reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) >>> 0, 7)
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 2 ** 32
  }
  const finders = [[0, 0], [size - 7, 0], [0, size - 7]]
  const reserved = (x, y) => finders.some(([fx, fy]) => x >= fx - 1 && x <= fx + 7 && y >= fy - 1 && y <= fy + 7)

  const cells = []
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (!reserved(x, y) && random() > 0.52) cells.push(`M${x} ${y}h1v1h-1z`)
    }
  }

  return (
    <svg viewBox={`-2 -2 ${size + 4} ${size + 4}`} className="size-48 rounded-xl border border-line bg-white" role="img" aria-label="QR Code PIX simulado" shapeRendering="crispEdges">
      <path d={cells.join('')} fill="#111827" />
      {finders.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y} width="7" height="7" fill="#111827" />
          <rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
          <rect x={x + 2} y={y + 2} width="3" height="3" fill="#111827" />
        </g>
      ))}
    </svg>
  )
}
