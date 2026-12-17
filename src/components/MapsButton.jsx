export default function MapsButton({ url, label = 'Open saved list', small = false }) {
  const cls = `maps-btn${small ? ' maps-btn--small' : ''}`
  const icon = (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"
      />
    </svg>
  )
  // Hidden until a link is added in src/data/trips.js
  if (!url) return null
  return (
    <a className={cls} href={url} target="_blank" rel="noreferrer">
      {icon}
      {label}
    </a>
  )
}
