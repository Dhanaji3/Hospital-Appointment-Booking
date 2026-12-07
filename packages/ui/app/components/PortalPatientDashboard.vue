<script setup>
const props = defineProps({ session: { type: Object, required: true } })
const api = useHospitalApi()
const appointments = ref([])
const loading = ref(true)
const error = ref('')
const mutationError = ref('')
const notice = ref('')
const filter = ref('upcoming')
const confirmId = ref('')
const cancellingId = ref('')
const confirmButton = ref(null)
const confirmationId = useId()
let trigger = null
let alive = true
let request = 0
const userName = computed(() => props.session.user.value?.name || 'there')
const upcoming = computed(() => appointments.value.filter(item => item.status === 'confirmed' && new Date(item.startsAt).getTime() > Date.now()).sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt)))
const history = computed(() => appointments.value.filter(item => item.status !== 'confirmed' || new Date(item.startsAt).getTime() <= Date.now()).sort((a, b) => new Date(b.startsAt) - new Date(a.startsAt)))
const visibleAppointments = computed(() => filter.value === 'upcoming' ? upcoming.value : filter.value === 'history' ? history.value : [...upcoming.value, ...history.value])
const cancelledCount = computed(() => appointments.value.filter(item => item.status === 'cancelled').length)

function expire(cause) {
  if (!isUnauthorized(cause) && Number(cause?.statusCode || cause?.status || cause?.response?.status) !== 403) return false
  appointments.value = []
  props.session.expire()
  return true
}

async function load() {
  if (!alive || !props.session.authorized.value) return
  const current = ++request
  appointments.value = []
  confirmId.value = ''
  loading.value = true
  error.value = ''
  try {
    const result = await api('/appointments')
    if (alive && current === request && props.session.authorized.value) appointments.value = result.appointments || []
  } catch (cause) {
    if (alive && current === request && !expire(cause)) error.value = apiError(cause, 'Your appointments could not be loaded. Please try again.')
  } finally { if (alive && current === request) loading.value = false }
}

function canCancel(appointment) {
  return appointment.status === 'confirmed' && new Date(appointment.startsAt).getTime() > Date.now()
}

function askCancel(appointment, event) {
  if (cancellingId.value || loading.value || !canCancel(appointment)) return
  confirmId.value = appointment.id
  mutationError.value = ''
  notice.value = ''
  trigger = event.currentTarget
  nextTick(() => confirmButton.value?.focus())
}

function keepAppointment() {
  confirmId.value = ''
  nextTick(() => trigger?.isConnected && trigger.focus())
}

function setConfirmButton(element) { if (element) confirmButton.value = element }

async function cancel(appointment) {
  if (cancellingId.value || loading.value || confirmId.value !== appointment.id || !props.session.authorized.value) return
  if (!canCancel(appointment)) { mutationError.value = 'This appointment has already started and cannot be cancelled online.'; confirmId.value = ''; return }
  cancellingId.value = appointment.id
  mutationError.value = ''
  notice.value = ''
  try {
    await api(`/appointments/${encodeURIComponent(appointment.id)}/cancel`, { method: 'POST', body: {} })
    if (!alive) return
    notice.value = 'Your appointment has been cancelled. You can book another visit whenever you’re ready.'
    confirmId.value = ''
    await load()
  } catch (cause) {
    if (alive && !expire(cause)) mutationError.value = apiError(cause, 'Your appointment could not be cancelled. Please try again.')
  } finally { if (alive) cancellingId.value = '' }
}

onMounted(load)
onBeforeUnmount(() => { alive = false; request++; appointments.value = [] })
</script>

<template>
  <div>
    <header class="portal-heading">
      <div><span class="portal-kicker"><AppIcon name="activity" aria-hidden="true" /> YOUR CARE AT A GLANCE</span><h1>Hello, {{ userName }}.</h1><p>Your care, all in one place. Here’s what’s coming up and where to go next.</p></div>
      <NuxtLink class="button" to="/book"><AppIcon name="plus" aria-hidden="true" /> Book a visit <AppIcon name="arrow-up-right" aria-hidden="true" /></NuxtLink>
    </header>
    <div v-if="notice" class="portal-notice" role="status"><AppIcon name="circle-check" aria-hidden="true" /> {{ notice }}</div>
    <div v-if="mutationError" class="portal-notice portal-notice-error" role="alert"><AppIcon name="circle-alert" aria-hidden="true" /> {{ mutationError }}</div>
    <div v-if="!loading && !error" class="portal-stats" aria-label="Appointment summary">
      <div class="portal-stat"><span class="portal-stat-icon" aria-hidden="true"><AppIcon name="calendar-days" aria-hidden="true" /></span><strong>{{ upcoming.length }}</strong><span>Upcoming visits</span></div>
      <div class="portal-stat"><span class="portal-stat-icon" aria-hidden="true"><AppIcon name="calendar" aria-hidden="true" /></span><strong>{{ appointments.length }}</strong><span>Total bookings</span></div>
      <div class="portal-stat"><span class="portal-stat-icon" aria-hidden="true"><AppIcon name="x" aria-hidden="true" /></span><strong>{{ cancelledCount }}</strong><span>Cancelled visits</span></div>
    </div>
    <div class="portal-grid">
      <section class="portal-card" aria-labelledby="appointments-heading" :aria-busy="loading || Boolean(cancellingId)">
        <div class="portal-card-heading"><div><span class="portal-kicker">VISIT MANAGEMENT</span><h2 id="appointments-heading">Your appointments</h2></div><button class="button button-small button-outline" type="button" :disabled="loading || Boolean(cancellingId)" @click="load">{{ loading ? 'Refreshing…' : 'Refresh' }} <AppIcon name="arrow-right" aria-hidden="true" /></button></div>
        <AppState v-if="loading" loading />
        <AppState v-else-if="error" :error="error" @retry="load" />
        <template v-else>
          <div class="portal-field"><label for="appointment-view">Show appointments</label><select id="appointment-view" v-model="filter" class="portal-select" :disabled="Boolean(cancellingId)" @change="confirmId = ''"><option value="upcoming">Upcoming</option><option value="history">Past & cancelled</option><option value="all">All appointments</option></select></div>
          <div v-if="visibleAppointments.length" class="mt-30">
            <article v-for="appointment in visibleAppointments" :key="appointment.id" class="portal-appointment">
              <div class="portal-appointment-top"><div class="portal-date-tile"><span aria-hidden="true"><AppIcon name="calendar" aria-hidden="true" /></span><time :datetime="appointment.startsAt">{{ formatDate(appointment.startsAt, { weekday: 'short' }) }}</time></div><span class="portal-status" :class="{ 'portal-status-cancelled': appointment.status === 'cancelled', 'portal-status-past': appointment.status === 'confirmed' && !canCancel(appointment) }"><AppIcon :name="appointment.status === 'cancelled' ? 'x' : canCancel(appointment) ? 'circle-check' : 'clock'" aria-hidden="true" /> {{ appointment.status === 'cancelled' ? 'Cancelled' : canCancel(appointment) ? 'Confirmed' : 'Past appointment' }}</span></div>
              <h3>{{ appointment.doctorName }}</h3><p>{{ appointment.specialty }} <span v-if="appointment.department">· {{ appointment.department }}</span></p>
              <p class="portal-appointment-meta"><AppIcon name="clock" aria-hidden="true" /> {{ formatTime(appointment.startsAt) }} – {{ formatTime(appointment.endsAt) }} UTC</p>
              <button v-if="canCancel(appointment) && confirmId !== appointment.id" type="button" class="button button-small button-danger" :disabled="Boolean(cancellingId)" :aria-controls="confirmationId" @click="askCancel(appointment, $event)"><AppIcon name="x" aria-hidden="true" /> Cancel appointment<span class="sr-only"> with {{ appointment.doctorName }} on {{ formatDate(appointment.startsAt) }}</span></button>
              <div v-if="confirmId === appointment.id" :id="confirmationId" class="portal-inline-confirm" role="group" aria-label="Confirm appointment cancellation">
                <p><AppIcon name="circle-alert" aria-hidden="true" /> Cancel your visit with <strong>{{ appointment.doctorName }}</strong> on {{ formatDate(appointment.startsAt) }} at {{ formatTime(appointment.startsAt) }} UTC? This time will become available to someone else.</p>
                <div class="actions"><button :ref="setConfirmButton" class="button button-small button-danger" type="button" :disabled="Boolean(cancellingId)" @click="cancel(appointment)">{{ cancellingId === appointment.id ? 'Cancelling…' : 'Yes, cancel visit' }}</button><button class="button button-small button-outline" type="button" :disabled="Boolean(cancellingId)" @click="keepAppointment"><AppIcon name="check" aria-hidden="true" /> Keep my visit</button></div>
              </div>
            </article>
          </div>
          <AppState v-else :title="filter === 'upcoming' ? 'Your next chapter starts here' : 'No appointments in this view'" :description="filter === 'upcoming' ? 'There are no upcoming visits. Find a specialist and choose a time that works for you.' : 'Your past and cancelled appointments will appear here.'"><NuxtLink v-if="filter === 'upcoming'" class="button button-outline mt-20" to="/book">Find an appointment <AppIcon name="arrow-right" aria-hidden="true" /></NuxtLink></AppState>
        </template>
      </section>
      <aside class="portal-card portal-aside">
        <span class="portal-kicker">HERE FOR YOUR NEXT STEP</span>
        <div class="portal-aside-icon" aria-hidden="true"><AppIcon name="stethoscope" aria-hidden="true" /></div>
        <h2>A familiar face.<br>A fresh start.</h2>
        <p>Explore our specialists and choose a time that fits your day. We’ll take it from there.</p>
        <NuxtLink class="button button-lime" to="/book">Find your next visit <AppIcon name="arrow-up-right" aria-hidden="true" /></NuxtLink>
        <hr />
        <h3 class="portal-icon-heading"><AppIcon name="user" aria-hidden="true" /> Before your appointment</h3>
        <p class="mt-20">Bring photo identification and any information your care team has asked you to prepare. Check the appointment time carefully: all times here are UTC.</p>
        <hr />
        <p>Need non-urgent help? <a href="/contact">Contact Asterwell <AppIcon name="arrow-up-right" aria-hidden="true" /></a></p>
      </aside>
    </div>
  </div>
</template>