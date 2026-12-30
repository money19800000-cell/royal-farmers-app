import test from 'node:test'
import assert from 'node:assert/strict'
import { forecastOdds, forecastSeasons } from '../seasonOdds.ts'

const snapshot = {
  asOf: '20261231',
  seasonMatchDays: { 2024: 100, 2025: 100, 2026: 100 },
  ratingThreshold: 0.25,
}
const player = (name, apps, r50, rating = 2) => ({
  name, r50, seasons: [{ year: '2026', apps, rating, goals: apps * 2, assists: apps }],
})
const forecast = (players, meta = snapshot, index = 0) =>
  forecastOdds(players, meta, forecastSeasons(meta)[index])

test('year boundary keeps the upcoming season and its projections until the first result', () => {
  const january = { ...snapshot, asOf: '20270101' }
  const roster = [player('甲', 70, 36), player('乙', 36, 15, 1)]
  assert.deepEqual(forecastSeasons(snapshot), [{ year: 2027, total: 100, played: 0 }])
  assert.deepEqual(forecastSeasons(january), forecastSeasons(snapshot))
  assert.deepEqual(forecast(roster, january), forecast(roster))
})

test('recent attendance shifts expected totals for players with identical season totals', () => {
  const { boards } = forecast([player('甲', 50, 45), player('乙', 50, 15)])
  for (const key of ['goals', 'assists', 'apps']) {
    const [a, b] = boards[key]
    assert.equal(a.name, '甲')
    assert.ok(a.value > b.value && a.probability > b.probability)
    assert.ok(Math.abs(a.probability + b.probability - 1) < 1e-10)
  }
  assert.equal(boards.rating[0].probability, 0.5)
})

test('rating requires more than 25% attendance and a recorded score', () => {
  const { boards, threshold } = forecast([
    player('25天', 26, 12, 3), player('26天', 26, 13, 1),
    player('缺分', 70, 32, null), player('零分', 60, 30, 0),
  ])
  assert.equal(threshold, 26)
  assert.deepEqual(boards.rating.map(p => p.name), ['26天', '零分'])
})

test('a missed season after debut lowers the attendance estimate', () => {
  const old = player('老球员', 40, 20)
  old.seasons.unshift({ ...old.seasons[0], year: '2024' })
  const { boards } = forecast([old, player('新人', 40, 20)])
  assert.ok(boards.apps[0].apps > boards.apps[1].apps)
  assert.equal(boards.apps[0].name, '新人')
})

test('live season preserves results, next year starts at zero, finished days cannot be played twice', () => {
  const live = { ...snapshot, asOf: '20270630', seasonMatchDays: { ...snapshot.seasonMatchDays, 2027: 50 } }
  const roster = [player('甲', 60, 40), player('乙', 20, 10)]
  roster[0].seasons.push({ year: '2027', apps: 40, goals: 230, assists: 120, rating: 3 })
  const [current, next] = forecastSeasons(live)
  assert.equal(current.year, 2027)
  assert.equal(next.year, 2028)
  const { boards } = forecast(roster, live)
  const leader = boards.goals[0]
  assert.equal(leader.played, 40)
  assert.ok(leader.apps > 40 && leader.apps <= 40 + current.total - current.played)
  assert.ok(leader.goals > 230 && leader.assists > 120 && leader.rating > 2 && leader.rating < 3)
  assert.equal(forecast(roster, live, 1).boards.goals[0].played, 0)
  const december = { ...live, asOf: '20271215', seasonMatchDays: { ...live.seasonMatchDays, 2027: 95 } }
  assert.equal(forecast(roster, december, 1).boards.apps[1].probability, 0)
})

test('shortlists exclude archived players and keep the probabilities of the entire field', () => {
  const players = Array.from({length: 12}, (_, i) => player(String(i), 50, 25))
  const { boards } = forecast([...players, { ...player('旧档案', 100, 50), archivedStats: true }])
  for (const rows of Object.values(boards)) {
    assert.equal(rows.length, 10)
    assert.equal(new Set(rows.map(p => p.name)).size, 10)
    assert.ok(rows.every(p => p.probability === 1 / 12))
  }
  assert.deepEqual(forecast([]).boards, { rating: [], goals: [], assists: [], apps: [] })
})

test('the default field excludes Jiang Ke before team averages and all four shortlists', () => {
  const others = Array.from({ length: 10 }, (_, i) => player('队员' + i, 50, 25, 1))
  others[0].num = '10'
  const star = { ...player('姜珂', 100, 50, 3), num: '10' }
  star.seasons[0].goals = 500
  star.seasons[0].assists = 500
  const roster = [star, ...others]
  const schedule = forecastSeasons(snapshot)[0]
  const without = forecast(roster)
  assert.deepEqual(without, forecast(others))
  const withStar = forecastOdds(roster, snapshot, schedule, true)
  for (const key of Object.keys(without.boards)) {
    const base = without.boards[key]
    const full = withStar.boards[key]
    assert.equal(base.length, 10)
    assert.equal(full.length, 10)
    assert.equal(full[0].name, '姜珂')
    assert.ok(base.every(p => p.name !== '姜珂' && p.probability === 0.1))
    assert.ok(full[1].probability < base[0].probability)
  }
  assert.deepEqual(forecast(roster), without)
})

test('a leading Jiang Ke cannot eliminate other attendance candidates in default mode', () => {
  const meta = { ...snapshot, asOf: '20261215', seasonMatchDays: { ...snapshot.seasonMatchDays, 2026: 96 } }
  const roster = [player('姜珂', 88, 46), player('甲', 60, 35), player('乙', 59, 33)]
  const { apps } = forecast(roster, meta, 1).boards
  assert.equal(apps.length, 2)
  assert.ok(apps.every(p => p.probability > 0))
  assert.ok(Math.abs(apps[0].probability + apps[1].probability - 1) < 1e-10)
})
