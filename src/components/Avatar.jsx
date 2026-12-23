// iOS-contact-style initials circles. Colors are fixed per person so they match everywhere.
const COLORS = {
  yaman: '#5b6472',
  shehryar: '#7a5c48',
  fehaan: '#7a5c48',
  abeer: '#4f6b5a',
  abdullah: '#5a5a8a',
  mohib: '#8a5a6a',
  ammar: '#8a5a6a',
}
const FALLBACK = ['#5b6472', '#7a5c48', '#4f6b5a', '#5a5a8a', '#8a5a6a']

export function avatarColor(id = '') {
  if (COLORS[id]) return COLORS[id]
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return FALLBACK[h % FALLBACK.length]
}

export function Avatar({ person, size = 'md' }) {
  if (!person) return null
  return (
    <span className={`av av--${size}`} style={{ background: avatarColor(person.id) }} title={person.name}>
      {person.initials}
    </span>
  )
}

// Overlapping row of avatars. `glass` puts them on a frosted pill (for photos).
export function AvatarStack({ people, size = 'md', glass = false, label }) {
  if (!people?.length) return null
  const names = label || people.map((p) => p.name.split(' ')[0]).join(', ')
  return (
    <span className={`avs ${glass ? 'avs--glass' : ''}`} role="img" aria-label={names}>
      {people.map((p) => (
        <Avatar key={p.id} person={p} size={size} />
      ))}
    </span>
  )
}
