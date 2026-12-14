<template>
  <div class="space-y-4">
    <FieldRow k="chestDeityReplaceMode" />

    <section v-if="items">
      <h3 class="rc-title" :class="rc.isDirty('chestCategoryItems') ? 'text-ror-accent' : ''">物品設置（神格 &gt; 料理 &gt; 祝福 &gt; 靈藥 &gt; 藥水，同分類由上而下）</h3>
      <p class="text-[11px] text-ror-muted mb-2">★ = 專注；上限空白 = 不限，0 = 不強化。</p>
      <div v-for="cat in CAT_ORDER" :key="cat" v-show="items[cat].length" class="mb-3">
        <div class="text-xs font-bold text-white mb-1">{{ CAT_LABELS[cat] }}</div>
        <ul class="space-y-1">
          <li v-for="(it, i) in items[cat]" :key="it.name + i" class="rc-item">
            <button class="rc-icon text-base" :class="it.focus ? 'text-ror-accent' : 'text-gray-600'" :aria-pressed="it.focus" aria-label="專注" @click="it.focus = !it.focus">★</button>
            <span class="text-white flex-1 min-w-0 break-words">{{ it.name }}</span>
            <input :value="it.limit" @input="setLimit(it, $event)" inputmode="numeric" maxlength="4" placeholder="不限" aria-label="強化上限" class="rc-input w-14 text-center !px-1" />
            <button class="rc-icon" :disabled="i === 0" aria-label="上移" @click="move(cat, i, -1)">▲</button>
            <button class="rc-icon" :disabled="i === items[cat].length - 1" aria-label="下移" @click="move(cat, i, 1)">▼</button>
            <button class="rc-icon text-red-400" aria-label="刪除" @click="items[cat].splice(i, 1)">✕</button>
          </li>
        </ul>
      </div>
      <div class="flex gap-2 mt-2">
        <select v-model="add.cat" class="rc-input w-20"><option v-for="c in CAT_ORDER" :key="c" :value="c">{{ CAT_LABELS[c] }}</option></select>
        <select v-model="add.name" class="rc-input flex-1 min-w-0"><option v-for="n in names" :key="n" :value="n">{{ n }}</option></select>
        <button class="rc-add" @click="addItem">＋</button>
      </div>
    </section>

    <FieldRow k="chestRerollTypes" />
    <FieldRow k="chestAllowRerollAll" />
  </div>
</template>

<script setup>
import { inject, computed, reactive, watch } from 'vue'
import FieldRow from './FieldRow.vue'
import { CAT_ORDER, CAT_LABELS } from '../../utils/remoteConfig'

const rc = inject('rc')
const items = computed(() => rc.draft.chestCategoryItems)
const add = reactive({ cat: 'deity', name: '' })
const names = computed(() => {
  if (add.cat !== 'deity') return rc.meta.chestItems?.[add.cat] || []
  const skills = (rc.meta.classSkills?.[rc.profile.cls] || []).filter(s => s !== '屬性附魔')
  return [...(rc.meta.deities || []), ...skills]
})
watch(names, (list) => { if (!list.includes(add.name)) add.name = list[0] || '' }, { immediate: true })

const setLimit = (it, e) => {
  it.limit = e.target.value.replace(/\D/g, '').slice(0, 4)
  e.target.value = it.limit
}
const move = (cat, i, dir) => {
  const [item] = items.value[cat].splice(i, 1)
  items.value[cat].splice(i + dir, 0, item)
}
const addItem = () => {
  const list = items.value[add.cat]
  if (add.name && !list.some(i => i.name === add.name)) list.push({ name: add.name, focus: false, limit: '' })
}
</script>
