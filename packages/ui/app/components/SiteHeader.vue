<script setup>
const config = useRuntimeConfig()
const route = useRoute()
const open = ref(false)
const toggle = ref(null)
const nav = ref(null)
const links = [ ['/', 'Home'], ['/doctors', 'Find a doctor'], ['/departments', 'Departments'], ['/about', 'Our approach'], ['/contact', 'Contact'] ]
const baseURL = useRuntimeConfig().app.baseURL
function active(path) {
  if (baseURL !== '/') return false
  return path === '/' ? route.path === '/' : route.path.startsWith(path)
}
function close(restore = false) {
  open.value = false
  if (restore) nextTick(() => toggle.value?.focus())
}
function handleFocus(event) {
  if (!event.currentTarget.contains(event.relatedTarget)) close()
}
function handleKeys(event) {
  if (event.key === 'Escape' && open.value) { event.preventDefault(); close(true) }
}
watch(() => route.fullPath, () => close())
</script>

<template>
  <a class="skip-link" href="#main-content">Skip to content</a>
  <div v-if="config.public.demoMode" class="demo-banner">Demonstration only · Synthetic data · Not for medical emergencies</div>
  <header class="site-header" @keydown="handleKeys" @focusout="handleFocus">
    <div class="container header-inner">
      <a class="brand" href="/" aria-label="Asterwell home"><span class="brand-mark" aria-hidden="true">✳</span>asterwell<span class="brand-dot">.</span></a>
      <button ref="toggle" class="menu-toggle button button-small button-outline" type="button" :aria-expanded="open" aria-controls="main-navigation" @click="open = !open">{{ open ? 'Close' : 'Menu' }} <span aria-hidden="true">{{ open ? '×' : '☰' }}</span></button>
      <nav id="main-navigation" ref="nav" class="main-navigation" :class="{ 'is-open': open }" aria-label="Main navigation">
        <a v-for="[path, label] in links" :key="path" :href="path" :aria-current="active(path) ? 'page' : undefined">{{ label }}</a>
        <a class="mobile-portal" href="/staff/">Staff portal</a>
        <a class="button button-small" href="/patient/">Patient portal <span aria-hidden="true">↗</span></a>
      </nav>
    </div>
  </header>
</template>