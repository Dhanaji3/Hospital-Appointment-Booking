<script setup>
useHead({ title: 'Asterwell — A little more human. A lot more care.' })
const api = useHospitalApi()
const departments = ref([])
const loading = ref(true)
const error = ref('')
async function loadDepartments() {
  loading.value = true
  error.value = ''
  try { departments.value = (await api('/departments')).departments }
  catch (cause) { error.value = apiError(cause, 'The specialty directory is unavailable. Please try again.') }
  finally { loading.value = false }
}
function departmentIcon(name) {
  if (/cardio/i.test(name)) return 'heart'
  if (/neuro/i.test(name)) return 'brain'
  if (/ortho/i.test(name)) return 'bone'
  return 'stethoscope'
}
onMounted(loadDepartments)
</script>

<template>
  <section class="hero home-hero">
    <div class="container hero-grid home-hero-grid">
      <div class="home-hero-copy">
        <span class="pill home-kicker"><AppIcon name="activity" aria-hidden="true" /> HUMAN CARE. CLEARER CONNECTIONS.</span>
        <h1>Care that puts<br><em>you</em> first.</h1>
        <p class="lead">Find your specialist. Make time for yourself. Keep your next steps in view. A more thoughtful care experience starts with you.</p>
        <div class="actions">
          <a class="button" href="/patient/book">Book an appointment <AppIcon name="arrow-up-right" aria-hidden="true" /></a>
          <NuxtLink class="button button-outline" to="/doctors">Meet our doctors <AppIcon name="arrow-right" aria-hidden="true" /></NuxtLink>
        </div>
        <div class="hero-note home-hero-note">
          <AppIcon name="heart" aria-hidden="true" />
          <span>People first. Always.<br><span class="muted">A demonstration of a more connected care journey.</span></span>
        </div>
      </div>
      <div class="hero-art home-visual">
        <div class="home-visual-caption"><AppIcon name="sparkles" aria-hidden="true" /> DESIGNED AROUND YOU</div>
        <CareIllustration />
        <div class="art-label art-label-top">
          <span class="home-label-icon"><AppIcon name="heart" aria-hidden="true" /></span>
          <div><strong>Here to listen.</strong><span>Room for your questions.</span></div>
        </div>
        <div class="art-label art-label-bottom">
          <span class="home-label-icon"><AppIcon name="calendar-days" aria-hidden="true" /></span>
          <div><strong>Your next step, simplified.</strong><span>From directory to patient portal.</span></div>
        </div>
      </div>
    </div>
  </section>

  <div class="container">
    <section class="home-access-bar" aria-label="Start your care journey">
      <div class="home-access-intro"><span class="eyebrow">START HERE</span><h2>One place to begin.</h2></div>
      <NuxtLink class="home-access-link" to="/doctors">
        <AppIcon name="search" aria-hidden="true" />
        <span><strong>Find a specialist</strong><small>Search the directory</small></span>
        <AppIcon name="arrow-up-right" aria-hidden="true" />
      </NuxtLink>
      <NuxtLink class="home-access-link" to="/departments">
        <AppIcon name="grid" aria-hidden="true" />
        <span><strong>Explore departments</strong><small>Find your starting point</small></span>
        <AppIcon name="arrow-up-right" aria-hidden="true" />
      </NuxtLink>
      <a class="home-access-link" href="/patient/">
        <AppIcon name="calendar" aria-hidden="true" />
        <span><strong>Your patient portal</strong><small>Keep visits in view</small></span>
        <AppIcon name="arrow-up-right" aria-hidden="true" />
      </a>
    </section>
  </div>

  <section class="section home-departments">
    <div class="container">
      <div class="section-heading">
        <div><span class="eyebrow">SPECIALIST CARE, SIMPLY CONNECTED</span><h2>Different specialties.<br>One human approach.</h2></div>
        <NuxtLink class="text-link" to="/departments">Explore all departments <AppIcon name="arrow-up-right" aria-hidden="true" /></NuxtLink>
      </div>
      <AppState v-if="loading || error" :loading="loading" :error="error" @retry="loadDepartments" />
      <div v-else-if="departments.length" class="specialty-grid home-specialties">
        <NuxtLink v-for="department in departments.slice(0, 4)" :key="department.id" class="specialty-card home-specialty" :to="{ path: '/doctors', query: { department: department.id } }">
          <div class="home-specialty-top"><span class="specialty-icon"><AppIcon :name="departmentIcon(department.name)" aria-hidden="true" /></span><AppIcon name="arrow-up-right" aria-hidden="true" /></div>
          <h3>{{ department.name }}</h3>
          <p>{{ department.description }}</p>
          <div class="card-bottom"><span>{{ department.doctor_count ?? 0 }} directory profiles</span><AppIcon name="chevron-right" aria-hidden="true" /></div>
        </NuxtLink>
      </div>
      <AppState v-else title="Our directory is being prepared" description="Please check back for specialty listings." />
      <p class="synthetic-note home-disclosure"><AppIcon name="circle-alert" aria-hidden="true" /><span>Explore the experience: all directory profiles and appointment records on this demonstration website are synthetic.</span></p>
    </div>
  </section>

  <section class="section home-approach">
    <div class="container home-approach-grid">
      <div class="home-care-panel">
        <div class="home-care-symbol"><AppIcon name="heart" aria-hidden="true" /></div>
        <span class="eyebrow">THE ASTERWELL APPROACH</span>
        <h2>Technology connects.<br>People come first.</h2>
        <p>Thoughtful design should make room for what matters: your questions, your preferences, and a clearer next step.</p>
        <NuxtLink class="text-link" to="/about">Get to know Asterwell <AppIcon name="arrow-up-right" aria-hidden="true" /></NuxtLink>
      </div>
      <div class="home-values">
        <div class="home-values-intro"><span class="eyebrow">LESS COMPLEXITY. MORE CLARITY.</span><h2>A little less lost.<br>A lot more you.</h2></div>
        <div class="home-value"><AppIcon name="heart" aria-hidden="true" /><div><h3>Space to be heard</h3><p>Your concerns, preferences, and questions belong in the conversation.</p></div></div>
        <div class="home-value"><AppIcon name="search" aria-hidden="true" /><div><h3>A clearer way to explore</h3><p>Search by name, specialty, or department. Find a starting point that makes sense to you.</p></div></div>
        <div class="home-value"><AppIcon name="calendar-days" aria-hidden="true" /><div><h3>Your plans, in one place</h3><p>Choose an available appointment and manage your visits from your patient workspace.</p></div></div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="section-heading"><div><span class="eyebrow">FROM EXPLORING TO BOOKING</span><h2>Less friction.<br>Clearer next steps.</h2></div><p>A simple journey through the demonstration.<br>No guesswork about where to go next.</p></div>
      <ol class="home-journey">
        <li><div class="home-journey-top"><span aria-hidden="true">01</span><AppIcon name="search" aria-hidden="true" /></div><h3>Find your specialist</h3><p>Explore the synthetic directory by name or specialty, and narrow your search by department.</p></li>
        <li><div class="home-journey-top"><span aria-hidden="true">02</span><AppIcon name="calendar" aria-hidden="true" /></div><h3>Make time for you</h3><p>Sign in to choose an available time. All appointment times are clearly shown in UTC.</p></li>
        <li><div class="home-journey-top"><span aria-hidden="true">03</span><AppIcon name="user" aria-hidden="true" /></div><h3>Keep things together</h3><p>View upcoming visits and manage your appointments from your patient portal.</p></li>
      </ol>
    </div>
  </section>

  <section class="section-small home-final-section">
    <div class="container">
      <div class="cta-panel home-final-cta">
        <div><span class="eyebrow">YOUR NEXT CHAPTER</span><h2>A clearer path<br>starts with you.</h2><p>Find a specialist and explore an appointment time that works for you.</p></div>
        <a class="button" href="/patient/book">Find your next appointment <AppIcon name="arrow-up-right" aria-hidden="true" /></a>
      </div>
    </div>
  </section>
</template>

<style scoped>
.home-hero {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding-block: 84px 76px;
  background: radial-gradient(ellipse at 86% 24%, #8b5cf61a, transparent 48%);
}
.home-hero-grid {
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  gap: 48px;
  align-items: center;
}
.home-kicker {
  color: var(--accent);
  background: #38bdf80a;
  border-color: #38bdf833;
  font-size: .66rem;
  letter-spacing: .1em;
}
.home-kicker svg { width: 16px; height: 16px; }
.home-hero h1 {
  margin-top: 26px;
  font-size: clamp(3.5rem, 6.3vw, 5.7rem);
  font-weight: 800;
  letter-spacing: -.065em;
  line-height: 1.04;
}
.home-hero h1 em { color: var(--accent); font-style: normal; }
.home-hero .lead { max-width: 470px; margin-block: 26px 30px; }
.home-hero-note { display: flex; align-items: center; gap: 14px; margin-top: 30px; line-height: 1.7; }
.home-hero-note > svg { width: 21px; height: 21px; flex-shrink: 0; color: var(--accent); }
.home-visual { position: relative; min-width: 0; }
.home-visual-caption {
  position: absolute;
  top: 0;
  left: 50%;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  width: max-content;
  max-width: 100%;
  color: var(--muted);
  font-size: .6rem;
  font-weight: 700;
  letter-spacing: .17em;
  transform: translateX(-50%);
}
.home-visual-caption svg { width: 15px; height: 15px; color: var(--accent); }
.home-visual .art-label { border: 1px solid var(--line); background: var(--surface-elevated); box-shadow: 0 16px 40px #00000030; }
.home-label-icon { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; color: var(--accent); background: #38bdf810; }
.home-label-icon svg { width: 21px; height: 21px; }
.home-access-bar { display: grid; grid-template-columns: .9fr repeat(3, 1fr); align-items: stretch; padding: 28px 20px; border: 1px solid var(--line); border-radius: 18px; background: var(--surface); }
.home-access-intro { padding: 6px 22px; }
.home-access-intro .eyebrow { color: var(--accent); font-size: .6rem; }
.home-access-intro h2 { margin-top: 7px; font-size: 1.12rem; font-weight: 700; letter-spacing: -.025em; }
.home-access-link { display: flex; align-items: center; gap: 13px; padding: 10px 20px; border-left: 1px solid var(--line); border-radius: 6px; text-decoration: none; transition: background .2s; }
.home-access-link:hover { background: var(--surface-elevated); }
.home-access-link > svg { width: 20px; height: 20px; flex-shrink: 0; color: var(--accent); }
.home-access-link > svg:last-child { width: 16px; height: 16px; margin-left: auto; }
.home-access-link strong { display: block; font-size: .8rem; line-height: 1.5; }
.home-access-link small { display: block; margin-top: 5px; color: var(--muted); font-size: .7rem; line-height: 1.5; }
.home-specialty { display: flex; flex-direction: column; }
.home-specialty-top { display: flex; justify-content: space-between; align-items: flex-start; }
.home-specialty-top > svg { width: 18px; height: 18px; color: var(--muted); }
.home-specialty .specialty-icon svg { width: 24px; height: 24px; }
.home-specialty .card-bottom { margin-top: auto; padding-top: 24px; }
.home-specialty .card-bottom svg { width: 16px; height: 16px; }
.home-disclosure { display: flex; align-items: flex-start; gap: 9px; }
.home-disclosure > svg { width: 16px; height: 16px; margin-top: 2px; flex-shrink: 0; }
.home-approach { border-block: 1px solid var(--line); background: #0e1b2e55; }
.home-approach-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 80px; align-items: center; }
.home-care-panel { display: flex; flex-direction: column; align-items: flex-start; min-height: 490px; padding: 46px; border: 1px solid #8b5cf638; border-radius: 24px; background: radial-gradient(ellipse at 0 0, #8b5cf624, transparent 70%), var(--surface); }
.home-care-symbol { display: grid; place-items: center; width: 68px; height: 68px; margin-bottom: 48px; border: 1px solid #8b5cf64d; border-radius: 20px; color: #c4b5fd; background: #8b5cf612; }
.home-care-symbol svg { width: 32px; height: 32px; }
.home-care-panel .eyebrow, .home-values-intro .eyebrow { color: var(--accent); }
.home-care-panel h2 { margin-top: 15px; font-size: clamp(2rem, 3.2vw, 2.8rem); }
.home-care-panel p { margin-block: 22px 30px; color: var(--muted); font-size: .9rem; }
.home-care-panel .text-link { margin-top: auto; }
.home-values-intro h2 { margin-top: 15px; margin-bottom: 28px; }
.home-value { display: grid; grid-template-columns: 24px 1fr; gap: 20px; padding-block: 24px; border-top: 1px solid var(--line); }
.home-value > svg { width: 23px; height: 23px; margin-top: 2px; color: var(--accent); }
.home-value h3 { margin-bottom: 9px; font-size: 1rem; }
.home-value p { color: var(--muted); font-size: .87rem; }
.home-journey { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 42px; margin: 0; padding: 0; list-style: none; }
.home-journey li { padding-top: 24px; border-top: 1px solid var(--line); }
.home-journey-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 27px; color: var(--accent); }
.home-journey-top span { font-size: .8rem; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: .08em; }
.home-journey-top svg { width: 23px; height: 23px; }
.home-journey h3 { margin-bottom: 12px; }
.home-journey p { max-width: 330px; color: var(--muted); font-size: .87rem; }
.home-final-section { padding-top: 0; padding-bottom: 80px; }
.home-final-cta { position: relative; overflow: hidden; border: 1px solid #38bdf833; background: radial-gradient(ellipse at 90% 50%, #38bdf81a, transparent 60%), var(--surface); }
.home-final-cta .eyebrow { color: var(--accent); }
.home-final-cta h2 { margin-top: 15px; color: var(--ink); }
.home-final-cta p { max-width: 450px; color: var(--muted); }
.home-final-cta > .button { flex-shrink: 0; }
@media (max-width: 1100px) {
  .home-hero-grid { gap: 25px; }
  .home-access-bar { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .home-access-intro { grid-column: 1 / -1; padding-bottom: 22px; }
  .home-access-link:nth-child(2) { border-left: 0; }
  .home-access-link { padding-inline: 16px; }
  .home-approach-grid { gap: 36px; }
  .home-care-panel { padding: 32px; }
}
@media (max-width: 850px) {
  .home-hero { padding-block: 58px; }
  .home-hero-grid { grid-template-columns: 1fr; gap: 48px; }
  .home-hero-copy { max-width: 650px; }
  .home-hero h1 { font-size: clamp(3.7rem, 9vw, 5.5rem); }
  .home-visual { width: min(100%, 520px); margin-inline: auto; }
  .home-access-bar { grid-template-columns: 1fr; padding: 18px 24px; }
  .home-access-intro { padding: 10px 0 20px; }
  .home-access-link, .home-access-link:nth-child(2) { padding: 20px 0; border-top: 1px solid var(--line); border-left: 0; }
  .home-approach-grid { grid-template-columns: 1fr; gap: 42px; }
  .home-care-panel { min-height: auto; }
  .home-care-symbol { margin-bottom: 32px; }
  .home-care-panel h2 { font-size: 2.5rem; }
  .home-journey { gap: 24px; }
  .home-final-cta { flex-direction: column; align-items: flex-start; gap: 28px; }
}
@media (max-width: 620px) {
  .home-hero { padding-block: 40px; }
  .home-hero h1 { font-size: clamp(3.15rem, 13vw, 4.5rem); }
  .home-kicker { font-size: .57rem; letter-spacing: .06em; padding-inline: 10px; }
  .home-hero .actions { align-items: stretch; }
  .home-hero .actions .button { flex: 1 1 190px; }
  .home-visual .art-label { max-width: 85%; }
  .home-label-icon { width: 32px; height: 32px; }
  .home-label-icon svg { width: 18px; height: 18px; }
  .home-specialties { grid-template-columns: 1fr; }
  .home-specialty { min-height: 240px; padding: 26px; }
  .home-specialty h3 { font-size: 1.15rem; }
  .home-specialty p { font-size: .88rem; }
  .home-care-panel { padding: 28px; }
  .home-care-panel h2 { font-size: 2rem; }
  .home-journey { grid-template-columns: 1fr; gap: 30px; }
  .home-journey-top { margin-bottom: 17px; }
  .home-journey p { max-width: none; }
  .home-final-section { padding-bottom: 50px; }
}
</style>