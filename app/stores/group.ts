import { defineStore } from 'pinia'
import type { GroupAccess, GroupDetails, GroupEvent, GroupEventPayload, GroupRole } from '~~/types/group'

export const useGroupStore = defineStore('group', () => {
  const requestFetch = useRequestFetch()
  const groups = ref<GroupAccess[]>([])
  const currentGroup = ref<GroupDetails | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  async function getGroups() {
    isLoading.value = true
    error.value = null
    try {
      groups.value = await requestFetch<GroupAccess[]>('/api/group', {
        credentials: 'include',
      })
      return groups.value
    } catch (e) {
      error.value = String(e)
      throw e
    } finally {
      isLoading.value = false
    }
  }

  async function getGroup(id: number) {
    isLoading.value = true
    error.value = null
    try {
      currentGroup.value = await requestFetch<GroupDetails>(`/api/group/${id}`, {
        credentials: 'include',
      })
      return currentGroup.value
    } catch (e) {
      error.value = String(e)
      throw e
    } finally {
      isLoading.value = false
    }
  }

  async function createGroup(name: string, description: string) {
    const group = await requestFetch<GroupAccess>('/api/group', {
      method: 'POST',
      credentials: 'include',
      body: { name, description },
    })
    groups.value = [...groups.value, group].sort((a, b) => a.name.localeCompare(b.name))
    return group
  }

  async function updateGroup(id: number, name: string, description: string) {
    const updated = await requestFetch<Pick<GroupAccess, 'id' | 'name' | 'description'>>(
      `/api/group/${id}`,
      {
        method: 'PATCH',
        credentials: 'include',
        body: { name, description },
      },
    )
    if (currentGroup.value?.id === id) {
      currentGroup.value = { ...currentGroup.value, ...updated }
    }
    await getGroups()
    return updated
  }

  async function deleteGroup(id: number) {
    await requestFetch(`/api/group/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    groups.value = groups.value.filter((group) => group.id !== id)
    if (currentGroup.value?.id === id) currentGroup.value = null
  }

  async function createInvite(id: number) {
    return requestFetch<{ token: string; expiresAt: string }>(`/api/group/${id}/invites`, {
      method: 'POST',
      credentials: 'include',
    })
  }

  async function acceptInvite(token: string) {
    return requestFetch<{ groupId: number }>(`/api/group/invite/${encodeURIComponent(token)}`, {
      method: 'POST',
      credentials: 'include',
    })
  }

  async function removeMember(groupId: number, userId: string) {
    await requestFetch(`/api/group/${groupId}/members/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    if (currentGroup.value?.id === groupId) {
      currentGroup.value = {
        ...currentGroup.value,
        members: currentGroup.value.members.filter((member) => member.userId !== userId),
        memberCount: currentGroup.value.memberCount - 1,
      }
    }
  }

  async function changeMemberRole(groupId: number, userId: string, role: Exclude<GroupRole, 'owner'>) {
    await requestFetch(`/api/group/${groupId}/members/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      credentials: 'include',
      body: { role },
    })
    if (currentGroup.value?.id === groupId) {
      currentGroup.value = {
        ...currentGroup.value,
        members: currentGroup.value.members.map((member) =>
          member.userId === userId ? { ...member, role } : member,
        ),
      }
    }
  }

  async function createEvent(groupId: number, payload: GroupEventPayload) {
    const created = await requestFetch<GroupEvent>(`/api/group/${groupId}/events`, {
      method: 'POST',
      credentials: 'include',
      body: payload,
    })
    if (currentGroup.value?.id === groupId) {
      currentGroup.value = {
        ...currentGroup.value,
        events: [...currentGroup.value.events, created].sort((a, b) => {
          const byDate = a.date.localeCompare(b.date)
          return byDate !== 0 ? byDate : (a.startTime ?? -1) - (b.startTime ?? -1)
        }),
      }
    }
    return created
  }

  async function deleteEvent(groupId: number, eventId: string) {
    await requestFetch(`/api/group/${groupId}/events/${encodeURIComponent(eventId)}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    if (currentGroup.value?.id === groupId) {
      currentGroup.value = {
        ...currentGroup.value,
        events: currentGroup.value.events.filter((groupEvent) => groupEvent.id !== eventId),
      }
    }
  }

  return {
    groups,
    currentGroup,
    isLoading,
    error,
    getGroups,
    getGroup,
    createGroup,
    updateGroup,
    deleteGroup,
    createInvite,
    acceptInvite,
    removeMember,
    changeMemberRole,
    createEvent,
    deleteEvent,
  }
})
