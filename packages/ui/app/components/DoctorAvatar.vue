<script setup>
defineProps({ doctor: { type: Object, required: true }, large: Boolean })
const palettes = ['sage', 'sand', 'mint', 'rose']
</script>

<template>
  <div class="doctor-avatar" :class="[palettes[(doctor.name || '').length % palettes.length], { large }]" aria-hidden="true"><span>{{ doctor.initials || (doctor.name || '?').split(' ').filter(Boolean).map(part => part[0]).slice(0, 2).join('') }}</span><svg viewBox="0 0 160 120" fill="none"><path d="M22 120c4-48 24-65 58-65s54 17 58 65" fill="currentColor" opacity=".15"/><path d="M57 64l23 24 23-24M80 88v32" stroke="currentColor" stroke-width="2" opacity=".3"/></svg></div>
</template>