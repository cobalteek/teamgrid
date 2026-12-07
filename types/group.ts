export type GroupRole = 'owner' | 'admin' | 'member'

export type GroupMember = {
  userId: string
  name: string
  email: string
  role: GroupRole
  joinedAt: string
}

export type GroupAccess = {
  id: number
  name: string
  description: string
  role: GroupRole
  memberCount: number
  createdAt: string
}

export type GroupShiftShare = {
  groupId: number
  groupName: string
}

export type PersonalShift = {
  id: string
  date: string
  title: string
  note: string | null
  allDay: boolean
  startTime: number | null
  endTime: number | null
  unpaidBreakMinutes: number | null
  shares: GroupShiftShare[]
}

export type PersonalShiftPayload = {
  date: string
  title: string
  note?: string | null
  allDay: boolean
  startTime?: number | null
  endTime?: number | null
  unpaidBreakMinutes?: number | null
}

export type PersonalShiftBulkPayload = {
  shifts: PersonalShiftPayload[]
  groupIds?: number[]
}

export type GroupSharedShift = PersonalShift & {
  userId: string
  userName: string
}

export type GroupEvent = {
  id: string
  date: string
  title: string
  note: string | null
  allDay: boolean
  startTime: number | null
  endTime: number | null
  kind: 'groupEvent'
}

export type OrganizationShift = {
  id: string
  date: string
  title: string
  note: string | null
  allDay: boolean
  startTime: number | null
  endTime: number | null
  unpaidBreakMinutes: number | null
  organizationId: number
  organizationName: string
  kind: 'organizationShift'
}

export type GroupEventPayload = {
  date: string
  title: string
  note?: string | null
  allDay: boolean
  startTime?: number | null
  endTime?: number | null
}

export type GroupDetails = GroupAccess & {
  members: GroupMember[]
  sharedShifts: GroupSharedShift[]
  events: GroupEvent[]
}
