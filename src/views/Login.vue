<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import axios from "axios";
import { useAuthStore } from "../store/auth";
import PhoneVerificationModal from "../components/PhoneVerificationModal.vue";
import {
  isValidNationalMobileNumber,
  sanitizeNationalMobileInput,
} from "../utils/phone";

const authStore = useAuthStore();
const router = useRouter();
const phone = ref("");
const password = ref("");
const showPassword = ref(false);
const errorMessage = ref("");
const isLoading = ref(false);
const showVerification = ref(false);
const pendingPhone = ref("");
const overviewStorageKey = "daymark:login-overview-seen";
const showOverview = ref(localStorage.getItem(overviewStorageKey) !== "true");

function dismissOverview() {
  localStorage.setItem(overviewStorageKey, "true");
  showOverview.value = false;
}

function getStarted() {
  dismissOverview();
  void router.push({ name: "Register" });
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (typeof data?.detail === "string") return data.detail;
    if (typeof data?.non_field_errors?.[0] === "string") return data.non_field_errors[0];
    if (typeof data?.phone_number?.[0] === "string") return data.phone_number[0];
  }

  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function requiresPhoneVerification(error: unknown): boolean {
  const mentionsPhoneOrAccount = (value: string) =>
    /\b(phone|mobile|number|account)\b/i.test(value);
  const mentionsVerification = (value: string) =>
    /\b(unverified|not verified|verify|verification)\b/i.test(value);

  if (!axios.isAxiosError(error)) {
    return error instanceof Error &&
      mentionsPhoneOrAccount(error.message) &&
      mentionsVerification(error.message);
  }

  const data: unknown = error.response?.data;
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return typeof data === "string" &&
      mentionsPhoneOrAccount(data) &&
      mentionsVerification(data);
  }

  const body = data as Record<string, unknown>;
  if (body.phone_verified === false) return true;

  const codes = [body.code, body.error_code, body.status]
    .filter((value): value is string => typeof value === "string")
    .join(" ")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (codes.includes("unverified") || codes.includes("phone_not_verified")) return true;

  const messages = [
    body.detail,
    body.message,
    body.error,
    body.phone_number,
    body.non_field_errors,
  ].flatMap((value) =>
    typeof value === "string"
      ? [value]
      : Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string")
        : [],
  ).join(" ");

  return mentionsPhoneOrAccount(messages) && mentionsVerification(messages);
}

function handlePhoneInput(event: Event) {
  const input = event.currentTarget;
  if (!(input instanceof HTMLInputElement)) return;
  phone.value = sanitizeNationalMobileInput(input.value);
  input.value = phone.value;
}

async function handleLogin() {
  errorMessage.value = "";
  const phoneNumber = phone.value.trim();
  if (!isValidNationalMobileNumber(phoneNumber)) {
    errorMessage.value = "Enter an 11-digit mobile number starting with 0. Do not include +234.";
    return;
  }
  isLoading.value = true;

  try {
    await authStore.login({
      phone_number: phoneNumber,
      password: password.value,
    });
    await router.replace({ name: "Home" });
  } catch (error) {
    if (requiresPhoneVerification(error)) {
      pendingPhone.value = phoneNumber;
      showVerification.value = true;
    } else {
      errorMessage.value = getErrorMessage(error);
    }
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
      phone_number: pendingPhone.value,
      password: password.value,
    });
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
    <div class="grid w-full max-w-5xl overflow-hidden rounded-4xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/10 dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-[0.9fr_1.1fr]">
      <aside class="relative hidden min-h-155 flex-col justify-between overflow-hidden bg-[#e6e8df] p-10 text-slate-900 dark:bg-[#202a23] dark:text-white lg:flex">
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
          <p class="text-xs font-bold uppercase tracking-[0.2em] text-indigo-700 dark:text-indigo-300">A calmer kind of productivity</p>
          <h2 class="mt-4 text-4xl font-extrabold leading-tight tracking-tight">Make space for your next good day.</h2>
          <p class="mt-5 text-base leading-7 text-slate-600 dark:text-slate-100">Keep your tasks clear, your ideas close, and your progress moving at a pace that feels right.</p>
        </div>
        <p class="relative text-xs font-medium text-slate-500 dark:text-slate-200">A thoughtful space for the things that matter.</p>
      </aside>

      <div class="min-w-0 bg-white p-6 dark:bg-slate-900 sm:p-9 lg:p-12">
      <div class="mb-8 text-center">
        <span class="mx-auto grid size-14 place-items-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/20" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" class="size-7" stroke="currentColor" stroke-width="1.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="m8 12 2.5 2.5L16.5 8M5.5 3.75h13A2.75 2.75 0 0 1 21.25 6.5v13A1.75 1.75 0 0 1 19.5 21.25h-13A2.75 2.75 0 0 1 3.75 18.5v-12A2.75 2.75 0 0 1 6.5 3.75Z" />
          </svg>
        </span>
        <p class="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-300">Daymark</p>
        <h1 class="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">Welcome back</h1>
        <p class="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-200">Sign in to pick up where you left off.</p>
        </div>

      <form class="space-y-5" @submit.prevent="handleLogin">
        <p v-if="errorMessage" role="alert" class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {{ errorMessage }}
        </p>

        <div class="space-y-2">
          <label for="login-phone" class="block text-sm font-semibold text-slate-700 dark:text-white">Phone number</label>
          <input id="login-phone" :value="phone" type="tel" inputmode="numeric" autocomplete="tel-national" minlength="11" maxlength="11" pattern="0[789][0-9]{9}" required :disabled="isLoading" placeholder="08012345678" @input="handlePhoneInput" class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        </div>

        <div class="space-y-2">
          <label for="login-password" class="block text-sm font-semibold text-slate-700 dark:text-white">Password</label>
          <div class="relative">
            <input id="login-password" v-model="password" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" required :disabled="isLoading" placeholder="Enter your password" class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 pr-16 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <button type="button" class="password-visibility-toggle" :aria-label="showPassword ? 'Hide password' : 'Show password'" :aria-pressed="showPassword" :disabled="isLoading" @click="showPassword = !showPassword">
              <svg v-if="!showPassword" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12s3.5-6.75 9.75-6.75S21.75 12 21.75 12s-3.5 6.75-9.75 6.75S2.25 12 2.25 12Z" />
                <circle cx="12" cy="12" r="2.75" />
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="m3 3 18 18M10.58 10.58a2 2 0 0 0 2.83 2.83M9.88 5.08A10.7 10.7 0 0 1 12 4.88c6.25 0 9.75 7.12 9.75 7.12a17 17 0 0 1-3.08 3.92M6.23 6.23C3.68 7.95 2.25 12 2.25 12s3.5 7.12 9.75 7.12c1.2 0 2.3-.27 3.3-.72" />
              </svg>
            </button>
          </div>
        </div>

        <button type="submit" :disabled="isLoading" :aria-label="isLoading ? 'Signing in' : 'Sign in'" :title="isLoading ? 'Signing in' : 'Sign in'" class="grid size-12 place-items-center rounded-xl bg-blue-700 text-white shadow-lg shadow-blue-700/20 transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
          <svg v-if="!isLoading" viewBox="0 0 24 24" fill="none" class="size-6" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M15 8V5.75A1.75 1.75 0 0 0 13.25 4h-7.5A1.75 1.75 0 0 0 4 5.75v12.5A1.75 1.75 0 0 0 5.75 20h7.5A1.75 1.75 0 0 0 15 18.25V16M10 12h10m0 0-3.5-3.5M20 12l-3.5 3.5" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" class="size-6 animate-spin" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" d="M12 3a9 9 0 1 0 9 9" />
          </svg>
          <span class="sr-only">{{ isLoading ? "Signing in" : "Sign in" }}</span>
        </button>
      </form>

      <p class="mt-7 border-t border-slate-100 pt-5 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-200">
        Don’t have an account?
        <router-link :to="{ name: 'Register' }" class="font-bold text-indigo-600 hover:text-indigo-500 dark:text-indigo-300">Create one</router-link>
      </p>
      </div>
    </div>

    <PhoneVerificationModal
      v-if="showVerification"
      :phone-number="pendingPhone"
      @close="showVerification = false"
      @verified="handlePhoneVerified"
    />

    <div
      v-if="showOverview"
      class="fixed inset-0 z-100 grid place-items-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm"
      @click.self="dismissOverview"
      @keydown.esc="dismissOverview"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="overview-title"
        aria-describedby="overview-description"
        class="relative my-auto w-full max-w-xl overflow-hidden rounded-3xl border border-white/10 bg-white text-slate-900 shadow-2xl dark:bg-slate-900 dark:text-white"
      >
        <div class="relative overflow-hidden bg-linear-to-br from-indigo-700 via-blue-700 to-violet-700 px-6 py-8 text-white sm:px-9 sm:py-10">
          <div class="pointer-events-none absolute -right-12 -top-20 size-56 rounded-full border border-white/15"></div>
          <div class="pointer-events-none absolute -right-4 -top-12 size-36 rounded-full border border-white/15"></div>
          <button
            type="button"
            aria-label="Close welcome overview"
            class="absolute right-4 top-4 grid size-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            @click="dismissOverview"
          >
            <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
          <span class="relative grid size-12 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/20">
            <svg viewBox="0 0 24 24" fill="none" class="size-7" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="m8 12 2.5 2.5L16.5 8M5.5 3.75h13A2.75 2.75 0 0 1 21.25 6.5v13A1.75 1.75 0 0 1 19.5 21.25h-13A2.75 2.75 0 0 1 3.75 18.5v-12A2.75 2.75 0 0 1 6.5 3.75Z" />
            </svg>
          </span>
          <p class="relative mt-5 text-xs font-bold uppercase tracking-[0.2em] text-indigo-100">Welcome to Daymark</p>
          <h2 id="overview-title" class="relative mt-2 max-w-md text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            A little more focus, one day at a time.
          </h2>
          <p id="overview-description" class="relative mt-3 max-w-lg text-sm leading-6 text-blue-50 sm:text-base">
            Keep your plans organized, notice your progress, and make room for ideas that matter.
          </p>
        </div>

        <div class="p-6 sm:p-9">
          <ul class="space-y-4">
            <li class="flex gap-4">
              <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="1.8">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M8 6h12M8 12h12M8 18h12M3.5 6h.01M3.5 12h.01M3.5 18h.01" />
                </svg>
              </span>
              <div>
                <h3 class="font-bold text-slate-900 dark:text-white">Make tasks manageable</h3>
                <p class="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-200">Add tasks, arrange what matters, and keep completed work out of your way.</p>
              </div>
            </li>
            <li class="flex gap-4">
              <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="1.8">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4 19V5m0 14h16M8 15v-4m4 4V7m4 8v-6" />
                </svg>
              </span>
              <div>
                <h3 class="font-bold text-slate-900 dark:text-white">See your progress</h3>
                <p class="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-200">Use your workspace to see what you’ve finished and what’s next.</p>
              </div>
            </li>
            <li class="flex gap-4">
              <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="1.8">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 4.75h14A1.75 1.75 0 0 1 20.75 6.5v13A1.75 1.75 0 0 1 19 21.25H5A1.75 1.75 0 0 1 3.25 19.5v-13A1.75 1.75 0 0 1 5 4.75ZM7 8h10M7 12h10M7 16h6" />
                </svg>
              </span>
              <div>
                <h3 class="font-bold text-slate-900 dark:text-white">Explore thoughtful reads</h3>
                <p class="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-200">Visit the journal for perspectives and practical ideas for your day.</p>
              </div>
            </li>
          </ul>

          <div class="mt-7 flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              class="rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
              @click="dismissOverview"
            >
              I’ll look around first
            </button>
            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-700 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-700/20 transition hover:bg-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
              @click="getStarted"
            >
              Get started
              <svg viewBox="0 0 24 24" fill="none" class="size-4" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </button>
          </div>
        </div>
      </section>
    </div>
  </section>
</template>
