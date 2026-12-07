<script setup>
useHead({ title: 'Your care dashboard' })
</script>

<template><PortalWorkspace kind="patient" v-slot="{ session }"><PortalPatientDashboard :session="session" /></PortalWorkspace></template>