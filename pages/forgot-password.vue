<script setup lang="ts">
definePageMeta({ layout: false })

const route = useRoute()
await navigateTo({
  path: '/auth/forgot-password',
  query: route.query,
  hash: route.hash
}, { replace: true })
</script>
