<template>
  <div
    class="relative flex h-full min-h-0 w-full flex-1 flex-col"
    :class="isCallActive ? 'bg-black' : 'bg-gray-50 text-gray-900 dark:bg-gray-950 dark:text-gray-100'"
  >
    <audio
      ref="remoteAudioRef"
      autoplay
      playsinline
      class="pointer-events-none absolute h-px w-px opacity-0"
    />
    <div
      v-if="!isCallActive"
      class="flex flex-1 items-center justify-center p-6 sm:p-8"
    >
      <div class="flex w-full max-w-2xl flex-col items-center rounded-2xl border border-gray-200 bg-white px-8 py-12 shadow-xl dark:border-gray-800 dark:bg-gray-900/95 sm:px-12 sm:py-16">
        <div class="mb-8 flex h-20 w-20 items-center justify-center rounded-full bg-gray-100 sm:h-24 sm:w-24 dark:bg-gray-800/80">
          <UIcon
            :name="video ? 'i-lucide-video' : 'i-lucide-phone'"
            class="h-10 w-10 text-gray-500 sm:h-12 sm:w-12 dark:text-gray-400"
          />
        </div>
        <div class="mb-8 space-y-2 text-center">
          <p class="text-lg font-semibold text-gray-900 sm:text-xl dark:text-gray-100">
            {{ video ? 'Video' : 'Audio' }} consultation
          </p>
          <p v-if="subtitle" class="text-xs font-semibold uppercase tracking-wide text-gray-500">
            {{ subtitleLabel }}
          </p>
          <p v-if="subtitle" class="font-mono text-base font-bold text-primary-600 sm:text-lg dark:text-primary-400">
            {{ subtitle }}
          </p>
          <p class="text-sm text-gray-500 dark:text-gray-400">
            With {{ peerName }} · Room {{ consultationId }}
          </p>
        </div>
        <slot name="prejoin" />
        <UAlert
          v-if="callError"
          color="red"
          variant="soft"
          :title="callError"
          class="mb-4 w-full max-w-sm"
        />
        <UButton
          :icon="video ? 'i-lucide-video' : 'i-lucide-phone'"
          size="lg"
          class="w-full min-w-[200px] sm:w-auto"
          :loading="isStarting || checkingDoctor"
          :disabled="isStarting || checkingDoctor"
          @click="joinCall"
        >
          {{ role === 'doctor' ? 'Start' : 'Join' }} {{ video ? 'video' : 'audio' }} call
        </UButton>
      </div>
    </div>

    <template v-else>
      <div class="relative min-h-0 flex-1">
        <VideoDisplay
          v-if="video"
          :key="remoteVideoKey"
          :stream="remoteVideoStream"
          muted
          class="absolute inset-0"
          video-class="h-full w-full bg-black object-contain"
        />

        <div
          v-if="!remoteVisible"
          class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black px-6 text-center"
        >
          <div class="flex h-24 w-24 items-center justify-center rounded-full bg-gray-800">
            <UIcon
              :name="video ? 'i-lucide-video' : 'i-lucide-phone'"
              class="h-10 w-10 text-gray-400"
            />
          </div>
          <p class="text-base font-medium text-gray-100">
            {{ statusText }}
          </p>
          <p class="max-w-sm text-sm text-gray-400">
            {{ video ? 'Your camera is on.' : 'Your microphone is on.' }}
            {{ peerName }} will appear here when they join.
          </p>
          <p v-if="callError" class="max-w-sm text-sm text-red-300">
            {{ callError }}
          </p>
        </div>
        <div
          v-else
          class="absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xs text-gray-100"
        >
          {{ statusText }}
        </div>

        <UAlert
          v-if="callError && remoteStream"
          color="red"
          variant="soft"
          :title="callError"
          class="absolute inset-x-3 top-12"
        />

        <div
          v-if="video && localStream && !isVideoOff"
          class="absolute bottom-3 right-3 z-20 h-28 w-20 overflow-hidden rounded-xl border border-white/20 shadow-lg sm:h-36 sm:w-28"
        >
          <VideoDisplay
            :stream="localStream"
            muted
            video-class="h-full w-full object-cover -scale-x-100"
          />
        </div>
      </div>

      <div class="flex shrink-0 flex-wrap items-center justify-center gap-2 border-t border-gray-200 bg-white p-3 pb-safe dark:border-gray-800 dark:bg-gray-900/95">
        <UButton
          :icon="isMuted ? 'i-lucide-mic-off' : 'i-lucide-mic'"
          :color="isMuted ? 'red' : 'neutral'"
          variant="soft"
          size="md"
          @click="toggleMute"
        >
          {{ isMuted ? 'Unmute' : 'Mute' }}
        </UButton>
        <UButton
          v-if="video"
          :icon="isVideoOff ? 'i-lucide-video-off' : 'i-lucide-video'"
          :color="isVideoOff ? 'red' : 'neutral'"
          variant="soft"
          size="md"
          @click="toggleVideo"
        >
          {{ isVideoOff ? 'Camera off' : 'Camera' }}
        </UButton>
        <UButton
          color="red"
          variant="soft"
          size="md"
          icon="i-lucide-phone-off"
          @click="hangUp"
        >
          End call
        </UButton>
        <slot />
      </div>
    </template>

    <UModal
      v-model="doctorNotStartedOpen"
      :ui="{
        container: 'flex min-h-full items-center justify-center text-center',
        padding: 'p-4',
        margin: 'my-0',
        base: 'relative flex flex-col overflow-hidden text-left',
        width: 'w-full sm:max-w-sm',
        background: 'bg-gray-950 dark:bg-gray-950',
        ring: 'ring-1 ring-white/10',
        rounded: 'rounded-3xl',
        shadow: 'shadow-2xl shadow-black/40'
      }"
    >
      <div class="relative px-6 py-8 text-center sm:px-8">
        <div class="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-primary-500/25 to-transparent" />
        <div class="relative mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-primary-500/15 ring-1 ring-primary-300/30">
          <UIcon
            :name="doctorInCall ? 'i-lucide-video' : 'i-lucide-hourglass'"
            class="h-8 w-8 text-primary-200"
          />
        </div>
        <h3 class="relative text-lg font-semibold text-white">
          {{ doctorInCall ? `${peerName} is ready` : `${peerName} hasn't started yet` }}
        </h3>
        <p class="relative mt-2 text-sm leading-relaxed text-gray-400">
          <template v-if="doctorInCall">
            The {{ video ? 'video' : 'audio' }} call is open. You can join now.
          </template>
          <template v-else>
            Stay on this page. You can join the {{ video ? 'video' : 'audio' }} call as soon as {{ peerName }} starts it.
          </template>
        </p>
        <div class="relative mt-6">
          <UButton
            v-if="doctorInCall"
            size="lg"
            block
            :icon="video ? 'i-lucide-video' : 'i-lucide-phone'"
            @click="joinCall"
          >
            Join {{ video ? 'video' : 'audio' }} call
          </UButton>
          <UButton
            v-else
            size="lg"
            block
            color="primary"
            @click="doctorNotStartedOpen = false"
          >
            I'll wait
          </UButton>
        </div>
      </div>
    </UModal>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  consultationId: string
  role: 'doctor' | 'patient'
  video: boolean
  peerName: string
  subtitle?: string
  subtitleLabel?: string
}>(), {
  subtitle: '',
  subtitleLabel: ''
})

const emit = defineEmits<{
  leave: []
}>()

const config = useRuntimeConfig()
const tokenCookie = useCookie<string | null>('auth_token')
const { token } = useAuth()
const remoteAudioRef = ref<HTMLAudioElement | null>(null)

const signalPath = computed(() => (
  props.role === 'doctor'
    ? `/doctor/consultations/${props.consultationId}/webrtc-signals`
    : `/consultations/${props.consultationId}/webrtc-signals`
))

function authHeaders () {
  return {
    Authorization: `Bearer ${token.value || tokenCookie.value || ''}`,
    Accept: 'application/json'
  }
}

async function fetchSignals (afterId?: number) {
  const response = await $fetch<{ data: Array<{ id: number; type: string; payload: Record<string, any>; created_at?: string }> }>(
    signalPath.value,
    {
      baseURL: config.public.apiBase,
      headers: authHeaders(),
      query: afterId ? { after_id: afterId } : undefined
    }
  )
  return response?.data ?? []
}

async function sendSignal (type: string, payload: Record<string, any>) {
  await $fetch(signalPath.value, {
    baseURL: config.public.apiBase,
    method: 'POST',
    headers: authHeaders(),
    body: { type, payload }
  })
}

async function getIceServers (): Promise<RTCIceServer[]> {
  const response = await $fetch<{ data: RTCIceServer[] }>('/webrtc/ice-servers', {
    baseURL: config.public.apiBase,
    headers: authHeaders()
  })
  const servers = Array.isArray(response?.data) ? response.data : []
  return servers.filter(server => server && server.urls)
}

const {
  localStream,
  remoteStream,
  remoteMediaReady,
  isCallActive,
  isStarting,
  isConnected,
  peerPresent,
  peerLeft,
  isMuted,
  isVideoOff,
  callError,
  connectionState,
  startCall,
  endCall,
  toggleMute,
  toggleVideo
} = useWebRtcCall(props.role, props.video, fetchSignals, sendSignal, getIceServers)

const remoteVisible = computed(() => props.video ? remoteMediaReady.value : Boolean(remoteStream.value))
const remoteVideoStream = computed(() => {
  const stream = remoteStream.value
  if (!stream) return null
  const tracks = stream.getVideoTracks()
  return tracks.length ? new MediaStream(tracks) : null
})
const remoteVideoKey = computed(() => (
  remoteStream.value?.getVideoTracks().map(track => track.id).join(',') || 'remote-video'
))

const statusText = computed(() => {
  if (peerLeft.value) return `${props.peerName} left the call`
  if (isConnected.value) return 'Connected'
  if (connectionState.value === 'disconnected') return 'Reconnecting…'
  if (peerPresent.value) return 'Connecting…'
  return `Waiting for ${props.peerName} to join`
})

let remoteAudioKey = ''

function playRemoteAudio () {
  const audio = remoteAudioRef.value
  if (!audio) return
  const tracks = remoteStream.value?.getAudioTracks() ?? []
  const key = tracks.map(track => track.id).join(',')
  if (key !== remoteAudioKey) {
    remoteAudioKey = key
    audio.src = ''
    audio.srcObject = tracks.length ? new MediaStream(tracks) : null
  }
  if (audio.srcObject) void audio.play().catch(() => {})
}

watch(remoteStream, playRemoteAudio)

const doctorInCall = ref(false)
const doctorNotStartedOpen = ref(false)
const checkingDoctor = ref(false)
let lobbyTimer: ReturnType<typeof setInterval> | null = null

function doctorHasStarted (signals: Array<{ id: number; type: string }>) {
  const session = signals.filter(signal => signal.type === 'ready' || signal.type === 'offer' || signal.type === 'leave')
  if (!session.length) return false
  const latest = session.reduce((current, signal) => signal.id > current.id ? signal : current)
  return latest.type !== 'leave'
}

async function refreshDoctorPresence () {
  if (props.role !== 'patient' || isCallActive.value) return
  try {
    const signals = await fetchSignals()
    doctorInCall.value = doctorHasStarted(signals)
  } catch {
    // Keep the last result and try again on the next poll.
  }
}

function watchForDoctor () {
  if (props.role !== 'patient' || lobbyTimer) return
  void refreshDoctorPresence()
  lobbyTimer = setInterval(() => { void refreshDoctorPresence() }, 2000)
}

async function joinCall () {
  playRemoteAudio()
  if (props.role === 'doctor') {
    await startCall()
    return
  }
  if (checkingDoctor.value || isStarting.value) return
  checkingDoctor.value = true
  try {
    await refreshDoctorPresence()
  } finally {
    checkingDoctor.value = false
  }
  if (!doctorInCall.value) {
    doctorNotStartedOpen.value = true
    return
  }
  doctorNotStartedOpen.value = false
  await startCall()
}

onMounted(watchForDoctor)

onUnmounted(() => {
  if (lobbyTimer) clearInterval(lobbyTimer)
  lobbyTimer = null
})

async function hangUp () {
  await endCall()
  doctorInCall.value = false
  void refreshDoctorPresence()
  emit('leave')
}
</script>
