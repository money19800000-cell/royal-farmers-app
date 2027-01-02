// Royal Farmers FC — Components
const { useState, useEffect, useRef, useMemo } = React;
const { STATS_META, DATA_QUALITY, JOIN_ATTENDANCE, PLAYERS, GOALS26, ASSISTS26, APPS26, MATCH_COUNT, SEASONS, FIXTURES, HERO_BG, FEATURE_IMG, PLAYER_LOOKUP, MILESTONES, GOALS_ALL, ASSISTS_ALL, APPS_ALL, MONTHLY_GOALS, MONTHLY_ASSISTS, MONTHLY_APPS, MONTHLY_PERIOD, MONTHLY_HISTORY, RECORDS, STREAK_RECORDS, ALLSEASON_PLAYERS, RATINGS_ALL, PLAYER_STREAKS, PLAYER_HONORS, GOLDEN_PAIRS, SEASON_MATCH_STATS, LINEUP_STATS, LINEUP_ALL, MATCH_DATA, PLAYER_CHEMISTRY, ROSTER_LOG_2026, ATTENDANCE_HEATMAP, EXTERNAL_MATCH_STATS } = window.RF_DATA;
const CURRENT_SEASON = STATS_META.currentSeason;
const SEASON_YEARS = SEASONS.filter(year => year !== '总榜');
const CHRONOLOGICAL_YEARS = [...SEASON_YEARS].reverse();
const seasonRatings = year => window.RF_DATA[`RATINGS_${year}`] || [];

// 全局照片映射：PLAYERS（有 photo 字段）+ PLAYER_LOOKUP（部分有 photo 字段）
const GLOBAL_PHOTO_MAP = (() => {
  const m = {};
  (PLAYERS || []).forEach(p => { if (p.photo) m[p.name] = p.photo; });
  Object.values(PLAYER_LOOKUP || {}).forEach(p => { if (p.photo) m[p.name] = p.photo; });
  return m;
})();
// 通用头像元素：有照片显示照片，无照片显示首字
function PlayerAvatar({ name, photo, num, className }) {
  const src = photo || GLOBAL_PHOTO_MAP[name] || null;
  return src
    ? <img src={src} alt={name} className={className || 'rank-avatar-img'} />
    : <span className={className ? className + '-initials' : 'rank-avatar-initials'}>{(name||'?')[0]}</span>;
}

// Career rating has one source: roster team score / roster career appearances.
function careerRating(player) {
  return Number.isFinite(player?.careerRating) ? player.careerRating : null;
}
function scoreText(score) { return score == null ? "待补" : score; }
function MatchQuality({ match }) {
  return match.issues?.length ? <p className="stats-note" role="note">战报待核对：{match.issues.join('；')}。比分与个人明细分别保留原始记录。</p> : null;
}
function StatsScope() {
  return <p className="stats-note">2020年成立 · 2021年起统计；球队场次按花名册比赛日计数，排除未来排期。对外战绩仅计两队友谊赛。个人进球、助攻不含乌龙和无法归属的记录。球员姓名和档案以最新花名册为准。格式异常的战报日期隔离待核对（{DATA_QUALITY.invalidMatchDates.length} 场）；缺失比分不计胜平负。数据截至 {STATS_META?.asOf?.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3')}。</p>;
}

function GoalList({ scorers, assists }) {
  if (!scorers || scorers.length === 0) return <div className="fsd-nil">—</div>;
  return scorers.map((name, i) => {
    const assist = assists && assists[i] ? assists[i] : null;
    return (
      <div key={i} className="fsd-goal-row">
        <span className="fsd-ico">⚽</span>
        <span className="fsd-gname">{name}</span>
        {assist && <>
          <span className="fsd-ico fsd-ico--assist">👟</span>
          <span className="fsd-gname fsd-gname--assist">{assist}</span>
        </>}
      </div>
    );
  });
}

// ---------- COUNT-UP ----------
function CountUp({ to, duration = 1200, suffix = "" }) {
  const [n, setN] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        const start = performance.now();
        const tick = (t) => {
          const p = Math.min(1, (t - start) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          setN(Math.round(eased * to));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        obs.disconnect();
      }
    }, { threshold: 0.4 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, [to, duration]);
  return <span ref={ref}>{n.toLocaleString()}{suffix}</span>;
}

// ---------- FORM BAR ----------
function FormBar() {
  const last10 = FIXTURES.filter(m => m.comp === '外部友谊赛（两队）' && m.homeRf !== m.awayRf && m.scoreKnown).slice(0, 10).map(m => ({...m, result: m.homeRf ? m.result : ({W:'L',L:'W',D:'D'}[m.result])}));
  const wins   = last10.filter(m => m.result === 'W').length;
  const draws  = last10.filter(m => m.result === 'D').length;
  const losses = last10.length - wins - draws;
  const winPct = last10.length > 0 ? Math.round(wins / last10.length * 100) : 0;
  return (
    <div className="hero-form-bar">
      <span className="hero-form-bar__label">FORM · 近10场外战</span>
      <div className="hero-form-bar__dots">
        {last10.map((m, i) => (
          <span key={i}
            className={`hero-form-bar__dot hero-form-bar__dot--${m.result.toLowerCase()}`}
            title={`${m.date} · ${m.home} ${scoreText(m.homeScore)}:${scoreText(m.awayScore)} ${m.away}`}>
            {m.result}
          </span>
        ))}
      </div>
      <span className="hero-form-bar__rate">
        <em>{wins}</em>胜 <em>{draws}</em>平 <em>{losses}</em>负
        <span className="hero-form-bar__sep">·</span>
        <em>{winPct}%</em> 胜率
      </span>
    </div>
  );
}

// ---------- TOP NAV ----------
function TopNav({ active, onNavigate, onSearch }) {
  const links = [
    { id: "home",           label: "首页" },
    { id: "match",          label: "赛事" },
    { id: "squad",          label: "球员" },
    { id: "bar-race",           label: "🏆 竞速" },
    { id: "player-compare",     label: "⚔ 对比" },
    { id: "attendance-heatmap", label: "📅 出勤" },
    { id: "lineup-builder",     label: "🧩 阵容" },
  ];
  return (
    <nav className="nav">
      <div className="nav__inner">
        <a className="nav__brand" href="#" onClick={(e) => { e.preventDefault(); onNavigate("home"); }}>
          <img src="assets/crest.jpg" alt="Royal Farmers FC" />
          <div>
            <div className="word">ROYAL <em>FARMERS</em> FC</div>
            <span className="sub">上海皇家农民工 · since 2020</span>
          </div>
        </a>
        <div className="nav__links">
          {links.map(l => (
            <button key={l.id} className={"nav__link " + (active === l.id ? "is-active" : "")} onClick={() => onNavigate(l.id)}>{l.label}</button>
          ))}
          {onSearch && (
            <button className="nav__search-btn" onClick={onSearch} title="搜索球员 (⌘K)">
              🔍 <span>搜索</span> <kbd>⌘K</kbd>
            </button>
          )}
          <button className="nav__cta" onClick={() => onNavigate("roster")}>名册 · Roster</button>
        </div>
      </div>
    </nav>
  );
}

// ---------- HERO ----------
function Hero({ activeSeason, onSeasonChange }) {
  return (
    <header className="hero" id="section-home">
      <div className="hero__bg" style={{ backgroundImage: `url(${HERO_BG})` }} />
      <div className="hero__scrim" />
      <div className="hero__content">
        <div className="hero__copy">
          <div className="hero__eyebrow">EST. 2020 · 上海 · 皇家农民工</div>
          <h1 className="hero__title">
            FOR THE<br/>FARMERS <em>· 为农民工而战</em>
          </h1>
          <p className="hero__sub">
            上海皇家农民工足球俱乐部，聚焦周四、周六的晚20:00-22:00，黄浦区台地花园球场。一个只属于中年人的快乐足球俱乐部。
          </p>
          <FormBar />
        </div>
      </div>
      <div className="hero__tabs">
        {SEASONS.map(s => (
          <button
            key={s}
            className={"hero__tab " + (s === activeSeason ? "is-active" : "")}
            onClick={() => onSeasonChange(s)}
          >
            {s === "总榜" ? "总榜 · ALL TIME" : `赛季 ${s}`}
          </button>
        ))}
      </div>
    </header>
  );
}

// ---------- KPI STRIP ----------
function StatStrip() {
  const totals = PLAYERS.reduce((acc, p) => ({
    goals:   acc.goals   + p.goals,
    assists: acc.assists + p.assists,
  }), { goals: 0, assists: 0 });
  const tiles = [
    { lbl: "现役球员 · Squad",   num: PLAYERS.length, sub: "ACTIVE ROSTER",    accent: false },
    { lbl: "比赛场次 · Matches", num: MATCH_COUNT,     sub: `ACROSS ${SEASON_YEARS.length} SEASONS`, accent: false },
    { lbl: "总进球 · Goals",     num: totals.goals,   sub: "ALL COMPETITIONS", accent: true  },
    { lbl: "总助攻 · Assists",   num: totals.assists, sub: "ALL COMPETITIONS", accent: false },
  ];
  return (
    <div className="kpis">
      {tiles.map((t, i) => (
        <div key={i} className={"kpi " + (t.accent ? "kpi--accent" : "")}>
          <div className="kpi__lbl">{t.lbl}</div>
          <div className="kpi__num"><CountUp to={t.num} /></div>
          <div className="kpi__sub">{t.sub}</div>
        </div>
      ))}
    </div>
  );
}

// ---------- FEATURED MATCH ----------
function FeaturedMatch() {
  const m = FIXTURES[0];
  if (!m) return <p className="stats-note">{CURRENT_SEASON} 赛季战报待录入</p>;
  const resultLabel = m.result === "U" ? "比分待补" : m.result === "W" ? "主队胜 · WIN" : m.result === "L" ? "主队负 · LOSS" : "平 · DRAW";
  return (
    <div className="feature">
      <div className="feature__img" style={{ backgroundImage: `url(${FEATURE_IMG})` }}>
        <span className="feature__live">{resultLabel}</span>
      </div>
      <div className="feature__body">
        <div className="feature__eyebrow">最新比赛 · LATEST · {m.date}</div>
        <div className="feature__teams">
          <div className="feature__team">{m.home}</div>
          <div className="feature__team is-away">{m.away}</div>
        </div>
        <div className="feature__score">{scoreText(m.homeScore)} <em>—</em> {scoreText(m.awayScore)}</div>
        <MatchQuality match={m} />
        <div className="feature__meta">
          <div>赛事<b>{m.comp}</b></div>
          <div>场地<b>台地花园球场</b></div>
        </div>
      </div>
    </div>
  );
}

// ---------- RANKINGS (ALL TIME) ----------
function Rankings({ onPlayerClick }) {
  const posLookup = {};
  (PLAYERS || []).forEach(p => { if (p.pos) posLookup[p.name] = p.pos; });
  Object.values(PLAYER_LOOKUP || {}).forEach(p => { if (p.pos && !posLookup[p.name]) posLookup[p.name] = p.pos; });
  const findFull = (p) => PLAYERS.find(pl => pl.name === p.name) || p;

  const cols = [
    { title: "射手榜 · TOP SCORERS",  data: (GOALS_ALL    || []).slice(0, 10), key: "goals"   },
    { title: "助攻榜 · TOP ASSISTS",  data: (ASSISTS_ALL  || []).slice(0, 10), key: "assists" },
    { title: "出场榜 · APPEARANCES",  data: (APPS_ALL     || []).slice(0, 10), key: "apps"    },
    { title: "评分榜 · RATINGS",      data: (RATINGS_ALL  || []).slice(0, 10), key: "rating",
      sub: p => `${p.apps}场`, fmt: p => p.rating.toFixed(2) },
  ];
  return (
    <div className="rankings">
      {cols.map(c => (
        <div className="rank-col" key={c.key}>
          <h3>{c.title}</h3>
          <div className="rank-list">
            {c.data.map((p, i) => (
              <div className="rank-row" key={i + p.name} onClick={() => onPlayerClick(findFull(p))}>
                <div className="rank-no">{i + 1}</div>
                <div className="rank-avatar"><PlayerAvatar name={p.name} /></div>
                <div className="rank-name"><div className="rank-name__primary">{p.num ? `${p.num}号${p.name}` : p.name}</div><span>{c.sub ? c.sub(p) : (posLookup[p.name] || '—')}</span></div>
                <div className="rank-value">{c.fmt ? c.fmt(p) : p[c.key]}</div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------- CURRENT SEASON RANKINGS ----------
function CurrentSeasonRankings({ onPlayerClick }) {
  const cols = [
    { title: "射手榜 · TOP SCORERS",  data: GOALS26,          key: "goals",   sub: p => `${p.apps}场` },
    { title: "助攻榜 · TOP ASSISTS",  data: ASSISTS26,        key: "assists", sub: p => `${p.apps}场` },
    { title: "出勤榜 · ATTENDANCE",   data: APPS26,           key: "apps",    sub: p => p.pct },
    { title: "评分榜 · RATINGS",      data: seasonRatings(CURRENT_SEASON).slice(0,10), key: "rating",
      sub: p => `${p.apps}场`, fmt: p => p.rating.toFixed(2) },
  ];
  const findPlayer = (p) => PLAYERS.find(pl => pl.name === p.name) || { ...p, num: 0, pos: "—" };
  return (
    <div className="rankings">
      {cols.map(c => (
        <div className="rank-col" key={c.key}>
          <h3>{c.title}</h3>
          <div className="rank-list">
            {c.data.map((p, i) => (
              <div className="rank-row" key={i + p.name} onClick={() => onPlayerClick(findPlayer(p))}>
                <div className="rank-no">{i + 1}</div>
                <div className="rank-avatar"><PlayerAvatar name={p.name} /></div>
                <div className="rank-name"><div className="rank-name__primary">{p.num ? `${p.num}号${p.name}` : p.name}</div><span>{c.sub(p)}</span></div>
                <div className="rank-value">{c.fmt ? c.fmt(p) : p[c.key]}</div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------- PAST SEASON RANKINGS ----------
function RankingsBySeason({ year, onPlayerClick }) {
  const allPlayers = [...PLAYERS, ...Object.values(PLAYER_LOOKUP || {})];
  const getSeason = (p) => (p.seasons || []).find(s => s.year === year) || { apps: 0, goals: 0, assists: 0, rating: null };
  const top = (key, n = 10) => allPlayers
    .map(p => ({ ...p, _s: getSeason(p) }))
    .filter(p => p._s[key] > 0)
    .sort((a, b) => b._s[key] - a._s[key])
    .slice(0, n);
  const findFull = (p) => PLAYERS.find(pl => pl.name === p.name) || (PLAYER_LOOKUP && PLAYER_LOOKUP[p.name]) || p;
  const ratingsData = seasonRatings(year).slice(0, 10);

  const cols = [
    { title: "射手榜 · TOP SCORERS", key: "goals",   sub: p => `${p._s.apps}场` },
    { title: "助攻榜 · TOP ASSISTS", key: "assists", sub: p => `${p._s.apps}场` },
    { title: "出场榜 · APPEARANCES", key: "apps",    sub: p => `${p._s.goals}球` },
    { title: "评分榜 · RATINGS",     key: "_rating", sub: p => `${p.apps}场`,
      data: ratingsData, fmt: p => p.rating.toFixed(2) },
  ];
  return (
    <div className="rankings">
      {cols.map(c => {
        const rows = c.data ? c.data : top(c.key);
        return (
          <div className="rank-col" key={c.key}>
            <h3>{c.title}</h3>
            <div className="rank-list">
              {rows.map((p, i) => (
                <div className="rank-row" key={i + p.name} onClick={() => onPlayerClick(findFull(p))}>
                  <div className="rank-no">{i + 1}</div>
                  <div className="rank-avatar"><PlayerAvatar name={p.name} /></div>
                  <div className="rank-name"><div className="rank-name__primary">{p.num ? `${p.num}号${p.name}` : p.name}</div><span>{c.sub(p)}</span></div>
                  <div className="rank-value">{c.fmt ? c.fmt(p) : (p._s ? p._s[c.key] : p[c.key])}</div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------- BILIBILI ----------
const BILI_SPACE = "https://space.bilibili.com/2037584148";

// ---------- FIXTURES ----------
function Fixtures({ limit = 7, onMatchClick }) {
  function biliUrl(date, type) {
    const d = date.replace(/\./g, "");
    return `${BILI_SPACE}/search/video?keyword=${encodeURIComponent(d + type)}`;
  }
  const list = FIXTURES.slice(0, limit);
  return (
    <div className="fixtures">
      <div className="fix-row is-head">
        <div>日期 · DATE</div>
        <div>主队 · HOME</div>
        <div></div>
        <div style={{ textAlign: "right" }}>客队 · AWAY</div>
        <div>赛事 · COMP</div>
        <div></div>
      </div>
      {list.map((f, i) => (
        <div className="fix-row" key={i} onClick={() => onMatchClick && onMatchClick(f)}
          title="点击查看比赛详情">
          <div className="fix-date">{f.date}</div>
          <div className="fix-team">{f.home}</div>
          <div className="fix-score-wrap">
            <span className={"fix-num " + (f.homeScore > f.awayScore ? "win" : f.homeScore < f.awayScore ? "loss" : "")}>{scoreText(f.homeScore)}</span>
            <span className="fix-dash">—</span>
            <span className={"fix-num " + (f.awayScore > f.homeScore ? "win" : f.awayScore < f.homeScore ? "loss" : "")}>{scoreText(f.awayScore)}</span>
          </div>
          <div className="fix-team is-away">{f.away}</div>
          <div className="fix-comp">{f.comp}</div>
          <div style={{ display: "flex", gap: "4px" }} onClick={e => e.stopPropagation()}>
            <a className="fix-watch" href={biliUrl(f.date, "录像")} target="_blank" rel="noopener">录像</a>
            <a className="fix-watch" href={biliUrl(f.date, "集锦")} target="_blank" rel="noopener">集锦</a>
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------- ALL FIXTURES ----------
const ARCHIVE_PAGE_SIZE = 30;
const archiveDate = match => match.date.replace(/\./g, '-');

function AllFixtures({ period, onPeriodChange }) {
  const [archive, setArchive] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch('fixture-archive.json', { signal: controller.signal, cache: 'no-cache' })
      .then(response => {
        if (!response.ok) throw new Error('战报加载失败');
        return response.json();
      })
      .then(rows => {
        if (!Array.isArray(rows)) throw new Error('战报格式错误');
        if (!controller.signal.aborted) setArchive(rows);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [attempt]);

  const fixtures = archive ?? FIXTURES;
  const month = period.slice(0, 7);
  const day = period.length === 10 ? period : '';
  const months = useMemo(() => {
    const values = new Set(fixtures.map(match => archiveDate(match).slice(0, 7)));
    // 手动选择的日期可能在没有战报的月份，仍需保留用户的选择。
    if (month) values.add(month);
    return [...values].sort().reverse();
  }, [fixtures, month]);
  const monthMatches = month ? fixtures.filter(match => archiveDate(match).startsWith(month)) : fixtures;
  const days = month ? [...new Set(monthMatches.map(archiveDate))].sort() : [];
  const matches = day ? monthMatches.filter(match => archiveDate(match) === day) : monthMatches;

  return (
    <>
      {failed && <p className="archive-warning" role="alert">
        历年战报暂时无法加载，仅显示当前赛季。
        <button onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>重试</button>
      </p>}
      <div className="archive-filters" role="group" aria-label="战报日期筛选">
        <label>按月筛选
          <select value={month} onChange={event => onPeriodChange(event.target.value)}>
            <option value="">全部月份</option>
            {months.map(value => <option key={value} value={value}>{value.slice(0,4)}年{Number(value.slice(5))}月</option>)}
          </select>
        </label>
        <label>指定日期
          <input type="date" value={day} onChange={event => onPeriodChange(event.target.value || month)}/>
        </label>
        <button type="button" className="archive-clear" disabled={!period} onClick={() => onPeriodChange('')}>清空筛选</button>
        <span className="archive-count" role="status">
          {!archive && !failed ? '正在加载历年战报…' : <>共 <strong>{matches.length.toLocaleString('zh-CN')}</strong> 场战报</>}
        </span>
      </div>
      {!!days.length && <div className="archive-days" role="group" aria-label="本月有战报的日期">
        <button aria-pressed={!day} onClick={() => onPeriodChange(month)}>整月</button>
        {days.map(date => <button key={date} aria-pressed={day === date}
          onClick={() => onPeriodChange(date)}>{date.slice(-2)}日</button>)}
      </div>}
      {matches.length > 0
        ? <ArchiveResults key={period} matches={matches} showAll={!!period}/>
        : (archive || failed) && <p className="archive-empty">{period ? '所选日期暂无战报，请选择其他日期。' : '暂无战报。'}</p>}
    </>
  );
}

function ArchiveResults({ matches, showAll }) {
  const [limit, setLimit] = useState(ARCHIVE_PAGE_SIZE);
  const visible = showAll ? matches : matches.slice(0, limit);
  return (
    <div className="all-fixtures">
      {visible.map(f => {
        const hasDetail = f.homeScorers?.length || f.awayScorers?.length || f.homeAssists?.length || f.awayAssists?.length;
        return (
          <div className="afix-match" key={f.id}>
            <div className="afix-meta">
              <span className={"fix-result " + f.result}>{f.result === "W" ? "主队胜" : f.result === "D" ? "平" : f.result === "U" ? "待补" : "主队负"}</span>
              <span className="afix-comp">{f.comp}</span>
              {f.venue && <><span className="afix-dot">·</span><span className="afix-venue">📍 {f.venue}</span></>}
            </div>
            <div className="afix-main">
              <div className="fix-date">{f.date}</div>
              <div className="fix-team">{f.home}</div>
              <div className="fix-score-wrap">
                <span className={"fix-num " + (f.homeScore > f.awayScore ? "win" : f.homeScore < f.awayScore ? "loss" : "")}>{scoreText(f.homeScore)}</span>
                <span className="fix-dash">—</span>
                <span className={"fix-num " + (f.awayScore > f.homeScore ? "win" : f.awayScore < f.homeScore ? "loss" : "")}>{scoreText(f.awayScore)}</span>
              </div>
              <div className="fix-team is-away">{f.away}</div>
            </div>
            <MatchQuality match={f} />
            {!!hasDetail && (
              <div className="afix-detail">
                <div className="afix-detail-side">
                  <GoalList scorers={f.homeScorers} assists={f.homeAssists} />
                </div>
                <div className="afix-detail-sep" />
                <div className="afix-detail-side">
                  <GoalList scorers={f.awayScorers} assists={f.awayAssists} />
                </div>
              </div>
            )}
          </div>
        );
      })}
      {visible.length < matches.length && (
        <button className="archive-more" onClick={() => setLimit(n => n + ARCHIVE_PAGE_SIZE)}>
          加载更多战报 · 已显示 {visible.length} 场
        </button>
      )}
    </div>
  );
}

// ---------- BEST XI ----------
function BestXI() {
  // 横向球场：x = 左(守门)→右(进攻)，y = 上→下（球场宽度方向）
  const lineup = [
    { cn: "前锋",   en: "ST", name: "姜珂",   apps: 393, goals: 917,  assists: 1184, x: 79, y: 36, photo: "assets/players/10号姜珂.jpeg" },
    { cn: "前锋",   en: "ST", name: "季贝赢", apps: 126, goals: 123,  assists: 32,   x: 79, y: 64, photo: "assets/players/33号季贝赢.jpeg" },
    { cn: "左前卫", en: "LM", name: "金辉",   apps: 331, goals: 563,  assists: 238,  x: 56, y: 10, photo: "assets/players/81号金辉.jpeg" },
    { cn: "中前卫", en: "CM", name: "张伟",   apps: 227, goals: 149,  assists: 85,   x: 55, y: 36, photo: "assets/players/17号张伟.jpeg" },
    { cn: "中前卫", en: "CM", name: "陶骏",   apps: 284, goals: 289,  assists: 259,  x: 55, y: 64, photo: "assets/players/6号陶骏.jpeg" },
    { cn: "右前卫", en: "RM", name: "艾海提", apps: 53,  goals: 139,  assists: 80,   x: 56, y: 90, photo: "assets/players/83号艾海提.jpeg" },
    { cn: "左后卫", en: "LB", name: "夏浩",   apps: 154, goals: 4,    assists: 7,    x: 30, y: 10, photo: "assets/players/14号夏浩.jpeg" },
    { cn: "中卫",   en: "CB", name: "杨坤",   apps: 198, goals: 169,  assists: 162,  x: 30, y: 36, photo: "assets/players/8号杨坤.jpeg" },
    { cn: "中卫",   en: "CB", name: "鲍梁剑", apps: 204, goals: 84,   assists: 64,   x: 30, y: 64, photo: "assets/players/22号鲍梁剑.jpeg" },
    { cn: "右后卫", en: "RB", name: "陆晓巍", apps: 101, goals: 4,    assists: 14,   x: 30, y: 90, photo: "assets/players/24号陆晓巍.jpeg" },
    { cn: "门将",   en: "GK", name: "麦超",   apps: 281, goals: 4,    assists: 6,    x: 9,  y: 50, photo: "assets/players/1号麦超.jpeg" },
  ];
  const posColor = { GK: "#f59e0b", LB: "#60a5fa", CB: "#60a5fa", RB: "#60a5fa", LM: "#4ade80", CM: "#4ade80", RM: "#4ade80", ST: "#f87171" };
  return (
    <div className="pitch-wrap">
      <div className="pitch">
        {/* 横向球场 viewBox: 460宽 × 320高 */}
        <svg className="pitch-svg" viewBox="0 0 460 320" xmlns="http://www.w3.org/2000/svg">
          {/* 外框 */}
          <rect x="3" y="3" width="454" height="314" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2"/>
          {/* 中线 */}
          <line x1="230" y1="3" x2="230" y2="317" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5"/>
          {/* 中圈 */}
          <circle cx="230" cy="160" r="50" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5"/>
          <circle cx="230" cy="160" r="3.5" fill="rgba(255,255,255,0.5)"/>
          {/* 左侧禁区 */}
          <rect x="3" y="72" width="82" height="176" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5"/>
          {/* 左侧小禁区 */}
          <rect x="3" y="112" width="30" height="96" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5"/>
          {/* 左点球点 */}
          <circle cx="63" cy="160" r="3" fill="rgba(255,255,255,0.5)"/>
          {/* 右侧禁区 */}
          <rect x="375" y="72" width="82" height="176" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5"/>
          {/* 右侧小禁区 */}
          <rect x="427" y="112" width="30" height="96" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5"/>
          {/* 右点球点 */}
          <circle cx="393" cy="160" r="3" fill="rgba(255,255,255,0.5)"/>
        </svg>
        {lineup.map((entry, i) => { const p = {...entry, ...(PLAYERS.find(p => p.name === entry.name) || PLAYER_LOOKUP[entry.name] || {})}; return (
          <div key={i} className="pt" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
            <div className="pt__badge" style={{ "--pt-color": posColor[p.en] }}>
              {p.photo ? <img src={p.photo} alt={p.name} /> : <span>{p.name[0]}</span>}
            </div>
            <div className="pt__name">{p.name}</div>
            <div className="pt__posl">{p.cn}</div>
            <div className="pt__tip">
              <div className="ptt-head">{p.name}<span className="ptt-pos">{p.cn}</span></div>
              <div className="ptt-stats">出场 <b>{p.apps}</b> · 进球 <b>{p.goals}</b> · 助攻 <b>{p.assists}</b></div>
            </div>
          </div>
        ); })}
      </div>
      <p className="stats-note">阵容为历史评选；球员成绩同步当前生涯汇总。</p>
      <div className="pitch-legend">
        {[["#f87171","前锋"],["#4ade80","中场"],["#60a5fa","后卫"],["#f59e0b","门将"]].map(([c,l]) => (
          <div key={l} className="pitch-legend-item"><span style={{background:c}}></span>{l}</div>
        ))}
      </div>
    </div>
  );
}

// 每月取榜单最大值；缺失月份保留断点，避免被误读为零。
function MonthlyLeadersTrend({ months, year }) {
  const series = [
    { key: 'goals', label: '最佳射手进球数', color: 'var(--rf-gold-text)', unit: '球' },
    { key: 'assists', label: '助攻王助攻数', color: '#226397', unit: '次' },
  ];
  const points = Array.from({ length: 12 }, (_, i) => {
    const month = months.find(m => m._mo === i + 1);
    const point = { month: i + 1, available: !!month };
    series.forEach(({ key }) => {
      const rows = (month?.[key] || []).filter(p => Number.isFinite(Number(p[key])));
      const value = rows.length ? Math.max(...rows.map(p => Number(p[key]))) : null;
      point[key] = value;
      point[key + 'Names'] = rows.filter(p => Number(p[key]) === value).map(p => p.name).join('、');
    });
    return point;
  });
  const ceiling = Math.max(4, ...points.flatMap(p => series.map(s => p[s.key] || 0)));
  const step = Math.ceil(ceiling / 4);
  const x = i => 48 + i * 62;
  const y = value => 220 - value / (step * 4) * 180;
  return <div className="mr-panel" style={{ marginBottom: 24, padding: 20 }}>
    <h3 style={{ margin: '0 0 8px' }}>{year} · 月度领跑趋势</h3>
    <p className="stats-note">每月个人最高进球数与最高助攻数；并列者共享同一数值。缺失数据留空，当月数据随比赛更新。</p>
    <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>{series.map(s => <span key={s.key} style={{ color: s.color }}>━ {s.label}（{s.unit}）</span>)}</div>
    <div style={{ overflowX: 'auto', marginTop: 16 }}>
      <svg viewBox="0 0 780 265" role="img" aria-label={`${year}每月最佳射手和助攻王趋势折线图`} style={{ width: '100%', minWidth: 680, display: 'block' }}>
        {Array.from({ length: 5 }, (_, i) => <g key={i}>
          <line x1="48" x2="730" y1={y(i * step)} y2={y(i * step)} stroke="var(--rf-fg-3)" opacity="0.18" />
          <text x="35" y={y(i * step) + 4} textAnchor="end" fill="var(--rf-fg-3)" fontSize="12">{i * step}</text>
        </g>)}
        {points.map((p, i) => <text key={p.month} x={x(i)} y="250" textAnchor="middle" fill="var(--rf-fg-3)" fontSize="12">{p.month}月</text>)}
        {series.map((s, seriesIndex) => <g key={s.key}>
          <path d={points.map((p, i) => p[s.key] === null ? '' : `${i && points[i - 1][s.key] !== null ? 'L' : 'M'}${x(i)},${y(p[s.key])}`).join(' ')} fill="none" stroke={s.color} strokeWidth="3" strokeDasharray={seriesIndex ? '6 4' : undefined} />
          {points.map((p, i) => p[s.key] === null ? null : <g key={p.month}>
            <circle cx={x(i)} cy={y(p[s.key])} r="5" fill={s.color}><title>{p.month}月 · {s.label}：{p[s.key]}{s.unit} · {p[s.key + 'Names']}</title></circle>
            <text x={x(i)} y={y(p[s.key]) + (seriesIndex ? 20 : -12)} textAnchor="middle" fill={s.color} fontSize="12">{p[s.key]}</text>
          </g>)}
        </g>)}
      </svg>
    </div>
    <details><summary style={{ cursor: 'pointer' }}>查看每月获奖球员及数据</summary>
      {points.filter(p => p.available).map(p => <p key={p.month} style={{ fontSize: 13 }}>{p.month}月：{series.map(s => `${s.label} ${p[s.key] === null ? '暂无记录' : `${p[s.key]}${s.unit}（${p[s.key + 'Names']}）`}`).join('；')}</p>)}
    </details>
  </div>;
}

// ---------- MONTHLY RANKINGS ----------
function MonthlyRankings({ season, month, onMonthChange, onPlayerClick }) {
  // ── 数据准备 ──
  const history = (MONTHLY_HISTORY && MONTHLY_HISTORY.length > 0)
    ? MONTHLY_HISTORY
    : [{ period: MONTHLY_PERIOD || "本月", goals: MONTHLY_GOALS || [], assists: MONTHLY_ASSISTS || [], apps: MONTHLY_APPS || [] }];

  // 按年分组，每年内按月降序（最新在前）
  const byYear = {};
  history.forEach(m => {
    const mt = m.period.match(/(\d{4})年(\d+)月/);
    if (!mt) return;
    const yr = mt[1], mo = parseInt(mt[2]);
    if (!byYear[yr]) byYear[yr] = [];
    byYear[yr].push({ ...m, _mo: mo });
  });
  Object.values(byYear).forEach(arr => arr.sort((a, b) => b._mo - a._mo));
  const years = Object.keys(byYear).sort((a, b) => b - a); // 降序，最新年在前

  // 按链接的赛季和月份展示。未指定月份时默认选中该赛季已同步的最新月。
  const selYear = byYear[season] ? season : years[0];
  const monthsInYear = byYear[selYear] || [];
  const selMoIdx = Math.max(0, monthsInYear.findIndex(m => m._mo === month));
  const current = monthsInYear[selMoIdx];

  function selectMonth(index) {
    const target = monthsInYear[index];
    if (target) onMonthChange(selYear, target._mo);
  }

  // ── 滑动支持 ──
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const dragging    = useRef(false);

  function onTouchStart(e) {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    dragging.current = false;
  }
  function onTouchMove(e) {
    const dx = Math.abs(e.touches[0].clientX - touchStartX.current);
    const dy = Math.abs(e.touches[0].clientY - touchStartY.current);
    if (dx > dy && dx > 8) { dragging.current = true; e.preventDefault(); }
  }
  function onTouchEnd(e) {
    if (!dragging.current) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 40) {
      selectMonth(selMoIdx + (diff > 0 ? 1 : -1));
    }
    dragging.current = false;
  }

  // ── 辅助 ──
  const allPlayers = [...(PLAYERS||[]), ...Object.values(PLAYER_LOOKUP||{})];
  function findPlayer(name) {
    const lower = (name || '').toLowerCase();
    return allPlayers.find(p => p.name.toLowerCase() === lower) || null;
  }

  function RankRow({ item, rank, valKey, icon }) {
    const p = findPlayer(item.name);
    const photo = GLOBAL_PHOTO_MAP[item.name];
    const val = item[valKey];
    const medalColor = rank === 1 ? "var(--rf-gold-text)" : rank === 2 ? "#626976" : rank === 3 ? "#9a5724" : "var(--rf-fg-3)";
    const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : rank;
    return (
      <div className={`mr-row ${p ? "mr-row--clickable" : ""}`} onClick={() => { if (p && onPlayerClick) onPlayerClick(p); }}>
        <div className="mr-rank" style={{ color: medalColor }}>{medal}</div>
        <div className="mr-avatar">
          {photo ? <img src={photo} alt={item.name} /> : <span className="mr-initials">{item.name[0]}</span>}
        </div>
        <div className="mr-info">
          <span className="mr-name">{item.num ? `${item.num}号${item.name}` : item.name}</span>
        </div>
        <div className="mr-val" style={{ color: rank <= 3 ? medalColor : "var(--rf-fg)" }}>{icon} {val}</div>
      </div>
    );
  }

  function MonthPanel({ m }) {
    const noSourceRecords = m.sourceMatchCount === 0 && m.sourceAttendanceDays === 0;
    return (
      <>
      {noSourceRecords && <p className="stats-note" role="note">{m.period}暂无比赛或出勤记录。补录后，月榜会在下次同步时更新。</p>}
      <div className="mr-grid">
        <div className="mr-panel">
          <div className="mr-panel-title">⚽ 射手榜</div>
          {(m.goals||[]).length > 0
            ? (m.goals||[]).map((item, i) => <RankRow key={i} item={item} rank={i+1} valKey="goals" icon="⚽" />)
            : <div className="mr-empty">暂无进球记录</div>}
        </div>
        <div className="mr-panel">
          <div className="mr-panel-title">👟 助攻榜</div>
          {(m.assists||[]).length > 0
            ? (m.assists||[]).map((item, i) => <RankRow key={i} item={item} rank={i+1} valKey="assists" icon="👟" />)
            : <div className="mr-empty">暂无助攻记录</div>}
        </div>
        <div className="mr-panel">
          <div className="mr-panel-title">📅 出勤榜</div>
          {(m.apps||[]).length > 0
            ? (m.apps||[]).map((item, i) => <RankRow key={i} item={item} rank={i+1} valKey="apps" icon="📅" />)
            : <div className="mr-empty">暂无出勤记录</div>}
        </div>
      </div>
      </>
    );
  }

  return (
    <section className="section mr-section">
      <div className="container">
        {/* 标题 */}
        <div className="section__head">
          <div>
            <span className="section__eyebrow">MONTHLY CHART · 月度榜单</span>
            <h2 className="section__title">
              {current ? current.period + '榜单' : '月度榜单'} <em>· Monthly Rankings</em>
            </h2>
          </div>
        </div>

        {/* 第一级：年份切换 */}
        <div className="mr-year-tabs">
          {years.map(yr => (
            <button
              key={yr}
              className={`mr-year-tab ${yr === selYear ? 'mr-year-tab--active' : ''}`}
              aria-pressed={yr === selYear}
              onClick={() => onMonthChange(yr, byYear[yr][0]._mo)}
            >{yr}</button>
          ))}
        </div>

        <MonthlyLeadersTrend months={monthsInYear} year={selYear} />

        {/* 按连续日历显示月份，无记录的历史月份也可查看。 */}
        <div className="mr-month-tabs">
          {monthsInYear.map((m, i) => (
            <button
              key={i}
              className={`mr-month-tab ${i === selMoIdx ? 'mr-month-tab--active' : ''}`}
              aria-pressed={i === selMoIdx}
              onClick={() => selectMonth(i)}
            >{m._mo}月</button>
          ))}
        </div>

        {/* 内容轮播（仅当年月份） */}
        <div className="mr-carousel-wrap" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
          <div className="mr-carousel-track" style={{ transform: `translateX(-${selMoIdx * 100}%)` }}>
            {monthsInYear.map((m, i) => (
              <div className="mr-carousel-slide" aria-hidden={i !== selMoIdx} key={m.period}>
                <MonthPanel m={m} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------- PLAYER CAROUSEL (8-per-page, auto-scroll) ----------
function PlayersCarousel({ onPlayerClick }) {
  const allWithPhotos = [
    ...PLAYERS,
    ...Object.values(PLAYER_LOOKUP || {}),
  ].filter(p => p.photo)
   .filter((p, i, arr) => arr.findIndex(x => x.name === p.name) === i)
   // 按出场数降序排列，10号姜珂置于最后
   .sort((a, b) => {
     const aIs10 = a.num === 10 || a.num === '10';
     const bIs10 = b.num === 10 || b.num === '10';
     if (aIs10) return 1;
     if (bIs10) return -1;
     return (b.apps || 0) - (a.apps || 0);
   });

  const PER_PAGE = 8;
  const pages = [];
  for (let i = 0; i < allWithPhotos.length; i += PER_PAGE) {
    pages.push(allWithPhotos.slice(i, i + PER_PAGE));
  }

  const [page, setPage] = useState(0);
  const timerRef = useRef(null);

  function goTo(idx) {
    setPage(idx);
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => setPage(p => (p + 1) % pages.length), 4500);
  }

  useEffect(() => {
    timerRef.current = setInterval(() => setPage(p => (p + 1) % pages.length), 4500);
    return () => clearInterval(timerRef.current);
  }, [pages.length]);

  function PlayerCard({ p }) {
    return (
      <div className="player-card player-card--photo" onClick={() => onPlayerClick(p)}>
        <div className="player-card__photo">
          <img src={p.photo} alt={p.name} loading="lazy" />
          {p.num ? <div className="player-card__photo-badge">{p.num}号</div> : null}
        </div>
        <div className="player-card__info">
          <div className="player-card__name">{p.name}</div>
          <div className="player-card__pos">{p.pos} · {p.nation}</div>
          <div className="player-card__stats">
            <div><span>出场</span><b>{p.apps}</b></div>
            <div><span>进球</span><b>{p.goals}</b></div>
            <div><span>助攻</span><b>{p.assists}</b></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pc-wrap">
      <div className="pc-viewport">
        <div className="pc-track" style={{ transform: `translateX(${-page * 100}%)` }}>
          {pages.map((pg, pi) => (
            <div key={pi} className="pc-page">
              {pg.map(p => <PlayerCard key={p.name} p={p} />)}
            </div>
          ))}
        </div>
      </div>
      <div className="pc-dots">
        {pages.map((_, i) => (
          <button key={i} className={"pc-dot" + (i === page ? " is-active" : "")} onClick={() => goTo(i)} aria-label={`第${i+1}页`} />
        ))}
      </div>
    </div>
  );
}

// ---------- PLAYER MODAL — Full Profile ----------
// ---------- SHARE PLAYER CARD ----------
function sharePlayerCard(full) {
  const W = 640, H = 360;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  function render(img) {
    // Background
    ctx.fillStyle = '#faf8f4';
    ctx.fillRect(0, 0, W, H);

    // Red gradient (left edge)
    const rg = ctx.createLinearGradient(0, 0, 320, H);
    rg.addColorStop(0, 'rgba(218,2,14,0.10)');
    rg.addColorStop(0.6, 'rgba(218,2,14,0.06)');
    rg.addColorStop(1, 'rgba(218,2,14,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);

    // Gold top bar
    ctx.fillStyle = '#c9932a';
    ctx.fillRect(0, 0, W, 4);

    // Faint jersey number watermark
    ctx.save();
    ctx.fillStyle = 'rgba(128,88,24,0.06)';
    ctx.font = 'bold 190px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('#' + (full.num || '?'), -8, 240);
    ctx.restore();

    // Photo on right side with left fade
    if (img) {
      ctx.save();
      ctx.beginPath(); ctx.rect(370, 0, 270, H); ctx.clip();
      const ratio = img.naturalWidth / img.naturalHeight;
      const pw = H * ratio;
      ctx.drawImage(img, W - pw, 0, pw, H);
      const fg = ctx.createLinearGradient(370, 0, W, 0);
      fg.addColorStop(0, 'rgba(250,248,244,1)');
      fg.addColorStop(0.3, 'rgba(250,248,244,0.45)');
      fg.addColorStop(1, 'rgba(250,248,244,0)');
      ctx.fillStyle = fg; ctx.fillRect(370, 0, 270, H);
      ctx.restore();
    }

    // Text content
    const pad = 38;
    ctx.textAlign = 'left';

    // Club label
    ctx.fillStyle = '#805818';
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.fillText('ROYAL FARMERS FC  ·  上海皇家农民工', pad, 46);

    // Player name
    const nm = full.name || '';
    ctx.fillStyle = '#282420';
    ctx.font = 'bold 54px Arial, sans-serif';
    if (ctx.measureText(nm).width > 340) ctx.font = 'bold 40px Arial, sans-serif';
    ctx.fillText(nm, pad, 108);

    // Position · number
    ctx.fillStyle = '#5e5951';
    ctx.font = '600 15px Arial, sans-serif';
    ctx.fillText((full.pos || '—') + '  ·  #' + (full.num || '?'), pad, 132);

    // Divider
    ctx.fillStyle = '#805818';
    ctx.fillRect(pad, 148, 210, 2);

    // Career stats row
    [
      { l: '出场', v: full.apps    || 0 },
      { l: '进球', v: full.goals   || 0 },
      { l: '助攻', v: full.assists || 0 },
    ].forEach(({ l, v }, i) => {
      const x = pad + i * 90;
      ctx.fillStyle = '#6c645a'; ctx.font = 'bold 10px Arial, sans-serif';
      ctx.fillText(l, x, 170);
      ctx.fillStyle = '#282420'; ctx.font = 'bold 36px Arial, sans-serif';
      ctx.fillText(String(v), x, 206);
    });

    // Current season line
    const seasonStats = (full.seasons || []).find(s => s.year === CURRENT_SEASON);
    if (seasonStats && (seasonStats.apps > 0 || seasonStats.goals > 0)) {
      ctx.fillStyle = '#6c645a'; ctx.font = 'bold 10px Arial, sans-serif';
      ctx.fillText(`${CURRENT_SEASON} SEASON`, pad, 232);
      ctx.fillStyle = '#5e5951'; ctx.font = '600 13px Arial, sans-serif';
      ctx.fillText(`${seasonStats.apps||0} 出场  ${seasonStats.goals||0} 进球  ${seasonStats.assists||0} 助攻`, pad, 250);
    }

    // Footer
    ctx.fillStyle = '#3a3836'; ctx.font = '400 11px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('royalfarmers.club', W - pad, H - 14);

    try {
      const a = document.createElement('a');
      a.download = (nm || 'player') + '-card.png';
      a.href = canvas.toDataURL('image/png');
      a.click();
    } catch(e) {
      alert('导出失败：' + e.message);
    }
  }

  if (full.photo) {
    const img = new Image();
    img.onload = () => render(img);
    img.onerror = () => render(null);
    img.src = full.photo;
  } else {
    render(null);
  }
}

function PlayerChemistry({ name, onPlayerClick }) {
  const chemistry = PLAYER_CHEMISTRY?.[name];
  if (!chemistry) return null;
  const players = [...PLAYERS, ...Object.values(PLAYER_LOOKUP || {})];
  const partnerLink = partner => {
    const player = players.find(item => item.name === partner);
    return player && onPlayerClick
      ? <button type="button" className="chemistry-partner" onClick={() => onPlayerClick(player)}>{partner}</button>
      : <span>{partner}</span>;
  };
  return (
    <div className="profile-streaks chemistry-section">
      <div className="profile-section-title">化学反应 · Chemistry</div>
      <p className="stats-note">按已记录的进球与助攻配对统计，含注册球员客串其他队的记录；未记录助攻不补算。</p>
      {[['a2me', '🎯', '助攻我最多'], ['me2a', '👟', '我助攻最多']].map(([key, icon, label]) => {
        const leader = chemistry[key];
        if (!leader) return null;
        const names = leader.names || [leader.name];
        const events = chemistry[key+'Events'] || [];
        const grouped = new Map();
        for (const event of events) {
          const eventKey = JSON.stringify([event.matchId, event.partner]);
          const row = grouped.get(eventKey) || { ...event, count: 0 };
          row.count++;
          grouped.set(eventKey, row);
        }
        return <div className="chemistry-direction" key={key}>
          <div className="pstreak-row">
            <span className="pstreak-icon">{icon}</span>
            <span className="pstreak-label">{label}</span>
            <span className="pstreak-count chemistry-partners">{names.map((partner, i) => <React.Fragment key={partner}>
              {i > 0 && '、'}{partnerLink(partner)}
            </React.Fragment>)}</span>
            <span className="pstreak-date">{names.length > 1 ? `并列 · 各 ${leader.count} 次` : `${leader.count} 次`}</span>
          </div>
          <details className="chemistry-details">
            <summary>查看{label}的搭档统计与逐场明细</summary>
            <div className="chemistry-partner-list">{(chemistry[key+'Partners'] || [leader]).map(partner =>
              <span key={partner.name}>{partnerLink(partner.name)} · {partner.count} 次</span>
            )}</div>
            <p className="stats-note">以下为{names.length > 1 ? '并列第一搭档各自' : '第一搭档'}的配合记录。</p>
            <div className="chemistry-evidence">
              <table>
                <thead><tr><th>日期</th><th>比赛</th><th>助攻 → 进球</th><th>次数</th></tr></thead>
                <tbody>{[...grouped.values()].map((event, i) => <tr key={i}>
                  <td>{event.date}</td><td>{event.home} vs {event.away}</td>
                  <td>{key === 'a2me' ? `${event.partner} → ${name}` : `${name} → ${event.partner}`}</td>
                  <td>{event.count}</td>
                </tr>)}</tbody>
              </table>
            </div>
          </details>
        </div>;
      })}
    </div>
  );
}

// Shared by two- and three-person combinations; attendance does not establish teams.
function getAssistNetworkTotals(chemistry) {
  const astTotal = {}, astMap = {};
  for (const [name, entry] of Object.entries(chemistry || {})) {
    const partners = entry.me2aPartners || [];
    if (!partners.length) continue;
    astMap[name] = Object.fromEntries(partners.map(partner => [partner.name, partner.count]));
    astTotal[name] = partners.reduce((sum, partner) => sum + partner.count, 0);
  }
  return { astTotal, astMap };
}

function getCoattendance(names, matchData) {
  if (names.length < 2 || new Set(names).size !== names.length) return null;
  const records = names.map(name => matchData?.[name]);
  if (records.some(record => !record)) return null;
  let apps = 0, wins = 0;
  for (let index = 0; index < Math.min(...records.map(record => record.length)); index++) {
    const results = records.map(record => record[index]);
    if (results.every(result => result !== ' ')) {
      apps++;
      if (results.every(result => result === '3')) wins++;
    }
  }
  return apps ? { apps, wins, rate: wins / apps } : null;
}

function PlayerModal({ player, onClose, onPlayerClick, onOpenDNA, onShareLink, shareLabel }) {
  const [videos, setVideos] = useState(null); // null=loading, []=fallback, [{bvid,title,pic}]=loaded

  // Keyboard + scroll lock
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = player ? "hidden" : "";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose, player]);

  // Fetch latest videos from Bilibili via JSONP when player changes
  useEffect(() => {
    if (!player) { setVideos(null); return; }
    setVideos(null); // show loading
    const pname = player.name;
    const cbKey = "_biliCb" + Date.now();
    const el = document.createElement("script");
    const tid = setTimeout(() => { cleanup(); setVideos([]); }, 7000);

    function cleanup() {
      clearTimeout(tid);
      delete window[cbKey];
      if (el.parentNode) el.parentNode.removeChild(el);
    }

    window[cbKey] = (res) => {
      cleanup();
      const vlist = res && res.data && res.data.list && res.data.list.vlist;
      if (Array.isArray(vlist) && vlist.length > 0) {
        setVideos(vlist.slice(0, 4).map(v => ({
          bvid:  v.bvid,
          title: v.title,
          pic:   (v.pic || "").replace(/^http:/, "https:"),
        })));
      } else {
        setVideos([]);
      }
    };

    el.src = `https://api.bilibili.com/x/space/arc/search?mid=2037584148&keyword=${encodeURIComponent(pname)}&order=pubdate&pn=1&ps=4&jsonp=jsonp&callback=${cbKey}`;
    el.onerror = () => { cleanup(); setVideos([]); };
    document.head.appendChild(el);
    return cleanup;
  }, [player && player.name]);

  if (!player) return null;

  // Find full player data (case-insensitive so "Joe" matches "JOE" in lookup)
  const _pname_lower = (player.name || '').toLowerCase();
  const full = PLAYERS.find(p => p.name.toLowerCase() === _pname_lower)
             || (PLAYER_LOOKUP && Object.values(PLAYER_LOOKUP).find(p => p.name.toLowerCase() === _pname_lower))
             || player;
  const seasons = (full.seasons || []).filter(s => s.apps > 0 || s.goals > 0 || s.assists > 0);
  const hasSeasons = seasons.length > 0;

  const fmt  = (v) => v != null ? v : "—";
  const fmtR = (v) => v != null ? Number(v).toFixed(2) : "—";
  const pname = full.name || player.name;
  const attendance = (JOIN_ATTENDANCE || {})[pname.toLowerCase()];
  const firstAppearance = attendance ? attendance.firstAppearance.split('-').map(Number) : null;
  const bUrl  = `${BILI_SPACE}/search/video?keyword=${encodeURIComponent(pname)}`;

  return (
    <div className="modal profile-modal" onClick={onClose}>
      <div className="profile-panel" onClick={e => e.stopPropagation()}>

        {/* ── HEADER ── */}
        <div className="profile-head">
          {full.photo
            ? <div className="profile-photo"><img src={full.photo} alt={full.name} /></div>
            : <div className="profile-num-badge">#{full.num || player.num || "?"}</div>
          }
          <div className="profile-identity">
            <div className="profile-jersey">#{full.num || player.num || "?"}</div>
            <h2 className="profile-name">{pname}</h2>
            <div className="profile-meta">
              <span>{full.pos || player.pos || "—"}</span>
              <span>·</span>
              <span>{full.nation || player.nation || "中国"}</span>
              {(full.birth || player.birth) && (full.birth || player.birth) !== "—"
                ? <><span>·</span><span>Born {full.birth || player.birth}</span></>
                : null}
            </div>
            <div style={{display:'flex', gap:'8px', flexWrap:'wrap', marginTop:'10px'}}>
              {onOpenDNA && (
                <button onClick={() => onOpenDNA(full)} style={{
                  display:'inline-flex', alignItems:'center', gap:'6px',
                  padding:'6px 14px', borderRadius:'20px', cursor:'pointer',
                  background:'var(--rf-gold-dim)', border:'1px solid rgba(201,147,42,0.4)',
                  color:'var(--rf-gold-text)', fontSize:'12.5px', fontWeight:700,
                }}>
                  🧬 查看球员DNA基因图谱 →
                </button>
              )}
              <button onClick={() => sharePlayerCard(full)} style={{
                display:'inline-flex', alignItems:'center', gap:'6px',
                padding:'6px 14px', borderRadius:'20px', cursor:'pointer',
                background:'rgba(128,88,24,0.06)', border:'1px solid var(--rf-line-strong)',
                color:'var(--rf-fg-2)', fontSize:'12.5px', fontWeight:700,
              }}>
                📤 分享卡片
              </button>
            </div>
          </div>
          {onShareLink && <button className="ui-profile-share" onClick={onShareLink}>{shareLabel || "复制球员链接 ↗"}</button>}
          <div className="profile-debut">
            <span>首次出场时间</span>
            <strong>{firstAppearance ? `${firstAppearance[0]}年${firstAppearance[1]}月${firstAppearance[2]}日` : '暂无出场记录'}</strong>
          </div>
          <button className="profile-close" aria-label="关闭球员档案" onClick={onClose}>×</button>
        </div>

        {/* ── SEASON TABLE ── */}
        <div className="profile-body">
          <div className="profile-attendance">
            <div><span>加盟后出勤率</span><strong>{attendance ? `${(attendance.rate * 100).toFixed(1)}%` : '—'}</strong></div>
            <p>{attendance ? `${attendance.totalApps} 场出场 ÷ 首次出场起球队 ${attendance.teamMatches} 个比赛日（含首次出场，按逐日出勤记录）` : '暂无出场记录，暂不计算出勤率'}</p>
          </div>
          {hasSeasons ? (
            <div className="profile-stats">
              <div className="profile-section-title">赛季数据 · Season Stats</div>
              <table className="season-table">
                <thead>
                  <tr>
                    <th>赛季</th><th>出场</th><th>进球</th><th>助攻</th><th>评分</th>
                  </tr>
                </thead>
                <tbody>
                  {seasons.map(s => (
                    <tr key={s.year} className={s.year === CURRENT_SEASON ? "season-row--current" : ""}>
                      <td className="season-year">{s.year}</td>
                      <td>{fmt(s.apps)}</td>
                      <td className={s.goals > 0 ? "stat-highlight" : ""}>{fmt(s.goals)}</td>
                      <td>{fmt(s.assists)}</td>
                      <td className="stat-dim">{fmtR(s.rating)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="season-total">
                    <td>生涯汇总</td>
                    <td>{fmt(full.apps)}</td>
                    <td>{fmt(full.goals)}</td>
                    <td>{fmt(full.assists)}</td>
                    <td className="stat-dim">{fmtR(careerRating(full))}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <div className="profile-stats">
              <div className="profile-section-title">职业生涯 · Career</div>
              <div className="profile-career-kpis">
                <div className="career-kpi"><span>出场</span><b>{fmt(full.apps ?? player.apps)}</b></div>
                <div className="career-kpi"><span>进球</span><b>{fmt(full.goals ?? player.goals)}</b></div>
                <div className="career-kpi"><span>助攻</span><b>{fmt(full.assists ?? player.assists)}</b></div>
              </div>
            </div>
          )}

          {/* ── 成长曲线 ── */}
          {seasons.length >= 2 && <PlayerGrowthChart seasons={seasons} />}

          {/* ── 个人记录 ── */}
          {(() => {
            const ps = PLAYER_STREAKS && PLAYER_STREAKS[pname];
            if (!ps) return null;
            const items = [
              ps.apps     && { icon: "🏃", label: "连续出场", count: ps.apps.count,     from: ps.apps.from,     to: ps.apps.to,     dim: false },
              ps.win      && { icon: "🏆", label: "连续获胜", count: ps.win.count,      from: ps.win.from,      to: ps.win.to,      dim: false },
              ps.unbeaten && { icon: "🛡️", label: "连续不败", count: ps.unbeaten.count, from: ps.unbeaten.from, to: ps.unbeaten.to, dim: false },
              ps.nowin    && { icon: "📉", label: "连续不胜", count: ps.nowin.count,    from: ps.nowin.from,    to: ps.nowin.to,    dim: true  },
              ps.goal     && { icon: "⚽", label: "连续进球", count: ps.goal.count,     from: ps.goal.from,     to: ps.goal.to,     dim: false },
              ps.assist   && { icon: "👟", label: "连续助攻", count: ps.assist.count,   from: ps.assist.from,   to: ps.assist.to,   dim: false },
            ].filter(Boolean);
            if (!items.length) return null;
            return (
              <div className="profile-streaks">
                <div className="profile-section-title">个人记录 · Personal Records</div>
                <div className="pstreak-list">
                  {items.map((it, i) => (
                    <div key={i} className={`pstreak-row${it.dim ? " pstreak-row--dim" : ""}`}>
                      <span className="pstreak-icon">{it.icon}</span>
                      <span className="pstreak-label">{it.label}</span>
                      <span className="pstreak-count">{it.count} 场</span>
                      <span className="pstreak-date">{it.from} — {it.to}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          <PlayerChemistry name={pname} onPlayerClick={onPlayerClick} />

          {/* ── 个人荣誉 ── */}
          {(() => {
            const ph = PLAYER_HONORS && PLAYER_HONORS[pname];
            if (!ph || !ph.length) return null;
            return (
              <div className="profile-honors">
                <div className="profile-section-title">个人荣誉 · Honours</div>
                <div className="phonor-list">
                  {ph.map((h, i) => (
                    <div key={i} className="phonor-row">
                      <span className="phonor-badge">🏅</span>
                      <span className="phonor-text">{h.period} {h.award}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* ── VIDEOS ── */}
          <div className="profile-videos">
            <div className="profile-section-title">精彩视频 · HIGHLIGHTS</div>

            {videos === null && (
              <div className="pvid-loading">
                <span className="pvid-spinner" />
                搜索「{pname}」视频中…
              </div>
            )}

            {videos !== null && videos.length > 0 && (
              <div className="pvid-grid">
                {videos.map(v => (
                  <a key={v.bvid}
                     className="pvid-card"
                     href={`https://www.bilibili.com/video/${v.bvid}`}
                     target="_blank" rel="noopener">
                    <div className="pvid-thumb">
                      {v.pic
                        ? <img src={v.pic} alt={v.title} />
                        : <span className="pvid-bilibili">B</span>
                      }
                      <span className="pvid-play-btn">▶</span>
                    </div>
                    <div className="pvid-info">
                      <div className="pvid-name">{v.title}</div>
                      <div className="pvid-tag">{v.bvid}</div>
                    </div>
                  </a>
                ))}
              </div>
            )}

            {videos !== null && videos.length === 0 && (
              <div className="pvid-grid">
                {["精彩时刻","进球集锦","助攻集锦","全场回顾"].map((label, i) => (
                  <a key={i} className="pvid-card" href={bUrl} target="_blank" rel="noopener">
                    <div className="pvid-thumb">
                      <span className="pvid-bilibili">B</span>
                      <span className="pvid-play-btn">▶</span>
                    </div>
                    <div className="pvid-info">
                      <div className="pvid-name">{pname}</div>
                      <div className="pvid-tag">{label}</div>
                    </div>
                  </a>
                ))}
              </div>
            )}

            <a className="pvid-more" href={bUrl} target="_blank" rel="noopener">
              在 B 站搜索「{pname}」的全部视频 →
            </a>
          </div>

        </div>
      </div>
    </div>
  );
}

// ---------- ALL-TIME RANKINGS ----------
function AllTimeRankings({ onNavigate }) {
  const [tab, setTab] = useState("goals");
  const tabs = [
    { key: "goals",   label: "⚽ 历史射手榜" },
    { key: "assists", label: "👟 历史助攻榜" },
    { key: "apps",    label: "🏃 历史出场榜" },
    { key: "rating",  label: "⭐ 历史评分榜" },
  ];
  const lists = {
    goals:   (GOALS_ALL   || []),
    assists: (ASSISTS_ALL  || []),
    apps:    (APPS_ALL     || []),
    rating:  (RATINGS_ALL  || []),
  };
  const current = lists[tab];
  return (
    <section className="section" style={{ paddingTop: "24px" }}>
      <div className="container">
        <div className="section__head">
          <div>
            <span className="section__eyebrow">CLUB HISTORY · 俱乐部历史</span>
            <h2 className="section__title">历史榜单 <em>· All-Time Records</em></h2>
          </div>
          <button className="section__cta" onClick={() => onNavigate("home")}>← 返回首页</button>
        </div>
        <StatsScope />
        <div className="atr-tabs">
          {tabs.map(t => (
            <button key={t.key} className={`atr-tab ${tab===t.key?"atr-tab--active":""}`} onClick={() => setTab(t.key)}>{t.label}</button>
          ))}
        </div>
        <div className="atr-table-wrap">
          <table className="season-table atr-table">
            <thead>
              <tr>
                <th style={{width:"40px"}}>排名</th>
                <th style={{textAlign:"left"}}>球员</th>
                <th>号码</th>
                {tab==="goals"   && <><th>进球</th><th>出场</th><th>进球率</th></>}
                {tab==="assists" && <><th>助攻</th><th>出场</th><th>助攻率</th></>}
                {tab==="apps"    && <><th>出场</th><th>总场次</th><th>出场率</th></>}
                {tab==="rating"  && <><th>平均评分</th><th>出场</th><th>门槛</th></>}
              </tr>
            </thead>
            <tbody>
              {current.map((item, i) => {
                const rankLabel = i===0?"🥇":i===1?"🥈":i===2?"🥉":i+1;
                const rankColor = i===0?"var(--rf-gold-text)":i<3?"var(--rf-fg-2)":"var(--rf-fg-4)";
                const rankW = i<3?700:400;
                const rate = tab==="apps"
                  ? (item.pct || "—")
                  : item.apps > 0 ? (( (item.goals??item.assists??0) / item.apps)).toFixed(2) : "—";
                return (
                  <tr key={i} className={i < 3 ? "atr-row--podium" : ""}>
                    <td style={{textAlign:"center",color:rankColor,fontWeight:rankW}}>{rankLabel}</td>
                    <td style={{textAlign:"left",color:"var(--rf-fg)",fontWeight:rankW}}>{item.name}</td>
                    <td style={{color:"var(--rf-fg-3)"}}>{item.num||"—"}</td>
                    {tab==="goals"   && <><td className="stat-highlight">{item.goals}</td><td>{item.apps}</td><td className="stat-dim">{rate}</td></>}
                    {tab==="assists" && <><td className="stat-highlight">{item.assists}</td><td>{item.apps}</td><td className="stat-dim">{rate}</td></>}
                    {tab==="apps"    && <><td className="stat-highlight">{item.apps}</td><td className="stat-dim">{item.total??MATCH_COUNT}</td><td className="stat-dim">{item.pct}</td></>}
                    {tab==="rating"  && <><td className="stat-highlight">{item.rating != null ? item.rating.toFixed(2) : "—"}</td><td>{item.apps}</td><td className="stat-dim">&gt;{(MATCH_COUNT * 0.25).toFixed(2)}场</td></>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

// ---------- MILESTONES ----------
const MS_FILTERS = [
  { key: 'all',     label: '全部' },
  { key: 'goals',   label: '⚽ 进球' },
  { key: 'assists', label: '👟 助攻' },
  { key: 'apps',    label: '🏃 出场' },
];

function Milestones() {
  const [showAll, setShowAll] = useState(false);
  const [filter, setFilter] = useState('all');
  const trackRef = useRef(null);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const scrollLeft = useRef(0);

  const base = (MILESTONES || []).filter(m => {
    if (filter === 'all')     return true;
    if (filter === 'goals')   return m.type && m.type.includes('goals');
    if (filter === 'assists') return m.type && m.type.includes('assists');
    if (filter === 'apps')    return m.type && m.type.includes('apps');
    return true;
  }).sort((a, b) => (a.date || `${a.achievedYear || ''}-99-99`).localeCompare(b.date || `${b.achievedYear || ''}-99-99`) || (a.id || a.label).localeCompare(b.id || b.label));
  const all = base.slice().reverse(); // newest first, for vertical modal
  const recent = base.slice(-18);     // last 18 in chrono order: oldest→left, newest→right

  // Type → icon + colour
  function typeStyle(type) {
    if (type.includes("goals"))   return { icon: "⚽", color: "var(--rf-gold-text)" };
    if (type.includes("assists")) return { icon: "👟", color: "var(--rf-blue)" };
    return                               { icon: "🏃", color: "var(--rf-win)" };
  }
  function formatDate(dateStr) {
    if (!dateStr) return '已达成 · 日期待核实';
    const [y, m, d] = dateStr.split("-");
    return `${y}年${parseInt(m)}月${parseInt(d)}日`;
  }
  function photoSrc(photo, name) {
    if (photo) return photo;
    // Fallback: look up player photo from PLAYERS array or PLAYER_LOOKUP
    const fromList = (PLAYERS || []).find(p => p.name === name);
    if (fromList && fromList.photo) return fromList.photo;
    const fromLookup = PLAYER_LOOKUP && PLAYER_LOOKUP[name];
    if (fromLookup && fromLookup.photo) return fromLookup.photo;
    return null;
  }

  /* scroll to right end on mount and on filter change so newest is visible */
  useEffect(() => {
    if (trackRef.current) {
      trackRef.current.scrollLeft = trackRef.current.scrollWidth;
    }
  }, [filter]);

  /* drag-to-scroll */
  function onMouseDown(e) {
    isDragging.current = true;
    startX.current = e.pageX - trackRef.current.offsetLeft;
    scrollLeft.current = trackRef.current.scrollLeft;
    trackRef.current.style.cursor = "grabbing";
  }
  function onMouseMove(e) {
    if (!isDragging.current) return;
    e.preventDefault();
    const x = e.pageX - trackRef.current.offsetLeft;
    trackRef.current.scrollLeft = scrollLeft.current - (x - startX.current);
  }
  function onMouseUp() {
    isDragging.current = false;
    if (trackRef.current) trackRef.current.style.cursor = "grab";
  }

  function MilestoneCard({ m }) {
    const { icon, color } = typeStyle(m.type);
    const src = photoSrc(m.photo, m.name);
    return (
      <div className="ms-card">
        <div className="ms-label" style={{ color }}>{icon} {m.label}</div>
        <div className="ms-avatar">
          {src
            ? <img src={src} alt={m.name} />
            : <span className="ms-avatar-initials">{m.name[0]}</span>}
        </div>
        <div className="ms-axis-dot" style={{ background: color }} />
        <div className="ms-date" title={m.dateReason || undefined}>{formatDate(m.date)}</div>
      </div>
    );
  }

  return (
    <section className="section ms-section">
      <div className="container">
      <div className="section__head">
        <div>
          <span className="section__eyebrow">CLUB HISTORY · 俱乐部历史</span>
          <h2 className="section__title">里程碑 <em>· Milestones</em></h2>
        </div>
        <div style={{display:'flex', alignItems:'center', gap:'8px', flexWrap:'wrap'}}>
          {MS_FILTERS.map(f => (
            <button key={f.key}
              className={`cr-tab${filter === f.key ? ' cr-tab--active' : ''}`}
              onClick={() => setFilter(f.key)}>
              {f.label}
            </button>
          ))}
          <button className="ms-more-btn" onClick={() => setShowAll(true)}>更多 →</button>
        </div>
      </div>

      {/* Horizontal drag timeline */}
      <div className="ms-timeline-wrap">
        <div className="ms-axis-line" />
        <div
          className="ms-track"
          ref={trackRef}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseUp}
        >
          {recent.map((m, i) => <MilestoneCard key={i} m={m} />)}
        </div>
        <div className="ms-hint">进球、助攻按具体战况逐日累计，出场按花名册出勤记录；日期为累计首次达到整百的比赛日。拖动查看更多 →</div>
      </div>

      </div>{/* /container */}

      {/* Full vertical timeline modal */}
      {showAll && (
        <div className="ms-modal" onClick={e => { if (e.target.classList.contains("ms-modal")) setShowAll(false); }}>
          <div className="ms-modal-panel">
            <div className="ms-modal-head">
              <span>全部里程碑 · ALL MILESTONES</span>
              <button className="ms-modal-close" onClick={() => setShowAll(false)}>✕</button>
            </div>
            <div className="ms-modal-body">
              {all.map((m, i) => {
                const { icon, color } = typeStyle(m.type);
                const src = photoSrc(m.photo, m.name);
                const isLeft = i % 2 === 0; // even → content left, date right; odd → date left, content right
                const content = (
                  <div className={`ms-vitem-content ${isLeft ? "ms-vitem-content--l" : "ms-vitem-content--r"}`}>
                    {!!src && <img className="ms-vitem-photo" src={src} alt={m.name} />}
                    <div className="ms-vitem-label" style={{ color }}>{icon} {m.label}</div>
                  </div>
                );
                const dateEl = (
                  <div className={`ms-vitem-datecell ${isLeft ? "ms-vitem-datecell--r" : "ms-vitem-datecell--l"}`}>
                    {formatDate(m.date)}
                  </div>
                );
                return (
                  <div className="ms-vitem" key={i}>
                    {isLeft ? content : dateEl}
                    <div className="ms-vitem-spine">
                      <div className="ms-vitem-dot" style={{ background: color }} />
                      {!!(i < all.length - 1) && <div className="ms-vitem-line" />}
                    </div>
                    {isLeft ? dateEl : content}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

// ---------- FOOTER ----------
function Footer() {
  return (
    <footer className="footer">
      <div className="footer__crest">♛</div>
      <p>ROYAL FARMERS FC · <em>上海皇家农民工足球俱乐部</em></p>
      <p>FOR THE FARMERS · 为农民工而战 · 2020 — {CURRENT_SEASON}</p>
      <p style={{ marginTop: "16px" }}>
        <a href="#/data" style={{ color: "var(--rf-fg-3)", fontSize: "11px", letterSpacing: "0.12em", textDecoration: "none" }}>
          数据中心 → DATA CENTRE
        </a>
      </p>
    </footer>
  );
}

// Use the same eligibility thresholds as scripts/update_season_stats.py.
const RECORD_SEASON_MATCHES = STATS_META.seasonMatchDays;
const RECORD_RANKING_LIMIT = 20;
function getClubRecordRanking(label) {
  const isMonthly = label.startsWith("单月");
  const isRating = label === "赛季场均评分最高";
  const isRate = label.includes("场均") && !isRating;
  const metric = isRating ? "rating" : label.includes("助攻") ? "assists" : label.includes("出场") ? "apps" : "goals";
  const excludeTen = label.includes("非No.10");
  // Players may appear in both sources; each player/season is counted once.
  const players = new Map([...Object.values(PLAYER_LOOKUP || {}), ...(PLAYERS || [])].map(p => [p.name, p]));
  let rows;
  if (isMonthly) {
    const field = metric === "goals" ? "recordGoals" : "recordAssists";
    rows = (MONTHLY_HISTORY || []).flatMap(month => (month[field] || []).map(p => ({
      ...p, period: month.period, value: p[metric],
      periodKey: month.period.replace(/年(\d+)月/, (_, m) => m.padStart(2, '0')),
    })));
  } else {
    rows = [...players.values()].flatMap(p => (p.seasons || []).filter(season => {
      if (!(season.apps > 0) || (excludeTen && (String(p.num) === "10" || p.name === "姜珂"))) return false;
      if (isRating) return season.apps >= 30 && Number.isFinite(season.rating);
      if (isRate) return season.apps > RECORD_SEASON_MATCHES[season.year] * 0.4;
      return true;
    }).map(season => ({
      name:p.name, num:p.num, photo:p.photo, period:`${season.year}赛季`, periodKey:season.year,
      apps:season.apps, value:isRate ? season[metric] / season.apps : season[metric],
    })));
  }
  rows = rows.filter(row => Number.isFinite(row.value) && (isRating || row.value > 0));
  rows.sort((a,b) => b.value - a.value || b.periodKey.localeCompare(a.periodKey) || a.name.localeCompare(b.name, 'zh-CN'));
  return { rows:rows.slice(0, RECORD_RANKING_LIMIT), decimals:isRate || isRating,
    note:isMonthly ? "按球员每个月的成绩分别排名" : isRating ? "单赛季出场≥30场" : isRate ? "单赛季出场超过花名册该赛季比赛日的40%" : "按球员每个赛季的成绩分别排名" };
}

function ClubRecordRanking({ record, onBack }) {
  const headingRef = useRef(null);
  const { rows, decimals, note } = getClubRecordRanking(record.label);
  useEffect(() => { headingRef.current?.focus(); }, [record.label]);
  return <section className="section cr-ranking"><div className="container">
    <button className="section__cta" onClick={onBack}>← 返回队史纪录</button>
    <div className="section__head"><div>
      <span className="section__eyebrow">CLUB RECORDS · TOP 20</span>
      <h2 ref={headingRef} tabIndex={-1} className="section__title">{record.icon} {record.label} <em>· 前20名</em></h2>
      <p className="cr-ranking__note">{note} · 同值并列；同值按时间从近到远、姓名排序，展示前20条成绩。</p>
    </div></div>
    <div className="cr-ranking__table-wrap"><table className="cr-ranking__table">
      <thead><tr><th scope="col">排名</th><th scope="col">球员</th><th scope="col">月份 / 赛季</th><th scope="col">成绩（{record.unit}）</th></tr></thead>
      <tbody>{rows.map((row, index) => {
        const rank = rows.findIndex(other => other.value === row.value) + 1;
        return <tr key={`${row.name}-${row.period}`}>
          <td><span className={rank <= 3 ? "cr-ranking__medal" : ""}>{rank}</span></td>
          <th scope="row"><span className="cr-ranking__player"><PlayerAvatar name={row.name} photo={row.photo} /><span>{row.num ? `${row.num}号 ` : ""}{row.name}</span></span></th>
          <td>{row.period}{row.apps != null && <small>{row.apps}场出场</small>}</td>
          <td className="cr-ranking__value">{decimals ? row.value.toFixed(2) : row.value}</td>
        </tr>;
      })}</tbody>
    </table></div>
    {!rows.length && <p>暂无符合条件的成绩。</p>}
  </div></section>;
}

// ---------- CLUB RECORDS 队史纪录 ----------
function StreakRecordRanking({ record }) {
  const leaders = record.leaders || [];
  return (
    <div className="cr-streak-ranking">
      <h3>{record.label} <span>Top 10</span></h3>
      <p className="cr-streak-ranking__note">按独立连续纪录排名 · 同一球员可多次上榜 · 含并列，不足10条展示全部</p>
      {leaders.length ? (
        <table className="cr-streak-ranking__table" aria-label={`${record.label} Top 10`}>
          <thead><tr><th scope="col">排名</th><th scope="col">球员 · 起止日期</th><th scope="col">比赛日</th></tr></thead>
          <tbody>{leaders.map(player => (
            <tr key={player.id}>
              <td className={player.rank <= 3 ? 'cr-streak-ranking__podium' : ''}>{player.rank}</td>
              <td>
                <span className="cr-streak-ranking__name">{player.num ? `${player.num}号` : ''}{player.name}</span>
                <span className="cr-streak-ranking__dates"><span>{player.from}</span><span> — {player.to}</span></span>
              </td>
              <td className="cr-streak-ranking__count">{player.count}</td>
            </tr>
          ))}</tbody>
        </table>
      ) : <p className="cr-streak-ranking__note">暂无连续纪录</p>}
    </div>
  );
}

function ClubRecords({ onRecordClick, initialTab = "career" }) {
  const [tab, setTab] = useState(initialTab);
  const R = RECORDS || {};
  const tabs = [
    { key: "career", label: "🏆 生涯纪录" },
    { key: "season", label: "📅 赛季之最" },
    { key: "match",  label: "⚡ 单场之最" },
    { key: "monthlyAwards", label: "🏅 月度荣誉" },
    { key: "club",   label: "🏟️ 俱乐部" },
    { key: "streak",    label: "🔥 连续纪录" },
    { key: "allseason", label: "🎖️ 全勤元老" },
    { key: "attendance", label: "📊 加盟后出勤率排名" },
  ];
  const attendanceRankings = Object.values(JOIN_ATTENDANCE || {})
    .filter(entry => entry.totalApps > 10)
    .sort((a, b) => b.rate - a.rate || b.totalApps - a.totalApps || a.name.localeCompare(b.name, 'zh-CN'))
    .slice(0, 20);
  const isStreak    = tab === "streak";
  const isAllSeason = tab === "allseason";
  const current     = isStreak ? (STREAK_RECORDS || []) : (R[tab] || []);

  return (
    <section id="club-records" className="section cr-section">
      <div className="container">
        <div className="section__head">
          <div>
            <span className="section__eyebrow">CLUB HISTORY · 队史留名</span>
            <h2 className="section__title">队史纪录 <em>· Club Records</em></h2>
          </div>
        </div>

        <StatsScope />
        {/* Tabs */}
        <div className="cr-tabs">
          {tabs.map(t => (
            <button key={t.key}
              className={"cr-tab" + (tab === t.key ? " cr-tab--active" : "")}
              onClick={() => setTab(t.key)}>
              {t.label}
            </button>
          ))}
        </div>

        {/* 全勤元老名录 */}
        {tab === 'attendance' ? (
          <div>
            <p className="as-subtitle">球员总计出场 ÷ 首次出场起球队总场次（含该场）· 仅限总计出场超过10场的球员 · 按出勤率降序展示前20名</p>
            <div className="attendance-table-wrap">
              <table className="season-table attendance-table">
                <thead><tr><th>排名</th><th>球员</th><th>首次出场时间</th><th>总计出场</th><th>球队场次</th><th>加盟后出勤率</th></tr></thead>
                <tbody>{attendanceRankings.map((entry, index, entries) => {
                  const rank = entries.findIndex(p => p.totalApps * entry.teamMatches === entry.totalApps * p.teamMatches) + 1;
                  const [year, month, day] = entry.firstAppearance.split('-').map(Number);
                  return <tr key={entry.name}><td>{rank}</td><td>{entry.name}</td><td>{year}年{month}月{day}日</td><td>{entry.totalApps}</td><td>{entry.teamMatches}</td><td className="stat-highlight">{(entry.rate * 100).toFixed(1)}%</td></tr>;
                })}</tbody>
              </table>
            </div>
            {!attendanceRankings.length && <p className="as-subtitle">暂无符合条件的球员</p>}
          </div>
        ) : isAllSeason ? (
          <div className="as-section">
            <div className="as-subtitle">创世至今（2021—{CURRENT_SEASON}），每个赛季至少出场 1 场 · 共 {(ALLSEASON_PLAYERS||[]).length} 人</div>
            <div className="as-grid">
              {(ALLSEASON_PLAYERS || []).map((p, i) => (
                <div key={i} className="as-card">
                  {(p.photo || GLOBAL_PHOTO_MAP[p.name])
                    ? <img src={p.photo || GLOBAL_PHOTO_MAP[p.name]} alt={p.name} className="as-card__photo" />
                    : <div className="as-card__avatar">{p.num || p.name[0]}</div>
                  }
                  <div className="as-card__name">{p.num ? `${p.num}号` : ''}{p.name}</div>
                  <div className="as-card__total">{p.total}场</div>
                  <div className="as-card__bars">
                    {CHRONOLOGICAL_YEARS.map((yr, j) => {
                      const maxApps = Math.max(...(ALLSEASON_PLAYERS||[]).map(x => x.apps[j]));
                      const pct = maxApps > 0 ? Math.round(p.apps[j] / maxApps * 100) : 0;
                      return (
                        <div key={yr} className="as-bar-wrap" title={`${yr}: ${p.apps[j]}场`}>
                          <div className="as-bar" style={{height: pct + '%'}}></div>
                          <div className="as-bar-label">{yr.slice(-2)}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
        /* 普通纪录卡片网格 */
        <div className={"cr-grid" + (isStreak ? " cr-grid--streak" : "")}>
          {current.map((rec, i) => (
            <div key={i} role={tab === "season" ? "button" : undefined}
              tabIndex={tab === "season" ? 0 : undefined}
              aria-label={tab === "season" ? `${rec.label}，查看前20名` : undefined}
              onClick={() => tab === "season" && onRecordClick?.(rec)}
              onKeyDown={e => { if (tab === "season" && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onRecordClick?.(rec); } }}
              className={"cr-card" + (i === 0 ? " cr-card--gold" : i === 1 ? " cr-card--silver" : i === 2 ? " cr-card--bronze" : "")}>
              <div className="cr-card__icon">{rec.icon}</div>
              <div className="cr-card__label">{rec.label}</div>
              <div className="cr-card__value">
                {rec.value}<span className="cr-card__unit">{rec.unit}</span>
              </div>
              {rec.holder && (
                <div className="cr-card__holder">
                  {rec.photo
                    ? <img src={rec.photo} alt={rec.holder} className="cr-card__photo" />
                    : <div className="cr-card__avatar">{rec.holder[0]}</div>
                  }
                  <span>{rec.num ? `${rec.num}号${rec.holder}` : rec.holder}</span>
                </div>
              )}
              {isStreak && rec.from && (
                <div className="cr-card__daterange">{rec.from} — {rec.to}</div>
              )}
              <div className="cr-card__ctx">{rec.ctx}</div>
              {isStreak && <StreakRecordRanking record={rec} />}
              {tab === "season" && <span className="cr-card__link">查看前20名 →</span>}
              {tab === "monthlyAwards" && (
                <div style={{ marginTop: 20, textAlign: 'left' }}>
                  <h3>Top 10</h3>
                  <p className="as-subtitle">按获奖次数排名 · 含并列，不足10人展示全部</p>
                  <table className="season-table">
                    <thead><tr><th>排名</th><th>球员</th><th>获奖次数</th></tr></thead>
                    <tbody>{(rec.leaders || []).map(player => (
                      <tr key={player.name}><td>{player.rank}</td><td>{player.name}</td>
                        <td className="stat-highlight">{player.count}次</td></tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
        )}
        {tab === "match" && (
          <div style={{ marginTop: 28 }}>
            <h3>单场进球 Top 20</h3>
            <p className="as-subtitle">已确认战报 · 按单场表现排名（含并列）</p>
            <div className="attendance-table-wrap">
              <table className="season-table attendance-table">
                <thead><tr><th>排名</th><th>球员</th><th>进球</th><th>比赛</th></tr></thead>
                <tbody>{(R.matchGoals || []).map(rec => (
                  <tr key={rec.id}><td>{rec.label.split(' · ')[0]}</td><td>{rec.holder}</td>
                    <td className="stat-highlight">{rec.value}</td><td>{rec.ctx}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// ════════════════════════════════════════════════════
// PLAYER GROWTH CHART · 球员成长曲线
// ════════════════════════════════════════════════════
function PlayerGrowthChart({ seasons }) {
  const data = (seasons || []).filter(s => (s.apps || 0) > 0);
  if (data.length < 2) return null;

  const W = 320, H = 140;
  const PAD = { t: 16, r: 38, b: 26, l: 36 };
  const cW = W - PAD.l - PAD.r;
  const cH = H - PAD.t - PAD.b;
  const n = data.length;

  const xPos = i => PAD.l + (n < 2 ? cW / 2 : (i / (n - 1)) * cW);
  const maxGA = Math.max(...data.map(s => Math.max(s.goals || 0, s.assists || 0)), 1);
  const yGA   = v => PAD.t + cH - ((v || 0) / maxGA) * cH;
  const ratVals = data.map(s => s.rating).filter(r => r != null);
  const maxR  = Math.max(...ratVals, 3);
  const yR    = v => PAD.t + cH - ((v || 0) / maxR) * cH;

  const pathOf = pts => pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const gPath  = pathOf(data.map((s, i) => [xPos(i), yGA(s.goals || 0)]));
  const aPath  = pathOf(data.map((s, i) => [xPos(i), yGA(s.assists || 0)]));
  const rPts   = data.map((s, i) => s.rating != null ? [xPos(i), yR(s.rating)] : null).filter(Boolean);
  const rPath  = pathOf(rPts);

  const gaTicks = [0, Math.round(maxGA / 2), maxGA];
  const rTick2  = (maxR / 2).toFixed(1);

  return (
    <div className="pgc-wrap">
      <div className="profile-section-title">成长曲线 · Growth Chart</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="pgc-svg">
        {/* Grid */}
        {[0, 0.5, 1].map((t, gi) => (
          <line key={gi}
            x1={PAD.l} x2={W - PAD.r}
            y1={PAD.t + cH * (1 - t)} y2={PAD.t + cH * (1 - t)}
            stroke="var(--rf-line-strong)" strokeWidth="0.5" />
        ))}
        {/* Left Y (G/A) */}
        {gaTicks.map((v, i) => (
          <text key={i} x={PAD.l - 5} y={yGA(v) + 4} textAnchor="end" fontSize="8.5" fill="#6b7280">{v}</text>
        ))}
        {/* Right Y (Rating) */}
        {[0, rTick2, maxR.toFixed(1)].map((v, i) => (
          <text key={i} x={W - PAD.r + 5} y={yR(parseFloat(v)) + 4} textAnchor="start" fontSize="8.5" fill="#d97706">{v}</text>
        ))}
        {/* Assist line */}
        <path d={aPath} fill="none" stroke="#226397" strokeWidth="2" strokeLinejoin="round" />
        {/* Goals line */}
        <path d={gPath} fill="none" stroke="#b52232" strokeWidth="2" strokeLinejoin="round" />
        {/* Rating dashed */}
        {rPts.length >= 2 && (
          <path d={rPath} fill="none" stroke="#89570c" strokeWidth="1.5" strokeDasharray="4,2.5" strokeLinejoin="round" />
        )}
        {/* Dots + year labels */}
        {data.map((s, i) => (
          <g key={s.year}>
            <circle cx={xPos(i)} cy={yGA(s.goals || 0)}    r="3.5" fill="#b52232" stroke="var(--rf-surface)" strokeWidth="1.2" />
            <circle cx={xPos(i)} cy={yGA(s.assists || 0)}  r="3.5" fill="#226397" stroke="var(--rf-surface)" strokeWidth="1.2" />
            {s.rating != null && (
              <circle cx={xPos(i)} cy={yR(s.rating)} r="3" fill="#89570c" stroke="var(--rf-surface)" strokeWidth="1.2" />
            )}
            <text x={xPos(i)} y={H - 7} textAnchor="middle" fontSize="9" fill="#636874">{s.year}</text>
          </g>
        ))}
      </svg>
      <div className="pgc-legend">
        <span><span style={{color:'#b52232',fontWeight:700}}>●</span> 进球</span>
        <span><span style={{color:'#226397',fontWeight:700}}>●</span> 助攻</span>
        <span><span style={{color:'#89570c',fontWeight:700}}>- -</span> 场均评分</span>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════
// GOLDEN PAIRS · 黄金搭档（全榜 + 各赛季）
// ════════════════════════════════════════════════════
function GoldenPairs({ onPlayerClick }) {
  const GP_TABS = SEASONS;
  const [tab, setTab] = useState('总榜');

  const allP = useMemo(() => [...(PLAYERS || []), ...Object.values(PLAYER_LOOKUP || {})], []);
  const findP = name => allP.find(p => p.name === name) || null;

  // 从预计算数据 GOLDEN_PAIRS 取当前 tab 数据
  const pairs = useMemo(() => {
    if (!GOLDEN_PAIRS) return [];
    const key = tab === '总榜' ? 'all' : tab;
    return GOLDEN_PAIRS[key] || [];
  }, [tab]);

  if (!GOLDEN_PAIRS) return null;

  const renderAvatar = (name, photo, num) => {
    const p = findP(name);
    const src = photo || (p && p.photo);
    return (
      <div className="gp-avatar" title={name} onClick={() => p && onPlayerClick(p)}>
        {src
          ? <img src={src} alt={name} />
          : <span>{name.slice(0, 1)}</span>}
      </div>
    );
  };

  const getGoalShare = pair => {
    const scorer = findP(pair.scorer);
    if (!scorer) return null;

    const goals = tab === '总榜'
      ? scorer.goals
      : (scorer.seasons || []).find(season => season.year === tab)?.goals;

    if (!goals) return null;
    return ((pair.count / goals) * 100).toFixed(2);
  };

  return (
    <section className="section" id="section-pairs">
      <div className="container">
        <div className="section__head">
          <div>
            <span className="section__eyebrow">DREAM PARTNERS · 进球搭档</span>
            <h2 className="section__title">黄金搭档 <em>· Golden Pairs</em></h2>
          </div>
        </div>

        {/* 赛季 tabs */}
        <div className="atr-tabs" style={{marginBottom:'20px'}}>
          {GP_TABS.map(t => (
            <button key={t}
              className={'atr-tab' + (tab === t ? ' atr-tab--active' : '')}
              onClick={() => setTab(t)}>
              {t === '总榜' ? '总榜 · ALL TIME' : t + ' 赛季'}
            </button>
          ))}
        </div>

        {pairs.length === 0 ? (
          <div style={{color:'var(--rf-fg-3)',fontSize:'13px',padding:'20px 0'}}>暂无数据</div>
        ) : (
          <div className="gp-grid">
            {pairs.map((pair, idx) => {
              const goalShare = getGoalShare(pair);
              return (
              <div key={idx} className="gp-card">
                <div className="gp-rank">#{idx + 1}</div>
                <div className="gp-avatars">
                  {renderAvatar(pair.scorer, pair.sPhoto, pair.sNum)}
                  <div className="gp-arrow">⚽</div>
                  {renderAvatar(pair.ast, pair.aPhoto, pair.aNum)}
                </div>
                <div className="gp-names">
                  <span className="gp-scorer">{pair.scorer}</span>
                  <span className="gp-assist-label">👟 传球来自</span>{' '}
                  <span className="gp-assistant">{pair.ast}</span>
                </div>
                <div className="gp-count">
                  {pair.count}<span className="gp-count-sub"> 次</span>
                  {goalShare !== null && (
                    <span className="gp-goal-share" title={`${pair.scorer}的进球中，来自${pair.ast}助攻的比例`}>
                      · {goalShare}%
                    </span>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

// ════════════════════════════════════════════════════
// RANKING RACE · 排名竞速动画 (Bump Chart)
// ════════════════════════════════════════════════════
function RankingRace({ initialSeason = CURRENT_SEASON, onPlayerClick }) {
  const RR_TABS = [
    { key: 'goals',   label: '⚽ 射手榜', noun: '进球', unit: '球' },
    { key: 'assists', label: '👟 助攻榜', noun: '助攻', unit: '次' },
    { key: 'apps',    label: '🏃 出勤榜', noun: '出勤', unit: '场' },
  ];
  const SEASON_TABS = [
    { key: 'all',  label: '🏆 全部' },
    ...SEASON_YEARS.map(key => ({ key, label: key })),
  ];
  const [metric, setMetric] = useState('goals');
  const [season, setSeason] = useState(initialSeason === '总榜' ? 'all' : initialSeason);
  const RR_COLORS = ['#966b0f','#be324a','#137675','#3e64a5','#437735'];

  const allP = useMemo(() =>
    [...(PLAYERS||[]), ...Object.values(PLAYER_LOOKUP||{})]
      .filter((p,i,arr)=>arr.findIndex(x=>x.name===p.name)===i)
  , []);
  const findP = name => allP.find(p => p.name === name) || null;

  // Current match-day time axis (deduplicated by date)
  const seasonMatches = useMemo(() => {
    const byDate = {};
    (FIXTURES||[]).forEach(f => {
      if (!f.date.startsWith(CURRENT_SEASON)) return;
      const d = byDate[f.date] || (byDate[f.date] = { date: f.date, scorers: [], assists: [], attendees: null });
      d.scorers.push(...(f.homeScorers||[]), ...(f.awayScorers||[]));
      d.assists.push(...(f.homeAssists||[]), ...(f.awayAssists||[]));
    });
    (ROSTER_LOG_2026||[]).forEach(r => {
      const d = byDate[r.date] || (byDate[r.date] = { date: r.date, scorers: [], assists: [], attendees: null });
      d.attendees = r.attendees || [];
    });
    return Object.values(byDate).sort((a,b) => a.date.localeCompare(b.date));
  }, []);

  // Current cumulative series
  // ⚠️ 权威总数取自 GOALS26/ASSISTS26/APPS26（花名册赛季汇总列，与"赛季榜单"同源）。
  // FIXTURES/ROSTER_LOG_2026 是逐场战报独立解析结果，录入常滞后于花名册，两者会漂移
  // （例如某球员战报只录了140球但花名册汇总已是142）。为避免动画终值与赛季榜单数字
  // 对不上，这里只用逐场数据取"曲线形状"，排名和终值一律锚定权威数组。
  const currentRaceData = useMemo(() => {
    if (season !== CURRENT_SEASON) return null;
    let getNames, authSource, authField;
    if (metric === 'apps')       { getNames = m => m.attendees || [];                              authSource = APPS26;    authField = 'apps'; }
    else if (metric === 'goals') { getNames = m => (m.scorers || []).filter(n => n && n !== '?');   authSource = GOALS26;   authField = 'goals'; }
    else                         { getNames = m => (m.assists || []).filter(n => n && n !== '?');   authSource = ASSISTS26; authField = 'assists'; }

    // 排名与终值：权威数组 TOP5
    const top5Names = (authSource || []).slice(0, 5).map(d => d.name);
    const authTotal = {};
    (authSource || []).forEach(d => { authTotal[d.name] = d[authField] || 0; });

    const perMatchCount = seasonMatches.map(m => {
      const counts = {};
      getNames(m).forEach(n => { counts[n] = (counts[n]||0) + 1; });
      return counts;
    });

    const series = {};
    const running = {};
    const firstIdx = {};
    top5Names.forEach(name => { series[name] = []; firstIdx[name] = -1; running[name] = 0; });
    perMatchCount.forEach((counts, idx) => {
      top5Names.forEach(name => {
        const inc = counts[name] || 0;
        if (firstIdx[name] === -1 && inc === 0) return;
        if (firstIdx[name] === -1) firstIdx[name] = idx;
        running[name] += inc;
        series[name].push([idx, running[name]]);
      });
    });

    // 按权威总数等比缩放曲线，使终值与「赛季榜单」一致；无逐场数据时退化为末尾单点
    const top5 = top5Names.map(name => {
      const total = authTotal[name] || 0;
      const rawPts = series[name] || [];
      const rawTotal = running[name] || 0;
      let pts;
      if (rawPts.length > 0 && rawTotal > 0) {
        const scale = total / rawTotal;
        pts = rawPts.map(([idx, v]) => [idx, Math.round(v * scale)]);
        // 四舍五入误差修正：强制最后一点等于权威总数
        if (pts.length) pts[pts.length - 1][1] = total;
      } else {
        pts = [[seasonMatches.length - 1, total]];
      }
      return { name, total, player: findP(name), pts };
    });
    const maxVal = Math.max(1, ...top5.map(t => t.total));
    return { top5, maxVal };
  }, [metric, season, seasonMatches]);

  // 全部: year-by-year cumulative series with 10 interpolated sub-points per year
  // Searches both PLAYERS and PLAYER_LOOKUP so no one is missed (e.g. 潘磊)
  const raceDataAll = useMemo(() => {
    if (season !== 'all') return null;
    const INTERP = 10;
    const allYears = CHRONOLOGICAL_YEARS;
    const source = metric === 'goals' ? (GOALS_ALL||[]) : metric === 'assists' ? (ASSISTS_ALL||[]) : (APPS_ALL||[]);
    const top5Names = source
      .map(d => d.name)
      .filter(name => {
        const p = findP(name);
        return p && (p.seasons || []).some(s => (s[metric] || 0) > 0);
      })
      .slice(0, 5);
    const top5 = top5Names.map(name => {
      const p = findP(name) || {};
      const playerSeasons = p.seasons || [];
      let cum = 0;
      const yearCums = allYears.map(yr => {
        const s = playerSeasons.find(s => s.year === yr);
        cum += s ? (s[metric] || 0) : 0;
        return cum;
      });
      const allPts = [];
      for (let i = 0; i < allYears.length; i++) {
        const vFrom = i === 0 ? 0 : yearCums[i-1];
        const vTo = yearCums[i];
        for (let j = 0; j < INTERP; j++) {
          allPts.push([i * INTERP + j, Math.round(vFrom + (vTo - vFrom) * j / INTERP)]);
        }
      }
      allPts.push([allYears.length * INTERP, yearCums[allYears.length - 1]]);
      const firstNZ = allPts.findIndex(([,v]) => v > 0);
      const pts = firstNZ >= 0 ? allPts.slice(firstNZ) : allPts;
      const total = yearCums[allYears.length - 1];
      return { name, total, player: findP(name), pts };
    });
    const maxVal = Math.max(1, ...top5.map(t => t.total));
    return { top5, maxVal };
  }, [metric, season]);

  // Past seasons: simulated race — spread season total over SIM_DAYS with player-specific S-curve
  // Each player gets a front-loaded or back-loaded trajectory based on their name hash
  // so lines have distinct shapes rather than all being identical straight lines
  const raceDataSeason = useMemo(() => {
    if (season === CURRENT_SEASON || season === 'all') return null;
    const SIM_DAYS = 70, STEPS = 40;
    const top5 = allP
      .map(p => {
        const s = (p.seasons || []).find(s => s.year === season);
        if (!s) return null;
        const val = s[metric] || 0;
        if (!val) return null;
        // Deterministic shape factor from name: -0.35 (back-loaded) to +0.35 (front-loaded)
        const h = p.name.split('').reduce((a, c) => ((a << 5) - a + c.charCodeAt(0)) | 0, 0);
        const shapeFactor = ((Math.abs(h) % 70) - 35) / 100;
        // Shaped progress: t + shapeFactor*4*t*(1-t)
        // shapeFactor>0: scores more in first half; shapeFactor<0: back-loaded
        const shapedT = (t) => Math.max(0, Math.min(1, t + shapeFactor * 4 * t * (1 - t)));
        return {
          name: p.name, total: val, player: p,
          pts: Array.from({length: STEPS + 1}, (_, i) => {
            const t = i / STEPS;
            return [Math.round(SIM_DAYS * t), Math.round(val * shapedT(t))];
          })
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
    const maxVal = Math.max(1, ...top5.map(t => t.total));
    return { top5, maxVal, simDays: SIM_DAYS };
  }, [metric, season]);

  const tabInfo = RR_TABS.find(t => t.key === metric);

  // ── Line chart renderer (current season and 全部) ──
  const renderLineChart = (data, axisLabels, axisType) => {
    const W = 760, H = 360, padL = 44, padR = 162, padT = 26, padB = 44;
    const innerW = W - padL - padR, innerH = H - padT - padB;
    const lastIdx = axisLabels.length - 1;
    const xAt = i => padL + (lastIdx <= 0 ? 0 : innerW * i / lastIdx);
    const yAt = (val, mx) => padT + innerH * (1 - val / mx);

    // Collision avoidance for end-of-line labels
    const rawSlots = data.top5.map((t, idx) => {
      if (!t.pts.length) return { idx, rawY: padT + innerH / 2 };
      const [lastI, lastV] = t.pts[t.pts.length - 1];
      return { idx, lx: xAt(lastI), rawY: yAt(lastV, data.maxVal) };
    });
    const sorted = [...rawSlots].sort((a, b) => a.rawY - b.rawY);
    const MIN_GAP = 18;
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].rawY - sorted[i-1].rawY < MIN_GAP) sorted[i].rawY = sorted[i-1].rawY + MIN_GAP;
    }
    // Clamp upward: push labels that overflow bottom back up
    for (let i = sorted.length - 1; i >= 0; i--) {
      const ceiling = i < sorted.length - 1 ? sorted[i+1].rawY - MIN_GAP : padT + innerH + 10;
      if (sorted[i].rawY > ceiling) sorted[i].rawY = ceiling;
    }
    const labelY = {};
    sorted.forEach(s => { labelY[s.idx] = s.rawY; });

    const tickIdxs = axisType === 'year'
      ? axisLabels.reduce((acc, lbl, i) => lbl ? [...acc, i] : acc, [])
      : [0, Math.round(lastIdx*0.25), Math.round(lastIdx*0.5), Math.round(lastIdx*0.75), lastIdx]
          .filter((v,i,arr) => arr.indexOf(v) === i);

    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="rr-svg" style={{width:'100%',height:'auto',display:'block'}}>
        {[0,0.25,0.5,0.75,1].map((f,i) => {
          const val = Math.round(data.maxVal * f);
          const y = yAt(val, data.maxVal);
          return (
            <g key={i}>
              <line x1={padL} x2={W-padR} y1={y} y2={y} stroke="var(--rf-line)" strokeWidth="1" strokeDasharray="3,4"/>
              <text x={padL-10} y={y} textAnchor="end" dominantBaseline="central"
                fontSize="10.5" fontFamily="var(--rf-font-mono)" fill="var(--rf-fg-4)">{val}</text>
            </g>
          );
        })}
        {tickIdxs.map(i => (
          <text key={'x'+i} x={xAt(i)} y={H-26} textAnchor="middle"
            fontSize="11" fontFamily="var(--rf-font-mono)" fill="var(--rf-fg-3)">{axisLabels[i]}</text>
        ))}
        <text x={(padL + W - padR)/2} y={H-8} textAnchor="middle" fontSize="10" letterSpacing="0.5" fill="var(--rf-fg-4)">
          {axisType === 'year' ? '赛季年份轴 · SEASON AXIS（生涯累计趋势）'
           : axisType === 'sim' ? `模拟场次 · SIMULATED TIMELINE（${season}赛季，以终榜推演，曲线形态反映各球员习惯节奏）`
           : `趋势时间轴 · TIMELINE（${axisLabels.length} 个采样日期）`}
        </text>
        {data.top5.map((t, idx) => {
          if (!t.pts.length) return null;
          const color = RR_COLORS[idx % RR_COLORS.length];
          const d = t.pts.map(([i,v],k) => (k===0?'M':'L') + xAt(i) + ',' + yAt(v, data.maxVal)).join(' ');
          const [startI, startV] = t.pts[0];
          const [lastI, lastV] = t.pts[t.pts.length-1];
          const lx = xAt(lastI), ly = yAt(lastV, data.maxVal);
          const adjY = labelY[idx] !== undefined ? labelY[idx] : ly;
          return (
            <g key={t.name} className="rr-line-group" style={{ '--rr-delay': (idx*0.22)+'s' }}>
              <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"
                pathLength="1" className="rr-line"/>
              <circle cx={xAt(startI)} cy={yAt(startV, data.maxVal)} r="3.5"
                fill="var(--rf-ink)" stroke={color} strokeWidth="2" className="rr-dot"
                style={{ animationDelay: (idx*0.22)+'s' }}/>
              <circle cx={lx} cy={ly} r="4.5" fill={color} stroke="var(--rf-ink)" strokeWidth="1.5"
                className="rr-dot" style={{ animationDelay: (idx*0.22+1.3)+'s' }}/>
              {Math.abs(adjY - ly) > 4 && (
                <line x1={lx+5} y1={ly} x2={lx+9} y2={adjY}
                  stroke={color} strokeWidth="1" opacity="0.45" className="rr-tag"
                  style={{ animationDelay: (idx*0.22+1.4)+'s' }}/>
              )}
              <g className="rr-tag" style={{ animationDelay: (idx*0.22+1.4)+'s', cursor:'pointer' }}
                onClick={() => t.player && onPlayerClick(t.player)}>
                <text x={lx+12} y={adjY} dominantBaseline="central" fontSize="12.5" fontWeight="800" fill={color}>
                  {t.player && t.player.num ? `${t.player.num}号` : ''}{t.name}
                  <tspan dx="5" fontSize="11" fontWeight="700" opacity="0.82">{t.total}{tabInfo.unit}</tspan>
                </text>
              </g>
            </g>
          );
        })}
      </svg>
    );
  };

  const fmtDate = d => { const parts = d.split('.'); return `${parts[1]}.${parts[2]}`; };

  return (
    <section className="section" id="section-rankingrace">
      <div className="container"><p className="stats-note">趋势示意：追踪期末前五名，曲线含插值及总数校准，不代表每个比赛日的真实排名。</p>
        <div className="section__head">
          <div>
            <span className="section__eyebrow">
              {season === 'all' ? 'CAREER RACE · 生涯竞速' : `SEASON RACE · ${season} 赛季竞速`}
            </span>
            <h2 className="section__title">榜单竞速动画 <em>· Ranking Race {season === 'all' ? '生涯' : season}</em></h2>
          </div>
        </div>

        {/* Metric tabs */}
        <div className="atr-tabs" style={{marginBottom:'10px'}}>
          {RR_TABS.map(t => (
            <button key={t.key} className={'atr-tab' + (metric===t.key ? ' atr-tab--active':'')}
              onClick={() => setMetric(t.key)}>{t.label}</button>
          ))}
        </div>

        {/* Season tabs */}
        <div className="cr-tabs" style={{marginBottom:'20px'}}>
          {SEASON_TABS.map(s => (
            <button key={s.key} className={'cr-tab' + (season===s.key ? ' cr-tab--active':'')}
              onClick={() => setSeason(s.key)}>{s.label}</button>
          ))}
        </div>

        <p style={{color:'var(--rf-fg-3)', fontSize:'12.5px', margin:'0 0 16px'}}>
          {season === CURRENT_SEASON && `${CURRENT_SEASON} 赛季${tabInfo.noun}榜 TOP 5 · 按 ${seasonMatches.length} 个战报与出勤采样日期绘制，终值按花名册校准`}
          {season === 'all'  && `历史生涯${tabInfo.noun}榜 TOP 5 · 逐赛季累计趋势（2021→${CURRENT_SEASON}），曲线从加入赛季开始绘制`}
          {(season !== CURRENT_SEASON && season !== 'all') && `${season} 赛季${tabInfo.noun}榜 TOP 5 · 以赛季终榜成绩等比模拟竞速轨迹`}
        </p>

        <div key={metric + season} className="rr-chart-wrap">
          {season === CURRENT_SEASON && currentRaceData &&
            renderLineChart(currentRaceData, seasonMatches.map(m => fmtDate(m.date)), 'match')}
          {season === 'all' && raceDataAll &&
            renderLineChart(raceDataAll,
              Array.from({length: CHRONOLOGICAL_YEARS.length * 10 + 1}, (_, i) =>
                i > 0 && i % 10 === 0 ? CHRONOLOGICAL_YEARS[i/10 - 1] : ''),
              'year')}
          {season !== CURRENT_SEASON && season !== 'all' && raceDataSeason && renderLineChart(
            raceDataSeason,
            Array.from({length: (raceDataSeason.simDays || 70) + 1}, (_, i) => String(i)),
            'sim'
          )}
        </div>

        {season === CURRENT_SEASON && (
          <p style={{color:'var(--rf-fg-4)', fontSize:'11px', margin:'10px 2px 0', lineHeight:1.7}}>
            ※ 趋势图合并了 {seasonMatches.length} 个战报与出勤日期；球队实际场次以花名册的 {STATS_META.seasonMatchDays[CURRENT_SEASON]} 个比赛日为准，三项榜单共用同一条时间轴
            {metric === 'apps' && <> · 出勤判定 = 当日花名册评分非空（3/1/-1 均计入）</>}
          </p>
        )}
        {season === 'all' && (
          <p style={{color:'var(--rf-fg-4)', fontSize:'11px', margin:'10px 2px 0', lineHeight:1.7}}>
            ※ 数据来源：各球员历年赛季统计累加（仅收录花名册中有逐年明细的球员）；以各赛季总量为年度节点
          </p>
        )}
        {(season !== CURRENT_SEASON && season !== 'all') && (
          <p style={{color:'var(--rf-fg-4)', fontSize:'11px', margin:'10px 2px 0', lineHeight:1.7}}>
            ※ {season} 赛季竞速曲线由赛季终榜推演（曲线形态因人而异，前锋型球员上半赛季积累更快，后发型反之）
          </p>
        )}
      </div>
      <style>{`
        .rr-line { stroke-dasharray: 1; stroke-dashoffset: 1; animation: rrDraw 1.8s ease-out forwards; animation-delay: var(--rr-delay, 0s); }
        @keyframes rrDraw { to { stroke-dashoffset: 0; } }
        .rr-dot { opacity: 0; animation: rrDotIn .4s ease-out forwards; }
        @keyframes rrDotIn { from { opacity: 0; } to { opacity: 1; } }
        .rr-tag { opacity: 0; animation: rrTagIn .5s ease-out forwards; }
        @keyframes rrTagIn { from { opacity: 0; } to { opacity: 1; } }
        .rr-tag:hover text { fill: var(--rf-gold-text) !important; }
      `}</style>
    </section>
  );
}

// ════════════════════════════════════════════════════
// BAR RACE CHART · 榜单竞速折线图 (TOP 10)
// ════════════════════════════════════════════════════
function BarRaceChart({ onNavigate, onPlayerClick }) {
  const RR_TABS = [
    { key: 'goals',   label: '⚽ 射手榜', noun: '进球', unit: '球' },
    { key: 'assists', label: '👟 助攻榜', noun: '助攻', unit: '次' },
    { key: 'apps',    label: '🏃 出勤榜', noun: '出勤', unit: '场' },
  ];
  const SEASON_TABS = [
    { key: 'all',  label: '🏆 全部' },
    ...SEASON_YEARS.map(key => ({ key, label: key })),
  ];
  const [metric, setMetric] = useState('goals');
  const [season, setSeason] = useState(CURRENT_SEASON);
  // 10 colors for TOP 10
  const RR10_COLORS = [
    '#966b0f','#be324a','#137675','#3e64a5','#437735',
    '#f97316','#a78bfa','#f472b6','#34d399','#226397',
  ];

  const allP = useMemo(() =>
    [...(PLAYERS||[]), ...Object.values(PLAYER_LOOKUP||{})]
      .filter((p,i,arr) => arr.findIndex(x => x.name === p.name) === i)
  , []);
  const findP = name => allP.find(p => p.name === name) || null;

  const seasonMatches = useMemo(() => {
    const byDate = {};
    (FIXTURES||[]).forEach(f => {
      if (!f.date.startsWith(CURRENT_SEASON)) return;
      const d = byDate[f.date] || (byDate[f.date] = { date: f.date, scorers: [], assists: [], attendees: null });
      d.scorers.push(...(f.homeScorers||[]), ...(f.awayScorers||[]));
      d.assists.push(...(f.homeAssists||[]), ...(f.awayAssists||[]));
    });
    (ROSTER_LOG_2026||[]).forEach(r => {
      const d = byDate[r.date] || (byDate[r.date] = { date: r.date, scorers: [], assists: [], attendees: null });
      d.attendees = r.attendees || [];
    });
    return Object.values(byDate).sort((a,b) => a.date.localeCompare(b.date));
  }, []);

  // Current season: match-day cumulative, TOP 10
  // ⚠️ 权威总数取自 GOALS26/ASSISTS26/APPS26（花名册赛季汇总列，与"赛季榜单"同源）。
  // FIXTURES/ROSTER_LOG_2026 逐场战报录入常滞后于花名册，两者会漂移。排名与终值一律
  // 锚定权威数组，逐场数据只用来生成曲线形状（与 RankingRace 组件保持同一策略）。
  const currentRaceData = useMemo(() => {
    if (season !== CURRENT_SEASON) return null;
    let getNames, authSource, authField;
    if (metric === 'apps')       { getNames = m => m.attendees || [];                              authSource = APPS26;    authField = 'apps'; }
    else if (metric === 'goals') { getNames = m => (m.scorers||[]).filter(n => n && n !== '?');     authSource = GOALS26;   authField = 'goals'; }
    else                         { getNames = m => (m.assists||[]).filter(n => n && n !== '?');     authSource = ASSISTS26; authField = 'assists'; }

    const top10Names = (authSource || []).slice(0, 10).map(d => d.name);
    const authTotal = {};
    (authSource || []).forEach(d => { authTotal[d.name] = d[authField] || 0; });

    const perMatchCount = seasonMatches.map(m => {
      const counts = {};
      getNames(m).forEach(n => { counts[n] = (counts[n]||0) + 1; });
      return counts;
    });
    const series = {}, running = {}, firstIdx = {};
    top10Names.forEach(name => { series[name] = []; firstIdx[name] = -1; running[name] = 0; });
    perMatchCount.forEach((counts, idx) => {
      top10Names.forEach(name => {
        const inc = counts[name] || 0;
        if (firstIdx[name] === -1 && inc === 0) return;
        if (firstIdx[name] === -1) firstIdx[name] = idx;
        running[name] += inc;
        series[name].push([idx, running[name]]);
      });
    });

    const top10 = top10Names.map(name => {
      const total = authTotal[name] || 0;
      const rawPts = series[name] || [];
      const rawTotal = running[name] || 0;
      let pts;
      if (rawPts.length > 0 && rawTotal > 0) {
        const scale = total / rawTotal;
        pts = rawPts.map(([idx, v]) => [idx, Math.round(v * scale)]);
        if (pts.length) pts[pts.length - 1][1] = total;
      } else {
        pts = [[seasonMatches.length - 1, total]];
      }
      return { name, total, player: findP(name), pts };
    });
    return { top10, maxVal: Math.max(1, ...top10.map(t => t.total)) };
  }, [metric, season, seasonMatches]);

  // 全部: year-by-year cumulative, TOP 10
  const raceDataAll = useMemo(() => {
    if (season !== 'all') return null;
    const INTERP = 10;
    const allYears = CHRONOLOGICAL_YEARS;
    const source = metric === 'goals' ? (GOALS_ALL||[]) : metric === 'assists' ? (ASSISTS_ALL||[]) : (APPS_ALL||[]);
    const top10Names = source
      .map(d => d.name)
      .filter(name => { const p = findP(name); return p && (p.seasons||[]).some(s => (s[metric]||0) > 0); })
      .slice(0, 10);
    const top10 = top10Names.map(name => {
      const p = findP(name) || {};
      let cum = 0;
      const yearCums = allYears.map(yr => {
        const s = (p.seasons||[]).find(s => s.year === yr);
        cum += s ? (s[metric]||0) : 0;
        return cum;
      });
      const allPts = [];
      for (let i = 0; i < allYears.length; i++) {
        const vFrom = i === 0 ? 0 : yearCums[i-1];
        const vTo = yearCums[i];
        for (let j = 0; j < INTERP; j++) {
          allPts.push([i*INTERP+j, Math.round(vFrom + (vTo-vFrom)*j/INTERP)]);
        }
      }
      allPts.push([allYears.length*INTERP, yearCums[allYears.length-1]]);
      const firstNZ = allPts.findIndex(([,v]) => v > 0);
      const pts = firstNZ >= 0 ? allPts.slice(firstNZ) : allPts;
      return { name, total: yearCums[allYears.length-1], player: findP(name), pts };
    });
    return { top10, maxVal: Math.max(1, ...top10.map(t => t.total)) };
  }, [metric, season]);

  // Past seasons: simulated S-curve, TOP 10
  const raceDataSeason = useMemo(() => {
    if (season === CURRENT_SEASON || season === 'all') return null;
    const SIM_DAYS = 70, STEPS = 40;
    const top10 = allP
      .map(p => {
        const s = (p.seasons||[]).find(s => s.year === season);
        if (!s) return null;
        const val = s[metric] || 0;
        if (!val) return null;
        const h = p.name.split('').reduce((a, c) => ((a << 5) - a + c.charCodeAt(0)) | 0, 0);
        const shapeFactor = ((Math.abs(h) % 70) - 35) / 100;
        const shapedT = t => Math.max(0, Math.min(1, t + shapeFactor * 4 * t * (1 - t)));
        return {
          name: p.name, total: val, player: p,
          pts: Array.from({length: STEPS+1}, (_, i) => {
            const t = i / STEPS;
            return [Math.round(SIM_DAYS * t), Math.round(val * shapedT(t))];
          })
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
    return { top10, maxVal: Math.max(1, ...top10.map(t => t.total)), simDays: SIM_DAYS };
  }, [metric, season]);

  const tabInfo = RR_TABS.find(t => t.key === metric);

  // Line chart renderer — TOP 10 version (taller SVG, wider label area)
  const renderLineChart = (data, axisLabels, axisType) => {
    const W = 760, H = 420, padL = 44, padR = 178, padT = 26, padB = 44;
    const innerW = W - padL - padR, innerH = H - padT - padB;
    const lastIdx = axisLabels.length - 1;
    const xAt = i => padL + (lastIdx <= 0 ? 0 : innerW * i / lastIdx);
    const yAt = (val, mx) => padT + innerH * (1 - val / mx);

    // Collision avoidance for 10 end-labels (MIN_GAP=16)
    const rawSlots = data.top10.map((t, idx) => {
      if (!t.pts.length) return { idx, rawY: padT + innerH / 2 };
      const [lastI, lastV] = t.pts[t.pts.length - 1];
      return { idx, lx: xAt(lastI), rawY: yAt(lastV, data.maxVal) };
    });
    const sorted = [...rawSlots].sort((a, b) => a.rawY - b.rawY);
    const MIN_GAP = 16;
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].rawY - sorted[i-1].rawY < MIN_GAP) sorted[i].rawY = sorted[i-1].rawY + MIN_GAP;
    }
    for (let i = sorted.length - 1; i >= 0; i--) {
      const ceiling = i < sorted.length - 1 ? sorted[i+1].rawY - MIN_GAP : padT + innerH + 10;
      if (sorted[i].rawY > ceiling) sorted[i].rawY = ceiling;
    }
    const labelY = {};
    sorted.forEach(s => { labelY[s.idx] = s.rawY; });

    const tickIdxs = axisType === 'year'
      ? axisLabels.reduce((acc, lbl, i) => lbl ? [...acc, i] : acc, [])
      : [0, Math.round(lastIdx*0.25), Math.round(lastIdx*0.5), Math.round(lastIdx*0.75), lastIdx]
          .filter((v,i,arr) => arr.indexOf(v) === i);

    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="rr-svg" style={{width:'100%',height:'auto',display:'block'}}>
        {[0,0.25,0.5,0.75,1].map((f,i) => {
          const val = Math.round(data.maxVal * f);
          const y = yAt(val, data.maxVal);
          return (
            <g key={i}>
              <line x1={padL} x2={W-padR} y1={y} y2={y} stroke="var(--rf-line)" strokeWidth="1" strokeDasharray="3,4"/>
              <text x={padL-10} y={y} textAnchor="end" dominantBaseline="central"
                fontSize="10.5" fontFamily="var(--rf-font-mono)" fill="var(--rf-fg-4)">{val}</text>
            </g>
          );
        })}
        {tickIdxs.map(i => (
          <text key={'x'+i} x={xAt(i)} y={H-26} textAnchor="middle"
            fontSize="11" fontFamily="var(--rf-font-mono)" fill="var(--rf-fg-3)">{axisLabels[i]}</text>
        ))}
        <text x={(padL + W - padR)/2} y={H-8} textAnchor="middle" fontSize="10" letterSpacing="0.5" fill="var(--rf-fg-4)">
          {axisType === 'year' ? '赛季年份轴 · SEASON AXIS（生涯累计趋势）'
           : axisType === 'sim' ? `模拟场次 · SIMULATED TIMELINE（${season}赛季，以终榜推演）`
           : `趋势时间轴 · TIMELINE（${axisLabels.length} 个采样日期）`}
        </text>
        {data.top10.map((t, idx) => {
          if (!t.pts.length) return null;
          const color = RR10_COLORS[idx % RR10_COLORS.length];
          const d = t.pts.map(([i,v],k) => (k===0?'M':'L') + xAt(i) + ',' + yAt(v, data.maxVal)).join(' ');
          const [startI, startV] = t.pts[0];
          const [lastI, lastV] = t.pts[t.pts.length-1];
          const lx = xAt(lastI), ly = yAt(lastV, data.maxVal);
          const adjY = labelY[idx] !== undefined ? labelY[idx] : ly;
          return (
            <g key={t.name} className="rr-line-group" style={{ '--rr-delay': (idx*0.18)+'s' }}>
              <path d={d} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round"
                pathLength="1" className="rr-line"/>
              <circle cx={xAt(startI)} cy={yAt(startV, data.maxVal)} r="3"
                fill="var(--rf-ink)" stroke={color} strokeWidth="2" className="rr-dot"
                style={{ animationDelay: (idx*0.18)+'s' }}/>
              <circle cx={lx} cy={ly} r="4" fill={color} stroke="var(--rf-ink)" strokeWidth="1.5"
                className="rr-dot" style={{ animationDelay: (idx*0.18+1.2)+'s' }}/>
              {Math.abs(adjY - ly) > 4 && (
                <line x1={lx+4} y1={ly} x2={lx+8} y2={adjY}
                  stroke={color} strokeWidth="1" opacity="0.4" className="rr-tag"
                  style={{ animationDelay: (idx*0.18+1.3)+'s' }}/>
              )}
              <g className="rr-tag" style={{ animationDelay: (idx*0.18+1.3)+'s', cursor: onPlayerClick ? 'pointer' : 'default' }}
                onClick={() => t.player && onPlayerClick && onPlayerClick(t.player)}>
                <text x={lx+11} y={adjY} dominantBaseline="central" fontSize="11.5" fontWeight="800" fill={color}>
                  {t.player && t.player.num ? `${t.player.num}号` : ''}{t.name}
                  <tspan dx="4" fontSize="10.5" fontWeight="700" opacity="0.82">{t.total}{tabInfo.unit}</tspan>
                </text>
              </g>
            </g>
          );
        })}
      </svg>
    );
  };

  const fmtDate = d => { const parts = d.split('.'); return `${parts[1]}.${parts[2]}`; };

  return (
    <section className="section" style={{paddingTop:24, minHeight:'100vh'}}>
      <div className="container">
        <div className="section__head">
          <div>
            <span className="section__eyebrow">
              {season === 'all' ? 'CAREER RACE · 生涯竞速' : `SEASON RACE · ${season} 赛季竞速`}
            </span>
            <h2 className="section__title">榜单竞速 <em>· Top 10 Race</em></h2><p className="stats-note">趋势示意：追踪期末前十名，曲线含插值及总数校准，不代表每个比赛日的真实排名。</p>
          </div>
          <button className="section__cta" onClick={() => onNavigate('home')}>← 返回首页</button>
        </div>

        {/* Metric tabs */}
        <div className="atr-tabs" style={{marginBottom:'10px'}}>
          {RR_TABS.map(t => (
            <button key={t.key} className={'atr-tab' + (metric===t.key ? ' atr-tab--active' : '')}
              onClick={() => setMetric(t.key)}>{t.label}</button>
          ))}
        </div>

        {/* Season tabs */}
        <div className="cr-tabs" style={{marginBottom:'20px'}}>
          {SEASON_TABS.map(s => (
            <button key={s.key} className={'cr-tab' + (season===s.key ? ' cr-tab--active' : '')}
              onClick={() => setSeason(s.key)}>{s.label}</button>
          ))}
        </div>

        <p style={{color:'var(--rf-fg-3)', fontSize:'12.5px', margin:'0 0 16px'}}>
          {season === CURRENT_SEASON && `${CURRENT_SEASON} 赛季${tabInfo.noun}榜 TOP 10 · 按 ${seasonMatches.length} 个战报与出勤采样日期绘制，终值按花名册校准`}
          {season === 'all'  && `历史生涯${tabInfo.noun}榜 TOP 10 · 逐赛季累计趋势（2021→${CURRENT_SEASON}），曲线从加入赛季开始绘制`}
          {(season !== CURRENT_SEASON && season !== 'all') && `${season} 赛季${tabInfo.noun}榜 TOP 10 · 以赛季终榜成绩等比模拟竞速轨迹`}
        </p>

        <div key={metric + season} className="rr-chart-wrap">
          {season === CURRENT_SEASON && currentRaceData &&
            renderLineChart(currentRaceData, seasonMatches.map(m => fmtDate(m.date)), 'match')}
          {season === 'all' && raceDataAll &&
            renderLineChart(raceDataAll,
              Array.from({length: CHRONOLOGICAL_YEARS.length * 10 + 1}, (_, i) =>
                i > 0 && i % 10 === 0 ? CHRONOLOGICAL_YEARS[i/10-1] : ''),
              'year')}
          {season !== CURRENT_SEASON && season !== 'all' && raceDataSeason &&
            renderLineChart(raceDataSeason,
              Array.from({length: (raceDataSeason.simDays||70)+1}, (_, i) => String(i)),
              'sim')}
        </div>

        {season === CURRENT_SEASON && (
          <p style={{color:'var(--rf-fg-4)', fontSize:'11px', margin:'10px 2px 0', lineHeight:1.7}}>
            ※ 趋势图合并了 {seasonMatches.length} 个战报与出勤日期；球队实际场次以花名册的 {STATS_META.seasonMatchDays[CURRENT_SEASON]} 个比赛日为准
            {metric === 'apps' && <> · 出勤判定 = 当日花名册评分非空（3/1/-1 均计入）</>}
          </p>
        )}
        {season === 'all' && (
          <p style={{color:'var(--rf-fg-4)', fontSize:'11px', margin:'10px 2px 0', lineHeight:1.7}}>
            ※ 数据来源：各球员历年赛季统计累加；以各赛季总量为年度节点
          </p>
        )}
        {(season !== CURRENT_SEASON && season !== 'all') && (
          <p style={{color:'var(--rf-fg-4)', fontSize:'11px', margin:'10px 2px 0', lineHeight:1.7}}>
            ※ {season} 赛季竞速曲线由赛季终榜推演（曲线形态因人而异）
          </p>
        )}
      </div>
      <style>{`
        .rr-line { stroke-dasharray: 1; stroke-dashoffset: 1; animation: rrDraw 1.8s ease-out forwards; animation-delay: var(--rr-delay, 0s); }
        @keyframes rrDraw { to { stroke-dashoffset: 0; } }
        .rr-dot { opacity: 0; animation: rrDotIn .4s ease-out forwards; }
        @keyframes rrDotIn { from { opacity: 0; } to { opacity: 1; } }
        .rr-tag { opacity: 0; animation: rrTagIn .5s ease-out forwards; }
        @keyframes rrTagIn { from { opacity: 0; } to { opacity: 1; } }
        .rr-tag:hover text { fill: var(--rf-gold-text) !important; }
      `}</style>
    </section>
  );
}


// ════════════════════════════════════════════════════
// ASSIST NETWORK · 助攻网络图谱
// ════════════════════════════════════════════════════
function AssistNetwork({ onPlayerClick }) {
  const [hover, setHover] = useState(null); // hovered hub assister name

  const allP = useMemo(() =>
    [...(PLAYERS||[]), ...Object.values(PLAYER_LOOKUP||{})]
      .filter((p,i,arr) => arr.findIndex(x => x.name === p.name) === i)
  , []);
  const findP = name => allP.find(p => p.name === name) || null;

  const HUB_COLORS = ['#f5c842','#e8566a','#42c9c0','#7a9be2','#7ed97e',
                      '#f0903a','#c56bc9','#42b2e8','#aac251','#e88c66'];
  const TOP_HUBS    = 10;
  const TOP_TARGETS = 5;
  const W = 900, H = 900, cx = 450, cy = 450;
  const R_HUB = 200, R_TARGET = 368, SPREAD = 0.13;

  const { hubs, spokes, links } = useMemo(() => {
    const { astTotal, astMap } = getAssistNetworkTotals(PLAYER_CHEMISTRY);
    if (!Object.keys(astTotal).length) return { hubs: [], spokes: [], links: [] };

    // Top 10 assisters
    const topNames = Object.entries(astTotal)
      .sort((a, b) => b[1] - a[1]).slice(0, TOP_HUBS).map(([n]) => n);
    const maxTotal = astTotal[topNames[0]] || 1;

    // Build hub nodes (inner ring)
    const hubs = topNames.map((name, i) => {
      const angle = (Math.PI * 2 * i / topNames.length) - Math.PI / 2;
      const p = findP(name);
      const total = astTotal[name];
      const targets = Object.entries(astMap[name] || {})
        .sort((a, b) => b[1] - a[1]).slice(0, TOP_TARGETS);
      return {
        name, total, angle,
        x: cx + Math.cos(angle) * R_HUB,
        y: cy + Math.sin(angle) * R_HUB,
        r: 14 + (total / maxTotal) * 14, // 14–28px
        color: HUB_COLORS[i],
        player: p, photo: p && p.photo, num: p && p.num,
        targets, rank: i + 1,
      };
    });

    // Build spoke (target) nodes + links (outer ring)
    const spokes = [], links = [];
    hubs.forEach(hub => {
      const n = hub.targets.length;
      if (!n) return;
      const maxCount = hub.targets[0]?.[1] || 1;
      hub.targets.forEach(([scorerName, count], ti) => {
        const offset = (ti - (n - 1) / 2) * SPREAD;
        const ang = hub.angle + offset;
        const tx = cx + Math.cos(ang) * R_TARGET;
        const ty = cy + Math.sin(ang) * R_TARGET;
        const sp = findP(scorerName);
        const r  = 9 + (count / maxCount) * 9;
        const nodeKey = `${hub.name}→${scorerName}`;
        spokes.push({ name: scorerName, count, ang, tx, ty, r,
                      player: sp, photo: sp && sp.photo, num: sp && sp.num,
                      hubName: hub.name, hubColor: hub.color, key: nodeKey,
                      maxCount });
        links.push({ x1: hub.x, y1: hub.y, x2: tx, y2: ty,
                     w: 1.5 + (count / maxCount) * 5.5,
                     color: hub.color, hubName: hub.name,
                     targetName: scorerName, count });
      });
    });

    return { hubs, spokes, links };
  }, [allP]);

  if (!hubs.length) return null;

  // Hover helpers
  const dimAll    = !!hover;
  const hubActive = n  => !dimAll || hover === n;
  const spkActive = sp => !dimAll || hover === sp.hubName;
  const lnkActive = l  => !dimAll || hover === l.hubName;

  function anchor(ang) {
    const c = Math.cos(ang);
    return c > 0.25 ? 'start' : c < -0.25 ? 'end' : 'middle';
  }
  function lblPos(x, y, r, ang) {
    return { lx: x + Math.cos(ang) * (r + 11), ly: y + Math.sin(ang) * (r + 11) };
  }

  const hoveredHub = hubs.find(h => h.name === hover);

  return (
    <section className="section" id="section-assistnet">
      <div className="container">
        <div className="section__head">
          <div>
            <span className="section__eyebrow">ASSIST NETWORK · 传球图谱</span>
            <h2 className="section__title">助攻网络图谱 <em>· Who Feeds Who</em></h2>
          </div>
        </div>
        <p style={{color:'var(--rf-fg-3)', fontSize:'12.5px', margin:'0 0 18px'}}>
          内圈：已记录传射配合最多的 {TOP_HUBS} 位球员（节点大小 = 已知射手的助攻次数）·
          外圈：每位球员最常助攻的 {TOP_TARGETS} 位射手（连线粗细 = 配合次数）·
          悬停内圈节点查看传射网络
        </p>

        {/* Hover info card */}
        <div style={{minHeight:'40px', marginBottom:'12px', transition:'opacity .2s',
                     opacity: hoveredHub ? 1 : 0, pointerEvents:'none'}}>
          {hoveredHub && (
            <div style={{display:'flex', alignItems:'center', gap:'10px', flexWrap:'wrap',
                         background:'var(--rf-graphite-2)', borderRadius:'10px', padding:'10px 16px',
                         border:`1.5px solid ${hoveredHub.color}30`}}>
              <span style={{fontWeight:800, fontSize:'14px', color:hoveredHub.color}}>
                {hoveredHub.num ? `${hoveredHub.num}号` : ''}{hoveredHub.name}
              </span>
              <span style={{fontSize:'12px', color:'var(--rf-fg-2)'}}>
                已记录传射配合 <b style={{color:hoveredHub.color}}>{hoveredHub.total}</b> 次（第 {hoveredHub.rank} 位）
              </span>
              <span style={{fontSize:'11.5px', color:'var(--rf-fg-3)'}}>
                主要助攻对象：{hoveredHub.targets.map(([n,c],i)=>(
                  <span key={i} style={{marginRight:'8px'}}>
                    <b style={{color:hoveredHub.color}}>{n}</b> {c}次{i<hoveredHub.targets.length-1?'·':''}
                  </span>
                ))}
              </span>
            </div>
          )}
        </div>

        <div style={{overflowX:'auto', WebkitOverflowScrolling:'touch'}}>
          <svg viewBox={`0 0 ${W} ${H}`}
               style={{width:'100%', minWidth:'320px', maxWidth:'760px',
                       height:'auto', display:'block', margin:'0 auto'}}>

            {/* Center decoration */}
            <circle cx={cx} cy={cy} r="52" fill="none" stroke="var(--rf-fg-3)" strokeWidth="0.5" opacity="0.2" strokeDasharray="4 4"/>
            <circle cx={cx} cy={cy} r="3" fill="var(--rf-fg-3)" opacity="0.3"/>
            <text x={cx} y={cy - 12} textAnchor="middle" fontSize="11" fontWeight="700"
              fill="var(--rf-fg-2)" opacity="0.45">TOP 10</text>
            <text x={cx} y={cy + 5} textAnchor="middle" fontSize="9.5"
              fill="var(--rf-fg-3)" opacity="0.4">配合网络</text>

            {/* Hub ring guide circle */}
            <circle cx={cx} cy={cy} r={R_HUB} fill="none" stroke="var(--rf-fg-3)"
              strokeWidth="0.4" opacity="0.12" strokeDasharray="3 6"/>

            {/* ── Links (drawn behind everything) ── */}
            {links.map((l, i) => (
              <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2}
                stroke={l.color} strokeWidth={lnkActive(l) ? l.w : l.w * 0.4}
                strokeLinecap="round"
                opacity={lnkActive(l) ? (dimAll ? 0.82 : 0.30) : 0.05}
                style={{transition:'opacity .22s, stroke-width .22s'}} />
            ))}

            {/* ── Outer spoke / target nodes ── */}
            {spokes.map((sp, i) => {
              const active = spkActive(sp);
              const isHov = hover === sp.hubName;
              const { lx, ly } = lblPos(sp.tx, sp.ty, sp.r, sp.ang);
              return (
                <g key={sp.key}
                  opacity={active ? 1 : 0.08}
                  style={{cursor: sp.player ? 'pointer' : 'default',
                          transition:'opacity .22s'}}
                  onMouseEnter={() => setHover(sp.hubName)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => sp.player && onPlayerClick(sp.player)}>
                  {sp.photo ? (
                    <>
                      <clipPath id={`an-sp-${i}`}><circle cx={sp.tx} cy={sp.ty} r={sp.r}/></clipPath>
                      <circle cx={sp.tx} cy={sp.ty} r={sp.r+2} fill="none"
                        stroke={sp.hubColor} strokeWidth={isHov ? 2.5 : 1.5}
                        opacity={isHov ? 0.9 : 0.45}
                        style={{transition:'stroke-width .2s'}}/>
                      <image href={sp.photo} x={sp.tx-sp.r} y={sp.ty-sp.r}
                        width={sp.r*2} height={sp.r*2}
                        clipPath={`url(#an-sp-${i})`} preserveAspectRatio="xMidYMid slice"/>
                    </>
                  ) : (
                    <circle cx={sp.tx} cy={sp.ty} r={sp.r}
                      fill={`${sp.hubColor}28`} stroke={sp.hubColor}
                      strokeWidth={isHov ? 2 : 1.5}
                      opacity={isHov ? 0.9 : 0.5}/>
                  )}
                  {/* Label + count: only when hub is hovered */}
                  {isHov && (
                    <>
                      <text x={lx} y={ly - 2} textAnchor={anchor(sp.ang)} dominantBaseline="central"
                        fontSize="11" fontWeight="700" fill={sp.hubColor}>
                        {sp.num ? `${sp.num}号` : ''}{sp.name}
                      </text>
                      <text x={lx} y={ly + 13} textAnchor={anchor(sp.ang)} dominantBaseline="central"
                        fontSize="9.5" fontWeight="600" fill="var(--rf-fg-3)">
                        {sp.count}次
                      </text>
                    </>
                  )}
                </g>
              );
            })}

            {/* ── Inner hub nodes ── */}
            {hubs.map((hub, i) => {
              const active = hubActive(hub.name);
              const isHov  = hover === hub.name;
              const { lx, ly } = lblPos(hub.x, hub.y, hub.r, hub.angle);
              return (
                <g key={hub.name}
                  opacity={active ? 1 : 0.18}
                  style={{cursor: hub.player ? 'pointer' : 'default',
                          transition:'opacity .22s'}}
                  onMouseEnter={() => setHover(hub.name)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => hub.player && onPlayerClick(hub.player)}>

                  {/* Glow ring when hovered */}
                  {isHov && (
                    <circle cx={hub.x} cy={hub.y} r={hub.r + 8}
                      fill="none" stroke={hub.color} strokeWidth="1.5"
                      opacity="0.25" strokeDasharray="4 3"/>
                  )}

                  {hub.photo ? (
                    <>
                      <clipPath id={`an-hub-${i}`}><circle cx={hub.x} cy={hub.y} r={hub.r}/></clipPath>
                      <circle cx={hub.x} cy={hub.y} r={hub.r + 2.5} fill="none"
                        stroke={hub.color} strokeWidth={isHov ? 3 : 2}
                        opacity={isHov ? 1 : 0.65}
                        style={{transition:'stroke-width .2s, opacity .2s'}}/>
                      <image href={hub.photo} x={hub.x-hub.r} y={hub.y-hub.r}
                        width={hub.r*2} height={hub.r*2}
                        clipPath={`url(#an-hub-${i})`} preserveAspectRatio="xMidYMid slice"/>
                    </>
                  ) : (
                    <circle cx={hub.x} cy={hub.y} r={hub.r}
                      fill={`${hub.color}30`} stroke={hub.color}
                      strokeWidth={isHov ? 3 : 2}
                      style={{transition:'stroke-width .2s'}}/>
                  )}

                  {/* Rank badge */}
                  <circle cx={hub.x + hub.r * 0.7} cy={hub.y - hub.r * 0.7} r="8"
                    fill={hub.color} opacity={isHov ? 1 : 0.85}/>
                  <text x={hub.x + hub.r * 0.7} y={hub.y - hub.r * 0.7}
                    textAnchor="middle" dominantBaseline="central"
                    fontSize="8" fontWeight="900" fill="#111">
                    {hub.rank}
                  </text>

                  {/* Hub label (always visible) */}
                  <text x={lx} y={ly}
                    textAnchor={anchor(hub.angle)} dominantBaseline="central"
                    fontSize="11.5" fontWeight={isHov ? 800 : 650}
                    fill={isHov ? hub.color : 'var(--rf-fg-2)'}
                    style={{transition:'fill .2s', paintOrder:'stroke',
                            stroke:'var(--rf-bg)', strokeWidth:'3px', strokeLinejoin:'round'}}>
                    {hub.num ? `${hub.num}号` : ''}{hub.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Color legend */}
        <div style={{display:'flex', flexWrap:'wrap', gap:'8px 14px', marginTop:'16px',
                     justifyContent:'center'}}>
          {hubs.map(hub => (
            <span key={hub.name} style={{display:'flex', alignItems:'center', gap:'5px',
                                         fontSize:'11px', color:'var(--rf-fg-3)',
                                         cursor:'pointer'}}
              onMouseEnter={() => setHover(hub.name)}
              onMouseLeave={() => setHover(null)}>
              <span style={{width:'10px', height:'10px', borderRadius:'50%',
                            background:hub.color, display:'inline-block', flexShrink:0}}/>
              {hub.rank}. {hub.name} <span style={{color:'var(--rf-fg-4)'}}>{hub.total}次</span>
            </span>
          ))}
        </div>
      </div>
      <style>{`
        #section-assistnet .an-hub { animation: anHubIn .45s ease-out backwards; }
        @keyframes anHubIn { from { opacity:0; transform:scale(.6); } to { opacity:1; transform:scale(1); } }
      `}</style>
    </section>
  );
}

// ════════════════════════════════════════════════════
// GLOBAL SEARCH · 全局搜索
// ════════════════════════════════════════════════════
function SearchOverlay({ open, onClose, onPlayerClick }) {
  const [q, setQ] = useState('');
  const inputRef  = useRef(null);

  const allP = useMemo(() =>
    [...(PLAYERS || []), ...Object.values(PLAYER_LOOKUP || {})]
      .filter((p, i, arr) => arr.findIndex(x => x.name === p.name) === i)
  , []);

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return allP.filter(p => p.name.toLowerCase().includes(t)).slice(0, 8);
  }, [q, allP]);

  useEffect(() => {
    if (open) { setQ(''); setTimeout(() => inputRef.current && inputRef.current.focus(), 60); }
  }, [open]);

  useEffect(() => {
    const handler = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  if (!open) return null;

  const pick = p => { onPlayerClick(p); onClose(); };

  const handleKey = e => {
    if (e.key === 'Enter' && results.length > 0) pick(results[0]);
  };

  return (
    <div className="search-overlay" onClick={onClose}>
      <div className="search-panel" onClick={e => e.stopPropagation()}>
        <div className="search-input-wrap">
          <span className="search-input-icon">🔍</span>
          <input
            ref={inputRef}
            className="search-input"
            placeholder="搜索球员姓名…"
            value={q}
            onChange={e => setQ(e.target.value)}
            onKeyDown={handleKey}
            autoComplete="off"
          />
          <kbd className="search-esc" onClick={onClose}>ESC</kbd>
        </div>

        {q.trim().length === 0 && (
          <div className="search-hint">
            支持 {allP.length} 名注册球员 · 输入名字搜索 · <kbd style={{background:'var(--rf-bg-3)',border:'1px solid #4b5563',borderRadius:'3px',padding:'1px 5px',fontSize:'11px'}}>Enter</kbd> 直接打开
          </div>
        )}

        {q.trim().length > 0 && results.length === 0 && (
          <div className="search-empty">没有找到「{q}」</div>
        )}

        {results.length > 0 && (
          <div className="search-results">
            {results.map((p, i) => (
              <div key={i} className="search-item" onClick={() => pick(p)}>
                <div className="search-item-photo">
                  {p.photo
                    ? <img src={p.photo} alt={p.name} />
                    : <span>#{p.num || '?'}</span>}
                </div>
                <div className="search-item-info">
                  <div className="search-item-name">{p.name}</div>
                  <div className="search-item-meta">
                    {p.num ? `#${p.num} · ` : ''}{p.pos || '—'}
                  </div>
                </div>
                <div className="search-item-stats">
                  <span>{(p.apps || 0).toLocaleString()} 场</span>
                  <span>{(p.goals || 0)} 球</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════
// SEASON SUMMARY · 赛季总结（支持全部赛季）
// ════════════════════════════════════════════════════


function SeasonSummary({ onNavigate, onPlayerClick, initYear, onYearChange }) {
  const [year, setYear] = useState(initYear || CURRENT_SEASON);

  const allP = useMemo(() =>
    [...(PLAYERS || []), ...Object.values(PLAYER_LOOKUP || {})]
      .filter((p, i, arr) => arr.findIndex(x => x.name === p.name) === i)
  , []);
  const findP = name => allP.find(p => p.name === name) || null;

  // ── 战绩 KPI（来自预计算 SEASON_MATCH_STATS）──
  const ms = (SEASON_MATCH_STATS || {})[year] || {};
  const matchStats = {
    total: ms.total || 0,
    w: ms.w || 0, d: ms.d || 0, l: ms.l || 0,
    gf: ms.gf || 0, ga: ms.ga || 0,
    avgGF: ms.avgGF || '—',
  };

  // ── 三王（从 PLAYERS+PLAYER_LOOKUP seasons 动态计算）──
  const kings = useMemo(() => {
    const sdata = allP
      .map(p => {
        const s = (p.seasons || []).find(s => s.year === year);
        return s && s.apps > 0
          ? { name: p.name, num: p.num, photo: p.photo || null,
              goals: s.goals || 0, assists: s.assists || 0, apps: s.apps || 0 }
          : null;
      })
      .filter(Boolean);
    const top = (arr, key) => [...arr].sort((a, b) => b[key] - a[key])[0];
    return {
      goals:   top(sdata, 'goals'),
      assists: top(sdata, 'assists'),
      apps:    top(sdata, 'apps'),
    };
  }, [year, allP]);

  // ── 评分最佳11人 ──
  const rat = useMemo(() => seasonRatings(year).slice(0, 11), [year]);

  // ── 里程碑 ──
  const milestones = useMemo(() =>
    (MILESTONES || []).filter(m => String(m.season || m.achievedYear || (m.date || '').slice(0, 4)) === year)
      .sort((a, b) => a.date.localeCompare(b.date))
  , [year]);

  // ── 最大胜场（仅当前赛季有 FIXTURES 详情）──
  const bigWins = useMemo(() => {
    if (year !== CURRENT_SEASON) return [];
    return (FIXTURES || [])
      .filter(m => {
        const hRF = (m.home || '').includes('Royal Farmers');
        const aRF = (m.away || '').includes('Royal Farmers');
        return m.scoreKnown && m.comp === '外部友谊赛（两队）' && (hRF || aRF) && !(hRF && aRF);
      })
      .map(m => {
        const hRF = (m.home || '').includes('Royal Farmers');
        const rf = hRF ? (m.homeScore||0) : (m.awayScore||0);
        const op = hRF ? (m.awayScore||0) : (m.homeScore||0);
        return { date:m.date, rf, op, margin:rf-op, opp: hRF?(m.away||'?'):(m.home||'?') };
      })
      .filter(x => x.margin > 0)
      .sort((a, b) => b.margin - a.margin)
      .slice(0, 3);
  }, [year]);

  // ── 新面孔（第一个有效赛季 = 当前年份）──
  const newcomers = useMemo(() =>
    allP.filter(p => {
      const active = (p.seasons || []).filter(s => (s.apps||0) > 0 || (s.goals||0) > 0);
      if (!active.length) return false;
      const firstYr = active.reduce((mn, s) => s.year < mn ? s.year : mn, active[0].year);
      return firstYr === year;
    }).slice(0, 12)
  , [year, allP]);

  const KING_DEF = [
    { key:'goals',   icon:'⚽', label:'金靴 Golden Boot',  fmt: d => `${d.goals} 球`   },
    { key:'assists', icon:'👟', label:'助攻王 Playmaker', fmt: d => `${d.assists} 次` },
    { key:'apps',    icon:'🏃', label:'出勤王 Iron Man',   fmt: d => `${d.apps} 场`    },
  ];

  return (
    <div className="ss-page">
      <div className="container">
        <div className="ss-nav">
          <button className="section__cta" onClick={() => onNavigate('home')}>← 返回首页</button>
        </div>

        <div className="ss-header">
          <span className="section__eyebrow">SEASON IN REVIEW · 赛季回顾</span>
          <h1 className="ss-title">{year} 赛季总结 <em>· Season Review</em></h1>
        </div>

        {/* 赛季切换 tabs */}
        <div className="atr-tabs" style={{marginBottom:'28px'}}>
          {SEASON_YEARS.map(y => (
            <button key={y}
              className={'atr-tab' + (y === year ? ' atr-tab--active' : '')}
              onClick={() => { setYear(y); onYearChange?.(y); }}>
              {y}
            </button>
          ))}
        </div>

        {/* KPI 快报 */}
        <div className="ss-kpi-row">
          <div className="ss-kpi"><b>{matchStats.total}</b><span>对外两队赛</span></div>
          <div className="ss-kpi ss-kpi--win"><b>{matchStats.w}</b><span>胜</span></div>
          <div className="ss-kpi ss-kpi--draw"><b>{matchStats.d}</b><span>平</span></div>
          <div className="ss-kpi ss-kpi--loss"><b>{matchStats.l}</b><span>负</span></div>
          <div className="ss-kpi"><b>{matchStats.gf}</b><span>进球</span></div>
          <div className="ss-kpi"><b>{matchStats.avgGF}</b><span>场均进</span></div>
        </div>

        <p className="stats-note">球队本赛季共 {STATS_META.seasonMatchDays[year]} 个比赛日；以上战绩仅统计已知比分的对外友谊赛（两队），另有 {ms.pending || 0} 场比分待补。</p>
        {/* 赛季三王 */}
        <div className="ss-section">
          <div className="ss-section-title">⚽ 赛季三王 · Season Awards</div>
          <div className="ss-three-kings">
            {KING_DEF.map(def => {
              const d = kings[def.key];
              if (!d) return null;
              const p = findP(d.name);
              return (
                <div key={def.key} className="ss-king-card" onClick={() => p && onPlayerClick(p)}>
                  <div className="ss-king-icon">{def.icon}</div>
                  <div className="ss-king-label">{def.label}</div>
                  {(d.photo || (p && p.photo)) &&
                    <img className="ss-king-photo" src={d.photo || p.photo} alt={d.name} />}
                  <div className="ss-king-name">#{d.num || '?'} {d.name}</div>
                  <div className="ss-king-val">{def.fmt(d)}</div>
                </div>
              );
            })}
          </div>
          <p className="ss-note">* 仅统计 PLAYERS 和 PLAYER_LOOKUP 中有逐赛季数据的球员</p>
        </div>

        {/* 评分最佳11人 */}
        {rat.length > 0 && (
          <div className="ss-section">
            <div className="ss-section-title">⭐ 评分最佳11人 · Season Best XI</div>
            <div className="ss-xi-list">
              {rat.map((r, i) => {
                const p = findP(r.name);
                return (
                  <div key={i} className="ss-xi-row" onClick={() => p && onPlayerClick(p)}>
                    <span className="ss-xi-rank">{i + 1}</span>
                    {r.photo
                      ? <img className="ss-xi-photo" src={r.photo} alt={r.name} />
                      : <div className="ss-xi-photo" style={{background:'var(--rf-bg-3)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'12px',color:'#636874'}}>#{r.num}</div>
                    }
                    <div className="ss-xi-info">
                      <span className="ss-xi-name">#{r.num} {r.name}</span>
                      <span className="ss-xi-apps">{r.apps} 场</span>
                    </div>
                    <div className="ss-xi-rating">{Number(r.rating).toFixed(2)}</div>
                  </div>
                );
              })}
            </div>
            <p className="ss-note">* 出场场次 &gt; 花名册赛季比赛日 × 25% 方可入选</p>
          </div>
        )}

        {/* 最大胜场（仅当前赛季）*/}
        {bigWins.length > 0 && (
          <div className="ss-section">
            <div className="ss-section-title">💪 最大胜场 · Biggest Wins</div>
            <div className="ss-wins-list">
              {bigWins.map((w, i) => (
                <div key={i} className="ss-win-row">
                  <span className="ss-win-date">{w.date}</span>
                  <span className="ss-win-score">{w.rf} — {w.op}</span>
                  <span className="ss-win-opp">vs {w.opp}</span>
                  <span className="ss-win-margin">+{w.margin}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 赛季里程碑 */}
        {milestones.length > 0 && (
          <div className="ss-section">
            <div className="ss-section-title">🏅 赛季里程碑 · Season Milestones</div>
            <div className="ss-milestone-list">
              {milestones.map((m, i) => (
                <div key={i} className="ss-milestone-row">
                  <span className="ss-ms-date">{m.date || '已达成 · 日期待核实'}</span>
                  <span className="ss-ms-label">{m.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 赛季新面孔 */}
        {newcomers.length > 0 && (
          <div className="ss-section">
            <div className="ss-section-title">✨ 赛季新面孔 · New Faces</div>
            <div className="ss-newcomers">
              {newcomers.map((p, i) => (
                <div key={i} className="ss-newcomer" onClick={() => onPlayerClick(p)}>
                  {p.photo
                    ? <img src={p.photo} alt={p.name} />
                    : <div className="ss-newcomer-initial">{p.name.slice(0, 1)}</div>}
                  <span>{p.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════
// MATCH DETAIL MODAL · 比赛详情弹窗
// ════════════════════════════════════════════════════
function MatchDetailModal({ match, onClose, onPlayerClick }) {
  useEffect(() => {
    const h = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    document.body.style.overflow = match ? 'hidden' : '';
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = ''; };
  }, [match, onClose]);

  if (!match) return null;

  const allP = [...(PLAYERS||[]), ...Object.values(PLAYER_LOOKUP||{})];
  const findP = name => allP.find(p => p.name === name) || null;
  const pickPlayer = name => { const p = findP(name); if (p) { onPlayerClick(p); onClose(); } };

  const { home='', away='', homeScore=null, awayScore=null, date='', comp='', venue='',
          result='', homeScorers=[], homeAssists=[], awayScorers=[], awayAssists=[] } = match;

  const resultLabel = { W:'主队胜', D:'平', L:'主队负', U:'比分待补' }[result] || '';
  const resultCls   = { W:'mdetail-result-badge--w', D:'mdetail-result-badge--d', L:'mdetail-result-badge--l' }[result] || '';

  const GoalList = ({ scorers, assists }) => {
    if (!scorers.length) return <div className="mdetail-nil">—</div>;
    return scorers.map((sc, i) => {
      const ast = assists[i] || '';
      const showAst = ast && ast !== '?' && ast !== '/';
      return (
        <div key={i} className="mdetail-goal-row">
          <span className="mdetail-goal-ico">⚽</span>
          <span className="mdetail-goal-name" onClick={() => pickPlayer(sc)}>{sc}</span>
          {showAst && <>
            <span style={{color:'var(--rf-fg-3)',fontSize:'10px'}}>👟</span>
            <span className="mdetail-assist-name" onClick={() => pickPlayer(ast)}>{ast}</span>
          </>}
        </div>
      );
    });
  };

  return (
    <div className="mdetail-overlay" onClick={onClose}>
      <div className="mdetail-panel" onClick={e => e.stopPropagation()}>
        <div className="mdetail-head">
          <div className="mdetail-meta">
            <span>{date}</span>
            <span>{comp}</span>
            {venue && <span>📍 {venue}</span>}
          </div>
          <button className="mdetail-close" onClick={onClose}>×</button>
        </div>

        <div className="mdetail-score-row">
          <div className="mdetail-team">
            <div className="mdetail-team-name">{home}</div>
            {result && <div className={`mdetail-result-badge ${resultCls}`}>{resultLabel}</div>}
          </div>
          <div className="mdetail-score">
            {scoreText(homeScore)}<span className="mdetail-score-sep"> — </span>{scoreText(awayScore)}
          </div>
          <div className="mdetail-team">
            <div className="mdetail-team-name">{away}</div>
          </div>
        </div>

        <MatchQuality match={match} />
        <div className="mdetail-goals">
          <div className="mdetail-side">
            <div className="mdetail-side-title">{home} · 进球</div>
            <GoalList scorers={homeScorers} assists={homeAssists} />
          </div>
          <div className="mdetail-side" style={{borderLeft:'1px solid var(--rf-line)'}}>
            <div className="mdetail-side-title">{away} · 进球</div>
            <GoalList scorers={awayScorers} assists={awayAssists} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════
// PLAYER COMPARE · 球员对比
// ════════════════════════════════════════════════════
function PlayerCompare({ onNavigate, initP1, initP2 }) {
  const [p1, setP1] = useState(initP1 || null);
  const [p2, setP2] = useState(initP2 || null);
  const [picking, setPicking] = useState(null); // 'p1' | 'p2' | null
  const [q, setQ] = useState('');
  const searchRef = useRef(null);

  const allP = useMemo(() =>
    [...(PLAYERS||[]), ...Object.values(PLAYER_LOOKUP||{})]
      .filter((p, i, arr) => arr.findIndex(x => x.name === p.name) === i)
  , []);

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return allP.filter(p => p.name.toLowerCase().includes(t)).slice(0, 6);
  }, [q, allP]);

  useEffect(() => {
    if (picking && searchRef.current) { setQ(''); setTimeout(() => searchRef.current?.focus(), 60); }
  }, [picking]);

  const pick = (p) => {
    if (picking === 'p1') setP1(p);
    if (picking === 'p2') setP2(p);
    setPicking(null);
  };

  // ── 雷达图数据 ──
  const DIMS = [
    { key:'goals',   label:'进球',   get: p => p.goals   || 0 },
    { key:'assists', label:'助攻',   get: p => p.assists  || 0 },
    { key:'apps',    label:'出场',   get: p => p.apps     || 0 },
    { key:'rating',  label:'评分',   get: p => { const r = careerRating(p); return r != null ? r : 0; } },
    { key:'gpg',     label:'进球/场', get: p => p.apps > 0 ? p.goals/p.apps : 0 },
    { key:'apg',     label:'助攻/场', get: p => p.apps > 0 ? p.assists/p.apps : 0 },
  ];

  const maxPerDim = useMemo(() =>
    DIMS.map(d => Math.max(...allP.map(p => d.get(p)), 0.01))
  , [allP]);

  const normalize = (p, dimIdx) => Math.min(1, DIMS[dimIdx].get(p) / maxPerDim[dimIdx]);

  // SVG hexagonal radar
  const RadarChart = ({ player1, player2 }) => {
    if (!player1 && !player2) return null;
    const R = 110, cx = 140, cy = 130;
    const angle = i => (Math.PI * 2 * i / 6) - Math.PI / 2;
    const pt = (i, r) => [cx + Math.cos(angle(i)) * r, cy + Math.sin(angle(i)) * r];

    const hexPts = DIMS.map((_, i) => pt(i, R).join(',')).join(' ');

    const playerPoly = p => DIMS.map((_, i) => pt(i, normalize(p, i) * R).join(',')).join(' ');

    const COLORS = ['#b52232','#226397'];

    return (
      <div className="pc-radar-wrap">
        <svg viewBox="0 0 280 260" className="pc-radar-svg">
          {/* Grid rings */}
          {[0.25,0.5,0.75,1].map((r, gi) => (
            <polygon key={gi}
              points={DIMS.map((_,i) => pt(i, R*r).join(',')).join(' ')}
              fill="none" stroke="var(--rf-line-strong)" strokeWidth={gi===3?1:0.5} />
          ))}
          {/* Axes */}
          {DIMS.map((d, i) => {
            const [x,y] = pt(i, R);
            const [lx,ly] = pt(i, R+22);
            return (
              <g key={i}>
                <line x1={cx} y1={cy} x2={x} y2={y} stroke="var(--rf-line-strong)" strokeWidth="0.5"/>
                <text x={lx} y={ly} textAnchor="middle" dominantBaseline="central"
                  fontSize="10" fill="#6b7280" fontWeight="600">{d.label}</text>
              </g>
            );
          })}
          {/* Player polygons */}
          {[player2, player1].map((p, pi) => p ? (
            <polygon key={pi} points={playerPoly(p)}
              fill={COLORS[1-pi]} fillOpacity="0.25"
              stroke={COLORS[1-pi]} strokeWidth="2" strokeLinejoin="round"/>
          ) : null)}
          {/* Player dots */}
          {[player1, player2].map((p, pi) => p
            ? DIMS.map((_, i) => { const [x,y] = pt(i, normalize(p, i)*R); return (
              <circle key={i} cx={x} cy={y} r="4" fill={COLORS[pi]} stroke="var(--rf-surface)" strokeWidth="1.5"/>
            ); }) : null
          )}
        </svg>
        {/* Legend */}
        {(player1 || player2) && (
          <div style={{display:'flex',gap:'16px',justifyContent:'center',fontSize:'12px',marginTop:'-4px'}}>
            {player1 && <span><span style={{color:'#b52232',fontWeight:700}}>●</span> {player1.name}</span>}
            {player2 && <span><span style={{color:'#226397',fontWeight:700}}>●</span> {player2.name}</span>}
          </div>
        )}
      </div>
    );
  };

  // 各维度对比行
  const StatRow = ({ label, v1, v2, fmt = v => v }) => {
    const best = v1 > v2 ? 'p1' : v2 > v1 ? 'p2' : null;
    const max = Math.max(v1, v2, 0.01);
    return (
      <div className="pc-stat-row">
        <div className={`pc-stat-val pc-stat-val--p1 ${best==='p1'?'pc-stat-val--best':''}`}>{p1 ? fmt(v1) : '—'}</div>
        <div className="pc-stat-label">{label}</div>
        <div className={`pc-stat-val pc-stat-val--p2 ${best==='p2'?'pc-stat-val--best':''}`}>{p2 ? fmt(v2) : '—'}</div>
      </div>
    );
  };

  // 逐赛季对比表
  const allYears = useMemo(() => {
    const ys = new Set();
    [(p1||{}).seasons||[], (p2||{}).seasons||[]].forEach(ss => ss.forEach(s => ys.add(s.year)));
    return [...ys].sort((a,b) => b.localeCompare(a));
  }, [p1, p2]);

  const getSeason = (p, yr) => (p?.seasons||[]).find(s => s.year === yr);

  // 内联选球员 panel（不能定义为子组件，否则每次 q 变化都会 unmount/remount 导致 IME 输入报错）
  const renderSelector = (p, slot) => (
    <div className={`pc-selector ${p?'pc-selector--filled':''}`} onClick={() => setPicking(slot)}>
      {p ? (
        <>
          {p.photo
            ? <img className="pc-selector-photo" src={p.photo} alt={p.name}/>
            : <div className="pc-selector-num-badge">#{p.num||'?'}</div>}
          <div className="pc-selector-name">{p.name}</div>
          <div className="pc-selector-meta">#{p.num} · {p.pos||'—'} · {p.apps||0}场</div>
          <span className="pc-selector-change">更换球员</span>
        </>
      ) : (
        <div className="pc-selector-prompt">
          <div style={{fontSize:'28px',marginBottom:'6px'}}>＋</div>
          <div>点击选择{slot==='p1'?'球员一':'球员二'}</div>
        </div>
      )}
    </div>
  );

  return (
    <div className="compare-page">
      {/* 搜索面板：内联 JSX 而非子组件，避免 q 变化时 unmount/remount 破坏 IME 输入 */}
      {picking && (
        <div className="search-overlay" onClick={() => setPicking(null)}>
          <div className="search-panel" onClick={e => e.stopPropagation()}>
            <div className="search-input-wrap">
              <span className="search-input-icon">🔍</span>
              <input ref={searchRef} className="search-input"
                placeholder={`选择${picking==='p1'?'球员一':'球员二'}…`}
                value={q} onChange={e => setQ(e.target.value)} autoComplete="off" />
              <kbd className="search-esc" onClick={() => setPicking(null)}>ESC</kbd>
            </div>
            {q && results.length === 0 && <div className="search-empty">没有找到「{q}」</div>}
            {!q && <div className="search-hint">输入名字搜索球员</div>}
            {results.length > 0 && (
              <div className="search-results">
                {results.map((p, i) => (
                  <div key={i} className="search-item" onClick={() => pick(p)}>
                    <div className="search-item-photo">
                      {p.photo ? <img src={p.photo} alt={p.name}/> : <span>#{p.num||'?'}</span>}
                    </div>
                    <div className="search-item-info">
                      <div className="search-item-name">{p.name}</div>
                      <div className="search-item-meta">{p.num?`#${p.num} · `:''}{p.pos||'—'}</div>
                    </div>
                    <div className="search-item-stats">
                      <span>{p.apps||0} 场</span><span>{p.goals||0} 球</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="container">
        {/* 顶部导航栏 */}
        <div className="cmp-topbar">
          <button className="section__cta" onClick={() => onNavigate('home')}>← 返回首页</button>
          <div className="cmp-title-wrap">
            <span className="section__eyebrow">PLAYER COMPARISON · 球员对比</span>
            <h1 className="cmp-title">球员对比 <em>· Head to Head</em></h1>
          </div>
        </div>

        {/* 两栏主体 */}
        <div className="cmp-body">
          {/* 左栏：选择器 + 雷达图 */}
          <div className="cmp-left">
            <div className="pc-selectors">
              {renderSelector(p1, 'p1')}
              {renderSelector(p2, 'p2')}
            </div>
            <RadarChart player1={p1} player2={p2} />
          </div>

          {/* 右栏：数据对比 */}
          <div className="cmp-right">
            {(p1 || p2) ? (
              <>
                <div className="pc-stats-section">
                  <div className="pc-stats-title">生涯核心数据 · Career Stats</div>
                  <table className="cmp-kpi-table">
                    <thead>
                      <tr>
                        <th></th>
                        <th><span className="cmp-dot cmp-dot--p1">●</span> {p1?.name || '—'}</th>
                        <th><span className="cmp-dot cmp-dot--p2">●</span> {p2?.name || '—'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { label:'出场',    v1:p1?.apps||0,    v2:p2?.apps||0,    fmt:v=>v },
                        { label:'进球',    v1:p1?.goals||0,   v2:p2?.goals||0,   fmt:v=>v },
                        { label:'助攻',    v1:p1?.assists||0, v2:p2?.assists||0, fmt:v=>v },
                        { label:'进球/场', v1:p1?.apps>0?(p1.goals/p1.apps):0,   v2:p2?.apps>0?(p2.goals/p2.apps):0,   fmt:v=>v.toFixed(2) },
                        { label:'助攻/场', v1:p1?.apps>0?(p1.assists/p1.apps):0, v2:p2?.apps>0?(p2.assists/p2.apps):0, fmt:v=>v.toFixed(2) },
                        { label:'生涯评分',v1:careerRating(p1)||0,    v2:careerRating(p2)||0,    fmt:v=>v.toFixed(2) },
                      ].map(({ label, v1, v2, fmt }) => {
                        const best = v1 > v2 ? 1 : v2 > v1 ? 2 : 0;
                        return (
                          <tr key={label}>
                            <td className="cmp-kpi-label">{label}</td>
                            <td className={`cmp-kpi-val${best===1?' cmp-kpi-val--best':''}`}>{p1 ? fmt(v1) : '—'}</td>
                            <td className={`cmp-kpi-val${best===2?' cmp-kpi-val--best':''}`}>{p2 ? fmt(v2) : '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {allYears.length > 0 && (
                  <div className="pc-stats-section">
                    <div className="pc-stats-title">逐赛季对比 · Season by Season</div>
                    <div style={{overflowX:'auto'}}>
                      <table className="pc-season-table">
                        <thead>
                          <tr>
                            <th>赛季</th>
                            <th colSpan="2">出场</th>
                            <th colSpan="2">进球</th>
                            <th colSpan="2">助攻</th>
                            <th colSpan="2">评分</th>
                          </tr>
                          <tr>
                            <th></th>
                            <th style={{color:'#b52232'}}>{p1?.name||'—'}</th>
                            <th style={{color:'#226397'}}>{p2?.name||'—'}</th>
                            <th style={{color:'#b52232'}}>{p1?.name||'—'}</th>
                            <th style={{color:'#226397'}}>{p2?.name||'—'}</th>
                            <th style={{color:'#b52232'}}>{p1?.name||'—'}</th>
                            <th style={{color:'#226397'}}>{p2?.name||'—'}</th>
                            <th style={{color:'#b52232'}}>{p1?.name||'—'}</th>
                            <th style={{color:'#226397'}}>{p2?.name||'—'}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {allYears.map(yr => {
                            const s1 = getSeason(p1, yr);
                            const s2 = getSeason(p2, yr);
                            const apps1=s1?.apps??0, apps2=s2?.apps??0;
                            const g1=s1?.goals||0, g2=s2?.goals||0;
                            const a1=s1?.assists||0, a2=s2?.assists||0;
                            const r1=s1?.rating, r2=s2?.rating;
                            return (
                              <tr key={yr}>
                                <td className="pc-td-year">{yr}</td>
                                <td className={apps1>apps2?'pc-td-best':''}>{s1?apps1:'—'}</td>
                                <td className={apps2>apps1?'pc-td-best':''}>{s2?apps2:'—'}</td>
                                <td className={g1>g2?'pc-td-best':''}>{s1?g1:'—'}</td>
                                <td className={g2>g1?'pc-td-best':''}>{s2?g2:'—'}</td>
                                <td className={a1>a2?'pc-td-best':''}>{s1?a1:'—'}</td>
                                <td className={a2>a1?'pc-td-best':''}>{s2?a2:'—'}</td>
                                <td className={r1!=null&&r2!=null&&r1>r2?'pc-td-best':''}>{r1!=null?r1.toFixed(2):'—'}</td>
                                <td className={r2!=null&&r1!=null&&r2>r1?'pc-td-best':''}>{r2!=null?r2.toFixed(2):'—'}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="cmp-empty">
                <div style={{fontSize:'48px',marginBottom:'12px'}}>⚔</div>
                <div style={{fontSize:'15px',fontWeight:700,color:'var(--rf-fg-2)',marginBottom:'6px'}}>选择两位球员开始对比</div>
                <div style={{fontSize:'12px',color:'var(--rf-fg-4)'}}>支持全部 {allP.length} 名注册球员</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════
// BEST COMBOS · 最佳组合（主榜 + 自由组合）
// ════════════════════════════════════════════════════
function LineupAnalytics({ onPlayerClick }) {
  const [tab,  setTab]  = useState('rank');   // 'rank' | 'free'
  const [sort, setSort] = useState('rate');   // 'apps' | 'rate'

  // 自由组合状态：最多3人
  const [combo, setCombo] = useState([]);     // [{name, photo, num}, ...]
  const [freeQ, setFreeQ] = useState('');
  const freeInputRef = useRef(null);

  const allP = useMemo(() => [...(PLAYERS||[]), ...Object.values(PLAYER_LOOKUP||{})], []);
  const findP = name => allP.find(p => p.name === name) || null;
  const fmtRate = r => (r * 100).toFixed(0) + '%';

  // 主榜排序
  const sorted = useMemo(() => {
    if (!LINEUP_STATS) return [];
    return [...LINEUP_STATS].sort((a, b) => sort === 'apps' ? b.apps - a.apps : b.rate - a.rate);
  }, [sort]);

  // 自由组合搜索候选
  const freeCandidates = useMemo(() => {
    const t = freeQ.trim().toLowerCase();
    if (!t) return [];
    return allP.filter(p => p.name.toLowerCase().includes(t) && !combo.find(c => c.name === p.name)).slice(0, 6);
  }, [freeQ, combo, allP]);

  const comboStats = useMemo(() => getCoattendance(combo.map(player => player.name), MATCH_DATA), [combo]);

  const addToCombo = p => {
    if (combo.length >= 3 || combo.find(c => c.name === p.name)) return;
    setCombo(prev => [...prev, { name: p.name, photo: p.photo || null, num: p.num || '' }]);
    setFreeQ('');
  };
  const removeFromCombo = name => setCombo(prev => prev.filter(c => c.name !== name));

  const renderAvatar = (name, ph, num, removable) => (
    <div key={name} style={{display:'flex',flexDirection:'column',alignItems:'center',gap:'4px'}}>
      <div className="lu-avatar" style={{width:'52px',height:'52px',position:'relative',cursor: removable ? 'pointer' : undefined}}
        title={removable ? '点击移除' : undefined}
        onClick={() => { if (removable) { removeFromCombo(name); return; } const p = findP(name); if (p) onPlayerClick(p); }}>
        {ph ? <img src={ph} alt={name}/> : <span style={{fontSize:'16px'}}>{name.slice(0,1)}</span>}
        {removable && (
          <span style={{position:'absolute',top:'-6px',right:'-6px',width:'18px',height:'18px',
                    borderRadius:'50%',background:'var(--rf-bg-3)',border:'1px solid #4b5563',
                    color:'#636874',fontSize:'12px',pointerEvents:'none',display:'flex',
                    alignItems:'center',justifyContent:'center',lineHeight:1}}>×</span>
        )}
      </div>
      <span style={{fontSize:'11px',color:'var(--rf-fg-2)',fontWeight:600,maxWidth:'56px',
                    textAlign:'center',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
        {name}
      </span>
    </div>
  );

  return (
    <section className="section" id="section-lineup">
      <div className="container">
        <div className="section__head">
          <div>
            <span className="section__eyebrow">BEST COMBOS · 组合分析</span>
            <h2 className="section__title">共同出勤 <em>· Shared Attendance</em></h2>
          </div>
        </div>

        {/* 主 tabs */}
        <div className="atr-tabs" style={{marginBottom:'20px'}}>
          <button className={`atr-tab ${tab==='rank'?'atr-tab--active':''}`} onClick={() => setTab('rank')}>榜单 · Rankings</button>
          <button className={`atr-tab ${tab==='free'?'atr-tab--active':''}`} onClick={() => setTab('free')}>自由组合 · Free Combo</button>
        </div>

        {/* ── 榜单 tab ── */}
        {tab === 'rank' && (
          <>
            <div className="lu-controls">
              <button className={`lu-sort-btn ${sort==='rate'?'lu-sort-btn--active':''}`} onClick={() => setSort('rate')}>按共同获胜比例 ↓</button>
              <button className={`lu-sort-btn ${sort==='apps'?'lu-sort-btn--active':''}`} onClick={() => setSort('apps')}>按共同出勤 ↓</button>
            </div>
            <div className="lu-grid">
              {sorted.slice(0, 12).map((row, idx) => {
                const getSrc = (ph, name) => ph || findP(name)?.photo || null;
                const renderAv = (name, src) => (
                  <div className="lu-avatar" onClick={() => { const p=findP(name); if(p) onPlayerClick(p); }}>
                    {src ? <img src={src} alt={name}/> : <span>{name.slice(0,1)}</span>}
                  </div>
                );
                return (
                  <div key={idx} className="lu-card">
                    <div className="lu-rank">#{idx+1}</div>
                    <div className="lu-avatars">
                      {renderAv(row.p1, getSrc(row.p1ph, row.p1))}
                      <div className="lu-plus">+</div>
                      {renderAv(row.p2, getSrc(row.p2ph, row.p2))}
                    </div>
                    <div className="lu-names">
                      <span>{row.p1}</span><em>+</em><span>{row.p2}</span>
                    </div>
                    <div className="lu-win-rate">{fmtRate(row.rate)}</div>
                    <div className="lu-apps">{row.apps} 个共同出勤日 · {row.wins} 日共同获胜</div>
                  </div>
                );
              })}
            </div>
            <p style={{fontSize:'11px',color:'var(--rf-fg-3)',marginTop:'12px'}}>
              * 榜单要求共同出勤 ≥ 20 个比赛日。比例 = 双方均获 3 分的天数 ÷ 所有共同出勤日；包括同日不同赛果，不推断同队关系。
            </p>
          </>
        )}

        {/* ── 自由组合 tab ── */}
        {tab === 'free' && (
          <div>
            {/* 已选球员 + 搜索 */}
            <div style={{display:'flex',alignItems:'flex-end',gap:'16px',flexWrap:'wrap',marginBottom:'20px'}}>
              <div style={{display:'flex',gap:'12px',alignItems:'flex-end'}}>
                {combo.map(c => renderAvatar(c.name, c.photo, c.num, true))}
                {combo.length < 3 && (
                  <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:'4px'}}>
                    <div className="pc-selector" style={{width:'52px',height:'52px',borderRadius:'50%',
                      minHeight:'unset',padding:'0',fontSize:'22px',cursor:'text'}}
                      onClick={() => freeInputRef.current?.focus()}>
                      ＋
                    </div>
                    <span style={{fontSize:'10px',color:'var(--rf-fg-3)'}}>添加</span>
                  </div>
                )}
              </div>
              {combo.length < 3 && (
                <div className="lu-search-wrap" style={{flex:'1',minWidth:'180px',maxWidth:'280px'}}>
                  <span className="lu-search-icon">🔍</span>
                  <input ref={freeInputRef} className="lu-search-input"
                    placeholder={`搜索第 ${combo.length+1} 名球员…`}
                    value={freeQ} onChange={e => setFreeQ(e.target.value)} />
                </div>
              )}
              {combo.length > 0 && (
                <button className="lu-sort-btn" onClick={() => { setCombo([]); setFreeQ(''); }}>清空</button>
              )}
            </div>

            {/* 候选结果 */}
            {freeCandidates.length > 0 && (
              <div style={{background:'var(--rf-graphite-2)',border:'1px solid var(--rf-line-strong)',
                          borderRadius:'var(--rf-r)',marginBottom:'16px',overflow:'hidden'}}>
                {freeCandidates.map((p, i) => (
                  <div key={i} className="search-item" style={{padding:'8px 14px'}}
                    onClick={() => addToCombo(p)}>
                    <div className="search-item-photo">
                      {p.photo ? <img src={p.photo} alt={p.name}/> : <span>#{p.num||'?'}</span>}
                    </div>
                    <div className="search-item-info">
                      <div className="search-item-name">{p.name}</div>
                      <div className="search-item-meta">{p.num?`#${p.num} · `:''}{p.pos||'—'}</div>
                    </div>
                    <div className="search-item-stats">
                      <span>{p.apps||0} 场</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 组合统计结果 */}
            {combo.length >= 2 && (
              <div style={{background:'var(--rf-graphite-2)',border:'1px solid var(--rf-gold)',
                          borderRadius:'var(--rf-r)',padding:'24px',textAlign:'center',marginTop:'8px'}}>
                <div style={{fontSize:'12px',color:'var(--rf-fg-3)',marginBottom:'8px',letterSpacing:'0.08em',textTransform:'uppercase'}}>
                  {combo.map(c=>c.name).join(' + ')} · 共同出勤统计
                </div>
                {comboStats ? (
                  <>
                    <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:'16px',marginBottom:'12px'}}>
                      <div><b style={{fontSize:'36px',fontWeight:900,color:'var(--rf-gold-text)',letterSpacing:'-0.04em',display:'block'}}>{comboStats.apps}</b><span style={{fontSize:'11px',color:'var(--rf-fg-3)',fontWeight:700,textTransform:'uppercase'}}>共同出勤日</span></div>
                      <div><b style={{fontSize:'36px',fontWeight:900,color:'#126a44',letterSpacing:'-0.04em',display:'block'}}>{comboStats.wins}</b><span style={{fontSize:'11px',color:'var(--rf-fg-3)',fontWeight:700,textTransform:'uppercase'}}>共同获胜</span></div>
                      <div><b style={{fontSize:'36px',fontWeight:900,color:'var(--rf-gold-text)',letterSpacing:'-0.04em',display:'block'}}>{fmtRate(comboStats.rate)}</b><span style={{fontSize:'11px',color:'var(--rf-fg-3)',fontWeight:700,textTransform:'uppercase'}}>共同获胜比例</span></div>
                    </div>
                    <p style={{fontSize:'11px',color:'var(--rf-fg-3)',margin:0}}>
                      分母为所有选中球员都出勤的比赛日；共同获胜仅计所有人均获 3 分的天数，不代表当日同队。

                    </p>
                  </>
                ) : (
                  <div style={{color:'var(--rf-fg-3)',fontSize:'13px',padding:'8px 0'}}>
                    尚无共同出勤记录
                  </div>
                )}
              </div>
            )}

            {combo.length === 0 && (
              <div style={{textAlign:'center',padding:'32px',color:'var(--rf-fg-3)',fontSize:'13px',
                          background:'var(--rf-graphite-2)',borderRadius:'var(--rf-r)',border:'1px dashed var(--rf-line-strong)'}}>
                搜索并选择 2–3 名球员，查看共同出勤与共同获胜比例<br/>
                <span style={{fontSize:'11px',opacity:0.6}}>支持 {(MATCH_DATA ? Object.keys(MATCH_DATA).length : 0)} 名球员 · 自由查询显示全部样本；榜单门槛为 20 个共同出勤日</span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

// ---------- PLAYER DNA INFOGRAPHIC（球员基因图谱）----------
function SectionTitle({ text }) {
  return (
    <h2 style={{margin:'0 0 18px', fontSize:'12px', letterSpacing:'3px', textTransform:'uppercase',
      color:'var(--rf-fg-3)', fontWeight:700, display:'flex', alignItems:'center', gap:'8px'}}>
      <span style={{width:'18px', height:'2px', background:'var(--rf-red)', display:'inline-block'}} />{text}
    </h2>
  );
}

function dnaChipStyle(gold) {
  return {
    display:'inline-flex', alignItems:'center', gap:'4px', padding:'3px 10px', borderRadius:'20px',
    background:'var(--rf-graphite-3)', border:'1px solid var(--rf-line-strong)', fontSize:'11.5px',
    color: gold ? 'var(--rf-gold-text)' : 'var(--rf-fg-2)',
  };
}

function RelCard({ tag, tagColor, who, stat, onClick }) {
  return (
    <div onClick={onClick} style={{
      padding:'16px', borderRadius:'var(--rf-r-md)', background:'var(--rf-graphite-3)', border:'1px solid var(--rf-line)',
      display:'flex', flexDirection:'column', gap:'8px', cursor: onClick ? 'pointer' : 'default',
    }}>
      <span style={{fontSize:'10.5px', letterSpacing:'1.5px', textTransform:'uppercase', fontWeight:700, color:tagColor}}>{tag}</span>
      <span style={{fontSize:'16px', fontWeight:800, color:'var(--rf-fg)'}}>{who}</span>
      <span style={{fontSize:'12px', color:'var(--rf-fg-2)', lineHeight:1.5}}>{stat}</span>
    </div>
  );
}

function DnaBadge({ n, l, sub }) {
  return (
    <div style={{display:'flex', alignItems:'center', gap:'8px', padding:'9px 14px', borderRadius:'10px',
      background:'var(--rf-graphite-3)', border:'1px solid var(--rf-line-strong)', fontSize:'12px', color:'var(--rf-fg-2)'}}>
      <span style={{fontFamily:'var(--rf-font-mono)', fontSize:'16px', fontWeight:800, color:'var(--rf-gold-text)'}}>{n}</span>
      <span style={{lineHeight:1.3}}><b style={{display:'block', color:'var(--rf-fg)', fontSize:'12.5px'}}>{l}</b>{sub}</span>
    </div>
  );
}

// 文案只使用档案里的实数，数据同步后随页面重新计算。
function dnaReadings(player, title, seasons, honors) {
  const { name, apps, goals = 0, assists = 0, pos } = player;
  const rating = careerRating(player);
  const involvement = goals + assists;
  if (!apps) return [name + ' 的档案还没有出场记录，暂时无法从比赛数据解读这张图谱。'];
  const career = name + ' 生涯出场 ' + apps + ' 次，打进 ' + goals + ' 球，送出 ' + assists + ' 次助攻。';
  const focus = {
    '比赛掌控者': rating == null ? '' : '「统治基因」看的是每场评分。' + apps + ' 场下来，' + name + '的生涯场均评分为 ' + rating.toFixed(2) + '。',
    '禁区终结者': '平均每场打进 ' + (goals/apps).toFixed(2) + ' 球，终结能力是这张图谱最突出的部分。',
    '组织核心': '平均每场送出 ' + (assists/apps).toFixed(2) + ' 次助攻，传出最后一脚是他的强项。',
    '铁人战士': '出场次数是他在五维图谱中最突出的指标。',
    '大场面先生': '个人荣誉栏里已有 ' + honors.length + ' 项记录。',
  }[title] || (rating == null ? '' : '生涯场均评分为 ' + rating.toFixed(2) + '。');
  const history = [...seasons].sort((a,b) => Number(a.year) - Number(b.year));
  const latest = history[history.length - 1];
  const seasonLine = latest ? latest.year + ' 赛季，他出场 ' + latest.apps + ' 次，贡献 ' + latest.goals + ' 球和 ' + latest.assists + ' 次助攻。' : '';
  const lines = [title === '比赛掌控者' ? focus + '生涯打进 ' + goals + ' 球，送出 ' + assists + ' 次助攻。' + seasonLine : career + focus + seasonLine];
  if (latest && Number.isFinite(latest.rating) && rating != null && seasons.length > 1) {
    const delta = Number((latest.rating - rating).toFixed(2));
    lines.push(name + '在 ' + latest.year + ' 赛季的 ' + latest.apps + ' 场比赛中，场均评分达到 ' + latest.rating.toFixed(2) +
      (delta ? '，比生涯均值 ' + rating.toFixed(2) + (delta > 0 ? ' 高 ' : ' 低 ') + Math.abs(delta).toFixed(2) + '。' : '，与生涯均值持平。') +
      '这一季，他还交出了 ' + latest.goals + ' 球、' + latest.assists + ' 次助攻的成绩单。');
  }
  if (involvement > 0) {
    const role = pos && pos !== '—' ? pos : '';
    const intro = assists > goals
      ? `${role}${name}出场 ${apps} 次，直接参与 ${involvement} 个进球。其中 ${goals} 球由他自己打进，另外 ${assists} 球，他把最后一传送给了队友。`
      : `${role}${name}在 ${apps} 场比赛中打进 ${goals} 球，另有 ${assists} 次助攻，平均每场直接参与 ${(involvement/apps).toFixed(2)} 个进球。`;
    const creators = history.filter(s => s.assists >= 10);
    const first = creators[0], last = creators[creators.length - 1];
    const detail = assists > goals && creators.length >= 2
      ? `${first.year} 赛季，他用 ${first.apps} 场送出 ${first.assists} 次助攻。到了 ${last.year} 赛季，${last.apps} 场 ${last.assists} 次助攻，他的助攻数再次上双。`
      : seasonLine && history.length > 1 ? seasonLine : '';
    const verdict = title === '比赛掌控者' && rating != null
      ? `让他拿到「比赛掌控者」称号的，是 ${rating.toFixed(2)} 的生涯场均评分。换算成五维得分，「统治基因」排在他个人的首位。`
      : focus;
    lines.unshift(intro + detail + verdict);
  }
  return lines;
}

function PlayerDNA({ player, onNavigate, onPlayerClick }) {
  const posterRef = useRef(null);
  const [exporting, setExporting] = useState(false);

  const allP = useMemo(() =>
    [...(PLAYERS||[]), ...Object.values(PLAYER_LOOKUP||{})]
      .filter((p, i, arr) => arr.findIndex(x => x.name === p.name) === i)
  , []);

  const honorsCount = name => (PLAYER_HONORS && PLAYER_HONORS[name]) ? PLAYER_HONORS[name].length : 0;

  // ── 五维基因定义（与队内所有球员归一化对比）──
  const GENES = useMemo(() => [
    { key:'finish',   label:'终结基因', icon:'⚽', g1:'#da020e', g2:'#ff6b6b',
      get: p => p.apps > 0 ? p.goals / p.apps : 0,
      desc: p => `场均进球 ${p.apps>0 ? (p.goals/p.apps).toFixed(2) : '0.00'} 球/场` },
    { key:'create',   label:'组织基因', icon:'👟', g1:'#c9932a', g2:'#e8b84b',
      get: p => p.apps > 0 ? p.assists / p.apps : 0,
      desc: p => `场均助攻 ${p.apps>0 ? (p.assists/p.apps).toFixed(2) : '0.00'} 次/场` },
    { key:'dominate', label:'统治基因', icon:'⭐', g1:'#4FE0A0', g2:'#8af0c4',
      get: p => careerRating(p) || 0,
      desc: p => { const r = careerRating(p); return r != null ? `生涯场均评分 ${r.toFixed(2)}` : '暂无评分数据'; } },
    { key:'endure',   label:'耐力基因', icon:'🏃', g1:'#60a5fa', g2:'#9bc4fb',
      get: p => p.apps || 0,
      desc: p => `${p.apps || 0} 场生涯出场` },
    { key:'honor',    label:'王者基因', icon:'👑', g1:'#f0c419', g2:'#ffe98a',
      get: p => honorsCount(p.name),
      desc: p => { const n = honorsCount(p.name); return n > 0 ? `${n} 项个人荣誉在手` : '尚待加冕的潜力股'; } },
  ], []);

  if (!player) return null;
  const full = PLAYERS.find(p => p.name === player.name) || (PLAYER_LOOKUP && PLAYER_LOOKUP[player.name]) || player;
  const pname = full.name;

  const maxes  = useMemo(() => GENES.map(g => Math.max(...allP.map(p => g.get(p)), 0.01)), [allP, GENES]);
  const scores = useMemo(() => GENES.map((g, i) => Math.max(2, Math.round(Math.min(1, g.get(full) / maxes[i]) * 100))), [GENES, maxes, full]);
  const overall = Math.round(scores.reduce((a,b) => a+b, 0) / scores.length);

  const TIERS = [
    { min: 85, label:'传奇', ring1:'#f0c419', ring2:'#da020e', glow:'rgba(240,196,25,0.5)' },
    { min: 65, label:'明星', ring1:'#e8b84b', ring2:'#c9932a', glow:'rgba(232,184,75,0.4)' },
    { min: 40, label:'主力', ring1:'#9bc4fb', ring2:'#60a5fa', glow:'rgba(96,165,250,0.35)' },
    { min: 0,  label:'新秀', ring1:'#5e5951', ring2:'#6c645a', glow:'rgba(160,152,144,0.28)' },
  ];
  const tier = TIERS.find(t => overall >= t.min);

  // ── 角色判定（按基因分布自动给出称号）──
  const archetype = useMemo(() => {
    const max = Math.max(...scores);
    const top = GENES[scores.indexOf(max)];
    if (scores.every(s => s >= 75)) {
      return { icon:'🧬', title:'传奇全能型', sub:'Legendary All-Rounder' };
    }
    if (max - overall < 12 && overall >= 50) {
      return { icon:'⚖️', title:'均衡战将型', sub:'Balanced Performer' };
    }
    const TXT = {
      finish:   { icon:'🎯', title:'禁区终结者', sub:'Natural Finisher' },
      create:   { icon:'🪄', title:'组织核心',   sub:'Creative Playmaker' },
      dominate: { icon:'👁️', title:'比赛掌控者', sub:'Dominant Force' },
      endure:   { icon:'🦾', title:'铁人战士',   sub:'Iron Man' },
      honor:    { icon:'👑', title:'大场面先生', sub:'Big-Game Player' },
    };
    return TXT[top.key] || { icon:'🌱', title:'潜力新秀', sub:'Rising Talent' };
  }, [scores, overall, GENES]);

  // ── 雷达图（五边形）──
  const RadarChart = () => {
    const R = 92, cx = 140, cy = 132;
    const angle = i => (Math.PI*2*i/5) - Math.PI/2;
    const pt = (i, r) => [cx + Math.cos(angle(i))*r, cy + Math.sin(angle(i))*r];
    const polyPts = scores.map((s,i) => pt(i, (s/100)*R).join(',')).join(' ');
    return (
      <svg viewBox="0 0 290 280" style={{width:'100%', maxWidth:'340px', display:'block', margin:'0 auto'}}>
        <defs>
          <linearGradient id="dnaRadarFill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--rf-gold-text)" stopOpacity="0.5"/>
            <stop offset="100%" stopColor="var(--rf-red)" stopOpacity="0.25"/>
          </linearGradient>
        </defs>
        {[0.25,0.5,0.75,1].map((r,gi) => (
          <polygon key={gi} points={GENES.map((_,i)=>pt(i,R*r).join(',')).join(' ')}
            fill="none" stroke="var(--rf-line-strong)" strokeWidth={gi===3?1:0.5}/>
        ))}
        {GENES.map((g,i) => {
          const [x,y] = pt(i, R);
          const [lx,ly] = pt(i, R+30);
          return (
            <g key={i}>
              <line x1={cx} y1={cy} x2={x} y2={y} stroke="var(--rf-line-strong)" strokeWidth="0.5"/>
              <text x={lx} y={ly} textAnchor="middle" dominantBaseline="central"
                fontSize="11" fill="var(--rf-fg-2)" fontWeight="700">{g.icon} {g.label}</text>
              <text x={lx} y={ly+13} textAnchor="middle" fontSize="10" fontFamily="var(--rf-font-mono)" fill="var(--rf-gold-text)" fontWeight="700">{scores[i]}</text>
            </g>
          );
        })}
        <polygon points={polyPts} fill="url(#dnaRadarFill)" stroke="var(--rf-gold)" strokeWidth="2" strokeLinejoin="round"/>
        {scores.map((s,i) => { const [x,y] = pt(i,(s/100)*R); return <circle key={i} cx={x} cy={y} r="4" fill="var(--rf-gold-text)" stroke="var(--rf-ink)" strokeWidth="1.5"/>; })}
      </svg>
    );
  };

  // ── 生涯弧线（评分折线 + 进球柱状）──
  const seasons = (full.seasons || []).filter(s => s.apps > 0);
  const ArcChart = () => {
    const W = 560, H = 150, padL = 28, padR = 28, padT = 18, padB = 30;
    const innerW = W - padL - padR, innerH = H - padT - padB;
    const ratings = seasons.map(s => s.rating || 0);
    const goals = seasons.map(s => s.goals || 0);
    const rMin = Math.min(...ratings), rMax = Math.max(...ratings);
    const gMax = Math.max(...goals, 1);
    const xAt = i => padL + (seasons.length === 1 ? innerW/2 : innerW * i/(seasons.length-1));
    const yRating = v => padT + innerH * (1 - (rMax > rMin ? (v-rMin)/(rMax-rMin) : 0.5));
    const hGoal = v => innerH * 0.55 * (v / gMax);
    const linePts = seasons.map((s,i) => `${xAt(i)},${yRating(s.rating||0)}`).join(' ');
    return (
      <svg viewBox={`0 0 ${W} ${H}`} style={{width:'100%', height:'auto', display:'block'}}>
        {[0,0.5,1].map((f,gi) => (
          <line key={gi} x1={padL} y1={padT+innerH*f} x2={W-padR} y2={padT+innerH*f} stroke="var(--rf-line)" strokeWidth="1"/>
        ))}
        {seasons.map((s,i) => {
          const bw = Math.min(20, innerW/seasons.length*0.55);
          const h = hGoal(s.goals||0);
          return <rect key={i} x={xAt(i)-bw/2} y={padT+innerH-h} width={bw} height={h} rx="2" fill="var(--rf-red)" opacity="0.55"/>;
        })}
        <polyline fill="none" stroke="var(--rf-gold-text)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={linePts}/>
        {seasons.map((s,i) => <circle key={i} cx={xAt(i)} cy={yRating(s.rating||0)} r={s.year===CURRENT_SEASON?5:4} fill="var(--rf-gold-text)"/>)}
        {seasons.map((s,i) => (
          <text key={i} x={xAt(i)} y={H-8} textAnchor="middle" fontSize="11" fontFamily="var(--rf-font-mono)" fill="var(--rf-fg-3)">{s.year}</text>
        ))}
      </svg>
    );
  };

  // ── 队史纪录 + 荣誉统计 ──
  const records = useMemo(() => {
    if (!RECORDS) return [];
    const all = [...(RECORDS.career||[]), ...(RECORDS.season||[]), ...(RECORDS.match||[])];
    return all.filter(r => r.holder === pname);
  }, [pname]);
  const honors = (PLAYER_HONORS && PLAYER_HONORS[pname]) || [];
  const readings = dnaReadings(full, archetype.title, seasons, honors);
  const [readingIndex, setReadingIndex] = useState(0);
  const seasonAwards = honors.filter(h => h.award.includes('赛季')).length;

  const goBack = () => onNavigate('home');

  // ── 海报图导出（懒加载 html2canvas）──
  const exportPoster = () => {
    if (!posterRef.current || exporting) return;
    setExporting(true);
    const finish = () => {
      window.html2canvas(posterRef.current, { backgroundColor: '#faf8f4', scale: 2, useCORS: true })
        .then(canvas => {
          const link = document.createElement('a');
          link.download = `${pname}-DNA基因图谱.png`;
          link.href = canvas.toDataURL('image/png');
          link.click();
        })
        .catch(() => alert('生成海报失败，可尝试浏览器自带截图功能保存'))
        .finally(() => setExporting(false));
    };
    if (window.html2canvas) { finish(); return; }
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/html2canvas@1.4.1/dist/html2canvas.min.js';
    s.onload = finish;
    s.onerror = () => { setExporting(false); alert('加载导出组件失败，请检查网络后重试'); };
    document.head.appendChild(s);
  };

  return (
    <section className="section dna-page" style={{paddingTop:'24px'}}>
      <style>{`
        @keyframes dnaRingSpin { to { transform: rotate(360deg); } }
        @keyframes dnaGlowPulse {
          0%, 100% { box-shadow: 0 0 16px 2px var(--dna-glow); }
          50%      { box-shadow: 0 0 30px 8px var(--dna-glow); }
        }
        @keyframes dnaBarGrow { from { width: 0 !important; } }
        .dna-avatar-wrap { position: relative; width: 110px; height: 110px; flex-shrink: 0; }
        .dna-avatar-ring {
          position: absolute; inset: -7px; border-radius: 50%;
          background: conic-gradient(from 0deg, var(--ring1), var(--ring2), var(--ring1));
          animation: dnaRingSpin 7s linear infinite;
        }
        .dna-avatar-photo {
          position: absolute; inset: 5px; border-radius: 50%; overflow: hidden; z-index: 2;
          animation: dnaGlowPulse 2.6s ease-in-out infinite;
        }
        .dna-avatar-photo img { width: 100%; height: 100%; object-fit: cover; object-position: center top; display: block; }
        .dna-gene-fill { animation: dnaBarGrow 1s var(--rf-ease-out) both; }
      `}</style>

      <div className="container" style={{maxWidth:'960px'}}>
        <div className="section__head">
          <div>
            <span className="section__eyebrow">PLAYER DNA · 球员基因图谱</span>
            <h2 className="section__title">基因图谱 <em>· {pname} DNA Profile</em></h2>
          </div>
          <div style={{display:'flex', gap:'8px'}}>
            <button className="section__cta" onClick={goBack}>← 返回</button>
            <button className="section__cta" style={{background:'var(--rf-gold)', color:'#000', borderColor:'var(--rf-gold)'}}
              onClick={exportPoster} disabled={exporting}>
              {exporting ? '生成中…' : '📥 保存海报图'}
            </button>
          </div>
        </div>

        {/* ── 海报主体（导出范围）── */}
        <div ref={posterRef} style={{
          background: 'linear-gradient(165deg, var(--rf-graphite-2) 0%, var(--rf-ink) 65%)',
          border: '1px solid var(--rf-line-strong)', borderRadius: 'var(--rf-r-lg)',
          overflow: 'hidden', boxShadow: 'var(--rf-shadow-pop)',
        }}>

          {/* HERO */}
          <div style={{
            display:'flex', alignItems:'center', gap:'24px', padding:'30px 34px',
            background: 'radial-gradient(circle at 18% 30%, var(--rf-red-tint) 0%, transparent 55%), linear-gradient(120deg, var(--rf-graphite-3) 0%, var(--rf-graphite) 100%)',
            borderBottom: '1px solid var(--rf-line)', position:'relative', flexWrap:'wrap',
          }}>
            <span style={{position:'absolute', top:'14px', right:'22px', fontFamily:'var(--rf-font-mono)', fontSize:'10px', letterSpacing:'2px', color:'var(--rf-fg-4)'}}>
              DNA SEQUENCE · #{full.num || '?'}
            </span>
            <div className="dna-avatar-wrap" style={{'--ring1':tier.ring1, '--ring2':tier.ring2, '--dna-glow':tier.glow}}>
              <div className="dna-avatar-ring" />
              <div className="dna-avatar-photo">
                {full.photo ? <img src={full.photo} alt={pname} /> :
                  <div style={{width:'100%',height:'100%',display:'flex',alignItems:'center',justifyContent:'center',background:'var(--rf-graphite-3)',fontSize:'28px',fontWeight:800}}>#{full.num}</div>}
              </div>
            </div>
            <div>
              <h1 style={{margin:0, fontFamily:'var(--rf-font-display)', fontSize:'28px', letterSpacing:'1px', color:'var(--rf-fg)'}}>
                {pname} <span style={{color:'var(--rf-fg-3)', fontSize:'17px', fontWeight:400}}>#{full.num || '?'}</span>
              </h1>
              <div style={{marginTop:'8px', display:'flex', gap:'10px', flexWrap:'wrap'}}>
                <span style={dnaChipStyle()}>{full.pos || '—'}</span>
                {full.birth && full.birth !== '—' && <span style={dnaChipStyle()}>{full.birth}年生</span>}
                <span style={dnaChipStyle()}>{full.nation || '中国'}</span>
                <span style={dnaChipStyle(true)}>⭐ {full.apps||0}场 · {full.goals||0}球 · {full.assists||0}助攻</span>
                <span style={{...dnaChipStyle(), borderColor: tier.ring1, color: "var(--rf-fg)", fontWeight:700}}>{tier.label}级 · 综合 {overall}</span>
              </div>
            </div>
          </div>

          {/* 雷达图 + 判定 */}
          <div style={{padding:'28px 34px', borderBottom:'1px solid var(--rf-line)'}}>
            <SectionTitle text="核心基因 · Core Gene Radar" />
            <div style={{display:'flex', gap:'30px', flexWrap:'wrap', alignItems:'center'}}>
              <div style={{flex:'1 1 280px', minWidth:'260px'}}><RadarChart /></div>
              <div style={{flex:'1 1 280px', minWidth:'260px', display:'flex', flexDirection:'column', gap:'10px'}}>
                {GENES.map((g,i) => (
                  <div key={g.key} style={{display:'flex', alignItems:'center', gap:'10px'}}>
                    <span style={{width:'74px', fontSize:'12.5px', fontWeight:700, color:'var(--rf-fg)', flexShrink:0}}>{g.icon} {g.label}</span>
                    <div style={{flex:1, height:'8px', borderRadius:'5px', background:'var(--rf-graphite-3)', border:'1px solid var(--rf-line)', overflow:'hidden'}}>
                      <div className="dna-gene-fill" style={{height:'100%', width:`${scores[i]}%`, borderRadius:'5px', background:`linear-gradient(90deg, ${g.g1}, ${g.g2})`}} />
                    </div>
                    <span style={{width:'34px', textAlign:'right', fontFamily:'var(--rf-font-mono)', fontSize:'12.5px', fontWeight:700, color:'var(--rf-fg)'}}>{scores[i]}</span>
                  </div>
                ))}
                <div style={{fontSize:'11px', color:'var(--rf-fg-3)', marginTop:'4px', lineHeight:1.6}}>
                  {GENES.map(g => g.desc(full)).join(' ｜ ')}
                </div>
              </div>
            </div>

            <div style={{
              display:'flex', alignItems:'center', gap:'16px', padding:'16px 20px', borderRadius:'var(--rf-r-md)',
              background:'var(--rf-gold-dim)', border:'1px solid rgba(201,147,42,0.35)', marginTop:'22px',
            }}>
              <div style={{fontSize:'30px'}}>{archetype.icon}</div>
              <div>
                <b style={{display:'block', fontFamily:'var(--rf-font-display)', fontSize:'16px', color:'var(--rf-gold-text)', letterSpacing:'0.5px'}}>
                  判定结果：{archetype.title}（{archetype.sub}）
                </b>
                <p aria-live="polite" style={{margin:'7px 0 0', fontSize:'14px', color:'var(--rf-fg-2)', lineHeight:1.85}}>
                  {readings[readingIndex % readings.length]}
                </p>
                {readings.length > 1 && (
                  <button type="button" data-html2canvas-ignore="true" className="section__cta"
                    style={{marginTop:'8px'}} onClick={() => setReadingIndex(i => (i+1) % readings.length)}>
                    换个角度 · {readingIndex % readings.length + 1}/{readings.length}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 生涯弧线 */}
          {seasons.length >= 2 && (
            <div style={{padding:'28px 34px', borderBottom:'1px solid var(--rf-line)'}}>
              <SectionTitle text="生涯弧线 · Career Arc" />
              <ArcChart />
              <div style={{display:'flex', gap:'18px', marginTop:'8px', fontSize:'11px', color:'var(--rf-fg-3)', flexWrap:'wrap'}}>
                <span><span style={{color:'var(--rf-gold-text)'}}>●</span> 场均评分（折线）</span>
                <span><span style={{color:'var(--rf-red)', opacity:0.7}}>■</span> 赛季进球数（柱状）</span>
              </div>
            </div>
          )}

          <div style={{padding:'28px 34px', borderBottom:'1px solid var(--rf-line)'}}>
            <PlayerChemistry name={pname} onPlayerClick={onPlayerClick} />
          </div>

          {/* 荣誉墙 */}
          <div style={{padding:'28px 34px'}}>
            <SectionTitle text="荣誉墙 · Hall of Fame Highlights" />
            <div style={{display:'flex', flexWrap:'wrap', gap:'10px'}}>
              {records.length > 0 && (
                <DnaBadge n={records.length} l="队史纪录在握" sub={records.slice(0,2).map(r=>r.label).join(' · ') + (records.length>2?` 等${records.length}项`:'')} />
              )}
              {honors.length > 0 && <DnaBadge n={honors.length} l="生涯荣誉总数" sub="月度 + 赛季奖项累计" />}
              {seasonAwards > 0 && <DnaBadge n={seasonAwards} l="赛季级荣誉" sub="赛季最佳射手 / 助攻王 / 出勤王等" />}
              {full.apps > 0 && <DnaBadge n={full.apps} l="生涯出场" sub={`${full.goals||0}球 · ${full.assists||0}助攻`} />}
              {records.length === 0 && honors.length === 0 && (
                <div style={{fontSize:'12px', color:'var(--rf-fg-3)', padding:'14px 0'}}>暂无队史纪录与个人荣誉记录 — 期待 {pname} 在未来赛季创造历史！</div>
              )}
            </div>
          </div>

          <div style={{padding:'16px 34px', textAlign:'center', fontSize:'10.5px', color:'var(--rf-fg-4)', letterSpacing:'1px', borderTop:'1px solid var(--rf-line)'}}>
            ROYAL FARMERS FC · PLAYER DNA · 综合评级 {tier.label} {overall}
          </div>
        </div>
      </div>
    </section>
  );
}

// ── 外部友谊赛（两队）统计 ──────────────────────────────────────────────────
function ExternalMatchStats({ onNavigate }) {
  const { useState, useMemo } = React;
  const EMS = window.RF_DATA && window.RF_DATA.EXTERNAL_MATCH_STATS;

  const seasons = useMemo(() => {
    if (!EMS) return [];
    return [{ season: '全部', record: EMS.all.record, scorers: EMS.all.scorers, assists: EMS.all.assists, matches: EMS.seasons.flatMap(s => s.matches).sort((a,b)=>b.date.localeCompare(a.date)) },
            ...EMS.seasons.slice().reverse()];
  }, [EMS]);

  const [tabIdx, setTabIdx] = useState(0);
  const cur = seasons[tabIdx];

  if (!EMS || !cur) {
    return (
      <section className="section" style={{ paddingTop: 24 }}>
        <div className="container">
          <div className="section__head"><div>
            <span className="section__eyebrow">EXTERNAL · 对外战绩</span>
            <h2 className="section__title">外部友谊赛 <em>· 两队</em></h2>
          </div>
          <button className="section__cta" onClick={() => onNavigate && onNavigate('home')}>← 返回首页</button></div>
          <p style={{ color: 'var(--rf-text-muted)', padding: '40px 0' }}>暂无数据</p>
        </div>
      </section>
    );
  }

  const r = cur.record;
  const resultColors = { W: '#22c55e', D: '#facc15', L: '#ef4444', U: '#888' };
  const resultLabels = { W: '胜', D: '平', L: '负', U: '待补' };

  return (
    <section className="section" style={{ paddingTop: 24 }}>
      <div className="container">
        {/* Header */}
        <div className="section__head">
          <div>
            <span className="section__eyebrow">EXTERNAL FRIENDLIES · 对外战绩</span>
            <h2 className="section__title">外部友谊赛 <em>· 两队 Stats</em></h2>
          </div>
          <button className="section__cta" onClick={() => onNavigate && onNavigate('home')}>← 返回首页</button>
        </div>

        {/* Season Tabs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
          {seasons.map((s, i) => (
            <button key={s.season} onClick={() => setTabIdx(i)}
              style={{ padding: '6px 16px', borderRadius: 20, border: '1px solid var(--rf-border)',
                       background: tabIdx === i ? 'var(--rf-gold)' : 'transparent',
                       color: tabIdx === i ? '#000' : 'var(--rf-text)', fontWeight: 600, cursor: 'pointer', fontSize: 14 }}>
              {s.season === '全部' ? '全部赛季' : s.season + ' 赛季'}
            </button>
          ))}
        </div>

        <p className="stats-note">仅统计对外友谊赛（两队），含历史“对外／外部”写法。比分待补的 {r.pending || 0} 场保留在列表，暂不计入战绩及本页个人榜。</p>
        {/* Record Bar */}
        <div className="ui-external-kpis" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0,1fr))', gap: 8, marginBottom: 28 }}>
          {[['场', r.played, '#226397'], ['胜', r.won, '#126a44'], ['平', r.drawn, '#805818'],
            ['负', r.lost, '#b52232'], ['进', r.gf, 'var(--rf-gold-text)'], ['失', r.ga, '#b52232'],
            ['净', (r.gd >= 0 ? '+' : '') + r.gd, r.gd >= 0 ? '#126a44' : '#b52232']
          ].map(([lbl, val, col]) => (
            <div key={lbl} style={{ background: 'var(--rf-card)', borderRadius: 10, padding: '14px 8px', textAlign: 'center', border: '1px solid var(--rf-border)' }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: col }}>{val}</div>
              <div style={{ fontSize: 11, color: 'var(--rf-text-muted)', marginTop: 4 }}>{lbl}</div>
            </div>
          ))}
        </div>

        {/* Two-col layout: scorers + assists */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 28 }}>
          {[['⚽ 最佳射手', cur.scorers, 'goals', '球'], ['👟 助攻王', cur.assists, 'assists', '次']].map(([title, list, key, unit]) => (
            <div key={title} style={{ background: 'var(--rf-card)', borderRadius: 12, border: '1px solid var(--rf-border)', overflow: 'hidden' }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--rf-border)', fontWeight: 700, fontSize: 14 }}>{title}</div>
              {list.length === 0 ? (
                <div style={{ padding: '16px', color: 'var(--rf-text-muted)', fontSize: 13 }}>暂无数据</div>
              ) : (
                <div>
                  {list.slice(0, 8).map((p, idx) => (
                    <div key={p.name} style={{ display: 'flex', alignItems: 'center', padding: '8px 16px',
                      borderBottom: idx < list.length - 1 ? '1px solid var(--rf-border)' : 'none',
                      background: idx === 0 ? 'rgba(218,170,0,0.06)' : 'transparent' }}>
                      <span style={{ width: 20, fontSize: 11, color: 'var(--rf-text-muted)', fontWeight: 700 }}>
                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                      </span>
                      <span style={{ flex: 1, fontSize: 14, fontWeight: idx === 0 ? 700 : 400 }}>{p.name}</span>
                      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--rf-gold-text)' }}>
                        {p[key]} <span style={{ fontSize: 11, color: 'var(--rf-text-muted)' }}>{unit}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Match List */}
        <div style={{ background: 'var(--rf-card)', borderRadius: 12, border: '1px solid var(--rf-border)', overflow: 'hidden' }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--rf-border)', fontWeight: 700, fontSize: 14 }}>
            📋 赛果列表 · {cur.matches.length} 场
          </div>
          {cur.matches.map((m, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px',
              borderBottom: idx < cur.matches.length - 1 ? '1px solid var(--rf-border)' : 'none',
              background: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)' }}>
              {/* Result badge */}
              <span style={{ width: 26, height: 26, borderRadius: 6, background: resultColors[m.result],
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 12, fontWeight: 800, color: '#000', flexShrink: 0 }}>
                {resultLabels[m.result]}
              </span>
              {/* Score */}
              <span style={{ fontSize: 15, fontWeight: 800, minWidth: 52, textAlign: 'center',
                color: m.result === 'W' ? '#126a44' : m.result === 'L' ? '#b52232' : '#805818' }}>
                {scoreText(m.rfScore)}:{scoreText(m.oppScore)}
              </span>
              {/* Teams */}
              <span style={{ flex: 1, fontSize: 13 }}>
                <span style={{ fontWeight: 600 }}>{m.rfTeam}</span>
                <span style={{ color: 'var(--rf-text-muted)', margin: '0 6px' }}>vs</span>
                <span>{m.opp}</span>
              </span>
              {/* Date */}
              <span style={{ fontSize: 12, color: 'var(--rf-text-muted)', flexShrink: 0 }}>{m.date}</span>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}

// ── Full Roster Table ──
function FullRoster({ onNavigate, onPlayerClick }) {
  const { PLAYERS, PLAYER_LOOKUP } = window.RF_DATA;
  const YEARS = CHRONOLOGICAL_YEARS;

  const allPlayers = React.useMemo(() => {
    const playerNames = new Set(PLAYERS.map(p => p.name));
    const extra = Object.values(PLAYER_LOOKUP).filter(p => !playerNames.has(p.name));
    return [...PLAYERS, ...extra];
  }, []);

  const [view, setView]       = useState('total');
  const [sortKey, setSortKey] = useState('apps');
  const [sortDir, setSortDir] = useState(-1);

  function toggleSort(key) {
    if (sortKey === key) setSortDir(d => -d);
    else { setSortKey(key); setSortDir(-1); }
  }

  function SortArrow({ k }) {
    if (sortKey !== k) return React.createElement('span', { style: { opacity: 0.3 } }, '↕');
    return React.createElement('span', { style: { color: 'var(--rf-red)' } }, sortDir === -1 ? '↓' : '↑');
  }

  const rows = React.useMemo(() => {
    if (view === 'total') {
      return allPlayers
        .map(p => {
          const totalRating = careerRating(p);
          return { name: p.name, num: p.num, pos: p.pos, apps: p.apps || 0, goals: p.goals || 0, assists: p.assists || 0, rating: totalRating };
        })
        .sort((a, b) => {
          if (sortKey === 'rating') return sortDir * ((a.rating ?? -99) - (b.rating ?? -99));
          return sortDir * ((a[sortKey] || 0) - (b[sortKey] || 0));
        });
    } else {
      return allPlayers
        .flatMap(p => {
          const s = (p.seasons || []).find(s => s.year === view);
          if (!s || !s.apps) return [];
          return [{ name: p.name, num: p.num, pos: p.pos, apps: s.apps || 0, goals: s.goals || 0, assists: s.assists || 0, rating: s.rating }];
        })
        .sort((a, b) => {
          if (sortKey === 'rating') return sortDir * ((a.rating ?? -99) - (b.rating ?? -99));
          return sortDir * ((a[sortKey] || 0) - (b[sortKey] || 0));
        });
    }
  }, [view, sortKey, sortDir]);

  function findPlayer(name) {
    return PLAYERS.find(p => p.name === name) || PLAYER_LOOKUP[name];
  }

  const thStyle = (k) => ({
    padding: '10px 12px', textAlign: 'right', cursor: 'pointer',
    userSelect: 'none', whiteSpace: 'nowrap',
    color: sortKey === k ? 'var(--rf-fg)' : 'var(--rf-fg-3)',
    background: 'var(--rf-bg-2)',
  });

  return (
    <section className="section" style={{ paddingTop: 24 }}>
      <div className="container">
        <div className="section__head">
          <div>
            <span className="section__eyebrow">SQUAD · 全队名册</span>
            <h2 className="section__title">全队成绩 <em>· Full Roster</em></h2>
          </div>
          <button className="section__cta" onClick={() => onNavigate('home')}>← 返回首页</button>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
          <button className="section__cta"
            style={view === 'total' ? { background: 'var(--rf-red)', color: '#fff', borderColor: 'var(--rf-red)' } : {}}
            onClick={() => { setView('total'); setSortKey('apps'); setSortDir(-1); }}>
            总数据
          </button>
          {YEARS.map(y => (
            <button key={y} className="section__cta"
              style={view === y ? { background: 'var(--rf-red)', color: '#fff', borderColor: 'var(--rf-red)' } : {}}
              onClick={() => { setView(y); setSortKey('apps'); setSortDir(-1); }}>
              {y}赛季
            </button>
          ))}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="roster-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, whiteSpace: 'nowrap' }}>
            <thead>
              <tr>
                <th style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--rf-fg-3)', background: 'var(--rf-bg-2)', width: 44 }}>号</th>
                <th style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--rf-fg-3)', background: 'var(--rf-bg-2)' }}>姓名</th>
                <th style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--rf-fg-3)', background: 'var(--rf-bg-2)' }}>位置</th>
                <th style={thStyle('apps')} onClick={() => toggleSort('apps')}>出场 <SortArrow k="apps" /></th>
                <th style={thStyle('goals')} onClick={() => toggleSort('goals')}>进球 <SortArrow k="goals" /></th>
                <th style={thStyle('assists')} onClick={() => toggleSort('assists')}>助攻 <SortArrow k="assists" /></th>
                <th style={thStyle('rating')} onClick={() => toggleSort('rating')}>评分 <SortArrow k="rating" /></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={row.name + i}
                  style={{ borderBottom: '1px solid var(--rf-line)', cursor: 'pointer', transition: 'background 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--rf-bg-2)'}
                  onMouseLeave={e => e.currentTarget.style.background = ''}
                  onClick={() => { const p = findPlayer(row.name); if (p && onPlayerClick) onPlayerClick(p); }}>
                  <td style={{ padding: '9px 12px', color: 'var(--rf-fg-3)', fontSize: 12 }}>{row.num || '—'}</td>
                  <td style={{ padding: '9px 12px', fontWeight: 600 }}>{row.name}</td>
                  <td style={{ padding: '9px 12px', color: 'var(--rf-fg-3)', fontSize: 12 }}>{row.pos || '—'}</td>
                  <td style={{ padding: '9px 12px', textAlign: 'right' }}>{row.apps}</td>
                  <td style={{ padding: '9px 12px', textAlign: 'right', color: row.goals > 0 ? 'var(--rf-gold-text)' : 'inherit', fontWeight: row.goals > 0 ? 700 : 400 }}>{row.goals}</td>
                  <td style={{ padding: '9px 12px', textAlign: 'right' }}>{row.assists}</td>
                  <td style={{ padding: '9px 12px', textAlign: 'right', color: 'var(--rf-fg-2)' }}>{row.rating != null ? row.rating.toFixed(2) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{ fontSize: 12, color: 'var(--rf-fg-3)', marginTop: 12 }}>
            共 {rows.length} 名球员 · 点击球员查看详情
          </p>
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────
// MILESTONE RECORDS — 队史最快里程碑达成
// ─────────────────────────────────────────────
function MilestoneRecords() {
  const [tab, setTab] = useState('goals');

  // 计算某球员达成某统计里程碑时用了多少场出场（赛季内线性插值）
  function appsToMilestone(player, statKey, milestone) {
    let cumApps = 0, cumStat = 0;
    if ((player[statKey] || 0) < milestone) return null;
    for (const s of [...(player.seasons || [])].sort((a, b) => String(a.year).localeCompare(String(b.year)))) {
      const prevApps = cumApps, prevStat = cumStat;
      cumApps += s.apps; cumStat += s[statKey] || 0;
      if (cumStat >= milestone) {
        const needed = milestone - prevStat;
        const seasonStat = s[statKey] || 0;
        const est = seasonStat > 0 ? prevApps + (needed / seasonStat) * s.apps : cumApps;
        return { apps: Math.round(est), year: s.year };
      }
    }
    return null;
  }

  // 计算某球员达成N场出场里程碑用了几个赛季
  function seasonsToApps(player, milestone) {
    let cum = 0;
    for (let i = 0; i < (player.seasons || []).length; i++) {
      cum += player.seasons[i].apps;
      if (cum >= milestone) return { seasons: i + 1, year: player.seasons[i].year, total: cum };
    }
    return null;
  }


  // Merge PLAYERS + PLAYER_LOOKUP, deduplicate by name (PLAYERS takes priority)
  const ALL_PLAYERS = useMemo(() => {
    const byName = {};
    for (const p of (PLAYERS || [])) byName[p.name] = p;
    for (const p of Object.values(PLAYER_LOOKUP || {})) {
      if (!byName[p.name] && p.seasons && p.seasons.length > 0) byName[p.name] = p;
    }
    return Object.values(byName);
  }, []);

  // Derive thresholds from achieved totals so new hundreds never disappear.
  function milestoneThresholds(metric) {
    const maximum = Math.max(0, ...ALL_PLAYERS.map(p => Number(p[metric]) || 0));
    return Array.from({ length: Math.floor(maximum / 100) }, (_, i) => (i + 1) * 100);
  }
  const GOAL_MILESTONES = milestoneThresholds('goals');
  const ASSIST_MILESTONES = milestoneThresholds('assists');
  const APPS_MILESTONES = milestoneThresholds('apps');

  const goalRows = useMemo(() => GOAL_MILESTONES.map(m => {
    const hits = ALL_PLAYERS.map(p => {
      const r = appsToMilestone(p, 'goals', m);
      return r ? { name: p.name, apps: r.apps, year: r.year } : null;
    }).filter(Boolean).sort((a,b) => a.apps - b.apps).slice(0,3);
    return { milestone: m, hits };
  }), [ALL_PLAYERS]);

  const assistRows = useMemo(() => ASSIST_MILESTONES.map(m => {
    const hits = ALL_PLAYERS.map(p => {
      const r = appsToMilestone(p, 'assists', m);
      return r ? { name: p.name, apps: r.apps, year: r.year } : null;
    }).filter(Boolean).sort((a,b) => a.apps - b.apps).slice(0,3);
    return { milestone: m, hits };
  }), [ALL_PLAYERS]);

  const appsRows = useMemo(() => APPS_MILESTONES.map(m => {
    const hits = ALL_PLAYERS.map(p => {
      const r = seasonsToApps(p, m);
      return r ? { name: p.name, seasons: r.seasons, year: r.year, total: r.total } : null;
    }).filter(Boolean).sort((a,b) => a.seasons - b.seasons || a.year.localeCompare(b.year) || a.total - b.total).slice(0,5);
    return { milestone: m, hits };
  }), [ALL_PLAYERS]);

  const MEDALS = [
    { bg:'#956715', text:'#fff8e6', label:'冠' },
    { bg:'#e9ecf0', text:'#525b65', label:'亚' },
    { bg:'#7a4828', text:'#ffd8b8', label:'季' },
  ];

  const Badge = ({ hit, rank }) => {
    if (!hit) return <td style={{padding:'10px 8px',textAlign:'center',color:'var(--rf-fg-3)',fontSize:12,fontStyle:'italic'}}>—</td>;
    const m = MEDALS[rank] || MEDALS[2];
    return (
      <td style={{padding:'10px 8px',textAlign:'center'}}>
        <span style={{
          display:'inline-flex',alignItems:'center',gap:5,
          background:m.bg,color:m.text,
          padding:'3px 10px 3px 7px',borderRadius:20,
          fontSize:13,fontWeight:700,whiteSpace:'nowrap',
        }}>
          <span style={{fontSize:10,opacity:0.7}}>{m.label}</span>
          {hit.name}
          <span style={{fontWeight:400,opacity:0.85}}>{hit.apps != null ? hit.apps+'场' : hit.seasons+'季'}</span>
        </span>
        <span style={{display:'block',fontSize:10,color:'var(--rf-fg-3)',marginTop:2}}>{hit.year}</span>
      </td>
    );
  };

  const tabs = [
    {id:'goals',   label:'进球', icon:'⚽'},
    {id:'apps',    label:'出场', icon:'🏃'},
    {id:'assists', label:'助攻', icon:'👟'},
  ];

  const rows = tab === 'goals' ? goalRows : tab === 'assists' ? assistRows : appsRows;
  const unit = tab === 'goals' ? '球' : tab === 'assists' ? '次' : '场';
  const desc = (tab === 'apps') ? '用最少赛季达成 · 括号为达成年份' : '用最少出场数达成 · 括号为达成年份';

  return (
    <section className="section" id="section-milestones">
      <div className="container">
        <div className="section__head">
          <div>
            <span className="section__eyebrow">CLUB RECORDS · 队史纪录</span>
            <h2 className="section__title">里程碑达成估算 <em>· Milestone Estimates</em></h2>
          </div>
        </div>

        <div style={{display:'flex',gap:8,marginBottom:24,flexWrap:'wrap'}}>
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              padding:'8px 20px',borderRadius:6,border:'1px solid',
              borderColor: tab===t.id ? 'var(--rf-gold-text)' : 'var(--rf-line-strong)',
              background: tab===t.id ? 'var(--rf-gold-dim)' : 'transparent',
              color: tab===t.id ? 'var(--rf-gold-text)' : 'var(--rf-fg-2)',
              fontSize:13,fontWeight:700,letterSpacing:'0.06em',
              cursor:'pointer',transition:'all 0.15s',
            }}>
              {t.icon} {t.label}
            </button>
          ))}
          <span style={{marginLeft:'auto',fontSize:11,color:'var(--rf-fg-3)',alignSelf:'center'}}>{desc}</span>
        </div>

        <div style={{overflowX:'auto'}}>
          <table style={{width:'100%',borderCollapse:'collapse',minWidth:480}}>
            <thead>
              <tr style={{borderBottom:'1px solid var(--rf-line-strong)'}}>
                <th style={{padding:'8px 12px',textAlign:'left',fontSize:11,fontWeight:700,letterSpacing:'0.1em',color:'var(--rf-fg-3)',textTransform:'uppercase',width:90}}>里程碑</th>
                <th style={{padding:'8px 8px',textAlign:'center',fontSize:11,fontWeight:700,letterSpacing:'0.1em',color:'var(--rf-gold-text)',textTransform:'uppercase'}}>第1快</th>
                <th style={{padding:'8px 8px',textAlign:'center',fontSize:11,fontWeight:700,letterSpacing:'0.1em',color:'var(--rf-fg-3)',textTransform:'uppercase'}}>第2快</th>
                <th style={{padding:'8px 8px',textAlign:'center',fontSize:11,fontWeight:700,letterSpacing:'0.1em',color:'var(--rf-fg-3)',textTransform:'uppercase'}}>第3快</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ milestone, hits }) => (
                <tr key={milestone} style={{borderBottom:'1px solid var(--rf-line)'}}>
                  <td style={{padding:'10px 12px'}}>
                    <span style={{fontSize:20,fontWeight:800,fontFamily:'var(--rf-font-display)',color:'var(--rf-fg)'}}>{milestone}</span>
                    <span style={{fontSize:12,color:'var(--rf-fg-3)',marginLeft:2}}>{unit}</span>
                  </td>
                  <Badge hit={hits[0]} rank={0} />
                  <Badge hit={hits[1]} rank={1} />
                  <Badge hit={hits[2]} rank={2} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{marginTop:12,fontSize:11,color:'var(--rf-fg-3)'}}>
          根据分赛季汇总作线性估算，并非已核实的最快纪录；无法保证具体达成场次或误差范围。
        </p>
      </div>
    </section>
  );
}

function AttendanceHeatmap({ onNavigate }) {
  const d = window.RF_DATA.ATTENDANCE_HEATMAP;
  const [filter, setFilter] = useState(CURRENT_SEASON);

  const years = [...new Set(d.periods.map(p => p.slice(0, 4)))].sort();

  const filteredIdxs = d.periods.reduce((acc, p, i) => {
    if (filter === '全部' || p.startsWith(filter)) acc.push(i);
    return acc;
  }, []);

  function cellColor(apps, total) {
    if (!total || apps === 0) return { bg: '#f0f0f0', border: 'none' };
    const r = apps / total;
    if (r < 0.34) return { bg: '#c8e6c9', border: 'none' };
    if (r < 0.67) return { bg: '#66bb6a', border: 'none' };
    if (r < 1.0)  return { bg: '#2e7d32', border: 'none' };
    return { bg: '#1b5e20', border: '1px solid #ffd700' };
  }

  // 计算列头：每列需要显示年份变化 + 每3列显示月份
  const colHeaders = filteredIdxs.map((idx, pos) => {
    const period = d.periods[idx];
    const year   = period.slice(0, 4);
    const month  = parseInt(period.slice(5));
    const prevPeriod = pos > 0 ? d.periods[filteredIdxs[pos - 1]] : null;
    const showYear   = !prevPeriod || prevPeriod.slice(0, 4) !== year;
    const showMonth  = pos % 3 === 0;
    return { year, month, showYear, showMonth };
  });

  const tabStyle = (active) => ({
    padding: '6px 14px', borderRadius: 4, border: 'none', cursor: 'pointer',
    fontSize: 13, fontWeight: active ? 700 : 400,
    background: active ? '#2e7d32' : '#f0f0f0',
    color: active ? '#fff' : '#333',
    marginRight: 6,
  });

  const legendItems = [
    { bg: '#f0f0f0', border: 'none', label: '未出场' },
    { bg: '#c8e6c9', border: 'none', label: '1–33%' },
    { bg: '#66bb6a', border: 'none', label: '34–66%' },
    { bg: '#2e7d32', border: 'none', label: '67–99%' },
    { bg: '#1b5e20', border: '1px solid #ffd700', label: '全勤' },
  ];

  return (
    <section className="section attendance-section" style={{ paddingTop: 24 }}>
      <div className="container">
        <div className="section__head">
          <div>
            <span className="section__eyebrow">ATTENDANCE · 出勤率</span>
            <h2 className="section__title">球员出勤率热力图</h2>
          </div>
          <button className="section__cta" onClick={() => onNavigate('home')}>← 返回首页</button>
        </div>

        {/* 年份筛选 */}
        <div style={{ marginBottom: 20, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {['全部', ...years].map(y => (
            <button key={y} style={tabStyle(filter === y)} onClick={() => setFilter(y)}>{y}</button>
          ))}
        </div>

        {/* 热力图（固定行头 + 横向滚动主体） */}
        <div className="attendance-chart" style={{ display: 'flex', alignItems: 'flex-start', overflowX: 'auto', paddingBottom: 8, width: '100%' }}>
          {/* 固定左列：球员名 */}
          <div style={{ minWidth: 90, flexShrink: 0, paddingTop: 36, position: 'sticky', left: 0, zIndex: 1, background: 'var(--rf-ink)' }}>
            {d.players.map(p => (
              <div key={p.name} style={{ height: 26, display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{p.name}</span>
                <span style={{ fontSize: 11, color: 'var(--rf-fg-3)' }}>{p.total}</span>
              </div>
            ))}
          </div>

          {/* 月份均分可用宽度；列数多时保留最小宽度并在图内滚动。 */}
          <div className="attendance-months" style={{ flex: 1, minWidth: filteredIdxs.length * 24 }}>
            {/* 列头 */}
            <div style={{ display: 'flex', marginBottom: 4 }}>
              {colHeaders.map((h, pos) => (
                <div key={pos} style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
                  <div style={{ fontSize: 9, color: 'var(--rf-fg-3)', height: 14, lineHeight: '14px' }}>
                    {h.showYear ? h.year.slice(2) : ''}
                  </div>
                  <div style={{ fontSize: 9, color: 'var(--rf-fg-3)', height: 18, lineHeight: '18px' }}>
                    {h.showMonth ? h.month + '月' : ''}
                  </div>
                </div>
              ))}
            </div>

            {/* 球员行 */}
            {d.players.map(p => (
              <div key={p.name} style={{ display: 'flex', height: 26, alignItems: 'center' }}>
                {filteredIdxs.map(idx => {
                  const { bg, border } = cellColor(p.monthly[idx], d.totals[idx]);
                  return (
                    <div
                      key={idx}
                      title={`${p.name} · ${d.periods[idx]} · ${p.monthly[idx]}/${d.totals[idx]}场`}
                      style={{
                        flex: 1, minWidth: 0, height: 20, borderRadius: 3, margin: '0 1px',
                        background: bg, border, boxSizing: 'border-box', flexShrink: 0,
                      }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* 图例 */}
        <div style={{ display: 'flex', gap: 16, marginTop: 16, flexWrap: 'wrap' }}>
          {legendItems.map(item => (
            <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 18, height: 14, borderRadius: 3, background: item.bg, border: item.border }} />
              <span style={{ fontSize: 12, color: '#555' }}>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const LINEUP_FORMATIONS = {
  "4-4-2": { label:"4-4-2", slots:[
    {key:"GK", role:"GK",  label:"门将", x:8,  y:50, color:"#f59e0b"},
    {key:"LB", role:"DEF", label:"左后", x:26, y:15, color:"#60a5fa"},
    {key:"CB1",role:"DEF", label:"中卫", x:26, y:37, color:"#60a5fa"},
    {key:"CB2",role:"DEF", label:"中卫", x:26, y:63, color:"#60a5fa"},
    {key:"RB", role:"DEF", label:"右后", x:26, y:85, color:"#60a5fa"},
    {key:"LM", role:"MID", label:"左中", x:50, y:15, color:"#4ade80"},
    {key:"CM1",role:"MID", label:"中场", x:50, y:37, color:"#4ade80"},
    {key:"CM2",role:"MID", label:"中场", x:50, y:63, color:"#4ade80"},
    {key:"RM", role:"MID", label:"右中", x:50, y:85, color:"#4ade80"},
    {key:"ST1",role:"FWD", label:"前锋", x:76, y:37, color:"#f87171"},
    {key:"ST2",role:"FWD", label:"前锋", x:76, y:63, color:"#f87171"},
  ]},
  "4-3-3": { label:"4-3-3", slots:[
    {key:"GK", role:"GK",  label:"门将", x:8,  y:50, color:"#f59e0b"},
    {key:"LB", role:"DEF", label:"左后", x:26, y:15, color:"#60a5fa"},
    {key:"CB1",role:"DEF", label:"中卫", x:26, y:37, color:"#60a5fa"},
    {key:"CB2",role:"DEF", label:"中卫", x:26, y:63, color:"#60a5fa"},
    {key:"RB", role:"DEF", label:"右后", x:26, y:85, color:"#60a5fa"},
    {key:"CM1",role:"MID", label:"中场", x:50, y:25, color:"#4ade80"},
    {key:"CM2",role:"MID", label:"中场", x:50, y:50, color:"#4ade80"},
    {key:"CM3",role:"MID", label:"中场", x:50, y:75, color:"#4ade80"},
    {key:"LW", role:"FWD", label:"左翼", x:76, y:18, color:"#f87171"},
    {key:"ST", role:"FWD", label:"中锋", x:76, y:50, color:"#f87171"},
    {key:"RW", role:"FWD", label:"右翼", x:76, y:82, color:"#f87171"},
  ]},
  "4-2-3-1": { label:"4-2-3-1", slots:[
    {key:"GK", role:"GK",  label:"门将", x:8,  y:50, color:"#f59e0b"},
    {key:"LB", role:"DEF", label:"左后", x:24, y:15, color:"#60a5fa"},
    {key:"CB1",role:"DEF", label:"中卫", x:24, y:37, color:"#60a5fa"},
    {key:"CB2",role:"DEF", label:"中卫", x:24, y:63, color:"#60a5fa"},
    {key:"RB", role:"DEF", label:"右后", x:24, y:85, color:"#60a5fa"},
    {key:"DM1",role:"MID", label:"后腰", x:42, y:35, color:"#4ade80"},
    {key:"DM2",role:"MID", label:"后腰", x:42, y:65, color:"#4ade80"},
    {key:"LAM",role:"MID", label:"左攻", x:60, y:18, color:"#86efac"},
    {key:"CAM",role:"MID", label:"攻中", x:60, y:50, color:"#86efac"},
    {key:"RAM",role:"MID", label:"右攻", x:60, y:82, color:"#86efac"},
    {key:"ST", role:"FWD", label:"中锋", x:78, y:50, color:"#f87171"},
  ]},
  "3-4-3": { label:"3-4-3", slots:[
    {key:"GK", role:"GK",  label:"门将", x:8,  y:50, color:"#f59e0b"},
    {key:"CB1",role:"DEF", label:"中卫", x:26, y:25, color:"#60a5fa"},
    {key:"CB2",role:"DEF", label:"中卫", x:26, y:50, color:"#60a5fa"},
    {key:"CB3",role:"DEF", label:"中卫", x:26, y:75, color:"#60a5fa"},
    {key:"LM", role:"MID", label:"左中", x:50, y:15, color:"#4ade80"},
    {key:"CM1",role:"MID", label:"中场", x:50, y:38, color:"#4ade80"},
    {key:"CM2",role:"MID", label:"中场", x:50, y:62, color:"#4ade80"},
    {key:"RM", role:"MID", label:"右中", x:50, y:85, color:"#4ade80"},
    {key:"LW", role:"FWD", label:"左翼", x:76, y:20, color:"#f87171"},
    {key:"ST", role:"FWD", label:"中锋", x:76, y:50, color:"#f87171"},
    {key:"RW", role:"FWD", label:"右翼", x:76, y:80, color:"#f87171"},
  ]},
};

const ROLE_POS_MAP = { GK:"门将", DEF:"后卫", MID:"前卫", FWD:"前锋" };

function LineupBuilder({ onNavigate }) {
  const { PLAYERS } = window.RF_DATA;

  // 按 apps 降序，有照片优先
  const allPlayers = useMemo(() =>
    [...PLAYERS].sort((a,b) => (b.photo?1:0)-(a.photo?1:0) || b.apps-a.apps),
  []);

  // 推荐 N 个某位置的球员名字
  function suggest(posLabel, n) {
    return allPlayers.filter(p => p.pos === posLabel).slice(0, n).map(p => p.name);
  }

  function buildDefault(fmKey) {
    const slots = LINEUP_FORMATIONS[fmKey].slots;
    const byRole = {};
    slots.forEach(s => { byRole[s.role] = (byRole[s.role]||0)+1; });
    const pool = {
      GK:  suggest('门将', byRole.GK||1),
      DEF: suggest('后卫', byRole.DEF||4),
      MID: suggest('前卫', byRole.MID||4),
      FWD: suggest('前锋', byRole.FWD||2),
    };
    const used = {};
    const result = {};
    slots.forEach(s => {
      const list = pool[s.role] || [];
      const idx  = used[s.role] || 0;
      result[s.key] = list[idx] || null;
      used[s.role] = idx + 1;
    });
    return result;
  }

  const [formation, setFormation] = useState("4-4-2");
  const [lineup, setLineup] = useState(() => buildDefault("4-4-2"));
  const [picker, setPicker] = useState(null); // null | { slotKey, color, cat }

  function switchFormation(fmKey) {
    // 保留已选球员：按 role 顺序复用
    const oldSlots = LINEUP_FORMATIONS[formation].slots;
    const newSlots = LINEUP_FORMATIONS[fmKey].slots;
    const byRole = {};
    oldSlots.forEach(s => {
      const name = lineup[s.key];
      if (name) (byRole[s.role] = byRole[s.role]||[]).push(name);
    });
    const used = {};
    const result = {};
    newSlots.forEach(s => {
      const pool = byRole[s.role] || [];
      const idx  = used[s.role] || 0;
      result[s.key] = pool[idx] !== undefined ? pool[idx] : (buildDefault(fmKey)[s.key] || null);
      used[s.role] = idx + 1;
    });
    setFormation(fmKey);
    setLineup(result);
  }

  // 查球员完整信息（优先 PLAYERS，有照片）
  function findPlayer(name) {
    return PLAYERS.find(p => p.name === name) || null;
  }

  const usedNames = new Set(Object.values(lineup).filter(Boolean));

  // 弹窗球员列表，按 cat 过滤
  function pickerList(cat) {
    return cat === "全部" ? allPlayers : allPlayers.filter(p => p.pos === cat);
  }

  const tabStyle = active => ({
    padding:'6px 16px', borderRadius:20, border:'none', cursor:'pointer',
    fontSize:13, fontWeight: active?700:400,
    background: active?'var(--rf-win)':'#f0f0f0', color: active?'#fff':'#333', marginRight:6,
  });

  const slots = LINEUP_FORMATIONS[formation].slots;

  // 只使用花名册中已记录的位置与累计数据，避免把自定义排阵写成未经验证的战术结论。
  function selectionReason(slot, player) {
    if (!player) return '尚未选择球员；点击球场上的位置即可补充人选。';
    const apps = player.apps || 0;
    const goals = player.goals || 0;
    const assists = player.assists || 0;
    const registeredPosition = player.pos || '未登记';
    const roleReason = {
      GK: `以${apps}场累计出勤作为门将位置的选择依据。`,
      DEF: `以${apps}场累计出勤为后场位置提供稳定样本。`,
      MID: `累计${apps}场、${goals}球、${assists}次助攻，覆盖出勤与进攻参与数据。`,
      FWD: `累计${goals}球、${assists}次助攻，进攻产出支持本次前场选择。`,
    }[slot.role];
    const assignment = registeredPosition === ROLE_POS_MAP[slot.role]
      ? `资料登记位置：${registeredPosition}。`
      : `本次自定义安排为${slot.label}；资料登记位置：${registeredPosition}。`;
    return `${assignment}${roleReason}`;
  }

  return (
    <section className="section" style={{ paddingTop:24 }}>
      <div className="container">
        <div className="section__head">
          <div>
            <span className="section__eyebrow">LINEUP BUILDER · 阵容编辑</span>
            <h2 className="section__title">首发11人 <em>· Starting XI</em></h2>
          </div>
          <button className="section__cta" onClick={() => onNavigate('home')}>← 返回首页</button>
        </div>

        {/* 阵型 Tab */}
        <div style={{ marginBottom:20, display:'flex', flexWrap:'wrap', rowGap:8 }}>
          {Object.keys(LINEUP_FORMATIONS).map(k => (
            <button key={k} style={tabStyle(formation===k)} onClick={() => switchFormation(k)}>
              {LINEUP_FORMATIONS[k].label}
            </button>
          ))}
        </div>

        {/* 球场 */}
        <div className="pitch-wrap" id="lineup-pitch">
          <div className="pitch">
            <svg className="pitch-svg" viewBox="0 0 460 320" xmlns="http://www.w3.org/2000/svg">
              <rect x="3" y="3" width="454" height="314" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2"/>
              <line x1="230" y1="3" x2="230" y2="317" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5"/>
              <circle cx="230" cy="160" r="50" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5"/>
              <circle cx="230" cy="160" r="3.5" fill="rgba(255,255,255,0.5)"/>
              <rect x="3" y="72" width="82" height="176" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5"/>
              <rect x="3" y="112" width="30" height="96" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5"/>
              <circle cx="63" cy="160" r="3" fill="rgba(255,255,255,0.5)"/>
              <rect x="375" y="72" width="82" height="176" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5"/>
              <rect x="427" y="112" width="30" height="96" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5"/>
              <circle cx="393" cy="160" r="3" fill="rgba(255,255,255,0.5)"/>
            </svg>

            {slots.map(slot => {
              const p = lineup[slot.key] ? findPlayer(lineup[slot.key]) : null;
              return (
                <div key={slot.key} className="pt" style={{ left:`${slot.x}%`, top:`${slot.y}%`, cursor:'pointer' }}
                  onClick={() => setPicker({ slotKey:slot.key, color:slot.color, cat: ROLE_POS_MAP[slot.role] })}>
                  <div className="pt__badge" style={{ '--pt-color': slot.color }}>
                    {p?.photo
                      ? <img src={p.photo} alt={p.name} />
                      : <span style={{ fontSize:p?11:18, fontWeight:700 }}>{p ? p.name[0] : '+'}</span>}
                  </div>
                  <div className="pt__name">{p ? p.name : slot.label}</div>
                  <div className="pt__posl">{slot.label}</div>
                </div>
              );
            })}
          </div>

          {/* 图例 */}
          <div className="pitch-legend">
            {[["#f87171","前锋"],["#4ade80","中场"],["#60a5fa","后卫"],["#f59e0b","门将"]].map(([c,l]) => (
              <div key={l} className="pitch-legend-item"><span style={{background:c}}></span>{l}</div>
            ))}
          </div>
        </div>

        <section className="lineup-reasons" aria-label={`${formation} 阵容入选理由`}>
          <div className="lineup-reasons__head">
            <span>SELECTION NOTES · 入选理由</span>
            <small>依据花名册登记位置与累计数据</small>
          </div>
          <div className="lineup-reasons__grid">
            {slots.map(slot => {
              const player = lineup[slot.key] ? findPlayer(lineup[slot.key]) : null;
              return (
                <article className="lineup-reason" key={slot.key} style={{ '--lineup-color': slot.color }}>
                  <div className="lineup-reason__meta">
                    <span>{slot.label}</span>
                    <b>{player ? player.name : '待选择'}</b>
                  </div>
                  <p>{selectionReason(slot, player)}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* 操作按钮 */}
        <div style={{ marginTop:14, display:'flex', gap:10 }}>
          <button onClick={() => setLineup(buildDefault(formation))}
            style={{ padding:'8px 18px', borderRadius:8, border:'none', background:'#f0f0f0', color:'#333', cursor:'pointer', fontWeight:600 }}>
            ↺ 重置阵容
          </button>
          <button onClick={() => alert('使用浏览器截图（Mac: Cmd+Shift+4，Win: Win+Shift+S）保存分享')}
            style={{ padding:'8px 18px', borderRadius:8, border:'none', background:'var(--rf-win)', color:'#fff', cursor:'pointer', fontWeight:600 }}>
            📸 截图分享
          </button>
        </div>
      </div>

      {/* 换人弹窗 */}
      {picker && (
        <div style={{ position:'fixed', inset:0, background:'var(--rf-overlay)', zIndex:1000,
                      display:'flex', alignItems:'center', justifyContent:'center' }}
          onClick={() => setPicker(null)}>
          <div style={{ background:'#fff', borderRadius:14, width:340, maxHeight:'72vh',
                        display:'flex', flexDirection:'column', overflow:'hidden', boxShadow:'var(--rf-shadow-pop)' }}
            onClick={e => e.stopPropagation()}>

            {/* 弹窗头部 */}
            <div style={{ padding:'14px 18px', borderBottom:'1px solid #eee', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <span style={{ fontWeight:700, fontSize:15 }}>选择球员</span>
              <button onClick={() => setPicker(null)} style={{ border:'none', background:'none', fontSize:18, cursor:'pointer', color:'#888' }}>✕</button>
            </div>

            {/* 位置筛选 */}
            <div style={{ display:'flex', gap:4, padding:'8px 14px', borderBottom:'1px solid #f0f0f0', flexWrap:'wrap' }}>
              {['全部','门将','后卫','前卫','前锋'].map(cat => (
                <button key={cat}
                  onClick={() => setPicker(prev => ({...prev, cat}))}
                  style={{ padding:'4px 10px', borderRadius:12, border:'none', fontSize:12, cursor:'pointer',
                           background: picker.cat===cat?'var(--rf-win)':'#f3f4f6',
                           color: picker.cat===cat?'#fff':'#555', fontWeight: picker.cat===cat?700:400 }}>
                  {cat}
                </button>
              ))}
            </div>

            {/* 球员列表 */}
            <div style={{ overflowY:'auto', flex:1 }}>
              {pickerList(picker.cat).map(p => {
                const isUsed = usedNames.has(p.name) && lineup[picker.slotKey] !== p.name;
                return (
                  <div key={p.name}
                    onClick={() => { setLineup(prev => ({...prev, [picker.slotKey]: p.name})); setPicker(null); }}
                    style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 16px',
                             cursor:'pointer', background: lineup[picker.slotKey]===p.name?'#f0fdf4':'transparent',
                             borderBottom:'1px solid #f8f8f8', opacity: isUsed ? 0.5 : 1 }}>
                    <div style={{ width:36, height:36, borderRadius:'50%', overflow:'hidden', flexShrink:0,
                                  background:'#e5e7eb', border:`2px solid ${p.photo?picker.color:'#ddd'}` }}>
                      {p.photo
                        ? <img src={p.photo} style={{ width:'100%', height:'100%', objectFit:'cover' }} />
                        : <div style={{ width:'100%', height:'100%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, fontWeight:700, color:'#888' }}>{p.name[0]}</div>}
                    </div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:14, fontWeight:600 }}>{p.name}</div>
                      <div style={{ fontSize:11, color:'var(--rf-fg-3)' }}>{p.pos} · {p.apps}场 · {p.goals}球</div>
                    </div>
                    {lineup[picker.slotKey]===p.name && <span style={{ fontSize:11, color:'var(--rf-win)', fontWeight:700 }}>✓ 已选</span>}
                    {isUsed && <span style={{ fontSize:10, color:'var(--rf-fg-3)' }}>已在阵</span>}
                  </div>
                );
              })}
            </div>

            {/* 移除当前槽球员 */}
            {lineup[picker.slotKey] && (
              <div style={{ padding:'10px 14px', borderTop:'1px solid #eee' }}>
                <button onClick={() => { setLineup(prev => ({...prev, [picker.slotKey]: null})); setPicker(null); }}
                  style={{ width:'100%', padding:'8px', background:'#fee2e2', color:'#991b1b',
                           border:'none', borderRadius:8, cursor:'pointer', fontWeight:600, fontSize:13 }}>
                  移除 {lineup[picker.slotKey]}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

// ─────────────────────────────────────────────
// SQUAD ROSTER — 全队名册（位置分类 + 现役/离队）
// ─────────────────────────────────────────────
function SquadRoster({ onNavigate, onPlayerClick }) {
  const { PLAYERS, PLAYER_LOOKUP } = window.RF_DATA;

  const POS_TABS = [
    { key: 'all',  label: '全部' },
    { key: '门将', label: '⛔ 门将' },
    { key: '后卫', label: '🛡️ 后卫' },
    { key: '前卫', label: '⚙️ 前卫' },
    { key: '前锋', label: '⚡ 前锋' },
  ];
  const STATUS_TABS = [
    { key: 'all',    label: '全部' },
    { key: 'active', label: '🟢 现役' },
    { key: 'left',   label: '⬜ 离队' },
  ];

  const [posTab, setPosTab]       = useState('all');
  const [statusTab, setStatusTab] = useState('all');

  const allPlayers = React.useMemo(() => {
    const inPlayers = new Set(PLAYERS.map(p => p.name));
    const extra = Object.values(PLAYER_LOOKUP).filter(p => !inPlayers.has(p.name));
    return [...PLAYERS, ...extra];
  }, []);

  // apps===1 的归为试训，不计入主列表
  const isTrial = p => (p.apps || 0) === 1;

  const filtered = React.useMemo(() => {
    return allPlayers
      .filter(p => {
        if (isTrial(p)) return false;
        if (posTab !== 'all' && p.pos !== posTab) return false;
        const r50 = p.r50 ?? 0;
        if (statusTab === 'active' && r50 < 1) return false;
        if (statusTab === 'left'   && r50 >= 1) return false;
        return true;
      })
      .sort((a, b) => (b.r50 ?? 0) - (a.r50 ?? 0));
  }, [allPlayers, posTab, statusTab]);

  // 试训球员按位置分组（不受状态筛选影响，始终可见折叠入口）
  const POS_ORDER = ['门将', '后卫', '前卫', '前锋'];
  const trialByPos = React.useMemo(() => {
    const g = {};
    POS_ORDER.forEach(pos => {
      const list = allPlayers.filter(p => isTrial(p) && p.pos === pos);
      if (list.length) g[pos] = list;
    });
    return g;
  }, [allPlayers]);

  // 先按现役状态分区，再按累计出勤数从高到低排列。
  const grouped = React.useMemo(() => ({
    active: filtered.filter(p => (p.r50 ?? 0) >= 1).sort((a, b) => (b.apps ?? 0) - (a.apps ?? 0)),
    left: filtered.filter(p => (p.r50 ?? 0) < 1).sort((a, b) => (b.apps ?? 0) - (a.apps ?? 0)),
  }), [filtered]);

  const [trialOpen, setTrialOpen] = useState({});
  const toggleTrial = pos => setTrialOpen(prev => ({ ...prev, [pos]: !prev[pos] }));

  const activeCount = allPlayers.filter(p => !isTrial(p) && (p.r50 ?? 0) >= 1).length;
  const leftCount   = allPlayers.filter(p => !isTrial(p) && (p.r50 ?? 0) < 1).length;
  const trialCount  = allPlayers.filter(p => isTrial(p)).length;

  const btnBase = { padding: '6px 16px', borderRadius: 20, border: '1px solid var(--rf-line)', background: 'none', cursor: 'pointer', fontSize: 13, color: 'var(--rf-fg-2)', transition: 'all 0.15s' };
  const btnActive = { ...btnBase, background: 'var(--rf-red)', color: '#fff', borderColor: 'var(--rf-red)', fontWeight: 600 };

  function PlayerCard({ p }) {
    const r50 = p.r50 ?? 0;
    const isActive = r50 >= 1;
    const seasonStats = (p.seasons || []).find(s => s.year === CURRENT_SEASON);
    return (
      <div
        onClick={() => onPlayerClick && onPlayerClick(p)}
        style={{
          background: 'var(--rf-bg-2)', borderRadius: 12, overflow: 'hidden',
          border: '1px solid var(--rf-line)', cursor: onPlayerClick ? 'pointer' : 'default',
          transition: 'transform 0.15s, box-shadow 0.15s', display: 'flex', flexDirection: 'column',
        }}
        onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.12)'; }}
        onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}
      >
        {/* 照片区 */}
        <div style={{ position: 'relative', background: 'var(--rf-bg-3)', aspectRatio: '1', overflow: 'hidden' }}>
          {p.photo ? (
            <img src={p.photo} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }} />
          ) : (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, color: 'var(--rf-fg-3)' }}>
              {p.pos === '门将' ? '⛔' : p.pos === '后卫' ? '🛡️' : p.pos === '前卫' ? '⚙️' : '⚡'}
            </div>
          )}
          {/* 球衣号 */}
          {p.num != null && p.num !== '' && (
            <span style={{ position: 'absolute', top: 6, left: 8, fontWeight: 800, fontSize: 14, color: 'var(--rf-fg)', background: 'rgba(255,255,255,.94)', padding: '1px 5px', borderRadius: 5 }}>#{p.num}</span>
          )}
          {/* 状态徽章 */}
          <span style={{
            position: 'absolute', top: 6, right: 8, fontSize: 10, fontWeight: 700,
            padding: '2px 7px', borderRadius: 10,
            background: isActive ? 'rgba(18,106,68,.95)' : 'rgba(85,82,78,.94)',
            color: '#fff', letterSpacing: 0.5,
          }}>
            {isActive ? '现役' : '离队'}
          </span>
        </div>
        {/* 信息区 */}
        <div style={{ padding: '10px 12px 12px', flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>{p.name}</div>
          <div style={{ fontSize: 11, color: 'var(--rf-fg-3)', marginBottom: 8 }}>{p.pos || '—'}</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4, textAlign: 'center' }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{p.apps || 0}</div>
              <div style={{ fontSize: 10, color: 'var(--rf-fg-3)' }}>出场</div>
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: p.goals > 0 ? 'var(--rf-gold-text)' : 'inherit' }}>{p.goals || 0}</div>
              <div style={{ fontSize: 10, color: 'var(--rf-fg-3)' }}>进球</div>
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{p.assists || 0}</div>
              <div style={{ fontSize: 10, color: 'var(--rf-fg-3)' }}>助攻</div>
            </div>
          </div>
          {isActive && (
            <div style={{ marginTop: 8, fontSize: 11, color: 'var(--rf-fg-3)', borderTop: '1px solid var(--rf-line)', paddingTop: 6, textAlign: 'center' }}>
              近50场 <strong style={{ color: 'var(--rf-fg)' }}>{r50}</strong> 场 · {CURRENT_SEASON}赛季 <strong style={{ color: 'var(--rf-fg)' }}>{seasonStats ? seasonStats.apps : 0}</strong> 场
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <section className="section" style={{ paddingTop: 24 }}>
      <div className="container">
        <div className="section__head">
          <div>
            <span className="section__eyebrow">SQUAD · 全队名册</span>
            <h2 className="section__title">优秀农民工 <em>· SUPER FARMER</em></h2>
          </div>
          <button className="section__cta" onClick={() => onNavigate('home')}>← 返回首页</button>
        </div>

        {/* 统计概览 */}
        <div style={{ display: 'flex', gap: 16, marginBottom: 20, flexWrap: 'wrap' }}>
          <div style={{ background: 'var(--rf-bg-2)', borderRadius: 10, padding: '10px 20px', border: '1px solid var(--rf-line)', flex: '1 1 220px' }}>
            <div><span style={{ fontSize: 22, fontWeight: 800 }}>{allPlayers.length - trialCount}</span><span style={{ fontSize: 12, color: 'var(--rf-fg-3)', marginLeft: 6 }}>历史球员</span></div>
            <div style={{ fontSize: 11, color: 'var(--rf-fg-3)', marginTop: 4, lineHeight: 1.5 }}>历史花名册中有过出场记录的球员，不含试训</div>
          </div>
          <div style={{ background: 'var(--rf-bg-2)', borderRadius: 10, padding: '10px 20px', border: '1px solid rgba(34,197,94,0.4)', flex: '1 1 220px' }}>
            <div><span style={{ fontSize: 22, fontWeight: 800, color: 'var(--rf-win)' }}>{activeCount}</span><span style={{ fontSize: 12, color: 'var(--rf-fg-3)', marginLeft: 6 }}>现役（近50场有出场）</span></div>
            <div style={{ fontSize: 11, color: 'var(--rf-fg-3)', marginTop: 4, lineHeight: 1.5 }}>最近 50 场比赛中至少有 1 次出场记录</div>
          </div>
          <div style={{ background: 'var(--rf-bg-2)', borderRadius: 10, padding: '10px 20px', border: '1px solid var(--rf-line)', flex: '1 1 220px' }}>
            <div><span style={{ fontSize: 22, fontWeight: 800, color: 'var(--rf-fg-3)' }}>{leftCount}</span><span style={{ fontSize: 12, color: 'var(--rf-fg-3)', marginLeft: 6 }}>离队</span></div>
            <div style={{ fontSize: 11, color: 'var(--rf-fg-3)', marginTop: 4, lineHeight: 1.5 }}>最近 50 场比赛没有出场记录</div>
          </div>
          <div style={{ background: 'var(--rf-bg-2)', borderRadius: 10, padding: '10px 20px', border: '1px solid rgba(251,191,36,0.4)', flex: '1 1 220px' }}>
            <div><span style={{ fontSize: 22, fontWeight: 800, color: 'var(--rf-gold-text)' }}>{trialCount}</span><span style={{ fontSize: 12, color: 'var(--rf-fg-3)', marginLeft: 6 }}>试训</span></div>
            <div style={{ fontSize: 11, color: 'var(--rf-fg-3)', marginTop: 4, lineHeight: 1.5 }}>总出场次数为 1，不计入主列表</div>
          </div>
        </div>

        {/* 位置 Tabs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {POS_TABS.map(t => (
            <button key={t.key} style={posTab === t.key ? btnActive : btnBase} onClick={() => setPosTab(t.key)}>{t.label}</button>
          ))}
        </div>

        {/* 状态 Tabs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
          {STATUS_TABS.map(t => (
            <button key={t.key} style={statusTab === t.key ? { ...btnActive, background: t.key === 'active' ? 'var(--rf-win)' : t.key === 'left' ? 'var(--rf-fg-3)' : 'var(--rf-red)', borderColor: t.key === 'active' ? 'var(--rf-win)' : t.key === 'left' ? 'var(--rf-fg-3)' : 'var(--rf-red)' } : btnBase}
              onClick={() => setStatusTab(t.key)}>{t.label}</button>
          ))}
        </div>

        {/* 球员卡片：现役优先，各区内按累计出勤数降序 */}
        {Object.entries(grouped).map(([pos, players]) => {
          if (!players.length) return null;
          const trials = [];
          const posLabel = pos === 'active' ? '🟢 现役球员' : '⬜ 其他球员';
          return (
            <div key={pos} style={{ marginBottom: 36 }}>
              <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontWeight: 700, fontSize: 15 }}>{posLabel}</span>
                  <span style={{ fontSize: 12, color: 'var(--rf-fg-3)' }}>{players.length} 人 · 按出勤数排序</span>
                  <div style={{ flex: 1, height: 1, background: 'var(--rf-line)' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
                {players.map(p => <PlayerCard key={p.name} p={p} />)}
              </div>
              {/* 试训球员折叠 */}
              {!!trials.length && (
                <div style={{ marginTop: 16 }}>
                  <button
                    onClick={() => toggleTrial(pos)}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: '1px dashed var(--rf-line)', borderRadius: 8, padding: '7px 14px', cursor: 'pointer', color: 'var(--rf-fg-3)', fontSize: 13 }}
                  >
                    <span style={{ fontSize: 11 }}>{trialOpen[pos] ? '▾' : '▸'}</span>
                    试训球员 · {trials.length} 人
                  </button>
                  {!!trialOpen[pos] && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12, marginTop: 12 }}>
                      {trials.map(p => <PlayerCard key={p.name} p={p} />)}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {posTab === 'all' && Object.entries(trialByPos).map(([pos, trials]) => (
          <div key={`trial-${pos}`} style={{ marginBottom: 12 }}>
            <button onClick={() => toggleTrial(pos)} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: '1px dashed var(--rf-line)', borderRadius: 8, padding: '7px 14px', cursor: 'pointer', color: 'var(--rf-fg-3)', fontSize: 13 }}>
              <span style={{ fontSize: 11 }}>{trialOpen[pos] ? '▾' : '▸'}</span>
              试训球员 · {pos} · {trials.length} 人
            </button>
            {!!trialOpen[pos] && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12, marginTop: 12 }}>
              {trials.map(p => <PlayerCard key={p.name} p={p} />)}
            </div>}
          </div>
        ))}

        {/* 单位置视图下的试训折叠（posTab !== 'all' 时 grouped 只有一个 key） */}
        {posTab !== 'all' && statusTab !== 'left' && !!trialByPos[posTab] && !grouped[posTab] && (
          <div style={{ marginBottom: 36 }}>
            <button
              onClick={() => toggleTrial(posTab)}
              style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: '1px dashed var(--rf-line)', borderRadius: 8, padding: '7px 14px', cursor: 'pointer', color: 'var(--rf-fg-3)', fontSize: 13 }}
            >
              <span style={{ fontSize: 11 }}>{trialOpen[posTab] ? '▾' : '▸'}</span>
              试训球员 · {trialByPos[posTab].length} 人
            </button>
            {!!trialOpen[posTab] && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12, marginTop: 12 }}>
                {trialByPos[posTab].map(p => <PlayerCard key={p.name} p={p} />)}
              </div>
            )}
          </div>
        )}

        {filtered.length === 0 && !Object.values(trialByPos).flat().length && (
          <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--rf-fg-3)' }}>
            暂无符合条件的球员
          </div>
        )}

        <p style={{ fontSize: 12, color: 'var(--rf-fg-3)', marginTop: 8 }}>
          共 {filtered.length} 名球员 · 现役判定：最近50场比赛有≥1次出场记录 · 点击球员查看详情
        </p>
      </div>
    </section>
  );
}

Object.assign(window, {
  PlayerAvatar, TopNav, Hero, StatStrip, FeaturedMatch, Rankings, CurrentSeasonRankings, RankingsBySeason, Fixtures, AllFixtures, AllTimeRankings, BestXI, MonthlyRankings, PlayersCarousel, PlayerModal, Milestones, ClubRecords, ClubRecordRanking, Footer,
  PlayerGrowthChart, GoldenPairs, SearchOverlay, SeasonSummary,
  MatchDetailModal, PlayerCompare, LineupAnalytics, PlayerDNA,
  RankingRace, BarRaceChart, AssistNetwork, ExternalMatchStats, FullRoster, MilestoneRecords,
  AttendanceHeatmap, LineupBuilder, SquadRoster,
});
