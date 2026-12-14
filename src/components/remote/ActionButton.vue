<template>
  <div v-if="rc.settings[action]">
    <button @click="run" :disabled="!!rc.settings[action].desired_at"
      class="w-full py-2.5 rounded-lg text-sm font-bold border transition disabled:opacity-40 active:scale-[0.99]"
      :class="danger ? 'text-red-300 border-red-500/40 bg-red-500/10' : 'text-white border-ror-border bg-white/5 hover:bg-white/10'">
      {{ rc.settings[action].desired_at ? '等待 PC 執行…' : label }}
    </button>
    <p v-if="!rc.settings[action].desired_at && rc.settings[action].error" class="text-[11px] text-red-400 mt-1 break-words">
      上次未完成：{{ rc.settings[action].error }}
    </p>
  </div>
</template>

<script setup>
import { inject } from 'vue'

const props = defineProps({
  action: { type: String, required: true },
  label: { type: String, required: true },
  confirmText: { type: String, default: '' },
  danger: Boolean
})
const rc = inject('rc')
const run = () => {
  if (props.confirmText && !confirm(props.confirmText)) return
  rc.sendAction(props.action, {}, props.label)
}
</script>
