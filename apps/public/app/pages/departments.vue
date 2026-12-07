<script setup>
useHead({ title: 'Departments — Asterwell' })
const api = useHospitalApi()
const departments = ref([])
const loading = ref(true)
const error = ref('')
async function load() {
  loading.value = true
  error.value = ''
  try { departments.value = (await api('/departments')).departments }
  catch (cause) { error.value = apiError(cause, 'We could not load departments. Please try again.') }
  finally { loading.value = false }
}
function departmentIcon(name) {
  if (/cardio/i.test(name)) return 'heart'
  if (/neuro/i.test(name)) return 'brain'
  if (/ortho/i.test(name)) return 'bone'
  return 'stethoscope'
}
onMounted(load)
</script>

<template>
  <div class="container department-page">
    <section class="page-hero department-intro">
      <div><span class="eyebrow">OUR DEPARTMENTS</span><h1>A place for your<br><span>next question.</span></h1><p class="lead">Explore specialties and find the right starting point for your appointment. A clearer path begins with knowing where to look.</p></div>
      <div class="department-guide">
        <span class="department-guide-icon"><AppIcon name="grid" aria-hidden="true" /></span>
        <h2>Start with a specialty.</h2>
        <p>Choose a department to see its synthetic specialist profiles. Already have a name in mind?</p>
        <NuxtLink class="text-link" to="/doctors">Browse all doctors <AppIcon name="arrow-up-right" aria-hidden="true" /></NuxtLink>
      </div>
    </section>

    <section class="section-small department-directory" aria-labelledby="department-directory-heading">
      <div class="section-heading"><div><span class="eyebrow">FIND YOUR STARTING POINT</span><h2 id="department-directory-heading">Explore departments.</h2></div><p>Specialties in the demonstration directory.<br>Every profile is synthetic.</p></div>
      <AppState v-if="loading || error" :loading="loading" :error="error" @retry="load" />
      <div v-else-if="departments.length" class="specialty-grid department-grid">
        <NuxtLink v-for="department in departments" :key="department.id" class="specialty-card department-card" :to="{ path: '/doctors', query: { department: department.id } }">
          <div class="department-card-top"><span class="specialty-icon"><AppIcon :name="departmentIcon(department.name)" aria-hidden="true" /></span><AppIcon name="arrow-up-right" aria-hidden="true" /></div>
          <h3>{{ department.name }}</h3>
          <p>{{ department.description }}</p>
          <span class="card-bottom"><span>{{ department.doctor_count ?? 0 }} synthetic profiles</span><span class="department-card-action">View specialists <AppIcon name="chevron-right" aria-hidden="true" /></span></span>
        </NuxtLink>
      </div>
      <AppState v-else title="No departments listed yet" description="The directory is empty. Please check back soon." />
      <p class="synthetic-note department-disclosure"><AppIcon name="circle-alert" aria-hidden="true" /><span>All departments and profiles are demonstration records, not a verified clinical directory.</span></p>
    </section>

    <section class="section-small department-next-step">
      <div class="department-help"><div><span class="eyebrow">A DIFFERENT WAY TO EXPLORE</span><h2>Know who you’re looking for?</h2><p>Search by name or specialty in the doctor directory.</p></div><NuxtLink class="button button-outline" to="/doctors">Find a doctor <AppIcon name="search" aria-hidden="true" /></NuxtLink></div>
      <div class="emergency-notice department-emergency"><AppIcon name="circle-alert" aria-hidden="true" /><div><strong>This directory is not a triage service.</strong><p>For a medical emergency, call your local emergency number or go to your nearest emergency department. Do not wait for an online appointment.</p></div></div>
    </section>
  </div>
</template>

<style scoped>
.department-intro { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); align-items: center; gap: 80px; padding-bottom: 60px; }
.department-intro h1 span { color: var(--accent); }
.department-intro .lead { max-width: 570px; }
.department-guide { padding: 32px; border: 1px solid var(--line); border-radius: 20px; background: radial-gradient(ellipse at 100% 0, #8b5cf616, transparent 75%), var(--surface); }
.department-guide-icon { display: grid; place-items: center; width: 48px; height: 48px; margin-bottom: 24px; border: 1px solid #38bdf82e; border-radius: 14px; background: #38bdf80d; color: var(--accent); }
.department-guide-icon svg { width: 24px; height: 24px; }
.department-guide h2 { font-size: 1.35rem; letter-spacing: -.025em; }
.department-guide p { margin-block: 14px 22px; color: var(--muted); font-size: .87rem; }
.department-directory { padding-top: 38px; border-top: 1px solid var(--line); }
.department-directory .section-heading h2 { font-size: clamp(1.8rem, 3vw, 2.6rem); }
.department-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
.department-card { display: flex; flex-direction: column; min-height: 295px; padding: 30px; }
.department-card-top { display: flex; justify-content: space-between; align-items: flex-start; }
.department-card-top > svg { width: 18px; height: 18px; color: var(--muted); }
.department-card .specialty-icon svg { width: 25px; height: 25px; }
.department-card h3 { font-size: 1.2rem; }
.department-card p { margin-bottom: 24px; }
.department-card .card-bottom { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-top: auto; padding-top: 20px; border-top: 1px solid var(--line); }
.department-card-action { display: inline-flex; align-items: center; gap: 5px; color: var(--accent); font-weight: 600; }
.department-card-action svg { width: 15px; height: 15px; }
.department-disclosure { display: flex; align-items: flex-start; gap: 10px; }
.department-disclosure > svg { width: 16px; height: 16px; margin-top: 2px; flex-shrink: 0; }
.department-next-step { padding-top: 0; padding-bottom: 80px; }
.department-help { display: flex; justify-content: space-between; align-items: center; gap: 28px; padding: 32px 0; border-block: 1px solid var(--line); }
.department-help .eyebrow { color: var(--accent); }
.department-help h2 { margin-block: 10px; font-size: clamp(1.5rem, 2.5vw, 2rem); }
.department-help p { color: var(--muted); font-size: .9rem; }
.department-help > .button { flex-shrink: 0; }
.department-emergency { display: flex; align-items: flex-start; gap: 15px; margin-top: 32px; }
.department-emergency > svg { width: 22px; height: 22px; flex-shrink: 0; }
.department-emergency p { margin-top: 7px; }
@media (max-width: 1100px) {
  .department-intro { gap: 36px; }
  .department-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 850px) {
  .department-intro { grid-template-columns: 1fr; gap: 32px; }
  .department-guide { max-width: 570px; }
}
@media (max-width: 620px) {
  .department-intro { padding-bottom: 36px; }
  .department-guide { padding: 26px; }
  .department-grid { grid-template-columns: 1fr; gap: 16px; }
  .department-card { min-height: 260px; padding: 26px; }
  .department-card p { font-size: .88rem; }
  .department-help { flex-direction: column; align-items: flex-start; }
  .department-help > .button { width: 100%; }
  .department-next-step { padding-bottom: 50px; }
}
</style>