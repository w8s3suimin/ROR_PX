<template>
  <button type="button" role="switch" :aria-checked="!!modelValue" :aria-label="label" @click="$emit('update:modelValue', !modelValue)"
    class="relative w-12 h-7 rounded-full transition shrink-0" :class="modelValue ? 'bg-green-500' : 'bg-gray-600'">
    <span class="absolute top-1 w-5 h-5 rounded-full bg-white transition-all" :class="modelValue ? 'left-6' : 'left-1'"></span>
  </button>
</template>

<script setup>
defineProps({ modelValue: Boolean, label: { type: String, default: '' } })
defineEmits(['update:modelValue'])
</script>
