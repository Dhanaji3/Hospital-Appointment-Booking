<script setup>
const props = defineProps({ kind: { type: String, required: true } })
const route = useRoute()
const session = usePortalSession(props.kind)
const { user, pending, error, authorized } = session
const signingOut = ref(false)
const signedOut = ref(false)
const sessionEnded = ref(false)
const logoutError = ref('')
const base = `/${props.kind}/`
const loginTarget = computed(() => ({ path: '/login', query: { redirect: `${base}${route.fullPath.replace(/^\//, '')}` } }))
const sessionKey = computed(() => `${user.value?.id}:${user.value?.role}:${user.value?.doctorId || ''}`)

watch(user, (next, previous) => {
  if (previous && !next && !signedOut.value) sessionEnded.value = true
  else if (next) sessionEnded.value = false
})

async function logout() {
  if (signingOut.value) return
  signingOut.value = true
  signedOut.value = true
  logoutError.value = ''
  try {
    await session.logout()
    session.expire()
  } catch (cause) {
    if (isUnauthorized(cause)) session.expire()
    else logoutError.value = apiError(cause, 'Sign out could not be completed. Your private view has been cleared; please retry signing out.')
  } finally { signingOut.value = false }
}
</script>

<template>
  <section class="portal-workspace container" :aria-label="kind === 'patient' ? 'Patient portal' : 'Staff portal'">
    <div class="portal-bar">
      <NuxtLink class="portal-wordmark" to="/"><span aria-hidden="true"><AppIcon name="activity" aria-hidden="true" /></span> {{ kind === 'patient' ? 'Your care space' : 'Care team workspace' }}</NuxtLink>
      <div class="portal-bar-actions">
        <span v-if="authorized && !signedOut" class="portal-user"><AppIcon name="user" aria-hidden="true" /> {{ user.name }} <span class="portal-role">{{ user.role }}</span></span>
        <button v-if="user || logoutError" type="button" class="button button-small button-outline" :disabled="signingOut" @click="logout"><AppIcon name="log-out" aria-hidden="true" /> {{ signingOut ? 'Signing out…' : logoutError ? 'Retry sign out' : 'Sign out' }}</button>
      </div>
    </div>
    <div v-if="logoutError" class="portal-notice portal-notice-error" role="alert"><AppIcon name="circle-alert" aria-hidden="true" /> {{ logoutError }}</div>
    <div v-if="sessionEnded && !signedOut" class="portal-notice portal-notice-error" role="alert"><AppIcon name="lock" aria-hidden="true" /> Your session ended or your access changed. Your private view has been cleared. Please sign in again to continue.</div>
    <AppState v-if="pending" loading />
    <AppState v-else-if="error && !signedOut" :error="error" @retry="session.check" />
    <AppState v-else-if="signedOut" :loading="signingOut" :title="logoutError ? 'Your private view is closed' : 'You’re signed out'" :description="logoutError ? 'The server session may still be active. Retry sign out above before leaving a shared device.' : 'Thank you for taking care with us. You can sign in again whenever you need.'">
      <NuxtLink v-if="!logoutError" class="button mt-20" to="/login">Back to sign in <AppIcon name="arrow-right" aria-hidden="true" /></NuxtLink>
    </AppState>
    <AppState v-else-if="!user" title="A little privacy for your care" description="Sign in to securely view your appointments and manage your next visit.">
      <div class="actions portal-center-actions mt-20"><NuxtLink class="button" :to="loginTarget"><AppIcon name="lock" aria-hidden="true" /> {{ kind === 'staff' ? 'Staff sign in' : 'Sign in to continue' }}</NuxtLink><NuxtLink v-if="kind === 'patient'" class="button button-outline" to="/register">Create an account <AppIcon name="arrow-right" aria-hidden="true" /></NuxtLink></div>
    </AppState>
    <AppState v-else-if="!authorized" title="This account belongs in another portal" :description="kind === 'staff' ? 'A clinician, receptionist, or administrator account is required. No schedule data has been loaded.' : 'A patient account is required here. No appointment data has been loaded.'">
      <a class="button mt-20" :href="user.role === 'patient' ? '/patient/' : '/staff/'">Open your portal <AppIcon name="arrow-up-right" aria-hidden="true" /></a>
    </AppState>
    <template v-else>
      <nav class="portal-tabs" :aria-label="kind === 'patient' ? 'Patient navigation' : 'Staff navigation'">
        <NuxtLink to="/" exact-active-class="is-active" :aria-current="route.path === '/' ? 'page' : undefined"><AppIcon :name="kind === 'patient' ? 'grid' : 'calendar-days'" aria-hidden="true" /> {{ kind === 'patient' ? 'Overview' : 'Daily schedule' }}</NuxtLink>
        <NuxtLink v-if="kind === 'patient'" to="/book" active-class="is-active"><AppIcon name="plus" aria-hidden="true" /> Book a visit <AppIcon name="arrow-up-right" aria-hidden="true" /></NuxtLink>
        <a href="/doctors"><AppIcon name="stethoscope" aria-hidden="true" /> Doctor directory <AppIcon name="arrow-up-right" aria-hidden="true" /></a>
      </nav>
      <div :key="sessionKey"><slot :session="session" /></div>
    </template>
    <p class="portal-privacy-note"><AppIcon name="shield-check" aria-hidden="true" /> Private workspace. All appointment times are shown in UTC. For urgent medical help, contact your local emergency service.</p>
  </section>
</template>