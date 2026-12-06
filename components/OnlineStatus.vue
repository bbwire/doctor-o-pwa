<template>
  <span
    class="inline-flex items-center gap-1.5 text-xs font-medium"
    :class="online ? 'text-emerald-700 dark:text-emerald-300' : 'text-gray-500 dark:text-gray-400'"
  >
    <span class="h-2 w-2 shrink-0 rounded-full" :class="online ? 'bg-emerald-500' : 'bg-gray-400'" />
    {{ online ? 'Online' : 'Offline' }}
  </span>
</template>

<script setup lang="ts">
defineProps<{
  online?: boolean
}>()
</script>
