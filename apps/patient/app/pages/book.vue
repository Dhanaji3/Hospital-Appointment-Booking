<script setup>
useHead({ title: 'Book an appointment' })
</script>

<template><PortalWorkspace kind="patient" v-slot="{ session }"><PortalBooking :session="session" /></PortalWorkspace></template>