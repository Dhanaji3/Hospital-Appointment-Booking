<script setup>
const props = defineProps({ name: { type: String, required: true } })

const paths = {
  activity: 'M22 12h-4l-3 9L9 3l-3 9H2',
  'arrow-right': 'M5 12h14M12 5l7 7-7 7',
  'arrow-up-right': 'M7 17 17 7M7 7h10v10',
  bone: 'M16.5 3.5a2.1 2.1 0 0 1 3 3l-1 1a2.1 2.1 0 0 1-3 3l-5 5a2.1 2.1 0 0 1-3 3l-1 1a2.1 2.1 0 0 1-3-3l1-1a2.1 2.1 0 0 1 3-3l5-5a2.1 2.1 0 0 1 3-3z',
  brain: 'M12 18V5a3 3 0 0 0-5.8-1 4 4 0 0 0-2.7 6.7A4 4 0 0 0 6 18h6m0-13a3 3 0 0 1 5.8-1 4 4 0 0 1 2.7 6.7A4 4 0 0 1 18 18h-6m-5-8h2m7 0h-2m-5 5h2',
  building: 'M3 21h18M5 21V7l8-4v18m6 0V11l-6-4M9 9v.01M9 12v.01M9 15v.01M9 18v.01M15 13v.01M15 16v.01M15 19v.01',
  calendar: 'M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2zm2 10h.01M12 14h.01M16 14h.01M7 18h.01M12 18h.01',
  'calendar-days': 'M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2zm3 10h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01',
  check: 'm5 12 4 4L19 6',
  'chevron-right': 'm9 18 6-6-6-6',
  'circle-alert': 'M12 8v4m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  'circle-check': 'm9 12 2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  clock: 'M12 8v4l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  grid: 'M3 3h8v8H3zM13 3h8v8h-8zM13 13h8v8h-8zM3 13h8v8H3z',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 1 1 8 0v4m-4 4v2',
  'log-out': 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9',
  plus: 'M12 5v14m-7-7h14',
  search: 'm21 21-4.3-4.3M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0z',
  'shield-check': 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11zm-4-11 3 3 5-5',
  sparkles: 'm12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3zm7 11 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14zM5 2l1 2.5L8.5 5.5 6 6.5 5 9 4 6.5 1.5 5.5 4 4.5 5 2z',
  stethoscope: 'M6 3H4v5a4 4 0 0 0 8 0V3h-2M4 3H2m8 0h2m-4 9v2a4 4 0 0 0 8 0v-1m0 0a2 2 0 1 0 2-2m-2 2h2m0 0v3a4 4 0 0 1-4 4h-1',
  user: 'M20 21a8 8 0 0 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m8-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0zm2 3a4 4 0 0 0 0-8m2 17v-2a4 4 0 0 0-3-3.9',
  x: 'm18 6-12 12M6 6l12 12'
}

const path = computed(() => paths[props.name] || '')
</script>

<template>
  <svg
    class="app-icon"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    focusable="false"
    aria-hidden="true"
  >
    <path :d="path" />
  </svg>
</template>

<style scoped>
.app-icon {
  width: 1em;
  height: 1em;
  flex: 0 0 auto;
}
</style>
