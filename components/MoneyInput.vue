<template>
  <div ref="field" class="w-full">
    <UInput
      :model-value="display"
      :placeholder="placeholder"
      :icon="icon"
      inputmode="numeric"
      autocomplete="off"
      @update:model-value="onModel"
    />
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  modelValue?: number | string | null
  placeholder?: string
  icon?: string
}>(), {
  modelValue: null,
  placeholder: '',
  icon: undefined
})

const emit = defineEmits<{
  'update:modelValue': [value: number | null]
}>()

const display = ref('')
const field = ref<HTMLElement | null>(null)

function groupDigits (digits: string) {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

function sanitize (raw: string) {
  const whole = raw.replace(/,/g, '').split('.')[0]?.replace(/\D/g, '') ?? ''
  return whole.replace(/^0+(?=\d)/, '')
}

function toNumber (digits: string) {
  if (!digits) return null
  const value = Number(digits)
  return Number.isFinite(value) ? value : null
}

function caretAfter (raw: string, cursor: number) {
  return groupDigits(sanitize(raw.slice(0, cursor))).length
}

function onModel (value: string | number) {
  const raw = String(value ?? '')
  const input = field.value?.querySelector('input')
  const cursor = input?.selectionStart ?? raw.length
  const digits = sanitize(raw)
  display.value = groupDigits(digits)
  emit('update:modelValue', toNumber(digits))
  const nextCaret = caretAfter(raw, cursor)
  nextTick(() => {
    const el = field.value?.querySelector('input')
    el?.setSelectionRange(nextCaret, nextCaret)
  })
}

watch(() => props.modelValue, (value) => {
  const incoming = value === '' || value == null ? null : Number(value)
  const current = toNumber(sanitize(display.value))
  if (incoming === current || (Number.isNaN(incoming) && current == null)) return
  display.value = incoming == null || Number.isNaN(incoming) ? '' : groupDigits(sanitize(String(incoming)))
}, { immediate: true })
</script>
