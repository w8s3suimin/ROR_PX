// ROS 助手的遠端設定欄位定義（需與 PC 端 RemoteControl.ahk 的 KEYS / ACTIONS 一致）
export const CAT_ORDER = ['deity', 'food', 'blessing', 'elixir', 'potion']
export const CAT_LABELS = { deity: '神格', food: '料理', blessing: '祝福', elixir: '靈藥', potion: '藥水' }
const REROLL_TYPES = CAT_ORDER.map(k => CAT_LABELS[k])

const num = (label, min, max, step = 1) => ({ label, type: 'number', min, max, step })
const bool = label => ({ label, type: 'bool' })

export const FIELDS = {
  autoLoop: bool('自動循環'),
  targetChapter: { label: '章節', type: 'select' },
  targetLap: { label: '難度', type: 'select' },
  targetStage: { label: '關卡', type: 'select' },

  autoPickAfterPhase3: bool('超過階段 3 自動選卡'),
  phase1Sec: num('階段 1：至第幾秒', 0, 3600),
  phase1Interval: num('階段 1：每幾秒開一次', 0.5, 600, 0.5),
  phase2Sec: num('階段 2：至第幾秒', 0, 3600),
  phase2Interval: num('階段 2：每幾秒開一次', 0.5, 600, 0.5),
  phase3Sec: num('階段 3：至第幾秒', 0, 3600),
  phase3Interval: num('階段 3：每幾秒開一次', 0.5, 600, 0.5),

  earlyPatrol: bool('前期巡邏'),
  earlyPatrolDuration: num('巡邏時長（秒）', 0, 600),
  safeMonsterDist: num('怪物安全距離（px）', 0, 2000),
  earlyPatrolMaxDist: num('最大巡邏半徑（px）', 0, 10000),
  speed2xAtSec: num('開啟時機（秒，0 = 進場直接開）', -1, 3600),
  safeZone: bool('尋找安全區'),
  safeZoneRatio: num('障礙面積至少（%）', 10, 95),
  safeZoneRadius: num('評估範圍（px）', 300, 3000, 100),
  safeZoneMaxDist: num('最遠移動距離（px）', 300, 10000, 100),
  autoMagnet: bool('自動拾取'),
  magnetInterval: num('拾取間隔（秒）', 10, 3600),
  magnetMaxDist: num('最大距離（px）', 0, 100000, 100),
  nearbyMagnetMinDrops: num('近處掉落門檻', 0, 10000),

  fatigueEnabled: bool('疲勞模擬'),
  humanSpeedScale: num('操作速度倍率（0.5 慢～3.5 快）', 0.5, 3.5, 0.1),
  walkInputMode: { label: '移動方式', type: 'select' },
  usageLimitHours: num('24 小時上限（時）', 0, 24, 0.5),
  giftDrawEnabled: bool('抽換禮物自動抽'),
  cdpPort: num('瀏覽器連接埠', 1024, 65535),

  discordNotifyEnter: bool('進入關卡通知'),
  discordNotifySettlement: bool('結算與掉落通知'),
  discordWebhookUrl: { label: 'Webhook 網址', type: 'secret', placeholder: 'https://discord.com/api/webhooks/…' },
  threadIdActivity: { label: '動態討論串', type: 'secret', placeholder: '討論串 ID 或網址' },
  threadIdLoot: { label: '掉落結算討論串', type: 'secret', placeholder: '討論串 ID 或網址' },
  threadIdAlert: { label: '警報討論串', type: 'secret', placeholder: '討論串 ID 或網址' },
  alertGamePaused: bool('停滯警報'),
  alertPauseSeconds: num('停滯秒數門檻', 5, 3600),
  alertConsecutiveDeaths: num('連續陣亡警報次數（0 = 不警報）', 0, 100),

  vaultEnabled: bool('貴重裝備存倉庫'),
  vaultTrigger: { label: '觸發時機', type: 'select', options: ['TOAST', 'CHECK', 'ALWAYS'], optionLabels: { TOAST: '看到轉化通知才存', CHECK: '回大廳看背包，有才存', ALWAYS: '每次回大廳都去存' } },
  vaultQualities: { label: '要存的品質', type: 'checks' },
  vaultTags: { label: '要存的標籤（全不選 = 只看品質）', type: 'checks' },
  vaultItems: { label: '自訂存倉清單', type: 'vitems' },
  sellEnabled: bool('清包包'),
  sellQualities: { label: '要販賣的品質', type: 'checks' },

  skillMustHaveList: { label: '必備技能', type: 'must' },
  skillLearnNewList: { label: '想學的新技能', type: 'list' },
  skillLearnThenBanish: { label: '學過就放逐', type: 'list' },
  skillBanishOnly: { label: '見到就放逐', type: 'list' },
  skillPriorityTiers: { label: '優先級', type: 'tiers' },
  skillAllowRerollAll: bool('沒有核心技能時允許重抽整組'),
  chestDeityReplaceMode: { label: '替換神格策略', type: 'select', options: ['NONE', 'PRIORITY'], optionLabels: { NONE: '不替換神格', PRIORITY: '替換為更高優先的神格' } },
  chestCategoryItems: { label: '物品清單', type: 'chest' },
  chestRerollTypes: { label: '允許單張重抽的類型', type: 'checks' },
  chestAllowRerollAll: bool('沒有目標時允許重抽整組')
}

// checks 類型的選項：[值, 顯示文字]
export const checkOptions = (key, meta) => {
  if (key === 'vaultTags') return meta.vaultTags || []
  if (key === 'chestRerollTypes') return REROLL_TYPES.map(t => [t, t])
  return (meta.qualityNames || []).map((n, i) => [i, n])
}

// 把 PC 回報值 / 草稿整理成固定格式，方便比較與編輯（每次都回傳新物件）
const pair = p => ({ skill: String(p.skill), attr: String(p.attr) })
export const normalize = (key, v) => {
  switch (FIELDS[key].type) {
    case 'bool': return v === true || v === 1 || v === '1'
    case 'number': return v === '' || v == null ? '' : Number(v)
    case 'secret': return null // 內容不回傳；null = 不修改
    case 'checks': {
      const list = [...(v || [])]
      return key === 'chestRerollTypes'
        ? list.sort((a, b) => REROLL_TYPES.indexOf(a) - REROLL_TYPES.indexOf(b))
        : key === 'vaultTags' ? list.sort() : list.map(Number).sort((a, b) => a - b)
    }
    case 'list': return (v || []).map(String)
    case 'vitems': return (v || []).map(x => ({ id: Number(x.id) || 0, name: String(x.name ?? ''), q: String(x.q ?? x.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 30) }))
    case 'must': return (v || []).map(pair)
    case 'tiers': return [1, 2, 3, 4, 5, 6, 7]
      .map(p => ({ priority: p, items: (v || []).filter(t => Number(t.priority) === p).flatMap(t => t.items || []).map(pair) }))
      .filter(t => t.items.length)
    case 'chest': return Object.fromEntries(CAT_ORDER.map(cat => [cat, (v?.[cat] || []).map(i => ({
      name: String(i.name), focus: !!Number(i.focus), limit: String(i.limit ?? '')
    }))]))
    default: return v == null ? '' : String(v)
  }
}

// ---------- 開卡階段拉桿 ----------
export const PHASE_MAX_SEC = 840      // 拉桿範圍最大 14:00
const PHASE_DEFAULT_SEC = 300         // 預設範圍 5:00
const PHASE_RANGE_KEY = 'ros_phase_range' // 只存在這台裝置的瀏覽器，不送到 PC
const PHASE_STEP = 5
const PHASE_MAGNET = 10               // 距整數分鐘這麼近就吸過去

const clampSec = v => Math.min(PHASE_MAX_SEC, Math.max(0, Number(v) || 0))
export const snapSec = (raw) => {
  const v = clampSec(raw)
  const minute = Math.round(v / 60) * 60
  return Math.abs(v - minute) <= PHASE_MAGNET ? minute : Math.round(v / PHASE_STEP) * PHASE_STEP
}
export const loadPhaseRange = () => {
  try {
    const v = Number(localStorage.getItem(PHASE_RANGE_KEY))
    if (v >= 60 && v <= PHASE_MAX_SEC && v % 60 === 0) return v
  } catch { /* 無法讀取時用預設值 */ }
  return PHASE_DEFAULT_SEC
}
export const savePhaseRange = (v) => {
  try { localStorage.setItem(PHASE_RANGE_KEY, String(v)) } catch { /* 存不了就只在這次有效 */ }
}
// 目前的值一定要放得進拉桿，所需的最小範圍（整數分鐘）
export const neededRange = values => Math.min(PHASE_MAX_SEC, Math.max(60, ...values.map(v => Math.ceil((Number(v) || 0) / 60) * 60)))

// 把第 i 個點移到 v：不能越過前後的點
export const limitPhase = (values, i, v) => {
  const low = i > 0 ? clampSec(values[i - 1]) : 0
  const high = i < values.length - 1 ? clampSec(values[i + 1]) : PHASE_MAX_SEC
  return Math.max(low, Math.min(v, Math.max(low, high)))
}
// 按下時離指標最近的點；重疊時回傳多個，等拖曳方向決定
export const nearestPhases = (values, v) => {
  const dist = values.map(x => Math.abs(clampSec(x) - v))
  const min = Math.min(...dist)
  return dist.map((d, i) => [d, i]).filter(([d]) => d === min).map(([, i]) => i)
}
export const formatSec = (v) => {
  const n = Math.round(Number(v) || 0)
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`
}
// 點下方的時間標籤：太靠近就往下排一列。percents 需由小到大
export const labelRows = (percents, width = 13) => {
  const last = []
  return percents.map((p) => {
    const x = p * (1 - width / 100)
    let row = 0
    while (last[row] !== undefined && x - last[row] < width) row++
    last[row] = x
    return row
  })
}
