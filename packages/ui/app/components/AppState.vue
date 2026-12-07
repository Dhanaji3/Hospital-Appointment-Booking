<script setup>
defineProps({ loading: Boolean, error: { type: String, default: '' }, title: { type: String, default: 'Nothing here yet' }, description: { type: String, default: '' } })
defineEmits(['retry'])
</script>

<template>
  <div class="state-panel" :class="{ 'state-error': error }" :role="error ? 'alert' : 'status'" :aria-busy="loading || undefined">
    <template v-if="loading"><span class="loading-dot" aria-hidden="true"></span><p>Loading, just a moment…</p></template>
    <template v-else-if="error"><h2>We couldn’t load this</h2><p>{{ error }}</p><button class="button button-outline button-small" type="button" @click="$emit('retry')">Try again</button></template>
    <template v-else><span class="state-symbol" aria-hidden="true">✳</span><h2>{{ title }}</h2><p v-if="description">{{ description }}</p><slot /></template>
  </div>
</template>