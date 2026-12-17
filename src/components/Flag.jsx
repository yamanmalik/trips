// Small inline SVG flags (no external requests), rounded to match the site.
const FLAGS = {
  US: (
    <>
      <rect width="60" height="40" fill="#fff" />
      {[0, 2, 4, 6, 8, 10, 12].map((i) => (
        <rect key={i} y={(i * 40) / 13} width="60" height={40 / 13} fill="#b22234" />
      ))}
      <rect width="26" height={(40 / 13) * 7} fill="#3c3b6e" />
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2, 3, 4].map((c) => (
          <circle key={`${r}${c}`} cx={3 + c * 5 + (r % 2) * 2.5} cy={3.2 + r * 4.8} r="0.9" fill="#fff" />
        )),
      )}
    </>
  ),
  CA: (
    <>
      <rect width="60" height="40" fill="#fff" />
      <rect width="15" height="40" fill="#d52b1e" />
      <rect x="45" width="15" height="40" fill="#d52b1e" />
      <path
        fill="#d52b1e"
        d="M30 7l2.2 4.2 2.6-1.1-.9 6.4 3.9-4 .9 2.2 4.1-.8-1.4 4.4 1.8.9-5.9 4.6.8 2.4-5.9-.8.2 5.8h-2.8l.2-5.8-5.9.8.8-2.4-5.9-4.6 1.8-.9-1.4-4.4 4.1.8.9-2.2 3.9 4-.9-6.4 2.6 1.1z"
      />
    </>
  ),
  GB: (
    <>
      <rect width="60" height="40" fill="#012169" />
      <path d="M0 0l60 40M60 0L0 40" stroke="#fff" strokeWidth="8" />
      <path d="M0 0l60 40M60 0L0 40" stroke="#c8102e" strokeWidth="3" />
      <path d="M30 0v40M0 20h60" stroke="#fff" strokeWidth="12" />
      <path d="M30 0v40M0 20h60" stroke="#c8102e" strokeWidth="7" />
    </>
  ),
}

export default function Flag({ code }) {
  return (
    <svg className="flag" viewBox="0 0 60 40" width="24" height="16" aria-hidden="true">
      <defs>
        <clipPath id={`flag-${code}`}>
          <rect width="60" height="40" rx="6" />
        </clipPath>
      </defs>
      <g clipPath={`url(#flag-${code})`}>{FLAGS[code]}</g>
    </svg>
  )
}
