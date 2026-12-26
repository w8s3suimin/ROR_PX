<template>
  <section v-if="rc.settings.vaultItems" class="mt-3">
    <h3 class="rc-title" :class="rc.isDirty('vaultItems') ? 'text-ror-accent' : ''">指定裝備清單（{{ list.length }}）</h3>
    <p class="text-[11px] text-ror-muted mb-2 leading-relaxed">
      每一項＝遊戲倉庫「搜尋名稱」框要輸入的文字（最多 30 字）。存倉庫時會逐項輸入搜尋，把搜到的裝備（未穿戴、未上鎖）全部存進去，另外照上面的品質＋標籤規則也會存。
      名稱中間的空白要和遊戲一樣，例如 <span class="text-white">驅魔香包・無際・第 6 階</span>。
    </p>

    <ul v-if="list.length" class="space-y-1.5 mb-3">
      <li v-for="(it, i) in list" :key="i" class="bg-black/30 rounded-lg px-2 py-1.5">
        <div class="flex items-center gap-2">
          <input v-model="it.q" maxlength="30" placeholder="搜尋文字" class="rc-input flex-1 min-w-0 !text-xs" />
          <span class="text-[10px] shrink-0" :class="it.q.length >= 30 ? 'text-red-400' : 'text-ror-muted'">{{ it.q.length }}/30</span>
          <button class="rc-icon text-red-400" aria-label="刪除" @click="list.splice(i, 1)">✕</button>
        </div>
        <div class="flex flex-wrap items-center gap-1 mt-1">
          <button v-for="w in QUICK" :key="w" class="px-2 py-0.5 rounded text-[11px] border border-ror-border text-ror-muted hover:text-white" @click="addSuffix(it, w)">＋{{ w }}</button>
          <select class="rc-input !py-0.5 !px-1 !text-[11px] w-auto" @change="addTier(it, $event)">
            <option value="">＋第 N 階</option>
            <option v-for="n in 6" :key="n" :value="n">第 {{ n }} 階</option>
          </select>
        </div>
      </li>
    </ul>
    <p v-else class="text-xs text-ror-muted mb-3">還沒有項目。直接輸入文字，或從下面的裝備總表挑名稱。</p>

    <div class="flex gap-2 mb-4">
      <input v-model.trim="freeText" maxlength="30" placeholder="直接輸入要搜尋的文字" class="rc-input flex-1 min-w-0" @keyup.enter="addFree" />
      <button class="rc-add" :disabled="!freeText || list.length >= 300" @click="addFree">＋</button>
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
const freeText = ref('')
const has = text => list.value.some(x => x.q === text)
const add = (e) => {
  if (has(e[1])) return
  list.value.push({ id: e[0], name: e[1], q: e[1].slice(0, 30) })
}
const addFree = () => {
  const t = freeText.value.replace(/\s+/g, ' ').trim().slice(0, 30)
  if (t && !has(t) && list.value.length < 300) list.value.push({ id: 0, name: '', q: t })
  freeText.value = ''
}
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
