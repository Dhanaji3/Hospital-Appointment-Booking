<script setup>
useHead({ title: 'Contact — Asterwell' })
</script>

<template>
  <div class="container contact-page">
    <section class="page-hero contact-intro"><span class="eyebrow">HERE FOR YOUR NEXT STEP</span><h1>Let’s find your<br><span>starting point.</span></h1><p class="lead">Use the directory to explore synthetic specialists, or visit your patient workspace to manage a demonstration appointment.</p><span class="contact-demo-label"><AppIcon name="circle-alert" aria-hidden="true" /> Demonstration information, not a clinical contact service.</span></section>

    <section class="contact-emergency-section" aria-labelledby="contact-emergency-heading"><div class="emergency-notice contact-emergency"><AppIcon name="circle-alert" aria-hidden="true" /><div><h2 id="contact-emergency-heading">Medical emergency?</h2><p>Call your local emergency number or go to your nearest emergency department. This website is not monitored for emergencies.</p></div></div></section>

    <section class="section-small" aria-labelledby="contact-paths-heading">
      <div class="section-heading"><div><span class="eyebrow">CHOOSE YOUR NEXT STEP</span><h2 id="contact-paths-heading">Where would you like to go?</h2></div></div>
      <div class="contact-options">
        <div class="contact-option"><span class="contact-option-icon"><AppIcon name="search" aria-hidden="true" /></span><span class="eyebrow">EXPLORE THE DIRECTORY</span><h3>Find a familiar starting point.</h3><p>Browse synthetic specialist profiles and filter by name, specialty, or department. Get to know the demonstration before choosing a visit.</p><NuxtLink class="button" to="/doctors">Find a demo specialist <AppIcon name="arrow-up-right" aria-hidden="true" /></NuxtLink></div>
        <div class="contact-option contact-option-portal"><span class="contact-option-icon"><AppIcon name="calendar-days" aria-hidden="true" /></span><span class="eyebrow">YOUR PATIENT WORKSPACE</span><h3>Keep your plans in view.</h3><p>Sign in to choose an available appointment time, view upcoming visits, or manage a demonstration booking. All appointment times are shown in UTC.</p><a class="button button-outline" href="/patient/">Patient workspace <AppIcon name="arrow-right" aria-hidden="true" /></a></div>
      </div>
    </section>

    <section class="section-small contact-boundary" aria-labelledby="contact-demo-heading"><div><span class="eyebrow">A NOTE BEFORE YOU CONTINUE</span><h2 id="contact-demo-heading">A demonstration,<br>not a clinic.</h2></div><div><p>No real hospital phone number, address, or clinical contact service is provided here. Do not send medical records, sensitive health information, or urgent care requests through this demo.</p><p class="synthetic-note">All profiles, availability, and appointments are synthetic. For medical advice, contact a real healthcare provider through their official channels.</p><NuxtLink class="text-link mt-20" to="/about">Understand the Asterwell experience <AppIcon name="arrow-up-right" aria-hidden="true" /></NuxtLink></div></section>
  </div>
</template>

<style scoped>
.contact-intro { position: relative; padding-bottom: 40px; }
.contact-intro h1 span { color: var(--accent); }
.contact-intro .lead { max-width: 620px; }
.contact-demo-label { display: flex; align-items: flex-start; gap: 9px; margin-top: 25px; color: var(--muted); font-size: .76rem; line-height: 1.7; }
.contact-demo-label > svg { width: 17px; height: 17px; margin-top: 2px; flex-shrink: 0; color: var(--accent); }
.contact-emergency-section { padding-bottom: 10px; }
.contact-emergency { display: flex; align-items: flex-start; gap: 17px; }
.contact-emergency > svg { width: 25px; height: 25px; flex-shrink: 0; }
.contact-emergency h2 { margin-bottom: 8px; font-size: 1.12rem; font-weight: 700; letter-spacing: -.02em; }
.contact-emergency p { font-size: .88rem; }
.contact-page .section-heading h2 { font-size: clamp(1.8rem, 3.2vw, 2.7rem); }
.contact-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 26px; }
.contact-option { display: flex; flex-direction: column; align-items: flex-start; padding: 38px; border: 1px solid var(--line); border-radius: 22px; background: var(--surface); }
.contact-option-portal { background: radial-gradient(ellipse at 100% 0, #8b5cf614, transparent 75%), var(--surface); }
.contact-option-icon { display: grid; place-items: center; width: 52px; height: 52px; margin-bottom: 32px; border: 1px solid #38bdf82e; border-radius: 15px; color: var(--accent); background: #38bdf80d; }
.contact-option-icon svg { width: 25px; height: 25px; }
.contact-option > .eyebrow { color: var(--accent); font-size: .66rem; }
.contact-option h3 { margin-top: 13px; font-size: clamp(1.35rem, 2.2vw, 1.8rem); line-height: 1.25; letter-spacing: -.035em; }
.contact-option p { margin-block: 18px 28px; color: var(--muted); font-size: .91rem; }
.contact-option > .button { margin-top: auto; }
.contact-boundary { display: grid; grid-template-columns: .85fr 1.15fr; gap: 70px; margin-top: 12px; padding-top: 44px; padding-bottom: 80px; border-top: 1px solid var(--line); }
.contact-boundary .eyebrow { color: var(--accent); }
.contact-boundary h2 { margin-top: 16px; font-size: clamp(1.8rem, 3vw, 2.7rem); }
.contact-boundary p { color: var(--muted); font-size: .92rem; }
.contact-boundary .synthetic-note { margin-top: 18px; font-size: .82rem; }
@media (max-width: 850px) {
  .contact-options { gap: 20px; }
  .contact-option { padding: 28px; }
  .contact-boundary { grid-template-columns: 1fr; gap: 25px; }
}
@media (max-width: 620px) {
  .contact-options { grid-template-columns: 1fr; }
  .contact-option { padding: 28px; }
  .contact-option > .button { width: 100%; }
  .contact-option-icon { margin-bottom: 25px; }
  .contact-emergency { gap: 12px; }
  .contact-emergency > svg { width: 21px; height: 21px; }
  .contact-boundary { padding-bottom: 50px; }
}
</style>