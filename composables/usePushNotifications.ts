const DISMISS_KEY = 'push-prompt-dismissed'

function urlBase64ToUint8Array (value: string) {
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  return Uint8Array.from(raw, (char) => char.charCodeAt(0))
}

/** Register this phone for consultation-start alerts. */
export function usePushNotifications () {
  const config = useRuntimeConfig()
  const token = useState<string | null>('auth.token')
  const tokenCookie = useCookie<string | null>('auth_token')
  const { user } = useAuth()

  const supported = ref(false)
  const permission = ref<NotificationPermission | 'unsupported'>('default')
  const promptVisible = ref(false)
  const enabling = ref(false)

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
    promptVisible.value = supported.value
      && user.value?.role === 'patient'
      && permission.value === 'default'
      && !dismissed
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
    if (!supported.value || (!token.value && !tokenCookie.value)) return false
    const keyResponse = await $fetch<{ data?: { public_key?: string | null } }>('/push/public-key', {
      baseURL: config.public.apiBase,
      headers: authHeader()
    })
    const publicKey = keyResponse.data?.public_key
    if (!publicKey) return false

    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<ServiceWorkerRegistration | null>((resolve) => setTimeout(() => resolve(null), 4000))
    ])
    if (!registration) return false
    let subscription = await registration.pushManager.getSubscription()
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey)
      })
    }
    await saveSubscription(subscription)
    refreshPermission()
    return true
  }

  async function enable () {
    if (!supported.value) return false
    enabling.value = true
    try {
      const result = await Notification.requestPermission()
      permission.value = result
      if (result !== 'granted') {
        refreshPermission()
        return false
      }
      return await subscribe()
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
        // The next visit can register the phone again.
      }
    }
  }

  return {
    supported,
    permission,
    promptVisible,
    enabling,
    refreshPermission,
    enable,
    dismissPrompt,
    unsubscribe,
    sync
  }
}
