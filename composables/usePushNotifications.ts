const DISMISS_KEY = 'push-prompt-dismissed'

function urlBase64ToUint8Array (value: string) {
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  return Uint8Array.from(raw, (char) => char.charCodeAt(0))
}

function sameKey (current: BufferSource | null | undefined, expected: Uint8Array) {
  if (!current) return false
  const bytes = current instanceof ArrayBuffer
    ? new Uint8Array(current)
    : new Uint8Array(current.buffer, current.byteOffset, current.byteLength)
  if (bytes.byteLength !== expected.byteLength) return false
  return bytes.every((byte, index) => byte === expected[index])
}

/** Register this phone for consultation-start alerts. */
export function usePushNotifications () {
  const config = useRuntimeConfig()
  const token = useState<string | null>('auth.token')
  const tokenCookie = useCookie<string | null>('auth_token')
  const { user } = useAuth()

  const supported = ref(false)
  const permission = ref<NotificationPermission | 'unsupported'>('default')
  const registered = ref(false)
  const promptVisible = ref(false)
  const enabling = ref(false)
  const setupMessage = ref('')

  function authHeader () {
    return {
      Authorization: `Bearer ${token.value || tokenCookie.value || ''}`,
      Accept: 'application/json',
      'Content-Type': 'application/json'
    }
  }

  function refreshPermission () {
    supported.value = typeof window !== 'undefined'
      && 'serviceWorker' in navigator
      && 'PushManager' in window
      && 'Notification' in window
    permission.value = supported.value ? Notification.permission : 'unsupported'
    const dismissed = typeof window !== 'undefined' && window.localStorage.getItem(DISMISS_KEY) === '1'
    const patient = user.value?.role === 'patient'
    promptVisible.value = Boolean(supported.value && patient && !registered.value && permission.value !== 'denied' && (permission.value === 'granted' || !dismissed))
  }

  async function saveSubscription (subscription: PushSubscription) {
    const json = subscription.toJSON()
    await $fetch('/push/subscriptions', {
      baseURL: config.public.apiBase,
      method: 'POST',
      headers: authHeader(),
      body: {
        endpoint: json.endpoint,
        keys: json.keys,
        content_encoding: 'aes128gcm'
      }
    })
  }

  async function subscribe () {
    setupMessage.value = ''
    if (!supported.value || (!token.value && !tokenCookie.value)) return false
    const keyResponse = await $fetch<{ data?: { public_key?: string | null } }>('/push/public-key', {
      baseURL: config.public.apiBase,
      headers: authHeader()
    })
    const publicKey = keyResponse.data?.public_key
    if (!publicKey) {
      setupMessage.value = 'Phone alerts are not switched on for the service yet.'
      return false
    }

    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<ServiceWorkerRegistration | null>((resolve) => setTimeout(() => resolve(null), 8000))
    ])
    if (!registration?.pushManager) {
      setupMessage.value = 'This phone is still preparing notifications. Try again in a moment.'
      return false
    }

    const expectedKey = urlBase64ToUint8Array(publicKey)
    let subscription = await registration.pushManager.getSubscription()
    if (subscription && !sameKey(subscription.options?.applicationServerKey, expectedKey)) {
      await subscription.unsubscribe()
      subscription = null
    }
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: expectedKey
      })
    }
    await saveSubscription(subscription)
    registered.value = true
    refreshPermission()
    return true
  }

  async function enable () {
    if (!supported.value) return false
    enabling.value = true
    setupMessage.value = ''
    try {
      const result = permission.value === 'granted' ? 'granted' : await Notification.requestPermission()
      permission.value = result
      if (result !== 'granted') {
        setupMessage.value = 'Notifications stay off until this phone allows them.'
        refreshPermission()
        return false
      }
      return await subscribe()
    } catch {
      registered.value = false
      setupMessage.value = 'This phone could not be registered for alerts. Try again.'
      refreshPermission()
      return false
    } finally {
      enabling.value = false
    }
  }

  function dismissPrompt () {
    window.localStorage.setItem(DISMISS_KEY, '1')
    promptVisible.value = false
  }

  async function unsubscribe () {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
    try {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      if (!subscription) return
      const endpoint = subscription.endpoint
      await subscription.unsubscribe()
      if (token.value || tokenCookie.value) {
        await $fetch('/push/subscriptions', {
          baseURL: config.public.apiBase,
          method: 'DELETE',
          headers: authHeader(),
          body: { endpoint }
        })
      }
    } catch {
      // Signing out still continues when the phone cannot be unregistered.
    }
  }

  async function sync () {
    refreshPermission()
    if (permission.value === 'granted' && user.value?.role === 'patient') {
      try {
        await subscribe()
      } catch {
        registered.value = false
        setupMessage.value = 'This phone could not be registered for alerts. Try again.'
        refreshPermission()
      }
    }
  }

  return {
    supported,
    permission,
    registered,
    setupMessage,
    promptVisible,
    enabling,
    refreshPermission,
    enable,
    dismissPrompt,
    unsubscribe,
    sync
  }
}
