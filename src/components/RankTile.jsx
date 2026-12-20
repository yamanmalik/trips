// "You're ranked #N" tile (home page and top of the leaderboard), with a large rank number on the right.
const first = (n = '') => n.split(' ')[0]

export function rankNote(board, me) {
  const n = me.countries
  const visited = `${n} ${n === 1 ? 'country' : 'countries'} visited`
  const ahead = board.filter((r) => r.countries > n).at(-1)
  if (ahead) return `${visited} · ${ahead.countries - n} behind ${first(ahead.display_name)}`
  const next = board.find((r) => r.countries < n)
  if (next && me.rank === 1) return `${visited} · ${n - next.countries} ahead of ${first(next.display_name)}`
  return visited
}

export default function RankTile({ board, profile, href }) {
  const me = board?.find((r) => r.is_me)
  let title = 'You’re ranked'
  let sub
  let rank = '?'
  let tier = ''
  if (me) {
    rank = `#${me.rank}`
    tier = me.rank <= 3 ? ` rank-tile--${me.rank}` : ''
    sub = rankNote(board, me)
  } else if (board === null) {
    title = 'Leaderboard'
    sub = 'Loading…'
    rank = ''
  } else if (!profile?.onboarded_at) {
    title = 'Add your countries'
    sub = 'See where you rank with friends'
  } else if (profile.show_on_leaderboard === false) {
    title = 'You’re hidden'
    sub = `${profile.countries?.length || 0} countries · turn it on in Edit my countries`
    rank = '–'
  } else {
    title = 'Not ranked yet'
    sub = 'Add a country to join the board'
  }
  const Tag = href ? 'a' : 'div'
  return (
    <Tag className={`rank-tile${tier}${me ? ' rank-tile--me' : ''}`} href={href}>
      <span className="kicker">Travel leaderboard</span>
      <strong className="rank-tile-title">{title}</strong>
      <span className="rank-tile-sub">{sub}</span>
      <span className="rank-tile-num" aria-label={me ? `Rank ${me.rank}` : undefined}>
        {rank}
      </span>
    </Tag>
  )
}
