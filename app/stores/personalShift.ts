import { defineStore } from 'pinia'
import type { PersonalShift, PersonalShiftBulkPayload, PersonalShiftPayload } from '~~/types/group'

export const usePersonalShiftStore = defineStore('personalShift', () => {
  const requestFetch = useRequestFetch()
  const shifts = ref<PersonalShift[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  async function getShifts() {
    isLoading.value = true
    error.value = null
    try {
      shifts.value = await requestFetch<PersonalShift[]>('/api/personal-shift', {
        credentials: 'include',
      })
      return shifts.value
    } catch (e) {
      error.value = String(e)
      throw e
    } finally {
      isLoading.value = false
    }
  }

  async function createShift(payload: PersonalShiftPayload) {
    const created = await requestFetch<PersonalShift>('/api/personal-shift', {
      method: 'POST',
      credentials: 'include',
      body: payload,
    })
    shifts.value = [...shifts.value, created].sort((a, b) => a.date.localeCompare(b.date))
    return created
  }

  async function createShifts(payload: PersonalShiftBulkPayload) {
    const created = await requestFetch<PersonalShift[]>('/api/personal-shift/bulk', {
      method: 'POST',
      credentials: 'include',
      body: payload,
    })
    shifts.value = [...shifts.value, ...created].sort((a, b) => a.date.localeCompare(b.date))
    return created
  }

  async function updateShift(id: string, payload: PersonalShiftPayload) {
    const updated = await requestFetch<PersonalShift>(`/api/personal-shift/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      body: payload,
    })
    const existing = shifts.value.find((shift) => shift.id === id)
    const next = { ...existing, ...updated, shares: existing?.shares ?? [] } as PersonalShift
    shifts.value = shifts.value.map((shift) => (shift.id === id ? next : shift))
    return next
  }

  async function deleteShift(id: string) {
    await requestFetch(`/api/personal-shift/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    shifts.value = shifts.value.filter((shift) => shift.id !== id)
  }

  async function shareShift(id: string, groupId: number) {
    await requestFetch(`/api/personal-shift/${id}/share`, {
      method: 'POST',
      credentials: 'include',
      body: { groupId },
    })
    await getShifts()
  }

  async function unshareShift(id: string, groupId: number) {
    await requestFetch(`/api/personal-shift/${id}/share`, {
      method: 'DELETE',
      credentials: 'include',
      query: { groupId },
    })
    await getShifts()
  }

  return {
    shifts,
    isLoading,
    error,
    getShifts,
    createShift,
    createShifts,
    updateShift,
    deleteShift,
    shareShift,
    unshareShift,
  }
})
