/** Collapse/expand chevron icon. */
export function CaretGlyph({ collapsed }) {
  return h(
    'svg',
    { viewBox: '0 0 12 12', width: 12, height: 12, className: 'gm-caret', 'aria-hidden': true },
    h('path', {
      d: collapsed ? 'M4.2 2.6 7.6 6l-3.4 3.4' : 'M2.6 4.2 6 7.6l3.4-3.4',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.4,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    }),
  )
}

/** Refresh circular arrow icon. */
export function RefreshGlyph() {
  return h(
    'svg',
    { viewBox: '0 0 16 16', width: 15, height: 15, 'aria-hidden': true, fill: 'none' },
    h('path', {
      d: 'M13 8a5 5 0 1 1-1.6-3.7M13 2.6V6h-3.4',
      stroke: 'currentColor',
      strokeWidth: 1.3,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    }),
  )
}
