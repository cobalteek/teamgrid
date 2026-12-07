import { defineStore } from 'pinia'
import type { CreateShift, DeleteShiftFilters, ShiftWithRelations } from '~~/types/shift'
import { formatDateStr } from '~~/shared/utils/formatDate'
import { useOrganizationStore } from '~/stores/organization'

type RequestError = {
  data?: { message?: string }
  message?: string
}

type ShiftRange = {
  startDate?: string
  endDate?: string
  merge?: boolean
}

function getErrorMessage(error: unknown) {
  if (typeof error !== 'object' || error === null) {
    return $t('error.shift.notFound')
  }

  const requestError = error as RequestError
  return requestError.data?.message ?? requestError.message ?? $t('error.shift.notFound')
}

export const useShiftStore = defineStore('shift', () => {
  const requestFetch = useRequestFetch()
  const shifts = ref<ShiftWithRelations[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const organizationStore = useOrganizationStore()

  async function getShifts(employeeId?: string, range?: ShiftRange) {
    isLoading.value = true
    error.value = null

    const organizationId = organizationStore.currentOrganizationId

    try {
      if (!organizationId) {
        throw createError({
          statusCode: 404,
          statusMessage: 'error.organization.getId',
        })
      }

      const fetchedShifts = await requestFetch<ShiftWithRelations[]>('/api/shift', {
        credentials: 'include',
        method: 'GET',
        query: {
          organizationId: organizationId,
          employeeId,
          startDate: range?.startDate,
          endDate: range?.endDate,
        },
      })

      if (range?.merge) {
        const shiftsById = new Map(shifts.value.map((shift) => [shift.id, shift]))
        fetchedShifts.forEach((shift) => shiftsById.set(shift.id, shift))
        shifts.value = Array.from(shiftsById.values())
      } else {
        shifts.value = fetchedShifts
      }

      return shifts.value
    } catch (e: unknown) {
      error.value = getErrorMessage(e)
      throw e
    } finally {
      isLoading.value = false
    }
  }

  async function getShiftById(shiftId: string) {
    isLoading.value = true
    error.value = null

    const organizationId = organizationStore.currentOrganizationId

    try {
      if (!organizationId) {
        throw createError({
          statusCode: 404,
          statusMessage: 'error.organization.getId',
        })
      }

      const shift = await requestFetch<ShiftWithRelations>(`/api/shift`, {
        credentials: 'include',
        method: 'GET',
        query: {
          organizationId: organizationId,
          shiftId: shiftId,
        },
      })

      return shift
    } catch (e: unknown) {
      error.value = getErrorMessage(e)
      throw e
    } finally {
      isLoading.value = false
    }
  }

  async function createShift(shiftData: Omit<CreateShift, 'id'>) {
    isLoading.value = true
    error.value = null

    const organizationId = organizationStore.currentOrganizationId
    try {
      if (!shiftData.date) {
        throw createError('validation.shift.requiredFields')
      }
      const date = new Date(`${shiftData.date}T00:00:00Z`)
      const existingShift = shifts.value.find(
        (shift) =>
          formatDateStr(new Date(shift.date)) === formatDateStr(date) &&
          shift.employeeId === shiftData.employeeId,
      )
      if (existingShift) throw createError('error.shift.duplicate')

      const formattedShiftData = {
        ...shiftData,
        date,
      }

      const newShift = await requestFetch<ShiftWithRelations>('/api/shift', {
        credentials: 'include',
        method: 'POST',
        query: {
          organizationId,
        },
        body: formattedShiftData,
      })

      shifts.value.push(newShift)

      return newShift
    } catch (e: unknown) {
      error.value = getErrorMessage(e)
      throw e
    } finally {
      isLoading.value = false
    }
  }

  async function createManyShifts(shiftData: Omit<CreateShift, 'id'>[]) {
    isLoading.value = true
    error.value = null

    const organizationId = organizationStore.currentOrganizationId
    try {
      if (!Array.isArray(shiftData) || shiftData.length === 0) {
        throw createError({ statusCode: 400, statusMessage: 'error.bulk.notFound' })
      }

      for (const newShift of shiftData) {
        const dateUTC = new Date(`${newShift.date}T00:00:00Z`)
        const existingShift = shifts.value.find(
          (shift) =>
            formatDateStr(shift.date) === formatDateStr(dateUTC) &&
            shift.employeeId === newShift.employeeId,
        )

        if (existingShift) {
          throw createError({ statusCode: 409, statusMessage: 'error.shift.duplicate' })
        }
      }

      const formattedShifts = shiftData.map((shift) => ({
        ...shift,
        date: new Date(`${shift.date}T00:00:00Z`),
      }))

      const newShifts = await requestFetch<ShiftWithRelations[]>('/api/shift/bulk', {
        credentials: 'include',
        method: 'POST',
        body: { shifts: formattedShifts, organizationId },
      })

      shifts.value.push(...newShifts)
      return true
    } catch (e: unknown) {
      error.value = getErrorMessage(e)
      throw e
    } finally {
      isLoading.value = false
    }
  }

  async function updateShift(shiftId: string, shiftData: Omit<CreateShift, 'id'>) {
    isLoading.value = true
    error.value = null

    try {
      const updatedShift = await requestFetch<ShiftWithRelations>(`/api/shift/${shiftId}`, {
        credentials: 'include',
        method: 'PATCH',
        query: { organizationId: organizationStore.currentOrganizationId },
        body: shiftData,
      })

      const index = shifts.value.findIndex((shift) => shift.id === shiftId)
      if (index !== -1) shifts.value[index] = updatedShift

      return updatedShift
    } catch (e: unknown) {
      error.value = getErrorMessage(e)
      throw e
    } finally {
      isLoading.value = false
    }
  }

  async function deleteShift(shiftId: string) {
    isLoading.value = true
    error.value = null

    try {
      const deleteShift = await $fetch('/api/shift/delete', {
        credentials: 'include',
        method: 'POST',
        body: {
          id: shiftId,
        },
        query: {
          organizationId: organizationStore.currentOrganizationId,
        },
      })

      return deleteShift
    } catch (e) {
      error.value = String(e)
      console.log(e)
      throw e
    } finally {
      await getShifts()
      isLoading.value = false
    }
  }

  async function deleteManyShifts(filters: DeleteShiftFilters) {
    isLoading.value = true
    error.value = null

    try {
      const deleteShifts = await $fetch<{ success: boolean; deletedCount: number }>(
        '/api/shift/manyDelete',
        {
          credentials: 'include',
          method: 'POST',
          body: filters,
          query: {
            organizationId: organizationStore.currentOrganizationId,
          },
        },
      )

      return deleteShifts
    } catch (e) {
      error.value = String(e)
      console.log(e)
      throw e
    } finally {
      await getShifts()
      isLoading.value = false
    }
  }

  return {
    shifts,
    error,
    isLoading,
    getShifts,
    getShiftById,
    createShift,
    createManyShifts,
    updateShift,
    deleteShift,
    deleteManyShifts,
  }
})
