<script setup lang="ts">
import FullCalendar from '@fullcalendar/vue3'
import dayGridPlugin from '@fullcalendar/daygrid'
import interactionPlugin from '@fullcalendar/interaction'
import listPlugin from '@fullcalendar/list'
import { storeToRefs } from 'pinia'
import { ruBetterLocale, enBetterLocale } from '~~/shared/utils/betterLocaleCalendarEnRu'
import type { GroupEvent, GroupSharedShift, OrganizationShift, PersonalShift } from '~~/types/group'

type CalendarItem = PersonalShift | GroupSharedShift | GroupEvent | OrganizationShift

type CalendarDayArg = {
  date: Date
  dayNumberText?: string
}

type CalendarDateFormatInfo = {
  date: { marker: Date }
}

type CalendarEventMountInfo = {
  el: HTMLElement
  event: {
    id: string
    extendedProps: {
      note?: string | null
      userName?: string
      organizationName?: string
      eventColor?: {
        from: string
        to: string
      }
      kind?: 'shift' | 'groupEvent' | 'organizationShift'
    }
  }
}

const userColors = [
  { from: '#2563eb', to: '#60a5fa' },
  { from: '#7c3aed', to: '#a78bfa' },
  { from: '#059669', to: '#34d399' },
  { from: '#d97706', to: '#fbbf24' },
  { from: '#db2777', to: '#f472b6' },
  { from: '#0891b2', to: '#67e8f9' },
] as const

const props = defineProps<{
  fillHeight?: boolean
  shifts: CalendarItem[]
}>()

const emit = defineEmits<{
  dateClick: [date: string]
  eventClick: [item: { id: string; type: 'shift' | 'groupEvent'; organizationShift: boolean }]
}>()

const { locale } = useI18n()
const { formatTime } = useUserDisplayPreferences()
const userSettingsStore = useUserSettingsStore()
const { settings: userSettings } = storeToRefs(userSettingsStore)

function dateKey(value: string) {
  return value.slice(0, 10)
}

function dateTime(value: string, minutes: number | null) {
  const key = dateKey(value)
  if (minutes === null) return key

  const hours = String(Math.floor(minutes / 60)).padStart(2, '0')
  const restMinutes = String(minutes % 60).padStart(2, '0')
  return `${key}T${hours}:${restMinutes}:00`
}

function timeLabel(shift: CalendarItem) {
  if (shift.allDay || shift.startTime === null || shift.endTime === null) return null
  return {
    start: formatTime(shift.startTime),
    end: formatTime(shift.endTime),
  }
}

function isGroupShift(shift: CalendarItem): shift is GroupSharedShift {
  return 'userName' in shift
}

function isGroupEvent(shift: CalendarItem): shift is GroupEvent {
  return 'kind' in shift && shift.kind === 'groupEvent'
}

function isOrganizationShift(shift: CalendarItem): shift is OrganizationShift {
  return 'kind' in shift && shift.kind === 'organizationShift'
}

const userColorMap = computed(() => {
  const userIds = [
    ...new Set(props.shifts.filter(isGroupShift).map((shift) => shift.userId)),
  ].sort()
  return new Map(userIds.map((userId, index) => [userId, userColors[index % userColors.length]!]))
})

function eventColor(item: CalendarItem) {
  if (isGroupEvent(item)) return { from: '#475569', to: '#64748b' }
  if (isOrganizationShift(item)) return { from: '#0f766e', to: '#2dd4bf' }
  if (isGroupShift(item)) return userColorMap.value.get(item.userId) ?? userColors[0]
  return { from: 'var(--primary)', to: '#2563eb' }
}

const events = computed(() => {
  return [...props.shifts]
    .sort((a, b) => {
      const byDate = dateKey(a.date).localeCompare(dateKey(b.date))
      if (byDate !== 0) return byDate

      return (
        (a.startTime ?? -1) - (b.startTime ?? -1) ||
        a.title.localeCompare(b.title) ||
        a.id.localeCompare(b.id)
      )
    })
    .map((shift) => {
      const groupShift = isGroupShift(shift)
      const groupEvent = isGroupEvent(shift)
      const organizationShift = isOrganizationShift(shift)

      return {
        id: shift.id,
        title: organizationShift ? `${shift.organizationName}: ${shift.title}` : shift.title,
        start: dateTime(shift.date, shift.allDay ? null : shift.startTime),
        end: shift.allDay ? undefined : dateTime(shift.date, shift.endTime),
        allDay: shift.allDay,
        extendedProps: {
          note: shift.note,
          timeLabel: timeLabel(shift),
          userName: groupShift ? shift.userName : undefined,
          organizationName: organizationShift ? shift.organizationName : undefined,
          eventColor: eventColor(shift),
          kind: groupEvent
            ? ('groupEvent' as const)
            : organizationShift
              ? ('organizationShift' as const)
              : ('shift' as const),
        },
      }
    })
})

const calendarOptions = computed(() => ({
  plugins: [dayGridPlugin, listPlugin, interactionPlugin],
  initialView: 'dayGridMonth',
  firstDay: userSettings.value.weekStartsOn === 'sunday' ? 0 : 1,
  aspectRatio: 1.05,
  ...(props.fillHeight ? { height: '100%', fixedWeekCount: false } : {}),
  locale: locale.value === 'ru' ? ruBetterLocale : enBetterLocale,
  dayHeaders: false,
  dayMaxEvents: 3,
  displayEventTime: false,
  eventOrder: 'title,start,id',
  eventOrderStrict: true,
  moreLinkClick: 'popover',
  headerToolbar: {
    left: 'prev,next today',
    center: 'title',
    right: '',
  },
  titleFormat: (date: CalendarDateFormatInfo) => {
    const title = date.date.marker.toLocaleDateString(locale.value === 'ru' ? 'ru-RU' : 'en-US', {
      month: 'long',
      year: 'numeric',
    })
    const result = title.replace(' г.', '')

    return result.charAt(0).toUpperCase() + result.slice(1)
  },
  dayHeaderContent(arg: CalendarDayArg) {
    const text = arg.date.toLocaleDateString(locale.value === 'ru' ? 'ru-RU' : 'en-US', {
      weekday: 'short',
    })

    return text.charAt(0).toUpperCase() + text.slice(1)
  },
  dayCellContent(arg: CalendarDayArg) {
    const weekday = arg.date.toLocaleDateString(locale.value === 'ru' ? 'ru-RU' : 'en-US', {
      weekday: 'short',
    })

    return {
      html: `
        <div class="fc-day-cell-label">
          <span class="fc-day-cell-weekday">${weekday.charAt(0).toUpperCase() + weekday.slice(1)}</span>
          <span class="fc-day-cell-number">${arg.dayNumberText ?? ''}</span>
        </div>
      `,
    }
  },
  dateClick(info: { dateStr: string }) {
    emit('dateClick', info.dateStr)
  },
  eventClick(info: {
    event: {
      id: string
      extendedProps: { kind?: 'shift' | 'groupEvent' | 'organizationShift' }
    }
  }) {
    emit('eventClick', {
      id: info.event.id,
      organizationShift: info.event.extendedProps.kind === 'organizationShift',
      type: info.event.extendedProps.kind === 'groupEvent' ? 'groupEvent' : 'shift',
    })
  },
  events: events.value,
  eventDidMount(info: CalendarEventMountInfo) {
    const color = info.event.extendedProps.eventColor
    if (color)
      info.el.style.background = `linear-gradient(110deg, ${color.from} 0%, ${color.to} 100%)`
    info.el.style.cursor = info.event.extendedProps.kind === 'groupEvent' ? 'pointer' : 'default'

    const details = [
      info.event.extendedProps.userName,
      info.event.extendedProps.organizationName,
      info.event.extendedProps.note,
    ]
      .filter(Boolean)
      .join(' — ')
    if (details) info.el.title = details
  },
}))
</script>

<template>
  <div class="min-w-0 overflow-x-auto">
    <div class="min-w-[36rem] md:min-w-0">
      <FullCalendar :options="calendarOptions">
        <template #eventContent="{ event }">
          <div class="flex w-full min-w-0 items-center gap-1 px-1 py-0.5 leading-tight">
            <div class="min-w-0 flex-1">
              <div class="truncate text-left text-xs font-semibold text-white" :title="event.title">
                {{ event.title }}
              </div>
              <div
                v-if="event.extendedProps.userName"
                class="truncate text-left text-[11px] text-white/70"
                :title="event.extendedProps.userName"
              >
                {{ event.extendedProps.userName }}
              </div>
            </div>
            <time
              v-if="event.extendedProps.timeLabel"
              class="flex min-w-[3rem] shrink-0 flex-col items-end gap-0.5 px-0.5 text-[11px] leading-none font-bold text-white drop-shadow-sm"
            >
              <span>{{ event.extendedProps.timeLabel.start }}</span>
              <span>{{ event.extendedProps.timeLabel.end }}</span>
            </time>
          </div>
        </template>
      </FullCalendar>
    </div>
  </div>
</template>
