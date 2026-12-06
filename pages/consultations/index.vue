<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-gray-900 dark:text-white">My Consultations</h1>
      <p class="text-gray-600 dark:text-gray-300">
        <template v-if="doctorFilterName">
          Visits with {{ doctorFilterName }}.
          <NuxtLink :to="`/doctors/${doctorFilter}`" class="font-medium text-primary-600 hover:underline dark:text-primary-400">Back to profile</NuxtLink>
        </template>
        <template v-else>Track your upcoming and past consultations</template>
      </p>
    </div>

    <section>
      <UCard :ui="{ background: 'bg-white dark:bg-gray-900', ring: 'ring-1 ring-gray-200 dark:ring-gray-800' }">
        <div class="flex flex-col md:flex-row gap-3 md:items-end md:justify-between mb-4">
          <UFormGroup label="Status" class="w-full md:w-64">
            <USelectMenu v-model="statusFilter" :options="statusOptions" />
          </UFormGroup>

          <UButton to="/consultations/book" icon="i-lucide-calendar-plus">
            Book Consultation
          </UButton>
        </div>

        <UAlert
          v-if="errorMessage"
          icon="i-lucide-alert-triangle"
          color="red"
          variant="soft"
          :title="errorMessage"
        />

        <div v-else-if="loading" class="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
          Loading consultations...
        </div>

        <div v-else-if="consultations.length === 0" class="rounded-lg border border-dashed border-gray-300 dark:border-gray-700 p-8 text-center">
          <UIcon name="i-lucide-calendar" class="w-8 h-8 mx-auto text-gray-400 dark:text-gray-500 mb-3" />
          <h3 class="text-base font-semibold text-gray-900 dark:text-white">No consultations yet</h3>
          <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {{ doctorFilter ? 'You have no consultations with this doctor yet.' : 'Book your first consultation to get started.' }}
          </p>
        </div>

        <div v-else class="space-y-3">
          <UCard
            v-for="consultation in consultations"
            :key="consultation.id"
            :ui="{
              body: { padding: 'p-3 sm:p-4' },
              background: 'bg-gray-50 dark:bg-gray-800/60',
              ring: 'ring-1 ring-gray-200 dark:ring-gray-700'
            }"
          >
            <div class="grid items-center gap-3 lg:grid-cols-[11.5rem_minmax(0,1fr)_auto] lg:gap-x-6">
              <div class="flex items-start justify-between gap-3 lg:block">
                <div>
                  <p class="text-sm font-medium text-gray-900 dark:text-white">
                    {{ formatDateTime(consultation.scheduled_at) }}
                  </p>
                  <div v-if="consultation.consultation_number" class="mt-1.5">
                    <HumanIdBadge :value="consultation.consultation_number" />
                  </div>
                </div>
                <UBadge
                  class="shrink-0 lg:mt-2"
                  :color="statusColor(consultation.status)"
                  variant="soft"
                >
                  {{ consultation.status }}
                </UBadge>
              </div>

              <div class="min-w-0">
                <p class="flex min-w-0 items-center gap-2 font-semibold text-gray-900 dark:text-white">
                  <span class="truncate">{{ doctorLabel(consultation) }}</span>
                  <OnlineStatus v-if="consultation.doctor" :online="consultation.doctor.is_online" class="shrink-0" />
                </p>
                <p class="mt-0.5 flex items-center gap-1.5 text-sm capitalize text-gray-600 dark:text-gray-300">
                  <UIcon :name="typeIcon(consultation.consultation_type)" class="h-4 w-4 shrink-0" />
                  {{ consultation.consultation_type }} consultation
                </p>
                <div class="mt-1.5 flex min-w-0 gap-2 text-sm text-gray-600 dark:text-gray-300">
                  <span class="shrink-0 font-medium text-gray-500 dark:text-gray-400">Reason</span>
                  <div
                    class="line-clamp-2 min-w-0 [&_p]:m-0"
                    v-html="consultation.reason || 'No reason provided'"
                  />
                </div>
              </div>

              <div class="flex flex-wrap gap-2 lg:w-40 lg:flex-col">
                <UButton
                  v-if="consultation.status === 'scheduled'"
                  size="sm"
                  class="flex-1 justify-center lg:flex-none"
                  icon="i-lucide-log-in"
                  @click="openConsentModal(consultation)"
                >
                  Join
                </UButton>
                <UButton
                  :to="`/consultations/${consultation.id}`"
                  size="sm"
                  class="flex-1 justify-center lg:flex-none"
                  variant="outline"
                  icon="i-lucide-arrow-right"
                >
                  Details
                </UButton>
                <UButton
                  v-if="consultation.consultation_summary"
                  size="sm"
                  class="flex-1 justify-center lg:flex-none"
                  variant="outline"
                  icon="i-lucide-download"
                  :loading="downloadingSummary[consultation.id]"
                  title="Download clinical summary"
                  @click="downloadSummary(consultation)"
                >
                  Summary
                </UButton>
              </div>
            </div>
          </UCard>
        </div>
      </UCard>
    </section>

    <UModal v-model="showConsentModal" :ui="{ width: 'max-w-md' }">
      <UCard :ui="{ ring: '', divide: 'divide-y divide-gray-200 dark:divide-gray-800' }">
        <template #header>
          <h3 class="text-lg font-semibold text-gray-900 dark:text-white">Consent to consultation</h3>
        </template>
        <p class="text-sm text-gray-600 dark:text-gray-300">
          By joining this consultation you consent to the collection and use of your data (including voice and video where applicable) for the purpose of this consultation and related documentation, in line with our
          <NuxtLink to="/privacy" target="_blank" class="text-primary-600 dark:text-primary-400 hover:underline">Privacy Policy</NuxtLink>.
        </p>
        <template #footer>
          <div class="flex justify-end gap-2">
            <UButton variant="ghost" color="neutral" @click="showConsentModal = false">
              Cancel
            </UButton>
            <UButton
              icon="i-lucide-log-in"
              @click="onConsentAndJoin"
            >
              I agree & Join
            </UButton>
          </div>
        </template>
      </UCard>
    </UModal>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})

interface ConsultationItem {
  id: number
  consultation_number?: string | null
  scheduled_at: string
  consultation_type: 'text' | 'audio' | 'video'
  status: 'scheduled' | 'waiting' | 'completed' | 'cancelled'
  reason?: string
  consultation_summary?: {
    summary_of_history?: string
    differential_diagnosis?: string
    final_diagnosis?: string
    management_plan?: string
  }
  metadata?: {
    requested_category?: string
  }
  doctor?: {
    name?: string
    is_online?: boolean
  }
}

const config = useRuntimeConfig()
const route = useRoute()
const router = useRouter()
const tokenCookie = useCookie<string | null>('auth_token')
const { isApiReachable, hasApiStatusChecked } = useApiHealth()
const toast = useToast()
const { formatDateTime } = useDateFormat()

const showConsentModal = ref(false)
const consentConsultation = ref<ConsultationItem | null>(null)
const downloadingSummary = ref<Record<number, boolean>>({})

const loading = ref(true)
const errorMessage = ref('')
const retryWhenOnline = ref(false)
const reconnectRetryInProgress = ref(false)
const consultations = ref<ConsultationItem[]>([])
const statusFilter = ref<'all' | 'scheduled' | 'waiting' | 'completed' | 'cancelled'>('all')
const statusOptions = ['all', 'scheduled', 'waiting', 'completed', 'cancelled']
const doctorFilterName = ref('')

const doctorFilter = computed(() => {
  const raw = route.query.doctor
  const value = Array.isArray(raw) ? raw[0] : raw
  const id = Number(value)
  return Number.isFinite(id) && id > 0 ? id : null
})

const fetchConsultations = async (silent = false) => {
  if (!silent) {
    loading.value = true
    errorMessage.value = ''
  }

  try {
    const response = await $fetch<{ data: ConsultationItem[] }>('/consultations', {
      baseURL: config.public.apiBase,
      headers: {
        Authorization: `Bearer ${tokenCookie.value || ''}`,
        Accept: 'application/json'
      },
      query: {
        ...(statusFilter.value === 'all' ? {} : { status: statusFilter.value }),
        ...(doctorFilter.value ? { doctor_id: String(doctorFilter.value) } : {})
      }
    })

    consultations.value = (response.data || []).slice().sort((a, b) => {
      return new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime()
    })
    retryWhenOnline.value = false

    if (reconnectRetryInProgress.value) {
      toast.add({
        title: 'Connection restored',
        description: 'Consultations list has been refreshed.',
        color: 'green'
      })
    }
  } catch (error) {
    if (silent) return
    const err = error && typeof error === 'object' ? error : null

    if (hasApiStatusChecked.value && !isApiReachable.value) {
      retryWhenOnline.value = true
      errorMessage.value = 'API is currently unreachable. Consultations will retry when connection is restored.'
      return
    }

    if (err && 'data' in err && typeof err.data === 'string') {
      errorMessage.value = 'Unexpected non-JSON response from API. Please sign in again and retry.'
    } else {
      const message = err && 'data' in err && err.data && typeof err.data === 'object' && 'message' in err.data
        ? err.data.message
        : null
      errorMessage.value = typeof message === 'string' ? message : 'Unable to load consultations.'
    }
  } finally {
    if (!silent) loading.value = false
  }
}

const statusColor = (status: ConsultationItem['status']) => {
  if (status === 'scheduled') return 'blue'
  if (status === 'waiting') return 'amber'
  if (status === 'completed') return 'green'
  return 'gray'
}

function doctorLabel (consultation: ConsultationItem) {
  if (consultation.doctor?.name) return `Dr. ${consultation.doctor.name}`
  if (consultation.status === 'waiting') {
    return consultation.metadata?.requested_category
      ? `Assigned: ${consultation.metadata.requested_category}`
      : 'Pending doctor assignment'
  }
  return 'Unknown doctor'
}

function typeIcon (type: ConsultationItem['consultation_type']) {
  if (type === 'video') return 'i-lucide-video'
  if (type === 'audio') return 'i-lucide-phone'
  return 'i-lucide-message-square'
}

function openConsentModal (consultation: ConsultationItem) {
  consentConsultation.value = consultation
  showConsentModal.value = true
}

function onConsentAndJoin () {
  const id = consentConsultation.value?.id
  showConsentModal.value = false
  consentConsultation.value = null
  if (id) {
    router.push(`/consultations/${id}/room`)
  }
}

async function downloadSummary (consultation: ConsultationItem) {
  if (!consultation.consultation_summary) {
    toast.add({
      title: 'No clinical summary',
      description: 'This consultation does not have a clinical summary available.',
      color: 'amber'
    })
    return
  }

  downloadingSummary.value[consultation.id] = true
  
  try {
    const response = await $fetch(`/consultations/${consultation.id}/summary/download`, {
      baseURL: config.public.apiBase,
      headers: {
        Authorization: `Bearer ${tokenCookie.value || ''}`,
        Accept: 'application/json'
      }
    })

    // Create blob and download
    const blob = new Blob([response], { type: 'application/pdf' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `consultation-summary-${consultation.id}-${new Date().toISOString().split('T')[0]}.pdf`
    a.click()
    URL.revokeObjectURL(url)
    
    toast.add({
      title: 'Download successful',
      description: 'Clinical summary downloaded successfully.',
      color: 'green'
    })
  } catch (error) {
    toast.add({
      title: 'Download failed',
      description: 'Unable to download clinical summary. Please try again.',
      color: 'red'
    })
  } finally {
    downloadingSummary.value[consultation.id] = false
  }
}

async function loadDoctorFilterName () {
  if (!doctorFilter.value) {
    doctorFilterName.value = ''
    return
  }
  try {
    const response = await $fetch<{ data?: { name?: string } }>(`/doctors/${doctorFilter.value}`, {
      baseURL: config.public.apiBase,
      headers: {
        Authorization: `Bearer ${tokenCookie.value || ''}`,
        Accept: 'application/json'
      }
    })
    doctorFilterName.value = response.data?.name ? `Dr. ${response.data.name.replace(/^Dr\.?\s+/i, '')}` : ''
  } catch {
    doctorFilterName.value = ''
  }
}

watch(statusFilter, async () => {
  await fetchConsultations()
})

watch(doctorFilter, async () => {
  await Promise.all([fetchConsultations(), loadDoctorFilterName()])
})

let consultationRefreshTimer: ReturnType<typeof setInterval> | null = null

onMounted(async () => {
  await Promise.all([fetchConsultations(), loadDoctorFilterName()])
  consultationRefreshTimer = setInterval(() => { void fetchConsultations(true) }, 20000)
})

onUnmounted(() => {
  if (consultationRefreshTimer) clearInterval(consultationRefreshTimer)
})

watch([isApiReachable, hasApiStatusChecked], async ([reachable, checked]) => {
  if (checked && reachable && retryWhenOnline.value && !loading.value) {
    reconnectRetryInProgress.value = true
    await fetchConsultations()
    reconnectRetryInProgress.value = false
  }
})
</script>

