type Season = {
  year: string
  apps: number
  goals: number
  assists: number
  rating: number | null
}

type Player = {
  name: string
  seasons: Season[]
  r50: number
  archivedStats?: boolean
}

type StatsMeta = {
  asOf: string
  seasonMatchDays: Record<string, number>
  ratingThreshold: number
}

export type Metric = 'rating' | 'goals' | 'assists' | 'apps'

const HISTORY_DECAY = 0.5
const RECENT_WINDOW = 50
const PRIOR_APPS = 8
const SHORTLIST_SIZE = 10

// Use the snapshot date, so visiting an older build never invents completed matches.
export function forecastSeasons(meta: StatsMeta) {
  const { asOf, seasonMatchDays } = meta
  const year = Number(asOf.slice(0, 4))
  const month = Number(asOf.slice(4, 6))
  const played = seasonMatchDays[year] || 0
  const history = Object.keys(seasonMatchDays).map(Number)
    .filter(y => y < year && seasonMatchDays[y] > 0).sort((a, b) => b - a).slice(0, 3)
  const days = history.map(y => seasonMatchDays[y])
  const typical = days.length ? days.reduce((a, b) => a + b, 0) / days.length : played
  const end = Date.UTC(year + 1, 0, 1)
  const remainingFraction = (end - Date.UTC(year, month - 1, Number(asOf.slice(6)) + 1)) /
    (end - Date.UTC(year, 0, 1))
  const remaining = Math.round(typical * remainingFraction)
  const current = { year, played, total: played ? played + remaining : Math.round(typical) }
  const next = { year: year + 1, played: 0, total: Math.round(typical) }

  // By December, include the almost complete season in next year's schedule estimate.
  if (month === 12 && played) {
    const recent = [current.total, ...days.slice(0, 2)]
    next.total = Math.round(recent.reduce((a, b) => a + b, 0) / recent.length)
  }
  if (!played && month !== 12) return [current]
  if (!remaining || !played) return [next]
  return month === 12 ? [next, current] : [current, next]
}

type Schedule = ReturnType<typeof forecastSeasons>[number]

function playerHistory(player: Player, meta: StatsMeta, latest: number) {
  const seasons = new Map(player.seasons.map(s => [Number(s.year), s]))
  const first = Math.min(...player.seasons.filter(s => s.apps > 0).map(s => Number(s.year)))
  let days = 0, apps = 0, goals = 0, assists = 0, points = 0, rated = 0
  for (const [key, count] of Object.entries(meta.seasonMatchDays)) {
    const y = Number(key)
    if (y < first || y > latest || !count) continue
    const weight = HISTORY_DECAY ** (latest - y)
    // After debut a missed season is evidence of absence, not missing data.
    days += count * weight
    const season = seasons.get(y)
    if (!season?.apps) continue
    apps += season.apps * weight
    goals += season.goals * weight
    assists += season.assists * weight
    if (season.rating != null) {
      points += season.rating * season.apps * weight
      rated += season.apps * weight
    }
  }
  return { player, seasons, days, apps, goals, assists, rated, points }
}

type Projection = {
  name: string
  recent: number
  played: number
  apps: number
  goals: number
  assists: number
  rating: number | null
}

function projectPlayers(players: Player[], meta: StatsMeta, schedule: Schedule, windowDays: number) {
  const year = Number(meta.asOf.slice(0, 4))
  const latest = meta.seasonMatchDays[year] ? year : year - 1
  const histories = players
    .filter(p => !p.archivedStats && p.seasons.some(s => s.apps > 0 && Number(s.year) >= latest - 1 && Number(s.year) <= latest))
    .map(p => playerHistory(p, meta, latest))
    .filter(h => h.apps > 0)
  if (!histories.length) return []
  const total = (key: 'apps' | 'goals' | 'assists' | 'points' | 'rated') =>
    histories.reduce((sum, h) => sum + h[key], 0)
  const teamApps = total('apps')
  const teamGoals = total('goals') / teamApps
  const teamAssists = total('assists') / teamApps
  const teamRating = total('points') / (total('rated') || 1)

  return histories.map(({ player, seasons, days, apps, goals, assists, rated, points }): Projection => {
    const current = schedule.played ? seasons.get(schedule.year) : undefined
    const played = current?.apps ?? 0
    const recent = Math.min(windowDays, player.r50)
    const attendance = (apps / days + recent / windowDays) / 2
    const extra = Math.min(1, attendance) * (schedule.total - schedule.played)
    // Shrink small samples towards the team rate. Keep already recorded results intact.
    const rate = (value: number, mean: number, sample = apps) =>
      (value + PRIOR_APPS * mean) / (sample + PRIOR_APPS)
    const futureRating = rate(points, teamRating, rated)
    const ratedApps = current?.rating == null ? 0 : played
    return {
      name: player.name, recent, played, apps: played + extra,
      goals: (current?.goals ?? 0) + extra * rate(goals, teamGoals),
      assists: (current?.assists ?? 0) + extra * rate(assists, teamAssists),
      rating: rated && ratedApps + extra > 0
        ? ((current?.rating ?? 0) * ratedApps + extra * futureRating) / (ratedApps + extra)
        : null,
    }
  })
}

// Plackett–Luce first-place shares. Count stats use relative gaps, ratings use
// point gaps. These sensitivity settings are heuristics, not fitted betting lines.
function rank(rows: Projection[], key: Metric, schedule: Schedule, threshold: number) {
  const remaining = schedule.total - schedule.played
  const leader = Math.max(0, ...rows.map(p => p.played))
  const uncertainty = Math.sqrt(remaining / schedule.total)
  const candidates = rows.filter(p => key === 'rating'
    ? p.rating != null && Math.round(p.apps) >= threshold
    : p[key] > 0)
  const scores = candidates.map(p => {
    if (key === 'apps' && p.played + remaining < leader) return -Infinity
    const score = key === 'rating' ? p.rating! / 0.28 : Math.log(p[key]) * (key === 'apps' ? 5 : 3)
    return score / uncertainty
  })
  const max = Math.max(...scores)
  const weights = scores.map(score => Math.exp(score - max))
  const sum = weights.reduce((a, b) => a + b, 0)
  return candidates.map((p, i) => ({
    ...p, value: p[key]!, probability: weights[i] / sum,
  })).sort((a, b) => b.probability - a.probability || b.value - a.value || a.name.localeCompare(b.name, 'zh'))
    .slice(0, SHORTLIST_SIZE)
}

export function forecastOdds(players: Player[], meta: StatsMeta, schedule: Schedule, includeJiangKe = false) {
  // Filter before computing team rates, the attendance leader and the odds denominator.
  // Roster identity is the canonical name, since shirt numbers can be reassigned.
  const field = includeJiangKe ? players : players.filter(player => player.name !== '姜珂')
  const windowDays = Math.min(RECENT_WINDOW, Object.values(meta.seasonMatchDays).reduce((a, b) => a + b, 0))
  const threshold = Math.floor(schedule.total * meta.ratingThreshold) + 1
  const rows = windowDays ? projectPlayers(field, meta, schedule, windowDays) : []
  const board = (key: Metric) => rank(rows, key, schedule, threshold)
  return {
    threshold, windowDays,
    boards: { rating: board('rating'), goals: board('goals'), assists: board('assists'), apps: board('apps') },
  }
}
