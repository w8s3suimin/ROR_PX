<template>
  <div class="animate-fade-in max-w-3xl mx-auto pb-24">
    <!-- Header -->
    <div class="mb-5 flex items-baseline gap-3 overflow-hidden">
      <h1 class="text-2xl md:text-3xl font-bold text-white tracking-tight shrink-0">ROS助手</h1>
      <p class="text-xs text-ror-muted truncate">PC 端參數與狀態</p>
    </div>

    <div v-if="!allowed" class="bg-ror-card border border-ror-border rounded-xl p-6 text-center text-ror-muted">
      此頁面不開放使用。
    </div>

    <div v-else-if="loading" class="text-ror-muted text-sm">載入中...</div>

    <div v-else-if="!device" class="bg-ror-card border border-ror-border rounded-xl p-6 text-center text-ror-muted">
      尚未有裝置連線。
    </div>

    <template v-else>
      <!-- 狀態卡 -->
      <section class="bg-ror-card border border-ror-border rounded-xl p-4 mb-4 shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
        <div class="flex items-center justify-between border-b border-ror-border/50 pb-3 mb-3">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" :class="online ? 'bg-green-500 shadow-[0_0_8px_#22c55e]' : 'bg-gray-600'"></span>
            <span class="font-bold text-white truncate">{{ device.name }}</span>
            <span class="text-xs text-ror-muted shrink-0">{{ online ? '在線' : '離線' }} · {{ lastSeenText }}</span>
          </div>
          <span class="text-xs font-bold px-2.5 py-1 rounded-full shrink-0" :class="runBadge.cls">{{ runBadge.text }}</span>
        </div>

        <div class="text-sm text-white mb-1 break-words">{{ st.mode || '—' }}</div>
        <div class="text-xs text-ror-muted mb-3 break-words">目標：{{ st.target || '—' }}</div>

        <div class="space-y-3">
          <div>
            <div class="flex justify-between text-xs mb-1">
              <span class="text-ror-muted">疲勞度</span>
              <span class="text-white font-medium">{{ st.fatigue ?? 0 }}%</span>
            </div>
            <div class="h-2 bg-black/50 rounded-full overflow-hidden">
              <div class="h-full rounded-full transition-all duration-500" :class="fatigueColor" :style="{ width: Math.min(100, st.fatigue || 0) + '%' }"></div>
            </div>
          </div>
          <div>
            <div class="flex justify-between text-xs mb-1">
              <span class="text-ror-muted">24 小時使用</span>
              <span class="text-white font-medium">{{ usageText }}</span>
            </div>
            <!-- 使用條 = 未來 24 小時：亮藍 = 現在起可連續使用，深藍 = 之後才釋出，灰 = 不增加，白線 = 上限 -->
            <div v-if="usageBar" class="relative h-4 text-[10px] text-ror-muted">
              <span class="absolute -translate-x-1/2 whitespace-nowrap" :style="{ left: Math.min(usageBar.limitPct, 94) + '%' }">上限 {{ usageLimit }}</span>
            </div>
            <div class="relative h-3 rounded-full overflow-hidden" :class="usageLimit > 0 ? 'bg-[#4b5563]' : 'bg-[#58a6e0]'">
              <template v-if="usageBar">
                <div class="absolute inset-y-0 left-0 bg-[#58a6e0]" :style="{ width: usageBar.usablePct + '%' }"></div>
                <div v-for="(b, i) in usageBar.blocks" :key="i" class="absolute inset-y-0 bg-[#2f6690]" :style="{ left: b.left + '%', width: b.width + '%' }"></div>
                <div class="absolute inset-y-0 w-0.5 bg-white" :style="{ left: `min(${usageBar.limitPct}%, calc(100% - 2px))` }"></div>
              </template>
            </div>
            <div v-if="usageBar?.ticks.length" class="relative h-4 text-[10px] text-ror-muted mt-0.5">
              <span v-for="t in usageBar.ticks" :key="t.left" class="absolute" :style="{ left: t.left + '%' }">{{ t.text }}</span>
            </div>
            <div class="flex flex-wrap justify-between gap-x-3 text-[11px] mt-1">
              <span class="text-[#58a6e0]">● 可使用 {{ leftText }}</span>
              <span v-if="usageLimit > 0" class="text-gray-300">上限重置時間：{{ resetText }}</span>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-2 mt-4 text-center">
          <div class="bg-black/30 rounded-lg py-2">
            <div class="text-[11px] text-ror-muted">安全檢查</div>
            <div class="text-sm font-bold" :class="versionInfo.cls">{{ versionInfo.text }}</div>
          </div>
          <div class="bg-black/30 rounded-lg py-2">
            <div class="text-[11px] text-ror-muted">瀏覽器</div>
            <div class="text-sm font-bold" :class="st.cdp ? 'text-green-400' : 'text-red-400'">{{ st.cdp ? '已連線' : '未連線' }}</div>
          </div>
          <div class="bg-black/30 rounded-lg py-2">
            <div class="text-[11px] text-ror-muted">連續陣亡</div>
            <div class="text-sm font-bold" :class="(st.deaths || 0) > 0 ? 'text-orange-400' : 'text-white'">{{ st.deaths ?? 0 }}</div>
          </div>
        </div>
        <p v-if="st.version && !['GREEN', 'YELLOW'].includes(st.version)" class="text-xs text-red-300 mt-3 break-words">
          {{ st.versionSummary }}
        </p>
      </section>

      <!-- 控制按鈕（一列）＋ 設定齒輪 -->
      <section class="flex gap-2 mb-4">
        <button @click="sendCmd('resume')" :disabled="!!busyCmd"
          class="flex-1 py-2.5 rounded-xl text-sm font-bold text-black bg-green-500 hover:bg-green-400 active:scale-[0.98] transition disabled:opacity-40 whitespace-nowrap">
          ▶ 繼續
        </button>
        <button @click="sendCmd('pause')" :disabled="!!busyCmd"
          class="flex-1 py-2.5 rounded-xl text-sm font-bold text-black bg-ror-accent hover:bg-ror-accent-hover active:scale-[0.98] transition disabled:opacity-40 whitespace-nowrap">
          ⏸ 暫停
        </button>
        <button @click="sendCmd('reset_fatigue')" :disabled="!!busyCmd"
          class="flex-1 py-2.5 rounded-xl text-xs font-medium text-white bg-white/5 border border-ror-border hover:bg-white/10 transition disabled:opacity-40 whitespace-nowrap">
          重置疲勞
        </button>
        <button @click="confirmResetUsage" :disabled="!!busyCmd"
          class="flex-1 py-2.5 rounded-xl text-xs font-medium text-white bg-white/5 border border-ror-border hover:bg-white/10 transition disabled:opacity-40 whitespace-nowrap">
          重置時數
        </button>
        <button @click="showSettings = true" aria-label="設定"
          class="relative w-11 shrink-0 rounded-xl text-white bg-white/5 border border-ror-border hover:bg-white/10 transition flex items-center justify-center">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
          <span v-if="dirtyKeys.length || pendingCount" class="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-ror-accent"></span>
        </button>
      </section>
      <p v-if="!online" class="text-xs text-orange-300 -mt-2 mb-4">裝置目前離線，指令超過 10 分鐘未被取走會自動作廢。</p>

      <!-- 日誌／指令紀錄 -->
      <section class="bg-ror-card border border-ror-border rounded-xl p-4">
        <div class="flex gap-1 mb-3 bg-black/30 rounded-lg p-1">
          <button v-for="t in [['logs', '最近日誌'], ['cmds', '指令紀錄']]" :key="t[0]" @click="tab = t[0]"
            class="flex-1 py-1.5 rounded-md text-xs font-bold transition"
            :class="tab === t[0] ? 'bg-ror-accent text-black' : 'text-ror-muted hover:text-white'">{{ t[1] }}</button>
        </div>
        <template v-if="tab === 'logs'">
          <pre v-if="st.logs?.length" class="text-[11px] leading-relaxed text-gray-300 whitespace-pre-wrap break-words font-mono">{{ [...st.logs].reverse().join('\n') }}</pre>
          <p v-else class="text-xs text-ror-muted">尚無日誌。</p>
        </template>
        <template v-else>
          <ul v-if="commands.length" class="space-y-1.5">
            <li v-for="c in commands" :key="c.id" class="flex items-start gap-2 text-xs">
              <span class="shrink-0 px-1.5 py-0.5 rounded font-bold" :class="cmdStatusCls(c.status)">{{ cmdStatusText(c.status) }}</span>
              <span class="text-white shrink-0">{{ CMD_LABELS[c.cmd] || c.cmd }}</span>
              <span class="text-ror-muted break-words min-w-0 flex-1">{{ c.result || '' }}</span>
              <span class="text-ror-muted shrink-0">{{ timeText(c.created_at) }}</span>
            </li>
          </ul>
          <p v-else class="text-xs text-ror-muted">尚無指令。</p>
        </template>
      </section>

      <!-- 設定彈窗 -->
      <div v-if="showSettings" class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70" @click.self="showSettings = false">
        <div class="bg-ror-card border border-ror-border rounded-t-2xl sm:rounded-2xl w-full sm:max-w-lg max-h-[88vh] flex flex-col shadow-2xl">
          <div class="flex items-center justify-between gap-2 px-4 py-3 border-b border-ror-border/60 shrink-0">
            <div class="min-w-0">
              <h2 class="text-sm font-bold text-white">參數設定</h2>
              <p class="text-[11px] truncate" :class="pendingCount ? 'text-ror-accent' : 'text-ror-muted'">
                {{ pendingCount ? `${pendingCount} 項等待 PC 套用中…` : dirtyKeys.length ? `已修改 ${dirtyKeys.length} 項，按套用送出` : '修改後按套用送出' }}
              </p>
            </div>
            <button @click="showSettings = false" aria-label="關閉" class="text-ror-muted hover:text-white text-xl leading-none px-2">✕</button>
          </div>

          <div class="overflow-y-auto px-4 py-3 flex-1">
            <div v-for="group in GROUPS" :key="group.title" class="mb-4 last:mb-0">
              <h3 class="text-xs font-bold text-ror-muted uppercase tracking-wider mb-2">{{ group.title }}</h3>
              <div class="space-y-2">
                <div v-for="key in group.keys" :key="key" v-show="settings[key]"
                  class="flex items-center justify-between gap-3 bg-black/30 rounded-lg px-3 py-2.5"
                  :class="isDirty(key) ? 'ring-1 ring-ror-accent/60' : ''">
                  <div class="min-w-0">
                    <div class="text-sm text-white">{{ FIELDS[key].label }}</div>
                    <div v-if="settings[key]?.desired_at" class="text-[11px] text-ror-accent">等待 PC 套用：{{ showValue(key, settings[key].desired) }}</div>
                    <div v-else-if="settings[key]?.error" class="text-[11px] text-red-400 break-words">上次被拒絕：{{ settings[key].error }}</div>
                  </div>

                  <button v-if="FIELDS[key].type === 'bool'" @click="draft[key] = !draft[key]"
                    class="relative w-12 h-7 rounded-full transition shrink-0"
                    :class="draft[key] ? 'bg-green-500' : 'bg-gray-600'">
                    <span class="absolute top-1 w-5 h-5 rounded-full bg-white transition-all" :class="draft[key] ? 'left-6' : 'left-1'"></span>
                  </button>

                  <select v-else-if="FIELDS[key].type === 'select'" v-model="draft[key]"
                    class="bg-[#1a1a1a] border border-ror-border rounded px-2 py-1.5 text-sm text-white focus:outline-none focus:border-ror-accent max-w-[55%]">
                    <option v-for="o in optionsFor(key)" :key="o" :value="o">{{ o }}</option>
                  </select>

                  <input v-else type="number" inputmode="decimal" v-model.number="draft[key]"
                    :min="FIELDS[key].min" :max="FIELDS[key].max" :step="FIELDS[key].step || 1"
                    class="w-24 bg-[#1a1a1a] border border-ror-border rounded px-2 py-1.5 text-sm text-white text-right focus:outline-none focus:border-ror-accent shrink-0" />
                </div>
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2 px-4 py-3 border-t border-ror-border/60 shrink-0">
            <button @click="resetDraft" :disabled="!dirtyKeys.length" class="px-4 py-2 rounded-lg text-sm text-white bg-white/5 border border-ror-border disabled:opacity-40">取消修改</button>
            <button @click="applyDraft" :disabled="saving || !dirtyKeys.length"
              class="flex-1 py-2 rounded-lg text-sm font-bold text-black bg-ror-accent hover:bg-ror-accent-hover disabled:bg-gray-600 disabled:text-gray-300 transition">
              {{ saving ? '送出中…' : dirtyKeys.length ? `套用 (${dirtyKeys.length})` : '套用' }}
            </button>
          </div>
        </div>
      </div>

      <div v-if="toast" class="fixed top-20 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-full text-sm font-bold shadow-lg"
        :class="toast.ok ? 'bg-green-500 text-black' : 'bg-red-500 text-white'">{{ toast.text }}</div>
    </template>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onUnmounted } from 'vue'
import { supabase } from '../../utils/supabase'
import { isOwner } from '../../utils/owner'
import { computeUsageWindow, buildUsageBar } from '../../utils/usageWindow'

const POLL_MS = 5000
const ONLINE_SEC = 45
const FIELDS = {
  autoLoop: { label: '自動循環', type: 'bool' },
  targetChapter: { label: '章節', type: 'select' },
  targetLap: { label: '難度', type: 'select' },
  targetStage: { label: '關卡', type: 'select' },
  usageLimitHours: { label: '24 小時上限（時，0 = 不限）', type: 'number', min: 0, max: 24, step: 0.5 },
  fatigueEnabled: { label: '疲勞模擬', type: 'bool' },
  humanSpeedScale: { label: '操作速度倍率', type: 'number', min: 0.5, max: 3.5, step: 0.1 },
  walkInputMode: { label: '移動方式', type: 'select' },
  autoMagnet: { label: '自動拾取', type: 'bool' },
  magnetInterval: { label: '拾取間隔（秒）', type: 'number', min: 10, max: 3600 },
  earlyPatrol: { label: '前期巡邏', type: 'bool' },
  earlyPatrolDuration: { label: '巡邏時長（秒）', type: 'number', min: 0, max: 600 },
  speed2xAtSec: { label: '2 倍速時機（秒，-1 不開、0 進場直接開）', type: 'number', min: -1, max: 3600 },
  discordNotifyEnter: { label: '通知：動態', type: 'bool' },
  discordNotifySettlement: { label: '通知：結算', type: 'bool' }
}
const GROUPS = [
  { title: '循環', keys: ['autoLoop', 'targetChapter', 'targetLap', 'targetStage'] },
  { title: '節奏', keys: ['usageLimitHours', 'fatigueEnabled', 'humanSpeedScale', 'walkInputMode'] },
  { title: '移動', keys: ['autoMagnet', 'magnetInterval', 'earlyPatrol', 'earlyPatrolDuration', 'speed2xAtSec'] },
  { title: '通知', keys: ['discordNotifyEnter', 'discordNotifySettlement'] }
]
const CMD_LABELS = { pause: '暫停', resume: '繼續', reset_fatigue: '重置疲勞', reset_usage: '重置時數' }
const WALK_LABELS = { HYBRID: 'HYBRID', WASD: 'WASD', CANVAS_CLICK: 'CANVAS_CLICK' }

const allowed = ref(false)
const loading = ref(true)
const device = ref(null)
const settings = reactive({})
const draft = reactive({})
const commands = ref([])
const busyCmd = ref('')
const saving = ref(false)
const showSettings = ref(false)
const tab = ref('logs')
const toast = ref(null)
const now = ref(Date.now())
let pollTimer = null
let clockTimer = null

const st = computed(() => device.value?.status || {})
const meta = computed(() => device.value?.meta || {})
const lastSeenSec = computed(() => device.value?.last_seen ? Math.max(0, Math.round((now.value - new Date(device.value.last_seen).getTime()) / 1000)) : Infinity)
const online = computed(() => lastSeenSec.value <= ONLINE_SEC)
const lastSeenText = computed(() => {
  const s = lastSeenSec.value
  if (!isFinite(s)) return '從未連線'
  if (s < 60) return `${s} 秒前`
  if (s < 3600) return `${Math.floor(s / 60)} 分鐘前`
  return `${Math.floor(s / 3600)} 小時前`
})
const runBadge = computed(() => {
  if (!online.value) return { text: '離線', cls: 'bg-gray-700 text-gray-300' }
  if (st.value.running && st.value.restSec > 0) return { text: `休息 ${Math.ceil(st.value.restSec / 60)} 分`, cls: 'bg-sky-500/20 text-sky-300' }
  if (st.value.running) return { text: '執行中', cls: 'bg-green-500/20 text-green-400' }
  return { text: '已暫停', cls: 'bg-ror-accent/20 text-ror-accent' }
})
const fatigueColor = computed(() => {
  const f = st.value.fatigue || 0
  return f >= 70 ? 'bg-red-500' : f >= 40 ? 'bg-orange-400' : 'bg-green-500'
})
// 用 PC 回報的掛機時段和手機目前時間推算，PC 離線後仍然會跟著時間前進
const usageLimit = computed(() => Number(st.value.usageLimit) || 0)
const nowSec = computed(() => Math.floor(now.value / 1000))
const usage = computed(() => {
  const segs = st.value.usageSegments
  if (usageLimit.value <= 0 || !Array.isArray(segs)) return null
  return computeUsageWindow(segs, nowSec.value, usageLimit.value)
})
const usageBar = computed(() => usage.value && buildUsageBar(usage.value, nowSec.value, usageLimit.value))
// 可使用 = 從現在起可連續使用的時數
const leftText = computed(() => {
  if (usageLimit.value <= 0) return '不限'
  return usage.value ? `${(usage.value.continuous / 3600).toFixed(1)} 時` : '—（請更新 PC 端）'
})
const resetText = computed(() => {
  if (!usage.value) return '—'
  if (!usage.value.resetSec) return '目前已全滿'
  const d = new Date(usage.value.resetSec * 1000)
  const p = n => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
})
const usageText = computed(() => {
  const used = (Number(st.value.usageHours) || 0).toFixed(1)
  const lim = Number(st.value.usageLimit) || 0
  return lim > 0 ? `${used} / ${lim} 時${st.value.usageIgnoredToday ? '（今日已忽略）' : ''}` : `${used} 時（不限）`
})
const versionInfo = computed(() => {
  const v = st.value.version
  const map = {
    GREEN: { text: '通過', cls: 'text-green-400' },
    YELLOW: { text: '小變動', cls: 'text-yellow-300' },
    RED: { text: '需審查', cls: 'text-red-400' },
    UNKNOWN: { text: '無法確認', cls: 'text-gray-300' },
    PENDING: { text: '檢查中', cls: 'text-gray-300' }
  }
  const r = map[v] || { text: '—', cls: 'text-gray-300' }
  return st.value.versionOverride && !['GREEN', 'YELLOW'].includes(v) ? { ...r, text: r.text + '（已略過）' } : r
})
const pendingCount = computed(() => Object.values(settings).filter(s => s.desired_at).length)

const optionsFor = (key) => {
  const chapters = meta.value.chapters || []
  if (key === 'targetChapter') return chapters.map(c => c.name)
  if (key === 'targetStage') return chapters.find(c => c.name === draft.targetChapter)?.stages || []
  if (key === 'targetLap') return meta.value.laps || []
  if (key === 'walkInputMode') return meta.value.walkModes || Object.keys(WALK_LABELS)
  return []
}

// 網頁顯示「應該是什麼值」：有等待中的要求就用要求值，否則用 PC 回報值
const effectiveValue = (key) => {
  const s = settings[key]
  if (!s) return undefined
  return s.desired_at ? s.desired : s.current
}
const normalize = (key, v) => {
  const t = FIELDS[key].type
  if (t === 'bool') return v === true || v === 1 || v === '1'
  if (t === 'number') return Number(v)
  return v == null ? '' : String(v)
}
const isDirty = (key) => settings[key] && draft[key] !== undefined && normalize(key, draft[key]) !== normalize(key, effectiveValue(key))
const dirtyKeys = computed(() => Object.keys(FIELDS).filter(isDirty))
const showValue = (key, v) => FIELDS[key].type === 'bool' ? (v ? '開' : '關') : String(v)

const resetDraft = () => {
  for (const key of Object.keys(FIELDS)) {
    if (settings[key]) draft[key] = normalize(key, effectiveValue(key))
  }
}

const showToast = (text, ok = true) => {
  toast.value = { text, ok }
  setTimeout(() => { toast.value = null }, 2500)
}

const load = async (first = false) => {
  const { data: devs, error } = await supabase.from('rc_devices').select('*').order('created_at').limit(1)
  if (error) { console.error(error); loading.value = false; return }
  device.value = devs?.[0] || null
  if (device.value) {
    const [{ data: sets }, { data: cmds }] = await Promise.all([
      supabase.from('rc_settings').select('*').eq('device_id', device.value.id),
      supabase.from('rc_commands').select('*').eq('device_id', device.value.id).order('id', { ascending: false }).limit(20)
    ])
    const prevDirty = new Set(dirtyKeys.value)
    for (const s of sets || []) settings[s.key] = s
    commands.value = cmds || []
    // 沒在編輯的欄位跟著 PC 最新值更新
    for (const key of Object.keys(FIELDS)) {
      if (!settings[key]) continue
      if (first || !prevDirty.has(key)) draft[key] = normalize(key, effectiveValue(key))
    }
  }
  loading.value = false
}

const sendCmd = async (cmd) => {
  if (!device.value) return
  busyCmd.value = cmd
  const { error } = await supabase.from('rc_commands').insert({ device_id: device.value.id, cmd })
  busyCmd.value = ''
  if (error) { showToast('送出失敗：' + error.message, false); return }
  showToast(`已送出「${CMD_LABELS[cmd]}」`)
  load()
}
const confirmResetUsage = () => {
  if (confirm('確定要清除最近 24 小時的使用時數紀錄嗎？')) sendCmd('reset_usage')
}

const applyDraft = async () => {
  const keys = [...dirtyKeys.value]
  if (!keys.length) return
  // 章節變更時，關卡也一併送出，讓 PC 端一起檢查
  if (keys.includes('targetChapter') && !keys.includes('targetStage')) keys.push('targetStage')
  for (const key of keys) {
    const f = FIELDS[key]
    if (f.type === 'number') {
      const n = Number(draft[key])
      if (!isFinite(n) || n < f.min || n > f.max) { showToast(`${f.label} 需在 ${f.min}～${f.max}`, false); return }
    }
    if (f.type === 'select' && !optionsFor(key).includes(draft[key])) { showToast(`請選擇${f.label}`, false); return }
  }
  saving.value = true
  const at = new Date().toISOString()
  const results = await Promise.all(keys.map(key => {
    const f = FIELDS[key]
    const value = f.type === 'bool' ? !!draft[key] : f.type === 'number' ? Number(draft[key]) : draft[key]
    return supabase.from('rc_settings').update({ desired: value, desired_at: at }).eq('device_id', device.value.id).eq('key', key)
  }))
  saving.value = false
  const err = results.find(r => r.error)?.error
  if (err) { showToast('送出失敗：' + err.message, false); return }
  showToast('已送出，等待 PC 套用')
  showSettings.value = false
  await load()
  resetDraft()
}

// 換章節時，若關卡不在新章節內就改成第一關
watch(() => draft.targetChapter, () => {
  const stages = optionsFor('targetStage')
  if (stages.length && !stages.includes(draft.targetStage)) draft.targetStage = stages[0]
})

const cmdStatusText = (s) => ({ pending: '等待', done: '完成', rejected: '拒絕', expired: '逾時' }[s] || s)
const cmdStatusCls = (s) => ({
  pending: 'bg-ror-accent/20 text-ror-accent',
  done: 'bg-green-500/20 text-green-400',
  rejected: 'bg-red-500/20 text-red-400',
  expired: 'bg-gray-600/40 text-gray-300'
}[s] || 'bg-gray-600/40 text-gray-300')
const timeText = (t) => new Date(t).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false })

const onVisible = () => { if (document.visibilityState === 'visible' && allowed.value) load() }

onMounted(async () => {
  const { data: { session } } = await supabase.auth.getSession()
  allowed.value = isOwner(session)
  if (!allowed.value) { loading.value = false; return }
  await load(true)
  pollTimer = setInterval(() => { if (document.visibilityState === 'visible') load() }, POLL_MS)
  clockTimer = setInterval(() => { now.value = Date.now() }, 1000)
  document.addEventListener('visibilitychange', onVisible)
})
onUnmounted(() => {
  clearInterval(pollTimer)
  clearInterval(clockTimer)
  document.removeEventListener('visibilitychange', onVisible)
})
</script>
