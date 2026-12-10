export default defineNuxtRouteMiddleware(async () => {
  const organizationStore = useOrganizationStore()
  await organizationStore.initialize()

  if (!organizationStore.currentOrganizationId) {
    return navigateTo('/my-schedule')
  }
})
