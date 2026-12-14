<template>
  <div class="space-y-4">
    <p class="text-xs text-ror-muted leading-relaxed">拖動三個點設定各階段到第幾分幾秒為止；靠近整數分鐘會自動吸附。</p>

    <div class="bg-black/30 rounded-lg px-4 pt-3 pb-2">
      <div class="flex justify-between items-center text-[10px] text-ror-muted mb-1">
        <span>0:00　戰鬥時間</span>
        <label class="flex items-center gap-1">
          拉桿範圍
          <select :value="max" @change="setRange" class="rc-input !py-0.5 !px-1 !text-xs">
            <option v-for="m in 14" :key="m" :value="m * 60" :disabled="m * 60 < needed">{{ formatSec(m * 60) }}</option>
          </select>
        </label>
      </div>

      <!-- 拉桿本體：整條都可按，會移動最近的點 -->
      <div class="relative h-10 cursor-pointer select-none touch-none" @pointerdown="start" @pointermove="drag" @pointerup="stop" @pointercancel="stop">
        <div ref="track" class="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2 rounded-full bg-gray-600 overflow-hidden">
          <div v-for="(p, i) in PHASES" :key="p.n" class="absolute inset-y-0" :style="{ left: pct(i - 1) + '%', width: Math.max(0, pct(i) - pct(i - 1)) + '%', background: p.color }"></div>
        </div>
        <!-- 每分鐘的刻度 -->
        <div class="absolute inset-x-0 top-1/2 mt-2 h-1.5 pointer-events-none">
          <span v-for="m in max / 60 + 1" :key="m" class="absolute w-px h-full bg-white/20" :style="{ left: ((m - 1) * 60 / max) * 100 + '%' }"></span>
        </div>
        <div v-for="(p, i) in PHASES" :key="p.n" role="slider" tabindex="0" :aria-label="`階段 ${p.n} 結束時間`"
          aria-valuemin="0" :aria-valuemax="max" :aria-valuenow="values[i]" :aria-valuetext="formatSec(values[i])"
          @keydown="key($event, i)"
          class="absolute top-1/2 w-6 h-6 -ml-3 -mt-3 rounded-full border-2 border-white text-[11px] font-bold text-black flex items-center justify-center shadow focus:outline-none focus:ring-2 focus:ring-white/70"
          :class="active === i ? 'scale-125 z-10' : ''" :style="{ left: pct(i) + '%', background: p.color }">
          {{ p.n }}
        </div>
      </div>

      <!-- 點下方的時間 -->
      <div class="relative text-[11px] font-bold mt-1" :style="{ height: (Math.max(...rows) + 1) * 16 + 'px' }">
        <span v-for="(p, i) in PHASES" :key="p.n" class="absolute whitespace-nowrap"
          :style="{ left: pct(i) + '%', top: rows[i] * 16 + 'px', transform: `translateX(-${pct(i)}%)`, color: p.color }">
          {{ formatSec(values[i]) }}
        </span>
      </div>
    </div>

    <!-- 各階段的開卡間隔，顏色對應拉桿 -->
    <div class="space-y-2">
      <label v-for="(p, i) in PHASES" :key="p.n" class="flex items-center gap-2 bg-black/30 rounded-lg border-l-4 px-3 py-2.5"
        :class="rc.isDirty(p.interval) || rc.isDirty(p.sec) ? 'ring-1 ring-ror-accent/60' : ''" :style="{ borderLeftColor: p.color }">
        <span class="min-w-0 flex-1">
          <span class="block text-sm font-bold" :style="{ color: p.color }">階段 {{ p.n }}</span>
          <span class="block text-[11px] text-ror-muted">{{ formatSec(i ? values[i - 1] : 0) }} ～ {{ formatSec(values[i]) }}</span>
        </span>
        <span class="text-xs text-ror-muted">每</span>
        <input type="number" inputmode="decimal" v-model.number="rc.draft[p.interval]"
          :min="FIELDS[p.interval].min" :max="FIELDS[p.interval].max" :step="FIELDS[p.interval].step"
          :aria-label="`階段 ${p.n} 每幾秒開一次`" class="rc-input w-20 text-right font-bold" :style="{ color: p.color, borderColor: p.color }" />
        <span class="text-xs text-ror-muted">秒開一次</span>
      </label>
    </div>

    <FieldRow k="autoPickAfterPhase3" />

    <p class="text-xs text-ror-muted leading-relaxed">
      灰色區段是階段 3 之後：「超過階段 3 自動選卡」開啟時改用遊戲的自動選，關閉時不再開卡。
    </p>
    <p v-if="pending" class="text-[11px] text-ror-accent">等待 PC 套用</p>
    <p v-for="e in errors" :key="e" class="text-[11px] text-red-400 break-words">上次被拒絕：{{ e }}</p>
  </div>
</template>

<script setup>
import { inject, computed, ref } from 'vue'
import FieldRow from './FieldRow.vue'
import { FIELDS, PHASE_MAX_SEC, snapSec, limitPhase, nearestPhases, formatSec, labelRows, loadPhaseRange, savePhaseRange, neededRange } from '../../utils/remoteConfig'

const PHASES = [
  { n: 1, sec: 'phase1Sec', interval: 'phase1Interval', color: '#3b82f6' },
  { n: 2, sec: 'phase2Sec', interval: 'phase2Interval', color: '#22c55e' },
  { n: 3, sec: 'phase3Sec', interval: 'phase3Interval', color: '#facc15' }
]
const rc = inject('rc')
const values = computed(() => PHASES.map(p => Number(rc.draft[p.sec]) || 0))
// 拉桿範圍：使用者自選，但至少要放得下目前的值；拖動中固定不變，避免刻度跟著跳
const range = ref(loadPhaseRange())
const frozen = ref(0)
const needed = computed(() => neededRange(values.value))
const max = computed(() => frozen.value || Math.max(range.value, needed.value))
const setRange = (e) => {
  range.value = Number(e.target.value)
  savePhaseRange(range.value)
}
// 超過 14:00 的舊值停在最右端（標籤仍顯示實際時間，沒拖動就不會改）
const pct = i => i < 0 ? 0 : (Math.min(max.value, values.value[i]) / max.value) * 100
const rows = computed(() => labelRows(PHASES.map((_, i) => pct(i))))
const keys = PHASES.flatMap(p => [p.sec, p.interval])
const pending = computed(() => keys.some(k => rc.settings[k]?.desired_at))
const errors = computed(() => [...new Set(keys.filter(k => !rc.settings[k]?.desired_at).map(k => rc.settings[k]?.error).filter(Boolean))])

const track = ref(null)
const active = ref(null)
let candidates = []
let downSec = 0

const secAt = (e) => {
  const r = track.value.getBoundingClientRect()
  return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * max.value
}
const set = (i, v) => {
  const next = limitPhase(values.value, i, v)
  if (next !== values.value[i]) rc.draft[PHASES[i].sec] = next
}
const start = (e) => {
  e.currentTarget.setPointerCapture(e.pointerId)
  frozen.value = max.value
  downSec = secAt(e)
  candidates = nearestPhases(values.value, downSec)
  active.value = candidates.length === 1 ? candidates[0] : null
  // 按在點的附近只是抓住它；按在遠處才直接跳過去
  if (active.value !== null && Math.abs(values.value[active.value] - downSec) > 30) set(active.value, snapSec(downSec))
}
const drag = (e) => {
  if (!candidates.length) return
  const v = secAt(e)
  if (active.value === null) {
    if (v === downSec) return
    active.value = v > downSec ? candidates[candidates.length - 1] : candidates[0]
  }
  if (Math.abs(v - downSec) < 3) return   // 手指微小晃動不改值
  downSec = -999                          // 開始拖動後不再限制
  set(active.value, snapSec(v))
}
const stop = () => {
  candidates = []
  active.value = null
  frozen.value = 0
}
const key = (e, i) => {
  const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -60, PageUp: 60 }[e.key]
  if (!step) return
  e.preventDefault()
  set(i, Math.min(max.value, Math.max(0, values.value[i] + step)))
}
</script>
