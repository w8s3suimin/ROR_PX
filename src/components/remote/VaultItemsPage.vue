<template>
  <section v-if="rc.settings.vaultItems" class="mt-3">
    <h3 class="rc-title" :class="rc.isDirty('vaultItems') ? 'text-ror-accent' : ''">指定裝備清單（{{ list.length }}）</h3>
    <p class="text-[11px] text-ror-muted mb-2 leading-relaxed">
      每一項分兩段：<span class="text-white">裝備名稱</span>（點一下輸入文字，從下拉選單挑，只能選總表有的名稱）＋<span class="text-white">後綴</span>（例如 ・無際・第 6 階，空白要和遊戲一樣）。
      存倉庫時會逐項到遊戲倉庫的「搜尋名稱」框搜尋（名稱＋後綴最多 30 字），把搜到的裝備（未穿戴、未上鎖）全部存進去，另外照上面的品質＋標籤規則也會存。
    </p>

    <ul v-if="list.length" class="space-y-1.5 mb-3">
      <li v-for="(it, i) in list" :key="i" class="bg-black/30 rounded-lg px-2 py-1.5">
        <div class="flex items-center gap-2">
          <div class="relative flex-1 min-w-0">
            <input :value="pickIdx === i ? pickText : nameOf(it.q)" :placeholder="nameOf(it.q) ? '' : it.q" class="rc-input w-full !text-xs"
              :class="nameOf(it.q) ? '' : '!border-red-500'" @focus="startPick(i)" @input="pickText = $event.target.value" @blur="pickIdx = -1" />
            <ul v-if="pickIdx === i" class="absolute z-20 left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-lg border border-ror-border bg-ror-card shadow-lg">
              <li v-for="n in options(pickText)" :key="n" class="px-2 py-1.5 text-xs text-white border-b border-ror-border/40 last:border-0" @mousedown.prevent="choose(i, n)" @touchstart.prevent="choose(i, n)">{{ n }}</li>
              <li v-if="!options(pickText).length" class="px-2 py-1.5 text-xs text-ror-muted">總表沒有這個名稱</li>
            </ul>
          </div>
          <button class="rc-icon text-red-400" aria-label="刪除" @click="list.splice(i, 1)">✕</button>
        </div>
        <div class="flex items-center gap-2 mt-1">
          <input :value="suffixOf(it.q)" maxlength="30" placeholder="後綴（例如 ・無際・第 6 階）" class="rc-input flex-1 min-w-0 !text-xs" :disabled="!nameOf(it.q)" @input="setSuffix(it, $event.target.value)" />
          <span class="text-[10px] shrink-0" :class="it.q.length >= 30 ? 'text-red-400' : 'text-ror-muted'">{{ it.q.length }}/30</span>
        </div>
        <p v-if="!nameOf(it.q)" class="text-[11px] text-red-400 mt-1">名稱不在裝備總表，請重新選擇</p>
        <div class="flex flex-wrap items-center gap-1 mt-1">
          <button v-for="w in QUICK" :key="w" class="px-2 py-0.5 rounded text-[11px] border border-ror-border text-ror-muted hover:text-white" @click="addSuffix(it, w)">＋{{ w }}</button>
          <select class="rc-input !py-0.5 !px-1 !text-[11px] w-auto" @change="addTier(it, $event)">
            <option value="">＋第 N 階</option>
            <option v-for="n in 6" :key="n" :value="n">第 {{ n }} 階</option>
          </select>
        </div>
      </li>
    </ul>
    <p v-else class="text-xs text-ror-muted mb-3">還沒有項目。在下面搜尋裝備名稱，從下拉選單挑一個，或從裝備總表按「＋」。</p>

    <div class="relative mb-4">
      <input v-model.trim="addQ" placeholder="搜尋裝備名稱，從下拉選單挑" class="rc-input w-full" @focus="addOpen = true" @blur="addOpen = false" />
      <ul v-if="addOpen && addQ" class="absolute z-20 left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-lg border border-ror-border bg-ror-card shadow-lg">
        <li v-for="n in options(addQ)" :key="n" class="px-2 py-1.5 text-xs text-white border-b border-ror-border/40 last:border-0" @mousedown.prevent="addName(n)" @touchstart.prevent="addName(n)">{{ n }}</li>
        <li v-if="!options(addQ).length" class="px-2 py-1.5 text-xs text-ror-muted">總表沒有這個名稱</li>
      </ul>
    </div>

    <h3 class="rc-title">裝備總表（{{ all.length }} 件）</h3>
    <div class="flex gap-2 mb-2">
      <input v-model.trim="q" placeholder="搜尋名稱（中文或英文）" class="rc-input flex-1 min-w-0" />
      <select v-model="slot" class="rc-input w-24">
        <option value="">全部部位</option>
        <option v-for="(label, key) in SLOTS" :key="key" :value="key">{{ label }}</option>
      </select>
    </div>
    <div v-if="slot === 'weapon'" class="flex flex-wrap gap-1 mb-2">
      <button v-for="(label, key) in WTYPES" :key="key" class="px-2 py-1 rounded text-[11px] border"
        :class="wtype === key ? 'border-ror-accent text-ror-accent' : 'border-ror-border text-ror-muted'" @click="wtype = wtype === key ? '' : key">{{ label }}</button>
    </div>
    <p v-if="loadError" class="text-xs text-red-400">{{ loadError }}</p>
    <ul class="space-y-1">
      <li v-for="e in shown" :key="e[0]" class="rc-item">
        <span class="text-white flex-1 min-w-0 break-words">{{ e[1] }}<span class="text-ror-muted ml-1">{{ e[2] === 'weapon' && WTYPES[e[4]] ? WTYPES[e[4]] : (SLOTS[e[2]] || e[2]) }}</span></span>
        <span v-if="countOf(e[1])" class="text-[11px] text-ror-accent shrink-0">已加 {{ countOf(e[1]) }}</span>
        <button class="rc-add !py-1" :disabled="list.length >= 300" @click="add(e)">＋</button>
      </li>
    </ul>
    <button v-if="matches.length > limit" class="w-full mt-2 py-2 rounded-lg text-xs text-ror-muted border border-ror-border" @click="limit += 40">
      再顯示 40 筆（共 {{ matches.length }} 筆符合）
    </button>
    <p v-else-if="!matches.length && all.length" class="text-xs text-ror-muted mt-1">沒有符合的裝備。</p>
    <p class="text-[10px] text-ror-muted mt-3 leading-relaxed">裝備總表來自粉絲維基（{{ meta.sourceVersion }}，{{ meta.generatedAt }}），新裝備可能還沒收錄；沒收錄的直接用上面的文字框輸入。</p>
  </section>
  <p v-else class="text-xs text-ror-muted mt-3">PC 端更新並重新啟動後，這裡才會出現指定裝備清單。</p>
</template>

<script setup>
import { inject, computed, ref, watch, onMounted } from 'vue'

const rc = inject('rc')
const SLOTS = { weapon: '武器', head_top: '頭上', head_mid: '頭中', head_low: '頭下', armor: '護甲', garment: '披肩', shoes: '鞋子', shield: '盾牌', acc: '飾品' }
const QUICK = ['・無際', '・T10・第四章', '・T10・第五章', '・英雄']

const list = computed(() => rc.draft.vaultItems || [])
const all = ref([])
const meta = ref({})
const loadError = ref('')
const q = ref('')
const WTYPES = { sword: '單手劍', sword2: '雙手劍', dagger: '短劍', katar: '拳刃', axe: '斧', spear: '矛/槍', mace: '錘/棍', staff: '法杖', bow: '弓', knuckle: '拳套', instr: '樂器/鞭', book: '書', pistol: '手槍', rifle: '長槍械', shuriken: '風魔飛鏢', other: '其他' }
const slot = ref('')
const wtype = ref('')
const limit = ref(40)

onMounted(async () => {
  try {
    const m = await import('../../data/vaultEquip.json')
    const d = m.default || m
    all.value = d.items
    meta.value = { sourceVersion: d.sourceVersion, generatedAt: d.generatedAt }
  } catch { loadError.value = '裝備總表載入失敗' }
})

const norm = s => String(s).toLowerCase().replace(/[\s・·]/g, '')
const matches = computed(() => {
  const key = norm(q.value)
  return all.value.filter(e => (!slot.value || e[2] === slot.value) && (slot.value !== 'weapon' || !wtype.value || e[4] === wtype.value) && (!key || norm(e[1]).includes(key) || norm(e[3] || '').includes(key) || String(e[0]) === key))
})
const shown = computed(() => matches.value.slice(0, limit.value))
watch(slot, () => { wtype.value = '' })
watch([q, slot, wtype], () => { limit.value = 40 })

const countOf = name => list.value.filter(x => x.q === name || x.q.startsWith(name + '・')).length
const has = text => list.value.some(x => x.q === text)
// 名稱只能選總表有的（網頁端先比對好，PC 端只負責依名稱算圖示編號）
const uniqueNames = computed(() => [...new Set(all.value.map(e => e[1]))])
const options = (text) => {
  const key = norm(text || '')
  const arr = uniqueNames.value
  return (key ? arr.filter(n => norm(n).includes(key)) : arr).slice(0, 8)
}
const nameOf = (qq) => {
  let best = ''
  for (const n of uniqueNames.value) {
    if (n.length > best.length && qq.startsWith(n) && (qq.length === n.length || /^[・ ]/.test(qq.slice(n.length)))) best = n
  }
  return best
}
const suffixOf = qq => qq.slice(nameOf(qq).length)
const pickIdx = ref(-1)
const pickText = ref('')
const startPick = (i) => { pickIdx.value = i; pickText.value = '' }
const choose = (i, n) => {
  const it = list.value[i]
  if (!it) return
  it.q = (n + suffixOf(it.q)).slice(0, 30)
  pickIdx.value = -1
}
const setSuffix = (it, v) => { const n = nameOf(it.q); if (n) it.q = (n + v).slice(0, 30) }
const addQ = ref('')
const addOpen = ref(false)
const addName = (n) => {
  if (!has(n) && list.value.length < 300) list.value.push({ q: n.slice(0, 30) })
  addQ.value = ''
  addOpen.value = false
}
const add = (e) => addName(e[1])
const addSuffix = (it, w) => {
  if (!it.q.includes(w) && (it.q + w).length <= 30) it.q += w
}
const addTier = (it, e) => {
  const n = e.target.value
  e.target.value = ''
  const w = `・第 ${n} 階`
  if (n && !/・第 \d 階/.test(it.q) && (it.q + w).length <= 30) it.q += w
}
</script>
