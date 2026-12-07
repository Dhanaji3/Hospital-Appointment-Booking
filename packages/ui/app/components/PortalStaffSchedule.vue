<script setup>
const props = defineProps({ session: { type: Object, required: true } })
const api = useHospitalApi()
const doctors = ref([])
const slots = ref([])
const scheduleDate = ref(new Date().toISOString().slice(0, 10))
const doctorFilter = ref('')
const slotDoctor = ref('')
const slotDate = ref(scheduleDate.value)
const startTime = ref('')
const endTime = ref('')
const doctorsLoading = ref(true)
const doctorsError = ref('')
const loading = ref(false)
const error = ref('')
const mutationError = ref('')
const notice = ref('')
const creating = ref(false)
const deletingId = ref('')
const confirmId = ref('')
const confirmButton = ref(null)
const confirmationId = useId()
const isClinician = computed(() => props.session.user.value?.role === 'clinician')
const linkedDoctorId = computed(() => props.session.user.value?.doctorId || '')
const assignmentMissing = computed(() => isClinician.value && (!linkedDoctorId.value || !doctors.value.some(doctor => doctor.id === linkedDoctorId.value)))
const mutating = computed(() => creating.value || Boolean(deletingId.value))
const bookedCount = computed(() => slots.value.filter(slot => Boolean(slot.appointmentId)).length)
const orderedSlots = computed(() => [...slots.value].sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt) || String(a.doctorName).localeCompare(String(b.doctorName))))
const today = () => new Date().toISOString().slice(0, 10)
let alive = true
let request = 0
let directoryRequest = 0
let trigger = null

function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value
}

function allowedDoctor(id) {
  return Boolean(id) && doctors.value.some(doctor => doctor.id === id) && (!isClinician.value || id === linkedDoctorId.value)
}

function expire(cause) {
  if (!isUnauthorized(cause) && Number(cause?.statusCode || cause?.status || cause?.response?.status) !== 403) return false
  slots.value = []; doctors.value = []
  props.session.expire()
  return true
}

async function initialize() {
  if (!alive || mutating.value || !props.session.authorized.value) return
  const current = ++directoryRequest
  doctorsLoading.value = true
  doctorsError.value = ''
  slots.value = []
  doctors.value = []
  ++request
  try {
    const result = await api('/doctors')
    if (!alive || current !== directoryRequest || !props.session.authorized.value) return
    doctors.value = result.doctors || []
    if (isClinician.value) {
      doctorFilter.value = linkedDoctorId.value
      slotDoctor.value = linkedDoctorId.value
    }
    await loadSchedule()
  } catch (cause) {
    if (alive && current === directoryRequest && !expire(cause)) doctorsError.value = apiError(cause, 'The doctor directory could not be loaded. Please try again.')
  } finally { if (alive && current === directoryRequest) doctorsLoading.value = false }
}

async function loadSchedule() {
  const current = ++request
  slots.value = []
  error.value = ''
  confirmId.value = ''
  loading.value = false
  if (!alive || !props.session.authorized.value || assignmentMissing.value) return
  if (!validDate(scheduleDate.value)) { error.value = 'Choose a valid schedule date.'; return }
  if (doctorFilter.value && !allowedDoctor(doctorFilter.value)) { error.value = 'Choose a doctor you are allowed to manage.'; return }
  loading.value = true
  const date = scheduleDate.value
  const doctorId = isClinician.value ? linkedDoctorId.value : doctorFilter.value
  try {
    const result = await api('/staff/schedule', { query: { date, ...(doctorId ? { doctorId } : {}) } })
    if (alive && current === request && props.session.authorized.value) {
      // Defense in depth: never display another clinician’s rows if an API response is unexpected.
      slots.value = (result.slots || []).filter(slot => !isClinician.value || slot.doctorId === linkedDoctorId.value)
    }
  } catch (cause) {
    if (alive && current === request && !expire(cause)) error.value = apiError(cause, 'The schedule could not be loaded. Please try again.')
  } finally { if (alive && current === request) loading.value = false }
}

function askDelete(slot, event) {
  if (mutating.value || loading.value || slot.appointmentId || !allowedDoctor(slot.doctorId)) return
  confirmId.value = slot.id
  mutationError.value = ''
  notice.value = ''
  trigger = event.currentTarget
  nextTick(() => confirmButton.value?.focus())
}

function keepSlot() {
  confirmId.value = ''
  nextTick(() => trigger?.isConnected && trigger.focus())
}

function setConfirmButton(element) { if (element) confirmButton.value = element }

async function deleteSlot(slot) {
  if (mutating.value || loading.value || confirmId.value !== slot.id || slot.appointmentId || !allowedDoctor(slot.doctorId) || !props.session.authorized.value) return
  deletingId.value = slot.id
  mutationError.value = ''
  notice.value = ''
  try {
    await api(`/staff/slots/${encodeURIComponent(slot.id)}`, { method: 'DELETE' })
    if (!alive) return
    notice.value = 'The unbooked slot has been removed from the schedule.'
    await loadSchedule()
  } catch (cause) {
    if (!alive || expire(cause)) return
    mutationError.value = apiError(cause, 'This slot could not be removed. It may have been booked; check the refreshed schedule before retrying.')
    await loadSchedule()
  } finally { if (alive) deletingId.value = '' }
}

async function createSlot() {
  if (mutating.value || doctorsLoading.value || assignmentMissing.value || !props.session.authorized.value) return
  mutationError.value = ''
  notice.value = ''
  if (!allowedDoctor(slotDoctor.value)) { mutationError.value = 'Choose a doctor you are allowed to manage.'; return }
  if (!validDate(slotDate.value) || !/^\d{2}:\d{2}$/.test(startTime.value) || !/^\d{2}:\d{2}$/.test(endTime.value)) { mutationError.value = 'Enter a valid date, start time, and end time in UTC.'; return }
  const start = new Date(`${slotDate.value}T${startTime.value}:00.000Z`)
  const end = new Date(`${slotDate.value}T${endTime.value}:00.000Z`)
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start.getTime() <= Date.now() || end <= start) {
    mutationError.value = 'The start must be in the future and the end must be later on the same UTC date.'
    return
  }
  creating.value = true
  const doctorId = slotDoctor.value
  const createdDate = slotDate.value
  try {
    await api('/staff/slots', { method: 'POST', body: { doctorId, startsAt: start.toISOString(), endsAt: end.toISOString() } })
    if (!alive) return
    notice.value = `Availability created for ${doctors.value.find(doctor => doctor.id === doctorId)?.name || 'the selected doctor'} on ${formatDate(start)} at ${formatTime(start)} – ${formatTime(end)} UTC.`
    startTime.value = ''; endTime.value = ''
    const filtersChanged = scheduleDate.value !== createdDate || (doctorFilter.value && doctorFilter.value !== doctorId)
    scheduleDate.value = createdDate
    if (doctorFilter.value && doctorFilter.value !== doctorId) doctorFilter.value = doctorId
    // The filter watcher reloads changed views; otherwise refresh the existing view.
    if (!filtersChanged) await loadSchedule()
  } catch (cause) {
    if (!alive || expire(cause)) return
    mutationError.value = apiError(cause, 'Availability could not be created. Check the schedule before retrying if the connection was interrupted.')
    await loadSchedule()
  } finally { if (alive) creating.value = false }
}

watch([scheduleDate, doctorFilter], () => {
  if (validDate(scheduleDate.value)) slotDate.value = scheduleDate.value < today() ? today() : scheduleDate.value
  if (!doctorsLoading.value) loadSchedule()
})
onMounted(initialize)
onBeforeUnmount(() => { alive = false; request++; directoryRequest++; slots.value = []; doctors.value = [] })
</script>

<template>
  <div>
    <header class="portal-heading"><div><span class="portal-kicker"><AppIcon name="activity" aria-hidden="true" /> A CLEARER DAY OF CARE</span><h1>Your day, thoughtfully arranged.</h1><p>Review appointments and make room for the next person who needs you. All schedule dates and times are UTC.</p></div><span class="pill"><AppIcon name="clock" aria-hidden="true" /> UTC timezone</span></header>
    <div v-if="notice" class="portal-notice" role="status"><AppIcon name="circle-check" aria-hidden="true" /> {{ notice }}</div>
    <div v-if="mutationError" class="portal-notice portal-notice-error" role="alert"><AppIcon name="circle-alert" aria-hidden="true" /> {{ mutationError }}</div>
    <AppState v-if="doctorsLoading" loading />
    <AppState v-else-if="doctorsError" :error="doctorsError" @retry="initialize" />
    <AppState v-else-if="assignmentMissing" title="A doctor profile needs to be linked" description="Your clinician account is not linked to an available doctor profile. Ask an administrator to update the assignment. No schedule data has been loaded."><button type="button" class="button button-small button-outline mt-20" @click="session.check"><AppIcon name="user" aria-hidden="true" /> Recheck account</button></AppState>
    <template v-else>
      <section class="portal-card" aria-label="Schedule filters">
        <div class="portal-card-heading"><h2 class="portal-icon-heading"><AppIcon name="calendar-days" aria-hidden="true" /> Schedule controls</h2><span class="portal-kicker">FILTER YOUR VIEW</span></div>
        <div class="portal-filters"><div class="portal-field"><label for="staff-schedule-date">Schedule date (UTC)</label><input id="staff-schedule-date" v-model="scheduleDate" type="date" required :disabled="mutating" /></div><div class="portal-field"><label for="staff-schedule-doctor">Doctor</label><select id="staff-schedule-doctor" v-model="doctorFilter" :disabled="mutating || isClinician"><option v-if="!isClinician" value="">All doctors</option><option v-for="doctor in doctors" :key="doctor.id" :value="doctor.id" :disabled="isClinician && doctor.id !== linkedDoctorId">{{ doctor.name }}{{ isClinician && doctor.id !== linkedDoctorId ? ' — not assigned to you' : '' }}</option></select></div><button class="button button-outline" type="button" :disabled="loading || mutating" @click="loadSchedule">{{ loading ? 'Refreshing…' : 'Refresh schedule' }} <AppIcon name="arrow-right" aria-hidden="true" /></button></div>
        <p v-if="isClinician" class="portal-small muted mt-20"><AppIcon name="lock" aria-hidden="true" /> You can view and manage only the doctor profile linked to your clinician account.</p>
      </section>
      <div v-if="!loading && !error" class="portal-stats mt-30" aria-label="Schedule summary">
        <div class="portal-stat"><span class="portal-stat-icon" aria-hidden="true"><AppIcon name="calendar-days" aria-hidden="true" /></span><strong>{{ slots.length }}</strong><span>Scheduled slots</span></div>
        <div class="portal-stat"><span class="portal-stat-icon" aria-hidden="true"><AppIcon name="users" aria-hidden="true" /></span><strong>{{ bookedCount }}</strong><span>Booked visits</span></div>
        <div class="portal-stat"><span class="portal-stat-icon" aria-hidden="true"><AppIcon name="clock" aria-hidden="true" /></span><strong>{{ slots.length - bookedCount }}</strong><span>Unbooked slots</span></div>
      </div>
      <div class="portal-grid portal-schedule-layout mt-30">
        <section class="portal-card" aria-labelledby="staff-schedule-heading" :aria-busy="loading || mutating">
          <div class="portal-card-heading"><div><span class="portal-kicker">APPOINTMENTS & AVAILABILITY</span><h2 id="staff-schedule-heading">Daily schedule</h2></div><AppIcon name="calendar-days" aria-hidden="true" /></div>
          <AppState v-if="loading" loading />
          <AppState v-else-if="error" :error="error" @retry="loadSchedule" />
          <div v-else-if="orderedSlots.length" class="portal-table-scroll" tabindex="0" role="region" aria-label="Schedule table, scroll horizontally on smaller screens">
            <table class="portal-table"><caption>{{ formatDate(`${scheduleDate}T00:00:00Z`, { weekday: 'long' }) }} · {{ doctorFilter ? doctors.find(doctor => doctor.id === doctorFilter)?.name : 'All doctors' }} · Times in UTC</caption><thead><tr><th scope="col">Time (UTC)</th><th scope="col">Doctor</th><th scope="col">Appointment</th><th scope="col">Manage</th></tr></thead><tbody>
              <tr v-for="slot in orderedSlots" :key="slot.id"><td><strong><time :datetime="slot.startsAt">{{ formatTime(slot.startsAt) }}</time></strong><p>to {{ formatTime(slot.endsAt) }}</p></td><td><strong>{{ slot.doctorName }}</strong></td><td><span class="portal-status" :class="{ 'portal-status-past': !slot.appointmentId }"><AppIcon :name="slot.appointmentId ? 'circle-check' : 'clock'" aria-hidden="true" /> {{ slot.appointmentId ? 'Booked' : 'Unbooked' }}</span><p v-if="slot.appointmentId">{{ slot.patientName || 'Patient name unavailable' }}</p></td><td>
                <span v-if="slot.appointmentId" class="portal-small muted"><AppIcon name="lock" aria-hidden="true" /> Booked slots cannot be deleted.</span>
                <button v-else-if="confirmId !== slot.id" class="button button-small button-danger" type="button" :disabled="mutating || !allowedDoctor(slot.doctorId)" :aria-controls="confirmationId" @click="askDelete(slot, $event)"><AppIcon name="x" aria-hidden="true" /> Delete slot<span class="sr-only"> for {{ slot.doctorName }} at {{ formatTime(slot.startsAt) }} UTC</span></button>
                <div v-if="confirmId === slot.id && !slot.appointmentId" :id="confirmationId" class="portal-inline-confirm" role="group" aria-label="Confirm slot deletion"><p><AppIcon name="circle-alert" aria-hidden="true" /> Remove {{ slot.doctorName }}’s unbooked slot at {{ formatTime(slot.startsAt) }} UTC? This cannot be undone.</p><div class="actions"><button :ref="setConfirmButton" class="button button-small button-danger" type="button" :disabled="mutating" @click="deleteSlot(slot)">{{ deletingId === slot.id ? 'Deleting…' : 'Yes, delete' }}</button><button class="button button-small button-outline" type="button" :disabled="mutating" @click="keepSlot"><AppIcon name="check" aria-hidden="true" /> Keep slot</button></div></div>
              </td></tr>
            </tbody></table>
          </div>
          <AppState v-else title="A little room in the day" description="No slots are scheduled for these filters. Choose a different date or add future availability." />
        </section>
        <aside class="portal-card" aria-labelledby="create-slot-heading">
          <span class="portal-kicker">MAKE ROOM FOR CARE</span><h2 id="create-slot-heading" class="mt-20 portal-icon-heading"><AppIcon name="plus" aria-hidden="true" /> Add availability</h2><p class="portal-small muted mt-20">Create one appointment slot. Booked slots are protected, and overlapping availability is checked by the server.</p>
          <form class="portal-form" :aria-busy="creating" @submit.prevent="createSlot"><fieldset :disabled="mutating || !doctors.length">
            <div class="portal-field"><label for="staff-slot-doctor">Doctor</label><select id="staff-slot-doctor" v-model="slotDoctor" required :disabled="isClinician"><option value="" disabled>Choose a doctor</option><option v-for="doctor in doctors" :key="doctor.id" :value="doctor.id" :disabled="isClinician && doctor.id !== linkedDoctorId">{{ doctor.name }}{{ isClinician && doctor.id !== linkedDoctorId ? ' — not assigned to you' : '' }}</option></select></div>
            <div class="portal-field"><label for="staff-slot-date">Slot date (UTC)</label><input id="staff-slot-date" v-model="slotDate" type="date" :min="today()" required /></div>
            <div class="portal-fields-row"><div class="portal-field"><label for="staff-slot-start">Start time (UTC)</label><input id="staff-slot-start" v-model="startTime" type="time" step="60" required /></div><div class="portal-field"><label for="staff-slot-end">End time (UTC)</label><input id="staff-slot-end" v-model="endTime" type="time" step="60" required /></div></div>
            <p class="portal-small muted"><AppIcon name="clock" aria-hidden="true" /> Start and end must be on the same UTC date. The start must be in the future.</p><button class="button full-width" type="submit" :disabled="!allowedDoctor(slotDoctor)">{{ creating ? 'Creating availability…' : 'Create slot' }} <AppIcon v-if="!creating" name="plus" aria-hidden="true" /></button>
          </fieldset></form>
          <p v-if="!doctors.length" class="portal-notice" role="status"><AppIcon name="circle-alert" aria-hidden="true" /> No doctor profiles are available. Ask an administrator to add one.</p>
        </aside>
      </div>
    </template>
  </div>
</template>