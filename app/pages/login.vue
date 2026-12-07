<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useErrorModal } from '../composables/useErrorModal'
import { useInitializeApp } from '../composables/appInit'

const initApp = useInitializeApp()

useHead({
  title: $t('pages.login'),
})

const textLinks = [
  { link: '/sign-up', text: $t('auth.signUp') as string },
  { link: '/recover-password', text: $t('auth.forgotPassword') as string },
]

const auth = useAuthStore()
const fields = [
  { key: 'email', type: 'email', placeholder: 'form.placeholder.email' },
  { key: 'password', type: 'password', placeholder: 'form.placeholder.password' },
] as const

const form = ref({
  email: '',
  password: '',
})

const errorModal = useErrorModal()

const isSubmitting = ref(false)

async function onLogin() {
  if (form.value.email === '' || form.value.password === '') {
    errorModal.showError('error.form.fieldsEmpty')
    return
  } else if (form.value.password.length < 8) {
    errorModal.showInfo('error.auth.passwordLength')
    return
  }

  isSubmitting.value = true

  try {
    await auth.login(form.value)
    await initApp.init()
    await navigateTo('/my-schedule')
  } catch (e: unknown) {
    isSubmitting.value = false
    const error = e as { statusCode?: number; status?: number; response?: { status?: number } }
    const status = error.statusCode || error.status || error.response?.status
    if (status === 401) {
      errorModal.showError('error.auth.loginOrPasswordInvalid')
    } else if (status === 403) {
      await navigateTo({
        path: '/verify-email',
        query: { email: form.value.email.trim().toLowerCase() },
      })
    }
  }
}

definePageMeta({
  middleware: ['guest'],
})
</script>

<template>
  <AuthForm
    v-model="form"
    :name="$t('auth.login')"
    :inputs="fields"
    :disc="$t('auth.noAccount')"
    :btn-name="$t('auth.login')"
    :text-links="textLinks"
    :is-loading="isSubmitting"
    @submit="onLogin"
  />
  <ErrorModalContent
    :error="errorModal.error.value"
    class="top-1/4 h-[200px] w-[300px]"
    @close="errorModal.close"
  />
</template>
