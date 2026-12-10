<script setup lang="ts">
import { reactive, ref } from "vue";
import { useRouter } from "vue-router";
import axios from "axios";
import { useAuthStore } from "../store/auth";
import type { RegisterDetails } from "../types";
import PhoneVerificationModal from "../components/PhoneVerificationModal.vue";
import {
  isValidNationalMobileNumber,
  sanitizeNationalMobileInput,
} from "../utils/phone";

const authStore = useAuthStore();
const router = useRouter();
const errorMessage = ref("");
const isLoading = ref(false);
const showVerification = ref(false);
const showPassword1 = ref(false);
const showPassword2 = ref(false);

const form = reactive<RegisterDetails>({
  email: "",
  username: "",
  phone_number: "",
  password1: "",
  password2: "",
});

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (typeof data?.detail === "string") return data.detail;
    if (typeof data?.non_field_errors?.[0] === "string") return data.non_field_errors[0];
    for (const field of ["phone_number", "email", "username", "password1", "password2"]) {
      if (typeof data?.[field]?.[0] === "string") return data[field][0];
    }
  }

  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function handlePhoneInput(event: Event) {
  const input = event.currentTarget;
  if (!(input instanceof HTMLInputElement)) return;
  form.phone_number = sanitizeNationalMobileInput(input.value);
  input.value = form.phone_number;
}

async function handleRegister() {
  errorMessage.value = "";
  if (!isValidNationalMobileNumber(form.phone_number)) {
    errorMessage.value = "Enter an 11-digit mobile number starting with 0. Do not include +234.";
    return;
  }
  if (form.password1 !== form.password2) {
    errorMessage.value = "Your passwords do not match.";
    return;
  }

  isLoading.value = true;
  try {
    await authStore.register(form);
    showVerification.value = true;
  } catch (error) {
    errorMessage.value = getErrorMessage(error);
  } finally {
    isLoading.value = false;
  }
}

async function handlePhoneVerified() {
  showVerification.value = false;
  isLoading.value = true;
  errorMessage.value = "";

  try {
    await authStore.login({
      phone_number: form.phone_number.trim(),
      password: form.password1,
    });
    if (authStore.user) {
      localStorage.setItem(`daymark:onboarding-pending:${authStore.user.id}`, "true");
    }
    await router.replace({ name: "Home" });
  } catch (error) {
    errorMessage.value = getErrorMessage(error);
  } finally {
    isLoading.value = false;
  }
}
</script>

<template>
  <section class="mx-auto flex min-h-[calc(100vh-9rem)] max-w-7xl items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
    <div class="grid w-full max-w-6xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl shadow-slate-900/10 dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-[0.88fr_1.12fr]">
      <aside class="relative hidden min-h-[760px] flex-col justify-between overflow-hidden bg-[#e6e8df] p-10 text-slate-900 dark:bg-[#202a23] dark:text-white lg:flex">
        <div class="pointer-events-none absolute -right-24 -top-20 size-80 rounded-full border border-slate-400/30 dark:border-white/10"></div>
        <div class="pointer-events-none absolute -right-5 top-16 size-52 rounded-full border border-slate-400/30 dark:border-white/10"></div>
        <div class="relative flex items-center gap-3">
          <span class="grid size-11 place-items-center rounded-2xl bg-indigo-700 text-white dark:bg-indigo-500">
            <svg viewBox="0 0 24 24" fill="none" class="size-6" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="m8 12 2.5 2.5L16.5 8M5.5 3.75h13A2.75 2.75 0 0 1 21.25 6.5v13A1.75 1.75 0 0 1 19.5 21.25h-13A2.75 2.75 0 0 1 3.75 18.5v-12A2.75 2.75 0 0 1 6.5 3.75Z" />
            </svg>
          </span>
          <span class="text-xl font-extrabold tracking-tight">Daymark</span>
        </div>
        <div class="relative max-w-sm">
          <p class="text-xs font-bold uppercase tracking-[0.2em] text-indigo-700 dark:text-indigo-300">Begin with intention</p>
          <h2 class="mt-4 text-4xl font-extrabold leading-tight tracking-tight">Build a little more room for what matters.</h2>
          <p class="mt-5 text-base leading-7 text-slate-600 dark:text-slate-100">Create your account to keep your plans, reflections, and daily progress together in one calm space.</p>
          <div class="mt-8 rounded-2xl border border-slate-300/70 bg-white/40 p-4 text-sm leading-6 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-100">
            Your phone number will be verified before your account is ready.
          </div>
        </div>
        <p class="relative text-xs font-medium text-slate-500 dark:text-slate-200">A thoughtful space for the things that matter.</p>
      </aside>

      <div class="min-w-0 bg-white p-6 dark:bg-slate-900 sm:p-9 lg:p-11">
      <div class="mb-7 text-center">
        <span class="mx-auto grid size-14 place-items-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/20" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" class="size-7" stroke="currentColor" stroke-width="1.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14m-7-7h14" />
          </svg>
        </span>
        <p class="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-300">Daymark</p>
        <h1 class="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">Create your account</h1>
        <p class="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-200">Set up your space and make today count.</p>
      </div>

      <form class="space-y-4" @submit.prevent="handleRegister">
        <p v-if="errorMessage" role="alert" class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {{ errorMessage }}
        </p>

        <div class="space-y-2">
          <label for="register-username" class="block text-sm font-semibold text-slate-700 dark:text-white">Username</label>
          <input id="register-username" v-model="form.username" type="text" autocomplete="username" required :disabled="isLoading" placeholder="Choose a username" class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        </div>

        <div class="space-y-2">
          <label for="register-email" class="block text-sm font-semibold text-slate-700 dark:text-white">Email address</label>
          <input id="register-email" v-model="form.email" type="email" autocomplete="email" required :disabled="isLoading" placeholder="you@example.com" class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        </div>

        <div class="space-y-2">
          <label for="register-phone" class="block text-sm font-semibold text-slate-700 dark:text-white">Phone number</label>
          <input id="register-phone" :value="form.phone_number" type="tel" inputmode="numeric" autocomplete="tel-national" minlength="11" maxlength="11" pattern="0[789][0-9]{9}" required :disabled="isLoading" placeholder="08012345678" @input="handlePhoneInput" class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div class="space-y-2">
            <label for="register-password" class="block text-sm font-semibold text-slate-700 dark:text-white">Password</label>
            <div class="relative">
              <input id="register-password" v-model="form.password1" :type="showPassword1 ? 'text' : 'password'" autocomplete="new-password" required :disabled="isLoading" placeholder="Create password" class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 pr-16 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
              <button type="button" class="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg p-0 leading-none text-indigo-700 transition hover:text-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:opacity-50 dark:text-indigo-300" :aria-label="showPassword1 ? 'Hide password' : 'Show password'" :aria-pressed="showPassword1" :disabled="isLoading" @click="showPassword1 = !showPassword1">
                <svg v-if="!showPassword1" viewBox="0 0 24 24" fill="none" class="block size-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12s3.5-6.75 9.75-6.75S21.75 12 21.75 12s-3.5 6.75-9.75 6.75S2.25 12 2.25 12Z" />
                  <circle cx="12" cy="12" r="2.75" />
                </svg>
                <svg v-else viewBox="0 0 24 24" fill="none" class="block size-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="m3 3 18 18M10.58 10.58a2 2 0 0 0 2.83 2.83M9.88 5.08A10.7 10.7 0 0 1 12 4.88c6.25 0 9.75 7.12 9.75 7.12a17 17 0 0 1-3.08 3.92M6.23 6.23C3.68 7.95 2.25 12 2.25 12s3.5 7.12 9.75 7.12c1.2 0 2.3-.27 3.3-.72" />
                </svg>
              </button>
            </div>
          </div>

          <div class="space-y-2">
            <label for="register-confirm-password" class="block text-sm font-semibold text-slate-700 dark:text-white">Confirm password</label>
            <div class="relative">
              <input id="register-confirm-password" v-model="form.password2" :type="showPassword2 ? 'text' : 'password'" autocomplete="new-password" required :disabled="isLoading" placeholder="Repeat password" class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 pr-16 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
              <button type="button" class="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg p-0 leading-none text-indigo-700 transition hover:text-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:opacity-50 dark:text-indigo-300" :aria-label="showPassword2 ? 'Hide confirmation password' : 'Show confirmation password'" :aria-pressed="showPassword2" :disabled="isLoading" @click="showPassword2 = !showPassword2">
                <svg v-if="!showPassword2" viewBox="0 0 24 24" fill="none" class="block size-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12s3.5-6.75 9.75-6.75S21.75 12 21.75 12s-3.5 6.75-9.75 6.75S2.25 12 2.25 12Z" />
                  <circle cx="12" cy="12" r="2.75" />
                </svg>
                <svg v-else viewBox="0 0 24 24" fill="none" class="block size-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="m3 3 18 18M10.58 10.58a2 2 0 0 0 2.83 2.83M9.88 5.08A10.7 10.7 0 0 1 12 4.88c6.25 0 9.75 7.12 9.75 7.12a17 17 0 0 1-3.08 3.92M6.23 6.23C3.68 7.95 2.25 12 2.25 12s3.5 7.12 9.75 7.12c1.2 0 2.3-.27 3.3-.72" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <button type="submit" :disabled="isLoading" :aria-label="isLoading ? 'Creating account' : 'Create account'" :title="isLoading ? 'Creating account' : 'Create account'" class="grid size-12 place-items-center rounded-xl bg-blue-700 text-white shadow-lg shadow-blue-700/20 transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
          <svg v-if="!isLoading" viewBox="0 0 24 24" fill="none" class="size-6" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14m-7-7h14" />
            <circle cx="12" cy="12" r="9" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" class="size-6 animate-spin" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" d="M12 3a9 9 0 1 0 9 9" />
          </svg>
          <span class="sr-only">{{ isLoading ? "Creating account" : "Create account" }}</span>
        </button>
      </form>

      <p class="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-200">
        Already have an account?
        <router-link :to="{ name: 'Login' }" class="font-bold text-indigo-600 hover:text-indigo-500 dark:text-indigo-300">Sign in</router-link>
      </p>
      </div>
    </div>

    <PhoneVerificationModal
      v-if="showVerification"
      :phone-number="form.phone_number"
      @close="showVerification = false"
      @verified="handlePhoneVerified"
    />
  </section>
</template>
