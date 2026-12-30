import { forecastOdds, forecastSeasons } from './seasonOdds'

const AWARDS = {
  rating: { title: '最佳球员', stat: '场均评分', unit: '分', icon: 'M6 3h12v6a6 6 0 0 1-12 0z M6 5H2v2a5 5 0 0 0 5 5 M18 5h4v2a5 5 0 0 1-5 5 M12 15v5 M7 21h10' },
  goals: { title: '最佳射手', stat: '进球', unit: '球', icon: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0z M12 7.5l4.5 3.3-1.7 5.2H9.2l-1.7-5.2z M12 7.5V2 M16.5 10.8l5-1.6 M14.8 16l3 4 M9.2 16l-3 4 M7.5 10.8l-5-1.6' },
  assists: { title: '助攻王', stat: '助攻', unit: '次', icon: 'M3 19C5 11 10 8 15 8V3l7 7-7 7v-5c-5 0-9 3-12 7Z' },
  apps: { title: '出勤王', stat: '出勤', unit: '场', icon: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2z M7 3v4 M17 3v4 M3 10h18 M8.5 15l2.5 2.5 5-5' },
}

function oddsText(probability) {
  if (!probability) return '—'
  return probability < 1 / 9999 ? '>9999' : (1 / probability).toFixed(2)
}

function chanceText(probability) {
  if (probability > 0 && probability < 0.001) return '<0.1%'
  if (probability < 1 && probability > 0.9995) return '>99.9%'
  return (probability * 100).toFixed(1) + '%'
}

export function SeasonOddsPanel({ players, meta, onPlayerClick }) {
  const schedules = React.useMemo(() => forecastSeasons(meta), [meta])
  const [target, setTarget] = React.useState(schedules[0].year)
  const [metric, setMetric] = React.useState('rating')
  const [includeJiangKe, setIncludeJiangKe] = React.useState(false)
  const schedule = schedules.find(s => s.year === target)
  const { year, played, total } = schedule
  const { boards, threshold, windowDays } = React.useMemo(
    () => forecastOdds(players, meta, schedule, includeJiangKe),
    [players, meta, schedule, includeJiangKe]
  )
  const rows = boards[metric]
  const award = AWARDS[metric]
  const asOf = meta.asOf.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3')
  const seasonName = s => s.year + (s.played ? ' 赛季进行中' : ' 季前预测')

  return <section className="section odds" aria-labelledby="odds-title">
    <div className="container">
      <div className="section__head">
        <div>
          <span className="section__eyebrow">SEASON ODDS</span>
          <h2 className="section__title" id="odds-title">{year} 赛季赔率预测</h2>
        </div>
        <div className="odds-field" role="group" aria-label="预测范围">
          {[false, true].map(include => (
            <button key={String(include)} type="button" aria-pressed={includeJiangKe === include}
              aria-controls="odds-awards odds-board" onClick={() => setIncludeJiangKe(include)}>
              {include ? '含' : '不含'} 10 号姜珂
            </button>
          ))}
        </div>
        {schedules.length > 1 && <label className="ui-season">预测赛季
          <select value={year} onChange={e => setTarget(Number(e.target.value))}>
            {schedules.map(s => <option key={s.year} value={s.year}>{seasonName(s)}</option>)}
          </select>
        </label>}
      </div>
      <div className="odds-meta">
        <strong>{played ? '赛季进行中' : '季前预测'}</strong>
        <span>{played > 0 && '已赛 ' + played + ' 场 / '}预计全年 {total} 场比赛</span>
        <span>数据截至 {asOf}</span>
      </div>
      <div id="odds-awards" className="odds-awards" role="group" aria-label="选择预测奖项">
        {Object.entries(AWARDS).map(([key, item]) => {
          const favorite = boards[key][0]
          return <button type="button" key={key} aria-pressed={metric === key}
            aria-controls="odds-board" onClick={() => setMetric(key)}>
            <span className="odds-label">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={item.icon}/></svg>
              {item.title}
            </span>
            {favorite ? <span className="odds-favorite"><b>{favorite.name}</b>
              <span>{oddsText(favorite.probability)}</span></span> : '暂无数据'}
          </button>
        })}
      </div>
      <div id="odds-board" className="odds-board">
        <div className="odds-caption" aria-live="polite">
          <h3>{award.title} · {rows.length} 人入围</h3>
          <span>{metric === 'rating' ? '场均评分最高 · 预计出勤至少 ' + threshold + ' 场' : '按赛季' + award.stat + '总' + (metric === 'apps' ? '场数' : '数')}</span>
        </div>
        {rows.length === 0 ? <p className="odds-empty">暂无足够数据，待比赛记录更新后再预测。</p> :
        <table aria-label={year + ' 赛季' + award.title + '赔率'}>
          <thead><tr>
            <th scope="col">排名</th>
            <th scope="col">球员</th>
            <th scope="col" className="odds-wide">近 {windowDays} 场比赛出勤</th>
            <th scope="col" className="odds-wide">{metric === 'apps' ? '预计出勤率' : '预计出勤'}</th>
            <th scope="col">预计{metric === 'rating' ? '评分' : award.stat}</th>
            <th scope="col">夺冠概率</th>
            <th scope="col">赔率</th>
          </tr></thead>
          <tbody>{rows.map((row, i) => <tr key={row.name}>
            <td>{i + 1}</td>
            <th scope="row">
              <button className="odds-player" onClick={() => onPlayerClick(row)}>
                <span className="rank-avatar" aria-hidden="true"><PlayerAvatar name={row.name}/></span>
                <span>{row.name}<small>{metric === 'apps' ? '近期 ' + row.recent + '/' + windowDays : '预计出勤 ' + Math.round(row.apps) + ' 场'}</small></span>
              </button>
            </th>
            <td className="odds-wide">{row.recent} / {windowDays}</td>
            <td className="odds-wide">{metric === 'apps' ? Math.round(100 * row.apps / total) + '%' : Math.round(row.apps) + ' 场'}</td>
            <td>{metric === 'rating' ? row.value.toFixed(2) : Math.round(row.value)} {award.unit}</td>
            <td><div className="odds-chance"><span aria-hidden="true"><i style={{width: row.probability * 100 + '%'}}/></span>{chanceText(row.probability)}</div></td>
            <td>{oddsText(row.probability)}</td>
          </tr>)}</tbody>
        </table>}
      </div>
      <details className="odds-method">
        <summary>赔率怎么算？<span>赔率越低，夺冠概率越高</span></summary>
        <p>默认不含 10 号姜珂。切换预测范围后，四个奖项的球队平均水平、入围名单和赔率都会重新计算，正式榜单不受影响。</p>
        <p>球队近三个赛季的比赛场次用于估算赛程，每个比赛日计一场。球员近 {windowDays} 场比赛的出勤率和历年加权出勤率各占一半。越近的赛季权重越高，每往前一年权重减半。</p>
        <p>进球和助攻按预计新增出勤场次乘以场均表现，再加上本赛季已有成绩。评分按出勤场次加权，预计出勤须超过全年比赛场次的 {meta.ratingThreshold * 100}%。样本少时，用球队平均水平修正场均表现。</p>
        <p>模型在最近两个有比赛记录的赛季中选取有出勤的球员，按预计成绩计算相对胜算，再换算为夺冠概率。只展示各项前 10 人，概率之和可能不足 100%。按预计剩余赛程已无法追平出勤榜首的球员，赔率显示为「—」。十进制赔率为夺冠概率的倒数，概率 25% 对应赔率 4.00。预测仅供球迷交流。</p>
      </details>
    </div>
  </section>
}
