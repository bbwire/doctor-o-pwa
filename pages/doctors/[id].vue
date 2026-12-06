<template>
  <div class="space-y-6">
    <UButton to="/doctors" variant="ghost" icon="i-lucide-arrow-left" size="sm">
      All doctors
    </UButton>

    <UAlert
      v-if="errorMessage"
      icon="i-lucide-alert-triangle"
      color="red"
      variant="soft"
      :title="errorMessage"
    />

    <div v-if="loading" class="flex justify-center py-16">
      <UIcon name="i-lucide-loader-2" class="h-8 w-8 animate-spin text-gray-400" />
    </div>

    <template v-else-if="doctor">
      <UCard :ui="{ background: 'bg-white dark:bg-gray-900', ring: 'ring-1 ring-gray-200 dark:ring-gray-800' }">
        <div class="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div class="relative shrink-0">
            <img
              v-if="photoUrl"
              :src="photoUrl"
              :alt="doctor.name"
              class="h-24 w-24 rounded-2xl object-cover ring-2 ring-gray-100 dark:ring-gray-800"
              @error="photoBroken = true"
            >
            <div
              v-else
              class="flex h-24 w-24 items-center justify-center rounded-2xl bg-primary-100 text-2xl font-bold text-primary-800 dark:bg-primary-900 dark:text-primary-200"
            >
              {{ initials(doctor.name) }}
            </div>
          </div>
          <div class="min-w-0 flex-1 space-y-2">
            <div class="flex flex-wrap items-center gap-2">
              <h1 class="text-2xl font-bold text-gray-900 dark:text-white">{{ doctor.name }}</h1>
              <OnlineStatus :online="doctor.is_online" />
            </div>
            <p v-if="doctor.speciality" class="text-gray-600 dark:text-gray-300">{{ doctor.speciality }}</p>
            <p class="text-lg font-semibold text-primary-700 dark:text-primary-300">
              {{ formatFee(doctor.effective_consultation_fee) }}
              <span class="text-sm font-normal text-gray-500 dark:text-gray-400">per consultation</span>
            </p>
            <div class="flex flex-wrap gap-2 pt-1">
              <UButton :to="`/consultations/book?doctor=${doctor.id}`" icon="i-lucide-calendar-plus">
                Book this doctor
              </UButton>
              <UButton variant="soft" icon="i-lucide-calendar-days" @click="scrollToVisits">
                Your consultations
              </UButton>
            </div>
          </div>
        </div>

        <dl class="mt-6 grid gap-4 border-t border-gray-100 pt-6 sm:grid-cols-2 dark:border-gray-800">
          <div v-if="doctor.institution">
            <dt class="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">Institution</dt>
            <dd class="mt-1 text-gray-900 dark:text-white">{{ doctor.institution }}</dd>
          </div>
          <div v-if="hours">
            <dt class="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">Usual hours</dt>
            <dd class="mt-1 text-gray-900 dark:text-white">{{ hours }}</dd>
          </div>
          <div v-if="doctor.professional_number">
            <dt class="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">Professional number</dt>
            <dd class="mt-1 font-mono text-gray-900 dark:text-white">{{ doctor.professional_number }}</dd>
          </div>
          <div v-if="doctor.license_number">
            <dt class="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">Licence</dt>
            <dd class="mt-1 text-gray-900 dark:text-white">
              {{ doctor.license_number }}
              <span v-if="doctor.regulatory_council"> · {{ doctor.regulatory_council }}</span>
            </dd>
          </div>
        </dl>

        <div v-if="doctor.bio" class="mt-6">
          <h2 class="text-sm font-semibold text-gray-900 dark:text-white">About</h2>
          <p class="mt-1 whitespace-pre-line text-sm text-gray-600 dark:text-gray-300">{{ doctor.bio }}</p>
        </div>

        <div v-if="doctor.qualifications?.length" class="mt-6">
          <h2 class="text-sm font-semibold text-gray-900 dark:text-white">Qualifications</h2>
          <ul class="mt-2 space-y-1 text-sm text-gray-600 dark:text-gray-300">
            <li v-for="item in doctor.qualifications" :key="item">{{ item }}</li>
          </ul>
        </div>
      </UCard>

      <section id="visits">
        <div class="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white">Your consultations</h2>
            <p class="text-sm text-gray-500 dark:text-gray-400">Visits you have booked with {{ doctor.name }}.</p>
          </div>
          <UButton :to="`/consultations?doctor=${doctor.id}`" variant="ghost" size="sm" icon="i-lucide-list">
            Open full list
          </UButton>
        </div>

        <div v-if="visitsLoading" class="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
          Loading consultations...
        </div>
        <p v-else-if="!visits.length" class="rounded-xl border border-dashed border-gray-300 px-4 py-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
          You have no consultations with this doctor yet.
        </p>
        <div v-else class="space-y-3">
          <UCard
            v-for="visit in visits"
            :key="visit.id"
            :ui="{ body: { padding: 'p-3 sm:p-4' }, background: 'bg-white dark:bg-gray-900', ring: 'ring-1 ring-gray-200 dark:ring-gray-800' }"
          >
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="min-w-0">
                <p class="font-medium text-gray-900 dark:text-white">{{ formatWhen(visit.scheduled_at) }}</p>
                <p class="mt-0.5 text-sm capitalize text-gray-600 dark:text-gray-300">{{ visit.consultation_type }} consultation</p>
                <p v-if="visit.reason" class="mt-1 line-clamp-2 text-sm text-gray-500 dark:text-gray-400">{{ plainReason(visit.reason) }}</p>
              </div>
              <div class="flex items-center gap-2">
                <UBadge :color="statusColor(visit.status)" variant="soft">{{ visit.status }}</UBadge>
                <UButton :to="`/consultations/${visit.id}`" size="sm" variant="outline" icon="i-lucide-arrow-right">
                  View
                </UButton>
              </div>
            </div>
          </UCard>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})

interface DoctorProfile {
  id: number
  name: string
  speciality?: string | null
  institution?: string | null
  professional_number?: string | null
  license_number?: string | null
  regulatory_council?: string | null
  bio?: string | null
  qualifications?: string[]
  availability_start_time?: string | null
  availability_end_time?: string | null
  profile_photo_url?: string | null
  effective_consultation_fee?: number | null
  is_online?: boolean
}

interface Visit {
  id: number
  scheduled_at: string
  consultation_type: string
  status: string
  reason?: string
}

const { user } = useAuth()
if (user.value?.role === 'doctor') {
  await navigateTo('/doctor/dashboard')
}

const route = useRoute()
const config = useRuntimeConfig()
const tokenCookie = useCookie<string | null>('auth_token')

const loading = ref(true)
const visitsLoading = ref(true)
const errorMessage = ref('')
const doctor = ref<DoctorProfile | null>(null)
const visits = ref<Visit[]>([])
const photoBroken = ref(false)

const photoUrl = computed(() => (photoBroken.value ? '' : doctor.value?.profile_photo_url || ''))

const hours = computed(() => {
  const start = doctor.value?.availability_start_time
  const end = doctor.value?.availability_end_time
  if (!start || !end) return ''
  return `${start} – ${end}`
})

function headers () {
  return {
    Authorization: `Bearer ${tokenCookie.value || ''}`,
    Accept: 'application/json'
  }
}

function initials (name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function formatFee (fee?: number | null) {
  if (fee == null || Number.isNaN(Number(fee))) return 'Fee confirmed at booking'
  return new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 }).format(fee)
}

function formatWhen (value: string) {
  return value ? new Date(value).toLocaleString() : '—'
}

function plainReason (value: string) {
  return value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

function statusColor (status: string) {
  if (status === 'scheduled') return 'blue'
  if (status === 'waiting') return 'amber'
  if (status === 'completed') return 'green'
  return 'gray'
}

function scrollToVisits () {
  document.getElementById('visits')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

async function loadDoctor (silent = false) {
  if (!silent) {
    loading.value = true
    errorMessage.value = ''
  }
  try {
    const response = await $fetch<{ data: DoctorProfile }>(`/doctors/${route.params.id}`, {
      baseURL: config.public.apiBase,
      headers: headers()
    })
    doctor.value = response.data
  } catch (error: any) {
    if (!silent) {
      doctor.value = null
      errorMessage.value = error?.data?.message || 'This doctor is not available.'
    }
  } finally {
    if (!silent) loading.value = false
  }
}

async function loadVisits () {
  visitsLoading.value = true
  try {
    const response = await $fetch<{ data: Visit[] }>('/consultations', {
      baseURL: config.public.apiBase,
      headers: headers(),
      query: { doctor_id: String(route.params.id), per_page: '20' }
    })
    visits.value = Array.isArray(response.data) ? response.data : []
  } catch {
    visits.value = []
  } finally {
    visitsLoading.value = false
  }
}

let refreshTimer: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  loadDoctor()
  loadVisits()
  refreshTimer = setInterval(() => { void loadDoctor(true) }, 20000)
})

onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer)
})

watch(() => route.params.id, () => {
  photoBroken.value = false
  loadDoctor()
  loadVisits()
})
</script>
