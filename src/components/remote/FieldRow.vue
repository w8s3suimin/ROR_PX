<template>
  <div v-if="rc.settings[k]" class="bg-black/30 rounded-lg px-3 py-2.5" :class="rc.isDirty(k) ? 'ring-1 ring-ror-accent/60' : ''">
    <div class="flex items-center justify-between gap-3" :class="field.type === 'checks' || field.type === 'secret' ? 'flex-col !items-stretch !gap-2' : ''">
      <div class="min-w-0">
        <div class="text-sm text-white">{{ field.label }}
          <span v-if="field.type === 'secret'" class="text-[11px]" :class="rc.settings[k].current ? 'text-green-400' : 'text-ror-muted'">
            （{{ rc.settings[k].current ? '已設定' : '未設定' }}）
          </span>
        </div>
        <div v-if="rc.settings[k].desired_at" class="text-[11px] text-ror-accent">等待 PC 套用</div>
        <div v-else-if="rc.settings[k].error" class="text-[11px] text-red-400 break-words">上次被拒絕：{{ rc.settings[k].error }}</div>
      </div>

      <Toggle v-if="field.type === 'bool'" v-model="rc.draft[k]" :label="field.label" />

      <select v-else-if="field.type === 'select'" v-model="rc.draft[k]" class="rc-input max-w-[65%]">
        <option v-for="o in rc.optionsFor(k)" :key="o" :value="o">{{ field.optionLabels?.[o] || o }}</option>
      </select>

      <input v-else-if="field.type === 'number'" type="number" inputmode="decimal" v-model.number="rc.draft[k]"
        :min="field.min" :max="field.max" :step="field.step" class="rc-input w-24 text-right shrink-0" />

      <div v-else-if="field.type === 'checks'" class="flex flex-wrap gap-1.5">
        <button v-for="[value, text] in checkOptions(k, rc.meta)" :key="value" @click="toggleCheck(value)"
          class="px-2.5 py-1.5 rounded-lg text-xs border transition"
          :class="(rc.draft[k] || []).includes(value) ? 'bg-ror-accent text-black border-ror-accent font-bold' : 'text-ror-muted border-ror-border'">
          {{ text }}
        </button>
      </div>

      <div v-else-if="field.type === 'secret'" class="flex gap-2">
        <input type="password" autocomplete="off" :value="rc.draft[k] || ''" @input="rc.draft[k] = $event.target.value.trim() || null"
          :placeholder="rc.draft[k] === '' ? '套用後會清除' : field.placeholder" class="rc-input flex-1 min-w-0" />
        <button v-if="rc.settings[k].current" @click="rc.draft[k] = rc.draft[k] === '' ? null : ''"
          class="px-3 rounded text-xs border border-ror-border shrink-0" :class="rc.draft[k] === '' ? 'text-red-300' : 'text-ror-muted'">
          {{ rc.draft[k] === '' ? '復原' : '清除' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { inject, computed } from 'vue'
import Toggle from './Toggle.vue'
import { FIELDS, checkOptions, normalize } from '../../utils/remoteConfig'

const props = defineProps({ k: { type: String, required: true } })
const rc = inject('rc')
const field = computed(() => FIELDS[props.k])

const toggleCheck = (value) => {
  const list = rc.draft[props.k] || []
  const next = list.includes(value) ? list.filter(x => x !== value) : [...list, value]
  rc.draft[props.k] = normalize(props.k, next)
}
</script>
