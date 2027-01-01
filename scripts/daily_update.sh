#!/bin/bash
# Royal Farmers FC — 每日数据更新流水线
# 网站更新与 Hermes 飞书日报独立调度
# 全流程：Numbers → CSV → data.jsx → git push → Vercel
#
# 手动运行：bash scripts/daily_update.sh

set -eo pipefail

export PYTHON="${PYTHON:-/opt/homebrew/bin/python3.11}"
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MINIPROGRAM_SYNC="/Users/macstudio/Documents/CLAUDE CODE/projects/project-033-royal-farmers-miniprogram/scripts/sync_data.py"
LOG="/Users/macstudio/Library/Logs/royal-farmers-daily.log"
WEBSITE_ONLY=0
LOCAL_ONLY=0
usage() {
    echo "用法：bash \"${BASH_SOURCE[0]}\" [--website-only|--local-only]"
    echo "  --website-only  同步并发布网站，不发送日报、不同步小程序"
    echo "  --local-only    仅更新本地数据并构建验证，不发布"
    echo "  无参数          发布网站并同步小程序，日报由 Hermes 独立发送"
}
for arg in "$@"; do
    case "$arg" in
        --website-only) WEBSITE_ONLY=1 ;;
        --local-only) LOCAL_ONLY=1; WEBSITE_ONLY=1 ;;
        --help|-h) usage; exit 0 ;;
        *) usage; exit 2 ;;
    esac
done
TODAY=$(date '+%Y-%m-%d %H:%M:%S')

log() { echo "$1" | tee -a "$LOG"; }

sync_miniprogram_after_publish() {
    local expectedVersion remoteIndex attempt
    expectedVersion=$(sed -nE 's/.*data\.min\.js\?v=([0-9]+).*/\1/p' "$REPO/index.html" | head -1)
    if [ -z "$expectedVersion" ]; then
        log "   ⚠️ 无法读取网站数据版本，跳过小程序同步"
        return 1
    fi

    log "   等待网站 data.min.js?v=${expectedVersion} 发布…"
    for attempt in $(seq 1 12); do
        remoteIndex=$(curl -fsSL --connect-timeout 10 --max-time 20 "https://www.royalfarmers.club/index.html?sync=${expectedVersion}" 2>/dev/null || true)
        if printf '%s' "$remoteIndex" | grep -Fq "data.min.js?v=${expectedVersion}"; then
            log "   网站已发布，开始同步微信小程序云数据"
            if RF_WEBSITE_DATA="$REPO/data.jsx" "$PYTHON" "$MINIPROGRAM_SYNC" >>"$LOG" 2>&1; then
                log "   ✅ 微信小程序云数据已同步至网站版本 ${expectedVersion}"
                return 0
            fi
            log "   ⚠️ 微信小程序云数据上传失败"
            return 1
        fi
        [ "$attempt" -lt 12 ] && sleep 10
    done
    log "   ⚠️ 网站发布等待超时，未同步微信小程序，避免发布旧版本数据"
    return 1
}

log "======================================"
log "$TODAY  ▶ 开始每日更新"
log "======================================"

cd "$REPO"
LOCK_DIR="$REPO/.sync-lock"
if ! mkdir "$LOCK_DIR" 2>/dev/null; then
    log "❌ 已有同步任务或遗留锁：$LOCK_DIR；请检查 pid 文件，不要并行执行"
    exit 1
fi
echo $$ > "$LOCK_DIR/pid"
DEPLOY_DIR=""
DEPLOY_ROOT=""
PHASE="数据更新与构建"
cleanup_sync() {
    local result=$?
    if [ -n "$DEPLOY_DIR" ]; then
        git -C "$REPO" worktree remove --force "$DEPLOY_DIR" >/dev/null 2>&1 || true
    fi
    if [ -n "$DEPLOY_ROOT" ]; then rmdir "$DEPLOY_ROOT" 2>/dev/null || true; fi
    rm -f "$LOCK_DIR/pid"
    rmdir "$LOCK_DIR" 2>/dev/null || true
    if [ "$result" -ne 0 ]; then log "❌ ${PHASE}失败（退出码 ${result}），详见 $LOG"; fi
}
trap cleanup_sync EXIT

run_step() {
    local label="$1"
    local script="$2"
    log ""
    log "── $label ──"
    $PYTHON "$REPO/scripts/$script" 2>&1 | tee -a "$LOG"
}

# ── Step 0: Numbers → CSV（直读 iCloud，无需打开 Numbers App）──
log ""
log "── Step 0: Numbers → CSV ──"
$PYTHON "$REPO/scripts/export_numbers_csv.py" 2>&1 | tee -a "$LOG"

# ── Step 1: 赛季榜单 + 评分榜 ──
run_step "Step 1: 赛季榜单 + 评分榜" "update_season_stats.py"

# ── Step 1b: 逐场出勤明细（Ranking Race 曲线）──
run_step "Step 1b: 逐场出勤明细" "update_roster_log.py"

# ── Step 2: 赛程 FIXTURES ──
run_step "Step 2: 赛程 FIXTURES"      "update_fixtures.py"

# ── Step 3: 里程碑 MILESTONES ──
run_step "Step 3: 里程碑 MILESTONES"  "check_milestones.py"

# ── Step 4: 月度榜单 MONTHLY ──
run_step "Step 4: 月度榜单 MONTHLY"   "update_monthly.py"

# ── Step 5: 连续纪录 + 全勤元老 ──
run_step "Step 5: 连续纪录 + 全勤元老" "update_streaks.py"

# ── Step 6: PLAYERS 数组 ──
run_step "Step 6: PLAYERS 数组"        "update_players.py"

# ── Step 6b: 黄金搭档 GOLDEN_PAIRS ──
run_step "Step 6b: 黄金搭档 GOLDEN_PAIRS" "compute_golden_pairs.py"

# ── Step 6d: 联合阵容胜率 LINEUP_STATS ──
run_step "Step 6d: 联合阵容胜率" "compute_lineup_stats.py"

# ── Step 6e: 球员化学反应 PLAYER_CHEMISTRY ──
run_step "Step 6e: 球员化学反应" "compute_player_chemistry.py"

# ── Step 6f: 外部友谊赛（两队）战绩 EXTERNAL_MATCH_STATS ──
run_step "Step 6f: 赛季与对外两队赛战绩" "compute_external_stats.py"

# ── Step 6g: 球员图片绑定（扫描 assets/players/ 自动补充 photo 字段）──
run_step "Step 6g: 球员图片绑定" "sync_player_photos.py"

# ── Step 6h: 出勤率热力图 ATTENDANCE_HEATMAP ──
run_step "Step 6h: 出勤率热力图" "compute_attendance_heatmap.py"
run_step "加盟后出勤率" "compute_join_attendance.py"

# 日报由 Hermes 独立读取线上发布清单，手动或定时构建均不触发推送。
log ""
log "── Step 7: 前端预编译与验证 ──"
bash "$REPO/scripts/build.sh" 2>&1 | tee -a "$LOG"

if [ "$LOCAL_ONLY" = "1" ]; then
    log "✅ 本地同步、重算和测试完成；未发布网站"
    exit 0
fi

# ── Git 提交 & 部署 ──
log ""
log "── Git 提交 & 部署 ──"
# 本仓库同时用于日常开发，main 可能长期分叉并带有未提交文件。直接在这里
# commit/rebase 会反复冲突。发布时从最新 origin/main 创建一次性干净 worktree，
# 只覆盖生成物；重试时再次基于最新远端重建提交，避免历史分叉累积。
# 拉取和推送都使用现有 Git 代理及证书验证。限制失联等待，重试时兼容旧协议。
git_network() {
    local protocol=2
    if [ "$attempt" -gt 1 ]; then protocol=0; fi
    GIT_TERMINAL_PROMPT=0 git -c "protocol.version=$protocol" -c http.version=HTTP/1.1 \
        -c http.lowSpeedLimit=1 -c http.lowSpeedTime=30 "$@" 2>&1 | tee -a "$LOG"
}

PHASE="创建临时发布目录"
DEPLOY_ROOT=$(mktemp -d "${TMPDIR:-/tmp}/royal-farmers-deploy.XXXXXX")
DEPLOY_DIR="$DEPLOY_ROOT/site"
PUSH_OK=0
for attempt in 1 2 3; do
    if [ "$attempt" -gt 1 ]; then sleep $((attempt * 3)); fi
    PHASE="拉取远端 main"
    log "   git fetch（第 $attempt 次）"
    if ! git_network fetch origin main; then
        log "   ⚠️ 拉取失败，未使用旧版本创建提交"
        continue
    fi
    # FETCH_HEAD 对应刚刚获取的 main，开发目录及本地分支保持原状。
    BASE=$(git rev-parse FETCH_HEAD)
    PHASE="创建干净发布工作树"
    if [ ! -e "$DEPLOY_DIR/.git" ]; then
        git worktree add --detach "$DEPLOY_DIR" "$BASE" 2>&1 | tee -a "$LOG"
    else
        git -C "$DEPLOY_DIR" reset --hard "$BASE" 2>&1 | tee -a "$LOG"
    fi

    PHASE="复制及核验发布文件"
    "$PYTHON" "$REPO/scripts/release_manifest.py" --copy "$DEPLOY_DIR"
    rsync -a --exclude 'report/' "$REPO/assets/" "$DEPLOY_DIR/assets/"
    git -C "$DEPLOY_DIR" add --all
    if git -C "$DEPLOY_DIR" diff --cached --quiet; then
        log "   远端已包含最新数据，无需重复提交"
        PUSH_OK=1
        break
    fi

    PHASE="创建发布提交"
    git -C "$DEPLOY_DIR" commit -m "球队网站同步 $(date '+%Y-%m-%d')" 2>&1 | tee -a "$LOG"
    PHASE="推送远端 main"
    log "   git push（第 $attempt 次）"
    if git_network -C "$DEPLOY_DIR" push origin HEAD:main; then
        PUSH_OK=1
        break
    fi
done

if [ "$PUSH_OK" != 1 ]; then
    log "   ❌ ${PHASE}未成功，已尝试 3 次，未确认网站发布"
    exit 1
fi
log "✅ 远端 main 提交 $(git -C "$DEPLOY_DIR" rev-parse --short HEAD)，正在核验网站"
PHASE="线上发布验证"
for attempt in $(seq 1 12); do
    if "$PYTHON" "$REPO/scripts/release_manifest.py" --verify-url https://www.royalfarmers.club >>"$LOG" 2>&1; then
        log "✅ 网站版本、里程碑规则、战报归档与数据文件已核验一致"
        if [ "$WEBSITE_ONLY" != "1" ]; then
            PHASE="网站已发布，小程序同步"
            sync_miniprogram_after_publish
        fi
        exit 0
    fi
    if [ "$attempt" -lt 12 ]; then sleep 10; fi
done
log "❌ Git 提交已推送，线上版本尚未通过验证，停止后续同步"
exit 1
