<script setup>
useHead({ title: 'Find a doctor — Asterwell' })
const route = useRoute()
const router = useRouter()
const api = useHospitalApi()
const q = ref(typeof route.query.q === 'string' ? route.query.q : '')
const department = ref(typeof route.query.department === 'string' ? route.query.department : '')
const departments = ref([])
const doctors = ref([])
const loading = ref(true)
const error = ref('')
const departmentError = ref('')
let requestId = 0
async function loadDepartments() {
  departmentError.value = ''
  try { departments.value = (await api('/departments')).departments }
  catch (cause) { departmentError.value = apiError(cause, 'Department filters are unavailable. You can still search by name or specialty.') }
}
async function search() {
  const current = ++requestId
  loading.value = true
  error.value = ''
  router.replace({ query: { ...(q.value.trim() ? { q: q.value.trim() } : {}), ...(department.value ? { department: department.value } : {}) } })
  try {
    const result = await api('/doctors', { query: { q: q.value.trim(), department: department.value || undefined } })
    if (current === requestId) doctors.value = result.doctors
  } catch (cause) { if (current === requestId) error.value = apiError(cause, 'The directory could not be loaded. Please try again.') }
  finally { if (current === requestId) loading.value = false }
}
function reset() { q.value = ''; department.value = ''; search() }
onMounted(() => { loadDepartments(); search() })
</script>

<template>
  <div class="container directory-page">
    <section class="page-hero directory-hero">
      <div><span class="eyebrow">THE PEOPLE BEHIND THE CARE</span><h1>Find your kind of care.</h1><p class="lead">A good conversation starts with the right person. Explore our specialist directory by name, specialty, or department.</p></div>
      <div class="directory-hero-note"><span class="directory-note-icon"><AppIcon name="stethoscope" aria-hidden="true" /></span><div><strong>A clearer starting point.</strong><p>Explore synthetic profiles, then choose a demonstration appointment in your patient portal.</p></div></div>
    </section>

    <section class="section-small directory-content">
      <div class="directory-search-panel">
        <div class="directory-search-heading"><AppIcon name="search" aria-hidden="true" /><span class="eyebrow">YOUR SEARCH STARTS HERE</span></div>
        <form class="search-bar directory-search" role="search" aria-label="Search doctor directory" @submit.prevent="search">
          <div class="field"><label for="doctor-search">Name or specialty</label><div class="directory-input"><AppIcon name="search" aria-hidden="true" /><input id="doctor-search" v-model="q" type="search" placeholder="Try a name or cardiology" maxlength="120" /></div></div>
          <div class="field"><label for="department-filter">Department</label><select id="department-filter" v-model="department" @change="search"><option value="">All departments</option><option v-if="department && !departments.some(item => item.id === department)" :value="department">Selected department</option><option v-for="item in departments" :key="item.id" :value="item.id">{{ item.name }}</option></select></div>
          <button class="button" type="submit">Search directory <AppIcon name="arrow-right" aria-hidden="true" /></button>
        </form>
      </div>
      <div v-if="departmentError" class="inline-notice mb-0" role="status">{{ departmentError }} <button class="button button-small button-outline" type="button" @click="loadDepartments">Retry filters</button></div>
      <div class="results-heading directory-results-heading">
        <div><h2>Specialist directory</h2><span role="status" aria-live="polite">{{ loading ? 'Searching directory…' : `${doctors.length} profile${doctors.length === 1 ? '' : 's'} found` }}</span></div>
        <button v-if="q || department" class="button button-outline button-small" type="button" @click="reset"><AppIcon name="x" aria-hidden="true" /> Clear filters</button>
      </div>
      <AppState v-if="loading || error" :loading="loading" :error="error" @retry="search" />
      <div v-else-if="doctors.length" class="doctor-grid directory-grid">
        <article v-for="doctor in doctors" :key="doctor.id" class="doctor-card directory-card">
          <DoctorAvatar :doctor="doctor" />
          <div class="doctor-info">
            <span class="eyebrow">{{ doctor.specialty }}</span>
            <h2>{{ doctor.name }}</h2>
            <p class="directory-doctor-title">{{ doctor.title }}</p>
            <div class="doctor-meta directory-meta"><span><AppIcon name="building" aria-hidden="true" />{{ doctor.branch_name || 'Branch not listed' }}</span><span v-if="doctor.languages"><AppIcon name="users" aria-hidden="true" />{{ doctor.languages }}</span></div>
            <div class="directory-card-footer"><span class="directory-profile-label"><AppIcon name="user" aria-hidden="true" /> Synthetic profile</span><a class="button button-small" :href="`/patient/book?doctor=${encodeURIComponent(doctor.id)}`">Book a visit <AppIcon name="arrow-up-right" aria-hidden="true" /></a></div>
          </div>
        </article>
      </div>
      <AppState v-else title="No matching profiles" description="Try another name, specialty, or department."><button type="button" class="button button-small button-outline" @click="reset">Show all doctors</button></AppState>
      <div class="directory-disclosure"><AppIcon name="circle-alert" aria-hidden="true" /><div><p class="synthetic-note">All profiles are synthetic. Initials are illustrative, not clinician photographs. Listings do not establish clinical credentials or availability.</p><p>For a medical emergency, call your local emergency number or go to your nearest emergency department. Do not wait for an online appointment.</p></div></div>
    </section>
  </div>
</template>

<style scoped>
.directory-hero { display: grid; grid-template-columns: minmax(0, 1.65fr) minmax(0, 1fr); align-items: end; gap: 64px; padding-bottom: 45px; }
.directory-hero h1 { max-width: 720px; font-size: clamp(2.8rem, 5.3vw, 4.7rem); text-wrap: balance; }
.directory-hero .lead { max-width: 590px; }
.directory-hero-note { display: flex; align-items: flex-start; gap: 16px; padding: 24px; border-left: 1px solid #38bdf84d; background: linear-gradient(90deg, #38bdf807, transparent); }
.directory-note-icon { display: grid; place-items: center; width: 42px; height: 42px; flex-shrink: 0; border-radius: 12px; color: var(--accent); background: #38bdf80d; }
.directory-note-icon svg { width: 22px; height: 22px; }
.directory-hero-note strong { font-size: .9rem; }
.directory-hero-note p { margin-top: 9px; color: var(--muted); font-size: .8rem; }
.directory-content { padding-top: 0; padding-bottom: 80px; }
.directory-search-panel { padding: 28px; border: 1px solid var(--line); border-radius: 18px; background: var(--surface); }
.directory-search-heading { display: flex; align-items: center; gap: 10px; margin-bottom: 22px; color: var(--accent); }
.directory-search-heading > svg { width: 17px; height: 17px; }
.directory-search-heading .eyebrow { font-size: .65rem; }
.directory-search { margin: 0; padding: 0; border: 0; border-radius: 0; background: transparent; box-shadow: none; }
.directory-search .field { min-width: 0; }
.directory-input { position: relative; }
.directory-input > svg { position: absolute; top: 50%; left: 15px; width: 18px; height: 18px; color: var(--muted); transform: translateY(-50%); pointer-events: none; }
.directory-input input { width: 100%; padding-left: 44px; }
.directory-results-heading { margin-block: 36px 24px; }
.directory-results-heading > div { display: flex; flex-wrap: wrap; align-items: baseline; gap: 10px 18px; }
.directory-results-heading h2 { font-size: 1.25rem; font-weight: 700; letter-spacing: -.025em; }
.directory-results-heading [role="status"] { color: var(--muted); font-size: .8rem; }
.directory-grid { gap: 24px; align-items: stretch; }
.directory-card { display: flex; flex-direction: column; min-width: 0; overflow: hidden; border: 1px solid var(--line); border-radius: 20px; background: var(--surface); }
.directory-card .doctor-info { display: flex; flex-direction: column; flex: 1; padding: 26px; }
.directory-card .doctor-info > .eyebrow { color: var(--accent); font-size: .65rem; letter-spacing: .1em; }
.directory-card h2 { margin-top: 12px; font-size: 1.5rem; font-weight: 700; letter-spacing: -.035em; overflow-wrap: anywhere; }
.directory-card .directory-doctor-title { margin-top: 8px; color: var(--muted); font-size: .86rem; }
.directory-meta { display: flex; flex-direction: column; gap: 11px; margin-block: 22px; padding-top: 20px; border-top: 1px solid var(--line); }
.directory-meta > span { display: flex; align-items: flex-start; gap: 9px; line-height: 1.6; overflow-wrap: anywhere; }
.directory-meta svg { width: 16px; height: 16px; margin-top: 2px; flex-shrink: 0; color: var(--accent); }
.directory-card-footer { display: flex; flex-direction: column; gap: 17px; margin-top: auto; }
.directory-profile-label { display: flex; align-items: center; gap: 7px; color: var(--muted); font-size: .7rem; }
.directory-profile-label svg { width: 14px; height: 14px; }
.directory-card-footer > .button { width: 100%; justify-content: space-between; }
.directory-disclosure { display: flex; align-items: flex-start; gap: 12px; margin-top: 32px; padding-top: 24px; border-top: 1px solid var(--line); color: var(--muted); }
.directory-disclosure > svg { width: 18px; height: 18px; margin-top: 3px; flex-shrink: 0; }
.directory-disclosure .synthetic-note { margin: 0; }
.directory-disclosure p + p { margin-top: 9px; font-size: .77rem; }
@media (max-width: 1100px) {
  .directory-hero { gap: 30px; }
  .directory-hero-note { padding-inline: 18px; }
}
@media (max-width: 850px) {
  .directory-hero { grid-template-columns: 1fr; gap: 25px; }
  .directory-hero-note { max-width: 590px; }
  .directory-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 620px) {
  .directory-hero { padding-bottom: 30px; }
  .directory-search-panel { padding: 23px 20px; }
  .directory-search { grid-template-columns: 1fr; gap: 20px; }
  .directory-search .button { grid-column: auto; }
  .directory-results-heading { align-items: flex-start; gap: 12px; }
  .directory-results-heading > div { flex-direction: column; gap: 6px; }
  .directory-grid { grid-template-columns: 1fr; gap: 20px; }
  .directory-card .doctor-info { padding: 25px; }
  .directory-content { padding-bottom: 50px; }
}
</style>