/** Keeps a signed-in doctor marked online while this app is open and visible. */
export function useDoctorPresence () {
  const { user, token } = useAuth()
  const tokenCookie = useCookie<string | null>('auth_token')
  const config = useRuntimeConfig()
  let timer: ReturnType<typeof setInterval> | null = null

  function authToken () {
    return token.value || tokenCookie.value || ''
  }

  async function ping () {
    const active = authToken()
    if (!active || user.value?.role !== 'doctor') return
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return

    try {
      await $fetch('/doctor/presence', {
        method: 'POST',
        baseURL: config.public.apiBase || 'http://localhost:8000/api/v1',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${active}`
        }
      })
    } catch {
      // Presence is a hint. The next check-in can succeed.
    }
  }

  function stop () {
    if (timer) clearInterval(timer)
    timer = null
  }

  function start () {
    stop()
    if (user.value?.role !== 'doctor') return
    void ping()
    timer = setInterval(() => { void ping() }, 25000)
  }

  function onVisibility () {
    if (document.visibilityState === 'visible') start()
    else stop()
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', onVisibility)
    start()
  })

  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', onVisibility)
    stop()
  })

  watch(() => user.value?.role, () => start())
}
