<script setup>
useHead({ title: 'Clinic schedule' })
</script>

<template><PortalWorkspace kind="staff" v-slot="{ session }"><PortalStaffSchedule :session="session" /></PortalWorkspace></template>