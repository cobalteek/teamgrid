import { defineStore } from 'pinia'
import type { OrganizationShift } from '~~/types/group'

type ShiftRange = {
  startDate?: string
  endDate?: string
}

export const useOrganizationShiftStore = defineStore('organizationShift', () => {
  const requestFetch = useRequestFetch()
  const shifts = ref<OrganizationShift[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  async function getShifts(range?: ShiftRange) {
    isLoading.value = true
    error.value = null

    try {
      shifts.value = await requestFetch<OrganizationShift[]>('/api/personal-shift/organization', {
        credentials: 'include',
        query: range,
      })
      return shifts.value
    } catch (requestError) {
      error.value = String(requestError)
      throw requestError
    } finally {
      isLoading.value = false
    }
  }

  return { shifts, isLoading, error, getShifts }
})
