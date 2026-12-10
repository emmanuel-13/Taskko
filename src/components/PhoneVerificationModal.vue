<script setup lang="ts">
import { ref } from "vue";
import axios from "axios";
import api from "../api/axios";

const props = defineProps<{
  phoneNumber: string;
}>();

const emit = defineEmits<{
  close: [];
  verified: [];
}>();

const otp = ref("");
const errorMessage = ref("");
const successMessage = ref("");
const isVerifying = ref(false);
const isResending = ref(false);

function requestError(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    const detail = data?.detail;
    if (typeof detail === "string") return detail;
    const phoneError = data?.phone_number?.[0];
    if (typeof phoneError === "string") return phoneError;
    const otpError = data?.otp?.[0];
    if (typeof otpError === "string") return otpError;
    const nonFieldError = data?.non_field_errors?.[0];
    if (typeof nonFieldError === "string") return nonFieldError;
  }

  return error instanceof Error ? error.message : fallback;
}

async function verifyPhone() {
  const phoneNumber = props.phoneNumber.trim();
  const verificationCode = otp.value.trim();
  if (!phoneNumber || !verificationCode || isVerifying.value) return;

  errorMessage.value = "";
  successMessage.value = "";
  isVerifying.value = true;

  try {
    const { data } = await api.post<{ detail?: string }>("/verify-otp/", {
      phone_number: phoneNumber,
      otp: verificationCode,
    });
    const detail = data.detail ?? "";

    if (!/verified successfully|already verified/i.test(detail)) {
      throw new Error(detail || "The verification response was not successful.");
    }

    emit("verified");
  } catch (error) {
    errorMessage.value = requestError(error, "Could not verify this phone number.");
  } finally {
    isVerifying.value = false;
  }
}

async function resendCode() {
  const phoneNumber = props.phoneNumber.trim();
  if (!phoneNumber || isResending.value) return;

  errorMessage.value = "";
  successMessage.value = "";
  isResending.value = true;

  try {
    const { data } = await api.post<{ detail?: string }>("/resend-otp/", {
      phone_number: phoneNumber,
    });
    const detail = data.detail ?? "";

    if (!/sent successfully/i.test(detail)) {
      throw new Error(detail || "The resend request was not successful.");
    }

    successMessage.value = detail;
  } catch (error) {
    errorMessage.value = requestError(error, "Could not resend the verification code.");
  } finally {
    isResending.value = false;
  }
}
</script>

<template>
  <div
    class="fixed inset-0 z-50 grid place-items-center bg-slate-950/65 p-4 backdrop-blur-sm"
    @click.self="emit('close')"
    @keydown.esc="emit('close')"
  >
    <section
      role="dialog"
      aria-modal="true"
      aria-labelledby="verification-title"
      class="w-full max-w-md rounded-3xl border border-white/10 bg-white p-7 shadow-2xl shadow-black/30 dark:bg-slate-900 sm:p-9"
    >
      <div class="mb-6 flex items-start justify-between gap-4">
        <div>
          <span class="mb-4 grid size-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-300" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" class="size-6" stroke="currentColor" stroke-width="1.8">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 7.5 12 13l9-5.5M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" />
            </svg>
          </span>
          <h2 id="verification-title" class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Verify your phone</h2>
        </div>
        <button
          type="button"
          class="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
          aria-label="Close verification dialog"
          @click="emit('close')"
        >
          <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      <p class="mb-6 text-sm leading-6 text-slate-600 dark:text-slate-100">
        Confirm the phone number and enter the one-time code sent to it.
      </p>

      <form class="space-y-4" @submit.prevent="verifyPhone">
        <div>
          <label for="verification-phone" class="mb-2 block text-sm font-semibold text-slate-700 dark:text-white">Phone number</label>
          <input
            id="verification-phone"
            :value="phoneNumber"
            type="tel"
            autocomplete="tel"
            readonly
            class="w-full cursor-not-allowed rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 text-sm text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div>
        <label for="phone-otp" class="block text-sm font-semibold text-slate-700 dark:text-white">Verification code</label>
        <input
          id="phone-otp"
          v-model="otp"
          type="text"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="12"
          required
          :disabled="isVerifying"
          placeholder="Enter your code"
          class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-center text-lg tracking-[0.3em] text-slate-900 outline-none transition placeholder:text-sm placeholder:tracking-normal focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        />
        </div>

        <p v-if="errorMessage" role="alert" class="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {{ errorMessage }}
        </p>
        <p v-if="successMessage" role="status" class="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
          {{ successMessage }}
        </p>

        <button
          type="submit"
          :disabled="!otp.trim() || isVerifying"
          :aria-label="isVerifying ? 'Verifying phone number' : 'Verify phone number'"
          :title="isVerifying ? 'Verifying phone number' : 'Verify phone number'"
          class="mx-auto grid size-12 place-items-center rounded-xl bg-blue-700 text-white shadow-lg shadow-blue-700/20 transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg v-if="!isVerifying" viewBox="0 0 24 24" fill="none" class="size-6" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="m5 12 4 4L19 6" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" class="size-6 animate-spin" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" d="M12 3a9 9 0 1 0 9 9" />
          </svg>
          <span class="sr-only">{{ isVerifying ? "Verifying phone number" : "Verify phone number" }}</span>
        </button>
      </form>

      <p class="mt-5 text-center text-sm text-slate-500 dark:text-slate-200">
        Didn’t get a code?
        <button
          type="button"
          :disabled="isResending"
          :aria-label="isResending ? 'Resending verification code' : 'Resend verification code'"
          :title="isResending ? 'Resending verification code' : 'Resend verification code'"
          class="ml-2 inline-grid size-9 place-items-center rounded-lg text-blue-700 transition hover:text-blue-600 disabled:opacity-50 dark:text-blue-300 dark:hover:text-blue-200"
          @click="resendCode"
        >
          <svg v-if="!isResending" viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M20 7v5h-5M4 17v-5h5m-4.1-3a8 8 0 0 1 13.2-2L20 12M4 12l1.9 5a8 8 0 0 0 13.2-2" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" class="size-5 animate-spin" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" d="M12 3a9 9 0 1 0 9 9" />
          </svg>
          <span class="sr-only">{{ isResending ? "Resending verification code" : "Resend verification code" }}</span>
        </button>
      </p>
    </section>
  </div>
</template>
