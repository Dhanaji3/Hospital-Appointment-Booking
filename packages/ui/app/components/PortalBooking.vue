<script setup>
const props = defineProps({ session: { type: Object, required: true } })
const api = useHospitalApi()
const route = useRoute()
const departments = ref([])
const doctors = ref([])
const query = ref('')
const department = ref('')
const doctorId = ref('')
const date = ref(new Date().toISOString().slice(0, 10))
const slots = ref([])
const slotId = ref('')
const directoryLoading = ref(true)
const directoryError = ref('')
const slotsLoading = ref(false)
const slotsError = ref('')
const bookingError = ref('')
const booking = ref(false)
const booked = ref(null)
const directoryNotice = ref('')
const successHeading = ref(null)
const selectedDoctor = computed(() => doctors.value.find(doctor => doctor.id === doctorId.value))
const selectedSlot = computed(() => slots.value.find(slot => slot.id === slotId.value))
const today = () => new Date().toISOString().slice(0, 10)
let alive = true
let directoryRequest = 0
let slotsRequest = 0
let preselectionApplied = false

function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value
}

function expire(cause) {
  if (!isUnauthorized(cause) && Number(cause?.statusCode || cause?.status || cause?.response?.status) !== 403) return false
  slots.value = []; doctors.value = []; departments.value = []; booked.value = null
  props.session.expire()
  return true
}

async function loadDirectory() {
  if (!alive || booking.value || !props.session.authorized.value) return
  const current = ++directoryRequest
  directoryLoading.value = true
  directoryError.value = ''
  directoryNotice.value = ''
  bookingError.value = ''
  doctors.value = []
  doctorId.value = ''
  slots.value = []
  slotId.value = ''
  slotsLoading.value = false
  slotsError.value = ''
  ++slotsRequest
  try {
    const [departmentResult, doctorResult] = await Promise.all([
      api('/departments'), api('/doctors', { query: { q: query.value.trim(), department: department.value || undefined } }),
    ])
    if (!alive || current !== directoryRequest || !props.session.authorized.value) return
    departments.value = departmentResult.departments || []
    doctors.value = doctorResult.doctors || []
    if (!preselectionApplied) {
      const requested = typeof route.query.doctor === 'string' ? route.query.doctor : typeof route.query.doctorId === 'string' ? route.query.doctorId : ''
      if (requested && doctors.value.some(doctor => doctor.id === requested)) doctorId.value = requested
      else if (requested) directoryNotice.value = 'That specialist is not available in this directory. Please choose another doctor.'
      preselectionApplied = true
    }
  } catch (cause) {
    if (alive && current === directoryRequest && !expire(cause)) directoryError.value = apiError(cause, 'The doctor directory could not be loaded. Please try again.')
  } finally { if (alive && current === directoryRequest) directoryLoading.value = false }
}

async function loadSlots() {
  const current = ++slotsRequest
  slots.value = []
  slotId.value = ''
  slotsError.value = ''
  slotsLoading.value = false
  if (!alive || !props.session.authorized.value || !doctorId.value || !selectedDoctor.value || booked.value) return
  if (!validDate(date.value) || date.value < today()) { slotsError.value = 'Choose today or a future date to view available appointments.'; return }
  slotsLoading.value = true
  const requestedDoctor = doctorId.value
  const requestedDate = date.value
  try {
    const result = await api(`/doctors/${encodeURIComponent(requestedDoctor)}/slots`, { query: { date: requestedDate } })
    if (alive && current === slotsRequest && props.session.authorized.value) slots.value = (result.slots || []).filter(slot => slot.doctorId === requestedDoctor && new Date(slot.startsAt).getTime() > Date.now())
  } catch (cause) {
    if (alive && current === slotsRequest && !expire(cause)) slotsError.value = apiError(cause, 'Available times could not be loaded. Please try again.')
  } finally { if (alive && current === slotsRequest) slotsLoading.value = false }
}

async function book() {
  if (booking.value || slotsLoading.value || directoryLoading.value || !selectedDoctor.value || !selectedSlot.value || !props.session.authorized.value) return
  if (new Date(selectedSlot.value.startsAt).getTime() <= Date.now()) { bookingError.value = 'That appointment time has passed. Please choose another time.'; await loadSlots(); return }
  booking.value = true
  bookingError.value = ''
  const doctor = selectedDoctor.value
  const slot = selectedSlot.value
  try {
    const result = await api('/appointments', { method: 'POST', body: { slotId: slot.id } })
    if (!alive || !props.session.authorized.value) return
    booked.value = { ...result.appointment, doctorName: result.appointment?.doctorName || doctor.name, startsAt: result.appointment?.startsAt || slot.startsAt, endsAt: result.appointment?.endsAt || slot.endsAt }
    slots.value = []
    slotId.value = ''
    nextTick(() => successHeading.value?.focus())
  } catch (cause) {
    if (!alive || expire(cause)) return
    bookingError.value = apiError(cause, 'We could not confirm your booking. Check your appointments before retrying if the connection was interrupted.')
    // Refresh on any failure: a competing booking or lost response may have changed availability.
    await loadSlots()
  } finally { if (alive) booking.value = false }
}

watch([doctorId, date], () => { bookingError.value = ''; loadSlots() })
watch(() => route.query.doctor, value => {
  if (!booking.value && typeof value === 'string' && doctors.value.some(doctor => doctor.id === value)) doctorId.value = value
})
onMounted(loadDirectory)
onBeforeUnmount(() => { alive = false; directoryRequest++; slotsRequest++; slots.value = []; booked.value = null })
</script>

<template>
  <div>
    <header class="portal-heading"><div><span class="portal-kicker"><AppIcon name="calendar-days" aria-hidden="true" /> YOUR NEXT STEP TO FEELING BETTER</span><h1>Let’s find your next visit.</h1><p>Choose your specialist, find a time, and make a little room for you. All dates and times are UTC.</p></div><NuxtLink class="text-link" to="/">Back to overview <AppIcon name="arrow-up-right" aria-hidden="true" /></NuxtLink></header>
    <div v-if="booked" class="portal-card portal-booking-success">
      <div class="portal-success-mark" aria-hidden="true"><AppIcon name="check" aria-hidden="true" /></div>
      <h2 ref="successHeading" tabindex="-1">You’re all booked.</h2>
      <p role="status">Your appointment is confirmed.</p>
      <p><strong>{{ booked.doctorName }}</strong></p>
      <p><AppIcon name="calendar" aria-hidden="true" /> <time :datetime="booked.startsAt">{{ formatDate(booked.startsAt, { weekday: 'long' }) }}</time></p>
      <p><AppIcon name="clock" aria-hidden="true" /> {{ formatTime(booked.startsAt) }} – {{ formatTime(booked.endsAt) }} UTC</p>
      <p class="muted portal-small">Your dashboard has the details and cancellation options.</p>
      <div class="actions portal-center-actions mt-30"><NuxtLink class="button" to="/">View my appointments <AppIcon name="arrow-right" aria-hidden="true" /></NuxtLink><a class="button button-outline" href="/doctors">Explore our specialists <AppIcon name="arrow-up-right" aria-hidden="true" /></a></div>
    </div>
    <div v-else class="portal-grid">
      <section class="portal-card" aria-label="Choose an appointment" :aria-busy="directoryLoading || slotsLoading || booking">
        <ol class="portal-steps" aria-label="Booking progress"><li :aria-current="!doctorId ? 'step' : undefined">Your specialist</li><li :aria-current="doctorId && !slotId ? 'step' : undefined">Your time</li><li :aria-current="slotId ? 'step' : undefined">Confirm your visit</li></ol>
        <div class="portal-card-heading"><div><span class="portal-kicker">FIND YOUR SPECIALIST</span><h2>Care that fits your day.</h2></div><AppIcon name="stethoscope" aria-hidden="true" /></div>
        <form class="portal-form" @submit.prevent="loadDirectory">
          <fieldset :disabled="directoryLoading || booking">
            <div class="portal-fields-row"><div class="portal-field"><label for="booking-search">Search specialists</label><input id="booking-search" v-model="query" type="search" maxlength="120" placeholder="Name or specialty" /></div><div class="portal-field"><label for="booking-department">Department</label><select id="booking-department" v-model="department"><option value="">All departments</option><option v-for="item in departments" :key="item.id" :value="item.id">{{ item.name }}</option></select></div></div>
            <div><button class="button button-small button-outline" type="submit"><AppIcon name="search" aria-hidden="true" /> {{ directoryLoading ? 'Searching…' : 'Search doctors' }}</button></div>
          </fieldset>
        </form>
        <AppState v-if="directoryLoading" loading />
        <AppState v-else-if="directoryError" :error="directoryError" @retry="loadDirectory" />
        <template v-else>
          <p v-if="directoryNotice" class="portal-notice" role="status"><AppIcon name="circle-alert" aria-hidden="true" /> {{ directoryNotice }}</p>
          <AppState v-if="!doctors.length" title="No specialists match just yet" description="Try another name or department, then search again." />
          <form v-else class="portal-form" @submit.prevent="book">
            <fieldset :disabled="booking">
              <div class="portal-fields-row"><div class="portal-field"><label for="booking-doctor">Choose your doctor</label><select id="booking-doctor" v-model="doctorId" required><option value="" disabled>Select a specialist</option><option v-for="doctor in doctors" :key="doctor.id" :value="doctor.id">{{ doctor.name }} · {{ doctor.specialty }}</option></select></div><div class="portal-field"><label for="booking-date">Appointment date (UTC)</label><input id="booking-date" v-model="date" type="date" :min="today()" required :disabled="!doctorId" /></div></div>
              <div v-if="selectedDoctor" class="portal-doctor-summary"><DoctorAvatar :doctor="selectedDoctor" /><div><span class="portal-kicker">YOUR SELECTED SPECIALIST</span><h3>{{ selectedDoctor.name }}</h3><p>{{ selectedDoctor.specialty }} · {{ selectedDoctor.department }}</p><p v-if="selectedDoctor.location"><AppIcon name="building" aria-hidden="true" /> {{ selectedDoctor.location }}</p></div></div>
              <AppState v-if="slotsLoading" loading />
              <AppState v-else-if="slotsError" :error="slotsError" @retry="loadSlots" />
              <template v-else-if="doctorId">
                <fieldset v-if="slots.length" class="portal-slot-fieldset" :disabled="booking"><legend><AppIcon name="clock" aria-hidden="true" /> Available times (UTC)</legend><p class="portal-small muted">Choose one time. Availability is confirmed when you book.</p><div class="portal-slot-grid"><label v-for="slot in slots" :key="slot.id" class="portal-slot"><input v-model="slotId" name="appointment-time" type="radio" :value="slot.id" required /><span>{{ formatTime(slot.startsAt) }}<small>to {{ formatTime(slot.endsAt) }} UTC</small></span></label></div></fieldset>
                <AppState v-else title="A different day, perhaps?" description="There are no available times on this date. Try another date or specialist."><button type="button" class="button button-small button-outline mt-20" :disabled="booking" @click="loadSlots">Check availability again <AppIcon name="arrow-right" aria-hidden="true" /></button></AppState>
              </template>
              <div v-if="selectedSlot && selectedDoctor" class="portal-booking-review"><h3 class="portal-icon-heading"><AppIcon name="calendar-days" aria-hidden="true" /> A quick look before we confirm</h3><p>{{ selectedDoctor.name }} · {{ selectedDoctor.specialty }}</p><p>{{ formatDate(selectedSlot.startsAt, { weekday: 'long' }) }}</p><p><strong>{{ formatTime(selectedSlot.startsAt) }} – {{ formatTime(selectedSlot.endsAt) }} UTC</strong></p><p class="portal-small muted">This visit is for the patient account currently signed in.</p></div>
              <div v-if="bookingError" class="portal-notice portal-notice-error" role="alert"><p><AppIcon name="circle-alert" aria-hidden="true" /> {{ bookingError }}</p><NuxtLink to="/">Check my appointments <AppIcon name="arrow-right" aria-hidden="true" /></NuxtLink></div>
              <button class="button full-width" type="submit" :disabled="!selectedSlot || slotsLoading || Boolean(slotsError)"><AppIcon name="calendar" aria-hidden="true" /> {{ booking ? 'Confirming your appointment…' : 'Confirm appointment' }} <AppIcon v-if="!booking" name="arrow-right" aria-hidden="true" /></button>
              <p class="portal-small muted"><AppIcon name="lock" aria-hidden="true" /> No time is reserved until confirmation. You can cancel an upcoming visit from your dashboard.</p>
            </fieldset>
          </form>
        </template>
      </section>
      <aside class="portal-card portal-aside">
        <span class="portal-kicker">A MORE HUMAN KIND OF CARE</span>
        <div class="portal-aside-icon" aria-hidden="true"><AppIcon name="heart" aria-hidden="true" /></div>
        <h2>We’ll make time<br>for your story.</h2>
        <p>A good appointment starts with a little space to listen. Pick the specialist and time that feel right for you.</p>
        <hr />
        <h3 class="portal-icon-heading"><AppIcon name="clock" aria-hidden="true" /> Planning across time zones?</h3>
        <p class="mt-20">Every date and time on this page is in UTC, not your device’s local time. Please convert it to your local time before confirming.</p>
        <hr />
        <p>Not sure where to start? <a href="/departments">Explore our departments <AppIcon name="arrow-up-right" aria-hidden="true" /></a></p>
      </aside>
    </div>
  </div>
</template>