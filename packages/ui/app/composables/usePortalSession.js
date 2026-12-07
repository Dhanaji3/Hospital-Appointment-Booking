export function usePortalSession(kind) {
  const auth = useAuth()
  const pending = ref(true)
  const error = ref('')
  const authorized = computed(() => !pending.value && !error.value && Boolean(auth.user.value) && (
    kind === 'patient' ? auth.user.value.role === 'patient' : ['clinician', 'admin', 'receptionist'].includes(auth.user.value.role)
  ))

  async function check() {
    pending.value = true
    error.value = ''
    try { await auth.load() }
    catch (cause) { error.value = apiError(cause, 'We could not check your session. Please try again.') }
    finally { pending.value = false }
  }

  function expire() {
    auth.user.value = null
    auth.loaded.value = true
    error.value = ''
  }

  onMounted(check)
  return { ...auth, pending, error, authorized, check, expire }
}