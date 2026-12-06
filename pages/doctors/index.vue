<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-gray-900 dark:text-white">Doctors</h1>
      <p class="text-gray-600 dark:text-gray-300">Browse clinicians, open a profile, then book or review your visits with them.</p>
    </div>

    <UAlert
      v-if="errorMessage"
      icon="i-lucide-alert-triangle"
      color="red"
      variant="soft"
      :title="errorMessage"
    />

    <div class="flex flex-col gap-3 sm:flex-row">
      <UInput v-model="search" icon="i-lucide-search" placeholder="Search by name" class="sm:max-w-xs" />
      <USelectMenu
        v-model="speciality"
        :options="specialityOptions"
        option-attribute="label"
        value-attribute="value"
        placeholder="All specialities"
        class="sm:w-64"
      />
    </div>

    <div v-if="loading" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="n in 6" :key="n" class="h-40 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-800" />
    </div>

    <p v-else-if="!visibleDoctors.length" class="rounded-xl border border-dashed border-gray-300 px-4 py-10 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
      No doctors match this search.
    </p>

    <div v-else class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <NuxtLink
        v-for="doctor in visibleDoctors"
        :key="doctor.id"
        :to="`/doctors/${doctor.id}`"
        class="flex gap-3 rounded-2xl border border-gray-200 bg-white p-4 transition hover:border-primary-300 hover:shadow-lg dark:border-gray-800 dark:bg-gray-900 dark:hover:border-primary-700"
      >
        <div class="relative shrink-0">
          <img
            v-if="photoUrl(doctor)"
            :src="photoUrl(doctor)"
            :alt="doctor.name"
            class="h-16 w-16 rounded-xl object-cover ring-2 ring-gray-100 dark:ring-gray-800"
            @error="broken[doctor.id] = true"
          >
          <div
            v-else
            class="flex h-16 w-16 items-center justify-center rounded-xl bg-primary-100 text-base font-bold text-primary-800 dark:bg-primary-900 dark:text-primary-200"
          >
            {{ initials(doctor.name) }}
          </div>
          <span
            class="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-white dark:ring-gray-900"
            :class="doctor.is_online ? 'bg-emerald-500' : 'bg-gray-400'"
          />
        </div>
        <div class="min-w-0 flex-1">
          <p class="font-semibold text-gray-900 dark:text-white">{{ doctor.name }}</p>
          <OnlineStatus :online="doctor.is_online" />
          <p v-if="doctor.speciality" class="mt-1 text-sm capitalize text-gray-600 dark:text-gray-300">
            {{ doctor.speciality }}
          </p>
          <p v-if="doctor.institution" class="truncate text-xs text-gray-500 dark:text-gray-400">
            {{ doctor.institution }}
          </p>
          <p class="mt-2 text-sm font-semibold text-primary-700 dark:text-primary-300">
            {{ formatFee(doctor.effective_consultation_fee) }}
          </p>
        </div>
      </NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})

interface DoctorCard {
  id: number
  name: string
  speciality?: string | null
  institution?: string | null
  profile_photo_url?: string | null
  effective_consultation_fee?: number | null
  is_online?: boolean
}

const { user } = useAuth()
if (user.value?.role === 'doctor') {
  await navigateTo('/doctor/dashboard')
}

const config = useRuntimeConfig()
const tokenCookie = useCookie<string | null>('auth_token')

const loading = ref(true)
const errorMessage = ref('')
const search = ref('')
const speciality = ref('all')
const doctors = ref<DoctorCard[]>([])
const broken = reactive<Record<number, boolean>>({})

const specialityOptions = computed(() => {
  const names = [...new Set(doctors.value.map(doctor => doctor.speciality).filter(Boolean))] as string[]
  return [{ label: 'All specialities', value: 'all' }, ...names.sort().map(name => ({ label: name, value: name }))]
})

const visibleDoctors = computed(() => {
  const term = search.value.trim().toLowerCase()
  return doctors.value
    .filter((doctor) => {
      if (speciality.value !== 'all' && doctor.speciality !== speciality.value) return false
      if (!term) return true
      return doctor.name.toLowerCase().includes(term) || (doctor.speciality || '').toLowerCase().includes(term)
    })
    .slice()
    .sort((a, b) => Number(Boolean(b.is_online)) - Number(Boolean(a.is_online)) || a.name.localeCompare(b.name))
})

function initials (name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function photoUrl (doctor: DoctorCard) {
  if (broken[doctor.id] || !doctor.profile_photo_url) return ''
  return doctor.profile_photo_url
}

function formatFee (fee?: number | null) {
  if (fee == null || Number.isNaN(Number(fee))) return 'Fee on booking'
  return new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 }).format(fee)
}

async function load (silent = false) {
  if (!silent) {
    loading.value = true
    errorMessage.value = ''
  }
  try {
    const response = await $fetch<{ data: DoctorCard[] }>('/doctors', {
      baseURL: config.public.apiBase,
      headers: {
        Authorization: `Bearer ${tokenCookie.value || ''}`,
        Accept: 'application/json'
      }
    })
    doctors.value = Array.isArray(response.data) ? response.data : []
  } catch (error: any) {
    if (!silent) errorMessage.value = error?.data?.message || 'Unable to load doctors.'
  } finally {
    if (!silent) loading.value = false
  }
}

let refreshTimer: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  load()
  refreshTimer = setInterval(() => { void load(true) }, 20000)
})

onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer)
})
</script>
