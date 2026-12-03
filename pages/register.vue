<script setup lang="ts">
definePageMeta({ layout: false })

const route = useRoute()
await navigateTo({
  path: '/auth/register',
  query: route.query,
  hash: route.hash
}, { replace: true })
</script>
