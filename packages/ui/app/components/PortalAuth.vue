<script setup>
const props = defineProps({ kind: { type: String, required: true }, register: Boolean })
const route = useRoute()
const config = useRuntimeConfig()
const session = usePortalSession(props.kind)
const { user, pending: checking, error: sessionError, authorized } = session
const name = ref('')
const email = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')
const logoutFailed = ref(false)
const formHeading = ref(null)
let alive = true
const base = `/${props.kind}/`
const destination = computed(() => {
  const target = safePortalRedirect(route.query.redirect, base)
  const url = new URL(target, 'https://asterwell.invalid')
  if (!url.pathname.startsWith(base)) return base
  // Only actual landing pages are allowed; never return to an auth page.
  const allowed = props.kind === 'patient' ? ['/patient/', '/patient/book', '/patient/book/'] : ['/staff/']
  return allowed.includes(url.pathname) ? `${url.pathname}${url.search}` : base
})
const authQuery = computed(() => route.query.redirect ? { redirect: destination.value } : {})
const demoEmails = computed(() => props.kind === 'patient' ? ['patient@demo.asterwell.test'] : ['staff@demo.asterwell.test', 'clinician@demo.asterwell.test'])

function continueToPortal() {
  if (import.meta.client && authorized.value && !busy.value) window.location.assign(destination.value)
}

async function submit() {
  if (busy.value || checking.value || user.value || logoutFailed.value) return
  busy.value = true
  error.value = ''
  try {
    if (props.register) await session.register({ name: name.value.trim(), email: email.value.trim(), password: password.value })
    else await session.login({ email: email.value.trim(), password: password.value })
    if (!alive) return
    password.value = ''
    if (authorized.value) window.location.assign(destination.value)
    else error.value = 'This account does not have access to this portal. Sign out below to use another account.'
  } catch (cause) {
    if (!alive) return
    password.value = ''
    if (isUnauthorized(cause)) session.expire()
    error.value = apiError(cause, props.register ? 'Your account could not be created. Please try again.' : 'Sign in failed. Check your email and password, then try again.')
  } finally {
    if (alive) {
      busy.value = false
      if (error.value) nextTick(() => formHeading.value?.focus())
    }
  }
}

async function logout() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await session.logout()
    session.expire()
    logoutFailed.value = false
  } catch (cause) {
    if (isUnauthorized(cause)) { session.expire(); logoutFailed.value = false }
    else { logoutFailed.value = true; error.value = apiError(cause, 'We could not sign you out. Please retry before using another account.') }
  } finally { busy.value = false }
}

onBeforeUnmount(() => { alive = false; password.value = '' })
</script>

<template>
  <section class="portal-auth container">
    <aside class="portal-auth-story">
      <span class="eyebrow"><AppIcon name="activity" aria-hidden="true" /> {{ kind === 'patient' ? 'YOUR CARE, CONNECTED' : 'FOR THE PEOPLE WHO CARE' }}</span>
      <h1>{{ kind === 'patient' ? 'A calmer way to care for you.' : 'More time for what matters.' }}</h1>
      <p>{{ kind === 'patient' ? 'Your next appointment. Your trusted specialists. One simple, thoughtful space to bring it all together.' : 'A clear view of your day, thoughtfully organized. Manage availability and keep your care team moving together.' }}</p>
      <div class="portal-auth-art" aria-hidden="true"><span><AppIcon name="activity" aria-hidden="true" /></span><i></i><b>Care begins with connection.</b></div>
      <ul class="portal-auth-highlights">
        <li class="portal-auth-highlight"><AppIcon name="calendar-days" aria-hidden="true" /><div><strong>{{ kind === 'patient' ? 'Your next visit, in view' : 'A clear view of the day' }}</strong><p>{{ kind === 'patient' ? 'Book a specialist and manage upcoming visits.' : 'Review bookings and manage availability.' }}</p></div></li>
        <li class="portal-auth-highlight"><AppIcon name="lock" aria-hidden="true" /><div><strong>Your workspace. Your access.</strong><p>{{ kind === 'patient' ? 'Appointment details for your signed-in account.' : 'Schedule access matched to your care team role.' }}</p></div></li>
      </ul>
      <a class="text-link" href="/">Back to Asterwell <AppIcon name="arrow-up-right" aria-hidden="true" /></a>
    </aside>
    <div class="portal-auth-panel">
      <span class="portal-kicker"><AppIcon :name="kind === 'patient' ? 'user' : 'users'" aria-hidden="true" /> {{ kind === 'patient' ? 'PATIENT PORTAL' : 'STAFF PORTAL' }}</span>
      <h2 ref="formHeading" tabindex="-1">{{ register ? 'Let’s get to know you.' : 'Welcome back.' }}</h2>
      <p class="muted">{{ register ? 'Create your patient account to book and manage appointments.' : 'Sign in to your private Asterwell workspace.' }}</p>
      <div v-if="error" id="portal-auth-error" class="portal-notice portal-notice-error" role="alert"><AppIcon name="circle-alert" aria-hidden="true" /> {{ error }}</div>
      <AppState v-if="checking" loading />
      <AppState v-else-if="sessionError" :error="sessionError" @retry="session.check" />
      <div v-else-if="user || logoutFailed" class="portal-stack portal-session-card">
        <AppIcon :name="authorized ? 'shield-check' : 'lock'" aria-hidden="true" />
        <h3>{{ authorized ? `You’re signed in as ${user?.name || 'a portal user'}.` : 'This account cannot access this portal.' }}</h3>
        <p>{{ authorized ? 'Continue to your workspace, or sign out to use another account.' : 'Please use the correct portal or sign out. No private records have been loaded here.' }}</p>
        <button v-if="authorized && !logoutFailed" class="button" type="button" :disabled="busy" @click="continueToPortal">Continue to {{ kind === 'patient' ? 'your dashboard' : 'the schedule' }} <AppIcon name="arrow-right" aria-hidden="true" /></button>
        <a v-if="user && !authorized" class="button button-outline" :href="user.role === 'patient' ? '/patient/' : '/staff/'">Open the correct portal <AppIcon name="arrow-up-right" aria-hidden="true" /></a>
        <button class="button button-outline" type="button" :disabled="busy" @click="logout"><AppIcon name="log-out" aria-hidden="true" /> {{ busy ? 'Signing out…' : logoutFailed ? 'Retry sign out' : 'Sign out / use another account' }}</button>
      </div>
      <form v-else class="portal-form" :aria-busy="busy" :aria-describedby="error ? 'portal-auth-error' : undefined" @submit.prevent="submit">
        <fieldset :disabled="busy">
          <div v-if="register" class="portal-field"><label for="portal-name">Full name</label><input id="portal-name" v-model="name" name="name" autocomplete="name" required minlength="2" maxlength="100" /></div>
          <div class="portal-field"><label for="portal-email">Email address</label><input id="portal-email" v-model="email" name="email" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="254" placeholder="you@example.com" /></div>
          <div class="portal-field"><label for="portal-password">Password</label><input id="portal-password" v-model="password" name="password" type="password" :autocomplete="register ? 'new-password' : 'current-password'" :minlength="register ? 12 : undefined" maxlength="128" required :aria-describedby="register ? 'portal-password-help' : undefined" /><small v-if="register" id="portal-password-help">Use at least 12 characters. A unique passphrase is a good choice.</small></div>
          <p v-if="register" class="portal-small muted">This account is for appointment management, not emergency care. Please do not include medical information in your name.</p>
          <button class="button full-width" type="submit"><AppIcon name="lock" aria-hidden="true" /> {{ busy ? (register ? 'Creating your account…' : 'Signing in…') : (register ? 'Create patient account' : 'Sign in securely') }} <AppIcon v-if="!busy" name="arrow-right" aria-hidden="true" /></button>
        </fieldset>
      </form>
      <p v-if="kind === 'patient'" class="portal-auth-switch">{{ register ? 'Already have an account?' : 'New to Asterwell?' }} <NuxtLink :to="{ path: register ? '/login' : '/register', query: authQuery }">{{ register ? 'Sign in' : 'Create an account' }}</NuxtLink></p>
      <p v-else class="portal-auth-switch">Staff access is provided by your administrator. <a href="/patient/login">Patient sign in <AppIcon name="arrow-up-right" aria-hidden="true" /></a></p>
      <details v-if="config.public.demoMode === true" class="portal-demo">
        <summary><AppIcon name="building" aria-hidden="true" /> Development demo accounts</summary>
        <p>Synthetic data only. Do not enter real patient information.</p>
        <ul><li v-for="address in demoEmails" :key="address"><code>{{ address }}</code></li></ul>
        <p>Password: <code>DemoCare!2026</code></p>
      </details>
    </div>
  </section>
</template>