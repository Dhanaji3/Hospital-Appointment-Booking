<script setup>
useHead({ title: 'Our approach — Asterwell' })
</script>

<template>
  <div class="container about-page">
    <section class="page-hero about-intro">
      <div><span class="eyebrow">A MORE THOUGHTFUL EXPERIENCE</span><h1>People first.<br><span>Always.</span></h1><p class="lead">Clear information, a welcoming space, and an easier way to take the next step. Technology with a human point of view.</p><NuxtLink class="text-link mt-30" to="/departments">Explore our departments <AppIcon name="arrow-up-right" aria-hidden="true" /></NuxtLink></div>
      <div class="about-principle"><span class="about-principle-icon"><AppIcon name="heart" aria-hidden="true" /></span><span class="eyebrow">HUMAN-CENTERED. DIGITALLY CONNECTED.</span><p>A clearer journey.<br>A little less complexity.</p><div class="about-principle-caption"><AppIcon name="activity" aria-hidden="true" /><span>The thinking behind the Asterwell demonstration.</span></div></div>
    </section>

    <section class="section-small about-story" aria-labelledby="about-listening-heading">
      <div><span class="eyebrow">OUR APPROACH</span><h2 id="about-listening-heading">Care begins<br>with listening.</h2></div>
      <div><p class="lead">Healthcare can feel overwhelming. Our design puts the next step in focus, without losing sight of the person taking it.</p><p>Explore departments and specialist profiles, choose an available time, and manage your appointments in one place. Our patient and staff workspaces keep scheduling simple while limiting access to personal information.</p></div>
    </section>

    <section class="section about-values-section" aria-labelledby="about-values-heading">
      <div class="section-heading"><div><span class="eyebrow">THOUGHTFUL, BY DESIGN</span><h2 id="about-values-heading">Small details.<br>A clearer experience.</h2></div><p>Three principles that shape the way<br>this demonstration works.</p></div>
      <div class="about-values">
        <div class="about-value"><AppIcon name="heart" aria-hidden="true" /><h3>People, not just profiles.</h3><p>Your questions and preferences matter. A human approach leaves space for both.</p></div>
        <div class="about-value"><AppIcon name="search" aria-hidden="true" /><h3>Clarity over complexity.</h3><p>Find a specialty, explore the directory, and see your next step without getting lost.</p></div>
        <div class="about-value"><AppIcon name="lock" aria-hidden="true" /><h3>Thoughtful boundaries.</h3><p>Separate patient and staff workspaces limit who can access appointment information.</p></div>
      </div>
    </section>

    <section class="section-small about-demo-section">
      <div class="about-demo"><div class="about-demo-heading"><AppIcon name="circle-alert" aria-hidden="true" /><span class="eyebrow">TRANSPARENCY MATTERS</span><h2>A demonstration.<br>Not a clinical service.</h2></div><div><p class="synthetic-note">Asterwell is a demonstration platform. All profiles, accounts, availability, and hospital information are synthetic. This website does not provide medical advice or a real clinical service.</p><p>Explore the experience, not a real care provider. For a medical emergency, call your local emergency number or go to your nearest emergency department.</p><div class="actions mt-30"><NuxtLink class="button" to="/doctors">Explore the directory <AppIcon name="arrow-up-right" aria-hidden="true" /></NuxtLink><NuxtLink class="button button-outline" to="/contact">Contact information <AppIcon name="arrow-right" aria-hidden="true" /></NuxtLink></div></div></div>
    </section>
  </div>
</template>

<style scoped>
.about-intro { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: 80px; }
.about-intro h1 span { color: var(--accent); }
.about-intro .lead { max-width: 480px; }
.about-principle { position: relative; display: flex; flex-direction: column; align-items: flex-start; overflow: hidden; padding: 44px; border: 1px solid #8b5cf638; border-radius: 24px; background: radial-gradient(ellipse at 100% 0, #8b5cf622, transparent 75%), var(--surface); }
.about-principle-icon { display: grid; place-items: center; width: 78px; height: 78px; margin-bottom: 44px; border: 1px solid #8b5cf64d; border-radius: 22px; color: #c4b5fd; background: #8b5cf610; }
.about-principle-icon svg { width: 36px; height: 36px; }
.about-principle > .eyebrow { color: var(--accent); font-size: .63rem; }
.about-principle > p { margin-top: 18px; font-size: clamp(1.7rem, 2.7vw, 2.4rem); font-weight: 700; line-height: 1.25; letter-spacing: -.04em; }
.about-principle-caption { display: flex; align-items: center; gap: 10px; width: 100%; margin-top: 34px; padding-top: 24px; border-top: 1px solid var(--line); color: var(--muted); font-size: .72rem; line-height: 1.7; }
.about-principle-caption svg { width: 19px; height: 19px; flex-shrink: 0; color: var(--accent); }
.about-story { display: grid; grid-template-columns: .9fr 1.1fr; gap: 80px; padding-block: 60px; border-block: 1px solid var(--line); }
.about-story .eyebrow { color: var(--accent); }
.about-story h2 { margin-top: 16px; }
.about-story .lead { margin-bottom: 22px; color: var(--ink); font-size: 1.12rem; }
.about-story p + p { color: var(--muted); font-size: .93rem; }
.about-values { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 42px; }
.about-value { padding-top: 28px; border-top: 1px solid var(--line); }
.about-value > svg { width: 26px; height: 26px; margin-bottom: 26px; color: var(--accent); }
.about-value h3 { margin-bottom: 13px; font-size: 1.1rem; }
.about-value p { color: var(--muted); font-size: .9rem; }
.about-demo-section { padding-top: 0; padding-bottom: 80px; }
.about-demo { display: grid; grid-template-columns: .9fr 1.1fr; gap: 60px; padding: 44px; border: 1px solid var(--line); border-radius: 22px; background: var(--surface); }
.about-demo-heading > svg { width: 25px; height: 25px; margin-bottom: 22px; color: var(--accent); }
.about-demo-heading .eyebrow { color: var(--accent); }
.about-demo-heading h2 { margin-top: 14px; font-size: clamp(1.8rem, 2.7vw, 2.4rem); }
.about-demo .synthetic-note { margin: 0; color: var(--ink); font-size: .93rem; }
.about-demo p + p { margin-top: 18px; color: var(--muted); font-size: .85rem; }
@media (max-width: 1100px) {
  .about-intro, .about-story { gap: 40px; }
  .about-principle { padding: 32px; }
  .about-demo { gap: 35px; padding: 34px; }
}
@media (max-width: 850px) {
  .about-intro { grid-template-columns: 1fr; }
  .about-principle { max-width: 600px; }
  .about-story { grid-template-columns: 1fr; gap: 28px; padding-block: 42px; }
  .about-story .lead { max-width: none; }
  .about-values { gap: 24px; }
  .about-demo { grid-template-columns: 1fr; gap: 28px; }
}
@media (max-width: 620px) {
  .about-principle { padding: 28px; }
  .about-principle-icon { width: 60px; height: 60px; margin-bottom: 30px; border-radius: 18px; }
  .about-principle-icon svg { width: 29px; height: 29px; }
  .about-values { grid-template-columns: 1fr; gap: 30px; }
  .about-value > svg { margin-bottom: 18px; }
  .about-demo { padding: 28px; }
  .about-demo .actions { align-items: stretch; }
  .about-demo .button { flex: 1 1 200px; }
  .about-demo-section { padding-bottom: 50px; }
}
</style>