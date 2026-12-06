<template>
  <div class="min-h-screen min-h-[100dvh] bg-gray-50 text-gray-900 dark:bg-gray-950 dark:text-gray-100">
    <header class="sticky top-0 z-50 flex h-14 items-center justify-center border-b border-gray-200/80 bg-white/80 backdrop-blur dark:border-gray-800 dark:bg-gray-900/80 safe-area-top safe-area-top-balance">
      <div class="w-full max-w-6xl mx-auto px-4 sm:px-6 flex h-14 items-center justify-between gap-3 sm:gap-4">
        <NuxtLink to="/" class="flex items-center shrink-0" aria-label="Dr. O — Home">
          <AppLogo height-class="h-11 sm:h-12" width-class="w-auto max-w-[min(88vw,16rem)] sm:max-w-[17rem]" />
        </NuxtLink>

        <nav v-if="user" class="hidden md:flex items-center gap-1 flex-1">
          <template v-if="user.role === 'doctor'">
            <NuxtLink
              to="/doctor/dashboard"
              class="nav-link"
              :class="{ 'nav-link-active': isNavActive('/doctor/dashboard', true) }"
            >
              Dashboard
            </NuxtLink>
            <NuxtLink
              to="/doctor/consultations"
              class="nav-link"
              :class="{ 'nav-link-active': isNavActive('/doctor/consultations', false) }"
            >
              Consultations
            </NuxtLink>
            <NuxtLink
              to="/doctor/prescriptions"
              class="nav-link"
              :class="{ 'nav-link-active': isNavActive('/doctor/prescriptions', false) }"
            >
              Prescriptions
            </NuxtLink>
          </template>
          <template v-else>
            <NuxtLink
              to="/dashboard"
              class="nav-link"
              :class="{ 'nav-link-active': isNavActive('/dashboard', true) }"
            >
              Dashboard
            </NuxtLink>
            <NuxtLink
              to="/doctors"
              class="nav-link"
              :class="{ 'nav-link-active': isNavActive('/doctors', false) }"
            >
              Doctors
            </NuxtLink>
            <NuxtLink
              to="/consultations/book"
              class="nav-link"
              :class="{ 'nav-link-active': isNavActive('/consultations/book', true) }"
            >
              Book
            </NuxtLink>
            <NuxtLink
              to="/consultations"
              class="nav-link"
              :class="{ 'nav-link-active': isNavActive('/consultations', false) }"
            >
              Consultations
            </NuxtLink>
            <NuxtLink
              to="/prescriptions"
              class="nav-link"
              :class="{ 'nav-link-active': isNavActive('/prescriptions', false) }"
            >
              Prescriptions
            </NuxtLink>
          </template>
          <NuxtLink
            to="/notifications"
            class="nav-link"
            :class="{ 'nav-link-active': isNavActive('/notifications', false) }"
          >
            Notifications
          </NuxtLink>
        </nav>


        <div class="flex items-center gap-2 shrink-0">
          <NuxtLink
            v-if="user && user.role === 'patient'"
            to="/wallet"
            class="inline-flex items-center gap-1.5 rounded-full border border-primary-500/70 bg-primary-50/80 px-2.5 py-1 text-[11px] font-medium text-primary-700 shadow-sm dark:border-primary-700/70 dark:bg-primary-900/40 dark:text-primary-100"
          >
            <UIcon name="i-lucide-wallet" class="w-3.5 h-3.5" />
            <span class="tabular-nums">
              {{ headerWalletLabel }}
            </span>
          </NuxtLink>
          <NuxtLink
            v-if="user && user.role === 'doctor'"
            to="/doctor/wallet"
            class="inline-flex items-center gap-1.5 rounded-full border border-primary-500/70 bg-primary-50/80 px-2.5 py-1 text-[11px] font-medium text-primary-700 shadow-sm dark:border-primary-700/70 dark:bg-primary-900/40 dark:text-primary-100"
          >
            <UIcon name="i-lucide-wallet" class="w-3.5 h-3.5" />
            <span class="tabular-nums">
              {{ headerDoctorWalletLabel }}
            </span>
          </NuxtLink>
          <UButton
            :icon="isDark ? 'i-lucide-sun-medium' : 'i-lucide-moon-star'"
            variant="ghost"
            size="sm"
            color="neutral"
            aria-label="Toggle theme"
            @click="toggleTheme"
          />
          <UButton
            v-if="!user"
            to="/auth/login"
            variant="ghost"
          >
            Sign In
          </UButton>
          <UButton
            v-if="!user"
            to="/auth/register"
          >
            Get Started
          </UButton>
          <template v-else>
            <div class="relative">
              <button
                type="button"
                class="relative inline-flex rounded-md p-1.5 text-gray-500 transition hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-200"
                :aria-expanded="notificationsOpen"
                aria-haspopup="menu"
                aria-label="Notifications"
                @click="toggleNotifications"
              >
                <UIcon name="i-lucide-bell" class="h-5 w-5" />
                <span
                  v-if="hasUnreadNotifications"
                  class="pointer-events-none absolute right-1 top-1 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-gray-950"
                />
              </button>
              <Teleport to="body">
              <button
                v-if="notificationsOpen"
                type="button"
                class="fixed inset-0 z-[70] cursor-default"
                aria-label="Close notifications"
                @click="notificationsOpen = false"
              />
              <div
                v-if="notificationsOpen"
                class="fixed right-3 z-[80] flex max-h-[min(32rem,calc(100dvh-3.5rem-env(safe-area-inset-top,0px)-6rem))] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl top-[calc(3.5rem+env(safe-area-inset-top,0px)+0.5rem)] dark:border-gray-700 dark:bg-gray-900"
                role="menu"
              >
                <div class="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-3 dark:border-gray-800">
                  <p class="text-sm font-semibold text-gray-900 dark:text-white">
                    Notifications
                  </p>
                  <NuxtLink
                    to="/notifications"
                    class="text-xs font-medium text-primary-600 hover:text-primary-500 dark:text-primary-400"
                    @click="notificationsOpen = false"
                  >
                    View all
                  </NuxtLink>
                </div>
                <p
                  v-if="!recentNotifications.length"
                  class="px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400"
                >
                  No notifications yet
                </p>
                <ul v-else class="min-h-0 flex-1 overflow-y-auto">
                  <li
                    v-for="item in recentNotifications.slice(0, 6)"
                    :key="item.id"
                    class="border-b border-gray-100 last:border-b-0 dark:border-gray-800"
                  >
                    <NuxtLink
                      :to="notificationTarget(item)"
                      class="flex items-start gap-3 px-4 py-3 transition hover:bg-gray-50 dark:hover:bg-gray-800/80"
                      :class="item.read_at ? '' : 'bg-primary-50/70 dark:bg-primary-950/30'"
                      @click="notificationsOpen = false"
                    >
                      <span
                        class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                        :class="item.read_at
                          ? 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                          : 'bg-primary-500/15 text-primary-600 dark:text-primary-300'"
                      >
                        <UIcon name="i-lucide-bell" class="h-4 w-4" />
                      </span>
                      <span class="min-w-0 flex-1">
                        <span class="flex items-start justify-between gap-2">
                          <span class="text-sm font-medium leading-5 text-gray-900 dark:text-white">
                            {{ item.title }}
                          </span>
                          <span
                            v-if="!item.read_at"
                            class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary-500"
                          />
                        </span>
                        <span
                          v-if="item.body"
                          class="mt-0.5 line-clamp-2 block text-xs leading-5 text-gray-500 dark:text-gray-400"
                        >
                          {{ item.body }}
                        </span>
                        <span class="mt-1 block text-[11px] text-gray-400 dark:text-gray-500">
                          {{ formatDateTime(item.created_at) }}
                        </span>
                      </span>
                    </NuxtLink>
                  </li>
                </ul>
              </div>
              </Teleport>
            </div>
            <div class="relative">
              <button
                type="button"
                class="flex items-center gap-2 rounded-full border border-gray-200 bg-white py-1 pl-1 pr-2 text-left shadow-sm transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:hover:bg-gray-800"
                :aria-expanded="profileMenuOpen"
                aria-haspopup="menu"
                aria-label="Account menu"
                @click="toggleProfile"
              >
                <UAvatar
                  :alt="user?.name || 'User'"
                  :src="headerAvatarSrc"
                  size="sm"
                />
                <span class="hidden min-w-0 sm:block">
                  <span class="block max-w-[9rem] truncate text-xs font-semibold text-gray-900 dark:text-white">
                    {{ user?.name || 'Account' }}
                  </span>
                  <span class="block text-[10px] font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    {{ userRoleLabel }}
                  </span>
                </span>
                <UIcon name="i-lucide-chevron-down" class="h-3.5 w-3.5 shrink-0 text-gray-500" />
              </button>
              <Teleport to="body">
              <button
                v-if="profileMenuOpen"
                type="button"
                class="fixed inset-0 z-[70] cursor-default"
                aria-label="Close account menu"
                @click="profileMenuOpen = false"
              />
              <div
                v-if="profileMenuOpen"
                class="fixed right-3 z-[80] max-h-[calc(100dvh-3.5rem-env(safe-area-inset-top,0px)-6rem)] w-[min(18rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-gray-200 bg-white p-2 shadow-lg top-[calc(3.5rem+env(safe-area-inset-top,0px)+0.5rem)] dark:border-gray-700 dark:bg-gray-900"
                role="menu"
              >
                <div class="flex items-center gap-3 px-2 py-2">
                  <UAvatar
                    :alt="user?.name || 'User'"
                    :src="headerAvatarSrc"
                    size="md"
                  />
                  <div class="min-w-0">
                    <p class="truncate text-sm font-semibold text-gray-900 dark:text-white">
                      {{ user?.name || 'Account' }}
                    </p>
                    <p class="truncate text-xs text-gray-500 dark:text-gray-400">
                      {{ user?.email }}
                    </p>
                    <p v-if="user?.patient_number" class="truncate font-mono text-xs text-primary-600 dark:text-primary-300">
                      {{ user.patient_number }}
                    </p>
                    <p class="text-[11px] font-medium uppercase tracking-wide text-gray-400">
                      {{ userRoleLabel }}
                    </p>
                  </div>
                </div>
                <div class="my-1 border-t border-gray-200 dark:border-gray-800" />
                <NuxtLink
                  to="/profile"
                  class="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800"
                  role="menuitem"
                  @click="profileMenuOpen = false"
                >
                  <UIcon name="i-lucide-user" class="h-4 w-4" />
                  Profile
                </NuxtLink>
                <NuxtLink
                  v-if="user?.role === 'patient'"
                  to="/wallet"
                  class="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800"
                  role="menuitem"
                  @click="profileMenuOpen = false"
                >
                  <UIcon name="i-lucide-wallet" class="h-4 w-4" />
                  Wallet
                </NuxtLink>
                <NuxtLink
                  v-if="user?.role === 'doctor'"
                  to="/doctor/wallet"
                  class="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800"
                  role="menuitem"
                  @click="profileMenuOpen = false"
                >
                  <UIcon name="i-lucide-wallet" class="h-4 w-4" />
                  Revenue
                </NuxtLink>
                <button
                  type="button"
                  class="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                  role="menuitem"
                  @click="askSignOut"
                >
                  <UIcon name="i-lucide-log-out" class="h-4 w-4" />
                  Sign out
                </button>
              </div>
              </Teleport>
            </div>
          </template>
        </div>
      </div>
    </header>

    <NuxtLink
      v-if="showDoctorProfileReminder"
      to="/profile"
      class="block border-b border-amber-200/60 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-900/20 hover:bg-amber-100/80 dark:hover:bg-amber-900/30 transition-colors cursor-pointer"
    >
      <div class="max-w-6xl mx-auto px-4 sm:px-6 py-3">
        <UAlert
          color="amber"
          icon="i-lucide-alert-circle"
          variant="soft"
          title="Complete your doctor profile"
          :description="doctorProfileReminder"
        />
      </div>
    </NuxtLink>

    <NuxtLink
      v-if="user && user.role === 'patient' && showLowCreditReminder"
      to="/wallet"
      class="block border-b border-amber-200/60 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-900/20 hover:bg-amber-100/80 dark:hover:bg-amber-900/30 transition-colors cursor-pointer"
    >
      <div class="max-w-6xl mx-auto px-4 sm:px-6 py-3">
        <UAlert
          color="amber"
          icon="i-lucide-wallet"
          variant="soft"
          title="Wallet credit running low"
          description="Top up your wallet so you can book consultations without interruption."
        />
      </div>
    </NuxtLink>

    <div
      v-if="promptVisible"
      class="border-b border-primary-200/70 bg-primary-50/90 dark:border-primary-800/70 dark:bg-primary-950/40"
    >
      <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <p class="text-sm text-primary-900 dark:text-primary-100">
          {{ pushSetupMessage || 'Turn on notifications so this phone alerts you when your doctor starts a video, audio, or text consultation.' }}
        </p>
        <div class="flex gap-2">
          <UButton size="sm" :loading="enablingPush" @click="enablePush">
            {{ pushPermission === 'granted' ? 'Try again' : 'Turn on' }}
          </UButton>
          <UButton size="sm" variant="ghost" color="neutral" @click="dismissPrompt">
            Not now
          </UButton>
        </div>
      </div>
    </div>

    <main class="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6 pb-safe" :class="user ? 'pb-20 md:pb-6' : ''">
      <slot />
    </main>

    <!-- Mobile bottom nav -->
    <nav
      v-if="user"
      class="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-gray-200/80 bg-white/95 backdrop-blur dark:border-gray-800 dark:bg-gray-900/95 safe-area-bottom shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] dark:shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.2)]"
    >
      <div class="flex items-center justify-around h-14 md:h-16 px-1">
        <NuxtLink
          v-for="item in mobileNavItems"
          :key="item.to"
          :to="item.to"
          class="flex flex-col items-center justify-center gap-1 min-w-0 flex-1 py-2 px-1 rounded-xl transition-colors duration-150 -mx-1"
          :class="isMobileNavActive(item)
            ? 'text-primary-600 dark:text-primary-400 bg-primary-50/80 dark:bg-primary-900/20'
            : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 active:bg-gray-100 dark:active:bg-gray-800/50'"
        >
          <UIcon :name="item.icon" class="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
          <span class="text-[10px] font-medium truncate max-w-[4rem]">{{ item.label }}</span>
        </NuxtLink>
      </div>
    </nav>

    <footer class="border-t border-gray-200 dark:border-gray-800 py-4 mt-6 sm:mt-10 safe-area-bottom" :class="user ? 'mb-20 md:mb-0' : ''">
      <div class="max-w-6xl mx-auto px-4 sm:px-6 text-sm text-gray-500 dark:text-gray-400 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4">
        <div class="flex items-center gap-2">
          <AppLogo height-class="h-8 sm:h-9" width-class="w-auto max-w-[12rem]" />
          <span class="sr-only">Dr. O Medical Services</span>
        </div>
        <span class="hidden sm:inline">·</span>
        <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <NuxtLink to="/about" class="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">About Us</NuxtLink>
          <NuxtLink to="/terms" class="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">Terms</NuxtLink>
          <NuxtLink to="/privacy" class="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">Privacy Policy</NuxtLink>
          <NuxtLink to="/contact" class="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">Contact Us</NuxtLink>
        </div>
      </div>
    </footer>

    <UModal
      v-model="callAlertOpen"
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
        <div class="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-primary-500/30 to-transparent" />
        <div class="relative mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-primary-500/15 ring-1 ring-primary-300/30">
          <UIcon
            :name="callAlertText ? 'i-lucide-message-square' : (callAlertVideo ? 'i-lucide-video' : 'i-lucide-phone')"
            class="h-8 w-8 text-primary-200"
          />
        </div>
        <h3 class="relative text-lg font-semibold text-white">
          {{ callAlertTitle }}
        </h3>
        <p class="relative mt-2 text-sm leading-relaxed text-gray-400">
          {{ callAlertDoctor }} is ready. Join the {{ callAlertKindLabel }} consultation now.
        </p>
        <div class="relative mt-6 flex flex-col gap-2">
          <UButton
            size="lg"
            block
            :icon="callAlertText ? 'i-lucide-message-square' : (callAlertVideo ? 'i-lucide-video' : 'i-lucide-phone')"
            @click="joinStartedCall"
          >
            Join {{ callAlertKindLabel }} consultation
          </UButton>
          <UButton
            size="lg"
            block
            color="neutral"
            variant="ghost"
            class="text-gray-300"
            @click="dismissCallAlert"
          >
            Not now
          </UButton>
        </div>
      </div>
    </UModal>

    <UModal v-model="signOutOpen">
      <div class="space-y-4 p-6">
        <h3 class="text-lg font-semibold text-gray-900 dark:text-white">
          Sign out?
        </h3>
        <p class="text-sm text-gray-500 dark:text-gray-400">
          You will need to sign in again to book a visit, join a consultation, or view your records.
        </p>
        <div class="flex justify-end gap-2 pt-2">
          <UButton
            variant="outline"
            color="neutral"
            :disabled="signingOut"
            @click="signOutOpen = false"
          >
            Stay signed in
          </UButton>
          <UButton
            color="red"
            :loading="signingOut"
            @click="confirmSignOut"
          >
            Sign out
          </UButton>
        </div>
      </div>
    </UModal>
  </div>
</template>

<script setup>
const { user, logout, token } = useAuth()
const {
  promptVisible,
  permission: pushPermission,
  setupMessage: pushSetupMessage,
  enabling: enablingPush,
  enable: enablePush,
  dismissPrompt,
  unsubscribe: unsubscribePush,
  sync: syncPush
} = usePushNotifications()
const { resolvePublicFileUrl } = useResolvePublicFileUrl()
const route = useRoute()
const router = useRouter()
const config = useRuntimeConfig()
const tokenCookie = useCookie('auth_token')

const theme = useState('theme', () => 'light')
const isDark = computed(() => theme.value === 'dark')

const headerWalletBalance = ref(null)
const headerWalletLoading = ref(false)
const headerDoctorWalletBalance = ref(null)
const headerDoctorWalletLoading = ref(false)

/** UGX below which we show "running low" reminder to patients */
const LOW_CREDIT_THRESHOLD_UGX = 10000

const headerAvatarSrc = computed(() => {
  const u = user.value?.profile_photo_url
  if (!u) return undefined
  const resolved = resolvePublicFileUrl(u)
  return resolved || undefined
})

const showLowCreditReminder = computed(() => {
  if (!user.value || user.value.role !== 'patient') return false
  const balance = headerWalletBalance.value
  if (balance === null || typeof balance !== 'number') return false
  return balance < LOW_CREDIT_THRESHOLD_UGX
})

const headerWalletLabel = computed(() => {
  if (!user.value || user.value.role !== 'patient') {
    return ''
  }
  if (headerWalletLoading.value && headerWalletBalance.value === null) {
    return 'Wallet …'
  }
  const value = Number(headerWalletBalance.value ?? 0)
  if (Number.isNaN(value)) return 'Wallet UGX 0'
  return `Wallet ${new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value)}`
})

const headerDoctorWalletLabel = computed(() => {
  if (!user.value || user.value.role !== 'doctor') {
    return ''
  }
  if (headerDoctorWalletLoading.value && headerDoctorWalletBalance.value === null) {
    return 'Revenue …'
  }
  const value = Number(headerDoctorWalletBalance.value ?? 0)
  if (Number.isNaN(value)) return 'Revenue UGX 0'
  return `Revenue ${new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value)}`
})

async function fetchHeaderWallet () {
  if (!user.value || user.value.role !== 'patient') return
  headerWalletLoading.value = true
  try {
    const res = await $fetch('/wallet', {
      baseURL: config.public.apiBase,
      headers: {
        Authorization: `Bearer ${token.value || tokenCookie.value || ''}`,
        Accept: 'application/json'
      }
    })
    headerWalletBalance.value = typeof res?.data?.balance === 'number' ? res.data.balance : 0
  } catch {
    // keep previous balance or null
  } finally {
    headerWalletLoading.value = false
  }
}

async function fetchHeaderDoctorWallet () {
  if (!user.value || user.value.role !== 'doctor') return
  headerDoctorWalletLoading.value = true
  try {
    const res = await $fetch('/doctor/wallet', {
      baseURL: config.public.apiBase,
      headers: {
        Authorization: `Bearer ${token.value || tokenCookie.value || ''}`,
        Accept: 'application/json'
      }
    })
    headerDoctorWalletBalance.value = typeof res?.data?.balance === 'number' ? res.data.balance : 0
  } catch {
    // keep previous balance or null
  } finally {
    headerDoctorWalletLoading.value = false
  }
}

function toggleTheme () {
  theme.value = isDark.value ? 'light' : 'dark'
}

function isNavActive (path, exact) {
  const current = route.path
  if (exact) return current === path
  if (path === '/consultations') {
    return current === '/consultations' || (current.startsWith('/consultations/') && !current.startsWith('/consultations/book'))
  }
  return current === path || current.startsWith(path + '/')
}

const recentNotifications = useState('layout.recentNotifications', () => [])
const hasUnreadNotifications = computed(() => (recentNotifications.value || []).some(n => !n.read_at))
const dismissedCallAlerts = useState('layout.dismissedCallAlerts', () => [])
const callAlertOpen = ref(false)
const callAlert = ref(null)

const callAlertKind = computed(() => callAlert.value?.data?.consultation_type || 'video')
const callAlertVideo = computed(() => callAlertKind.value === 'video')
const callAlertText = computed(() => callAlertKind.value === 'text')
const callAlertKindLabel = computed(() => callAlertText.value ? 'text' : (callAlertVideo.value ? 'video' : 'audio'))
const callAlertTitle = computed(() => callAlertText.value ? 'Text consultation started' : (callAlertVideo.value ? 'Video call started' : 'Audio call started'))
const callAlertDoctor = computed(() => callAlert.value?.data?.doctor_name || 'Your doctor')

function notificationIsRecent (item) {
  const at = new Date(item?.created_at || 0).getTime()
  return Number.isFinite(at) && Date.now() - at < 5 * 60 * 1000
}

async function doctorIsInCall (consultationId) {
  try {
    const res = await $fetch(`/consultations/${consultationId}/webrtc-signals`, {
      baseURL: config.public.apiBase,
      headers: {
        Authorization: `Bearer ${token.value || tokenCookie.value || ''}`,
        Accept: 'application/json'
      }
    })
    const signals = Array.isArray(res?.data) ? res.data : []
    const session = signals.filter(signal => signal.type === 'ready' || signal.type === 'offer' || signal.type === 'leave')
    if (!session.length) return false
    const latest = session.reduce((current, signal) => signal.id > current.id ? signal : current)
    return latest.type !== 'leave'
  } catch {
    return false
  }
}

let callAlertCheck = 0

watch(recentNotifications, async (list) => {
  if (!user.value || user.value.role === 'doctor' || callAlertOpen.value) return
  const next = (list || []).find((item) => {
    return item?.type === 'consultation_started'
      && !item.read_at
      && item.data?.consultation_id
      && notificationIsRecent(item)
      && !dismissedCallAlerts.value.includes(item.id)
  })
  if (!next) return
  const ticket = ++callAlertCheck
  if (next.data?.consultation_type !== 'text') {
    const live = await doctorIsInCall(next.data.consultation_id)
    if (ticket !== callAlertCheck || callAlertOpen.value || !live) return
  } else if (ticket !== callAlertCheck || callAlertOpen.value) {
    return
  }
  callAlert.value = next
  callAlertOpen.value = true
})

function dismissCallAlert () {
  const id = callAlert.value?.id
  if (id && !dismissedCallAlerts.value.includes(id)) {
    dismissedCallAlerts.value = [...dismissedCallAlerts.value, id]
  }
  callAlertOpen.value = false
}

watch(callAlertOpen, (open) => {
  if (open) return
  const id = callAlert.value?.id
  if (id && !dismissedCallAlerts.value.includes(id)) {
    dismissedCallAlerts.value = [...dismissedCallAlerts.value, id]
  }
})

async function joinStartedCall () {
  const alert = callAlert.value
  const consultationId = alert?.data?.consultation_id
  dismissCallAlert()
  if (alert?.id) {
    try {
      await $fetch(`/notifications/${alert.id}`, {
        baseURL: config.public.apiBase,
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token.value || tokenCookie.value || ''}`,
          Accept: 'application/json'
        }
      })
      recentNotifications.value = (recentNotifications.value || []).map((item) => (
        item.id === alert.id ? { ...item, read_at: new Date().toISOString() } : item
      ))
    } catch {
      // The consultation page is still the place to join.
    }
  }
  if (consultationId) {
    await navigateTo(`/consultations/${consultationId}?join=1`)
  }
}

const { formatDateTime } = useDateFormat()

function notificationTarget (item) {
  const consultationId = item?.data?.consultation_id
  if (!consultationId) return '/notifications'
  return user.value?.role === 'doctor'
    ? `/doctor/consultations/${consultationId}`
    : `/consultations/${consultationId}`
}

async function fetchRecentNotifications () {
  if (!user.value) return
  try {
    const res = await $fetch('/notifications', {
      baseURL: config.public.apiBase,
      query: { per_page: '5' },
      headers: {
        Authorization: `Bearer ${token.value || tokenCookie.value || ''}`,
        Accept: 'application/json'
      }
    })
    const data = res?.data ?? []
    recentNotifications.value = Array.isArray(data) ? data : []
  } catch {
    recentNotifications.value = []
  }
}

const doctorAcademicDocuments = useState('doctor.academicDocuments', () => null)

const requiredDoctorDocuments = [
  { key: 'o_level', label: 'O level certificate' },
  { key: 'a_level', label: 'A level certificate' },
  { key: 'bachelors', label: "Bachelor's degree" },
  { key: 'medical_council_registration', label: 'medical council registration' },
  { key: 'annual_practicing_license', label: 'annual practicing license' },
  { key: 'cv', label: 'CV' }
]

function currentDoctorDocuments () {
  if (Array.isArray(doctorAcademicDocuments.value)) return doctorAcademicDocuments.value
  const fromUser = user.value?.healthcare_professional?.academic_documents
  return Array.isArray(fromUser) ? fromUser : null
}

const doctorProfileGaps = computed(() => {
  if (!user.value || user.value.role !== 'doctor') return []
  const documents = currentDoctorDocuments()
  if (!documents) return []

  const profile = user.value.healthcare_professional || {}
  const gaps = []
  if (!String(profile.speciality || '').trim()) gaps.push('speciality')
  if (!String(profile.license_number || '').trim()) gaps.push('licence number')

  const uploaded = new Set(documents.map(doc => doc?.type).filter(Boolean))
  for (const doc of requiredDoctorDocuments) {
    if (!uploaded.has(doc.key)) gaps.push(doc.label)
  }
  return gaps
})

const showDoctorProfileReminder = computed(() => doctorProfileGaps.value.length > 0)

const doctorProfileReminder = computed(() => {
  const gaps = doctorProfileGaps.value
  if (!gaps.length) return ''
  return `Add your ${gaps.join(', ')} so we can review and approve your account.`
})

async function fetchDoctorAcademicDocuments () {
  if (!user.value || user.value.role !== 'doctor') {
    doctorAcademicDocuments.value = null
    return
  }
  try {
    const res = await $fetch('/doctor/academic-documents', {
      baseURL: config.public.apiBase,
      headers: {
        Authorization: `Bearer ${token.value || tokenCookie.value || ''}`,
        Accept: 'application/json'
      }
    })
    doctorAcademicDocuments.value = Array.isArray(res?.data) ? res.data : []
  } catch {
    if (!Array.isArray(doctorAcademicDocuments.value)) {
      doctorAcademicDocuments.value = []
    }
  }
}

watch(user, (u) => {
  if (u) {
    fetchRecentNotifications()
    fetchHeaderWallet()
    fetchHeaderDoctorWallet()
    fetchDoctorAcademicDocuments()
  } else {
    doctorAcademicDocuments.value = null
  }
}, { immediate: true })

let notificationPoll = null
onMounted(() => {
  notificationPoll = setInterval(() => {
    if (user.value) fetchRecentNotifications()
  }, 15000)
  syncPush()
  if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
    navigator.serviceWorker.addEventListener('message', onPushMessage)
  }
})
function onPushMessage (event) {
  const path = event?.data?.type === 'consultation-started' ? event.data.url : ''
  if (path) navigateTo(path)
}

onUnmounted(() => {
  if (notificationPoll) clearInterval(notificationPoll)
  if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
    navigator.serviceWorker.removeEventListener('message', onPushMessage)
  }
})

watch(() => user.value?.id, () => {
  syncPush()
})

const patientNavItems = [
  { label: 'Home', icon: 'i-lucide-layout-dashboard', to: '/dashboard' },
  { label: 'Doctors', icon: 'i-lucide-stethoscope', to: '/doctors' },
  { label: 'Book', icon: 'i-lucide-calendar-plus', to: '/consultations/book' },
  { label: 'Visits', icon: 'i-lucide-calendar-days', to: '/consultations' },
  { label: 'Rx', icon: 'i-lucide-file-text', to: '/prescriptions' }
]

const doctorNavItems = [
  { label: 'Home', icon: 'i-lucide-layout-dashboard', to: '/doctor/dashboard' },
  { label: 'Visits', icon: 'i-lucide-calendar-days', to: '/doctor/consultations' },
  { label: 'Revenue', icon: 'i-lucide-wallet', to: '/doctor/wallet' },
  { label: 'Rx', icon: 'i-lucide-file-text', to: '/doctor/prescriptions' }
]

const mobileNavItems = computed(() => {
  return user.value?.role === 'doctor' ? doctorNavItems : patientNavItems
})

const profileMenuOpen = ref(false)
const notificationsOpen = ref(false)
const signOutOpen = ref(false)
const signingOut = ref(false)

function toggleNotifications () {
  profileMenuOpen.value = false
  notificationsOpen.value = !notificationsOpen.value
}

function toggleProfile () {
  notificationsOpen.value = false
  profileMenuOpen.value = !profileMenuOpen.value
}

watch(() => route.fullPath, () => {
  profileMenuOpen.value = false
  notificationsOpen.value = false
})

const userRoleLabel = computed(() => {
  if (!user.value) return ''
  return user.value.role === 'doctor' ? 'Healthcare professional' : 'Patient'
})

function askSignOut () {
  profileMenuOpen.value = false
  signOutOpen.value = true
}

async function confirmSignOut () {
  if (signingOut.value) return
  signingOut.value = true
  try {
    await unsubscribePush()
    await logout()
    signOutOpen.value = false
    await router.push('/auth/login')
  } finally {
    signingOut.value = false
  }
}

function isMobileNavActive (item) {
  const path = item.to
  if (path === '/consultations' || path === '/doctor/consultations') {
    const current = route.path
    if (path === '/consultations') {
      return current === '/consultations' || (current.startsWith('/consultations/') && !current.startsWith('/consultations/book'))
    }
    return current === '/doctor/consultations' || current.startsWith('/doctor/consultations/')
  }
  if (path === '/dashboard' || path === '/doctor/dashboard') {
    return route.path === path
  }
  return route.path === path || route.path.startsWith(path + '/')
}

</script>

<style scoped>
.nav-link {
  @apply px-3 py-2 rounded-md text-sm font-medium text-gray-600 dark:text-gray-400
    transition-colors duration-150
    hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-gray-100;
}
.nav-link-active {
  @apply bg-primary-50 text-primary-700 dark:bg-primary-900/25 dark:text-primary-300
    hover:bg-primary-100 hover:text-primary-800 dark:hover:bg-primary-900/40 dark:hover:text-primary-200;
}
</style>
