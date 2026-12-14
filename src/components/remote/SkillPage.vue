<template>
  <div class="space-y-4">
    <p class="text-[11px] text-ror-muted">目前職業：{{ cls || '—' }}（在設定首頁切換）</p>

    <!-- 一、必備技能 -->
    <section v-if="d.skillMustHaveList">
      <h3 class="rc-title" :class="dirty('skillMustHaveList')">一、必備技能屬性（見到必拿，依序優先）</h3>
      <ul class="space-y-1">
        <li v-for="(m, i) in d.skillMustHaveList" :key="m.skill + m.attr + i" class="rc-item">
          <span class="text-ror-muted w-5 shrink-0">{{ i + 1 }}</span>
          <span class="text-white flex-1 min-w-0 break-words">{{ m.skill }}・{{ m.attr }}</span>
          <button class="rc-icon" :disabled="i === 0" aria-label="上移" @click="move(d.skillMustHaveList, i, -1)">▲</button>
          <button class="rc-icon" :disabled="i === d.skillMustHaveList.length - 1" aria-label="下移" @click="move(d.skillMustHaveList, i, 1)">▼</button>
          <button class="rc-icon text-red-400" aria-label="刪除" @click="d.skillMustHaveList.splice(i, 1)">✕</button>
        </li>
      </ul>
      <div class="flex gap-2 mt-2">
        <select v-model="must.skill" class="rc-input flex-1 min-w-0"><option v-for="s in skills" :key="s" :value="s">{{ s }}</option></select>
        <select v-model="must.attr" class="rc-input w-28"><option v-for="a in attrs(must.skill)" :key="a" :value="a">{{ a }}</option></select>
        <button class="rc-add" @click="addMust">＋</button>
      </div>
    </section>

    <!-- 二、三：單純技能清單 -->
    <section v-for="l in LISTS" :key="l.key" v-show="d[l.key]">
      <h3 class="rc-title" :class="dirty(l.key)">{{ l.title }}</h3>
      <div class="flex flex-wrap gap-1.5">
        <button v-for="(s, i) in d[l.key]" :key="s" @click="d[l.key].splice(i, 1)"
          class="px-2.5 py-1.5 rounded-lg bg-black/30 text-xs text-white border border-ror-border">
          {{ s }} <span class="text-red-400 ml-1">✕</span>
        </button>
        <span v-if="!d[l.key]?.length" class="text-xs text-ror-muted">（沒有項目）</span>
      </div>
      <div class="flex gap-2 mt-2">
        <select v-model="pick[l.key]" class="rc-input flex-1 min-w-0"><option v-for="s in skills" :key="s" :value="s">{{ s }}</option></select>
        <button class="rc-add" @click="addName(l.key)">＋</button>
      </div>
    </section>

    <!-- 四、優先級 -->
    <section v-if="d.skillPriorityTiers">
      <h3 class="rc-title" :class="dirty('skillPriorityTiers')">四、優先級與技能屬性（P1 最高）</h3>
      <ul class="space-y-1">
        <template v-for="tier in d.skillPriorityTiers" :key="tier.priority">
          <li v-for="(it, i) in tier.items" :key="tier.priority + it.skill + it.attr + i" class="rc-item">
            <span class="text-ror-accent font-bold w-7 shrink-0">P{{ tier.priority }}</span>
            <span class="text-white flex-1 min-w-0 break-words">{{ it.skill }}・{{ it.attr }}</span>
            <button class="rc-icon text-red-400" aria-label="刪除" @click="delPrio(tier.priority, i)">✕</button>
          </li>
        </template>
      </ul>
      <div class="flex gap-2 mt-2">
        <select v-model.number="prio.priority" class="rc-input w-16"><option v-for="p in 7" :key="p" :value="p">P{{ p }}</option></select>
        <select v-model="prio.skill" class="rc-input flex-1 min-w-0"><option v-for="s in skills" :key="s" :value="s">{{ s }}</option></select>
        <select v-model="prio.attr" class="rc-input w-24"><option v-for="a in attrs(prio.skill)" :key="a" :value="a">{{ a }}</option></select>
        <button class="rc-add" @click="addPrio">＋</button>
      </div>
    </section>

    <FieldRow k="skillAllowRerollAll" />
  </div>
</template>

<script setup>
import { inject, computed, reactive, watch } from 'vue'
import FieldRow from './FieldRow.vue'
import { normalize } from '../../utils/remoteConfig'

const LISTS = [
  { key: 'skillLearnNewList', title: '二、想要學習的新技能（未擁有優先拿）' },
  { key: 'skillLearnThenBanish', title: '三、學過才放逐' },
  { key: 'skillBanishOnly', title: '三、見到即放逐' }
]
const rc = inject('rc')
const d = rc.draft
const cls = computed(() => rc.profile.cls)
const skills = computed(() => rc.meta.classSkills?.[cls.value] || [])
const attrs = skill => rc.meta.skillAttrs?.[skill] || rc.meta.commonAttrs || []
const dirty = key => rc.isDirty(key) ? 'text-ror-accent' : ''

const must = reactive({ skill: '', attr: '' })
const prio = reactive({ priority: 1, skill: '', attr: '' })
const pick = reactive({ skillLearnNewList: '', skillLearnThenBanish: '', skillBanishOnly: '' })

// 職業改變或第一次載入時，下拉選單回到第一個項目
watch(skills, (list) => {
  if (!list.includes(must.skill)) must.skill = list[0] || ''
  if (!list.includes(prio.skill)) prio.skill = list[0] || ''
  for (const k of Object.keys(pick)) if (!list.includes(pick[k])) pick[k] = list[0] || ''
}, { immediate: true })
for (const row of [must, prio]) {
  watch(() => row.skill, s => { if (!attrs(s).includes(row.attr)) row.attr = attrs(s)[0] || '' }, { immediate: true })
}

const move = (list, i, dir) => {
  const [item] = list.splice(i, 1)
  list.splice(i + dir, 0, item)
}
const addMust = () => {
  if (must.skill && must.attr && !d.skillMustHaveList.some(m => m.skill === must.skill && m.attr === must.attr)) {
    d.skillMustHaveList.push({ skill: must.skill, attr: must.attr })
  }
}
const addName = (key) => {
  if (pick[key] && !d[key].includes(pick[key])) d[key].push(pick[key])
}
const addPrio = () => {
  if (!prio.skill || !prio.attr) return
  const tiers = d.skillPriorityTiers
  if (tiers.some(t => t.priority === prio.priority && t.items.some(i => i.skill === prio.skill && i.attr === prio.attr))) return
  d.skillPriorityTiers = normalize('skillPriorityTiers', [...tiers, { priority: prio.priority, items: [{ skill: prio.skill, attr: prio.attr }] }])
}
const delPrio = (priority, i) => {
  const tiers = normalize('skillPriorityTiers', d.skillPriorityTiers)
  tiers.find(t => t.priority === priority).items.splice(i, 1)
  d.skillPriorityTiers = tiers.filter(t => t.items.length)
}
</script>
