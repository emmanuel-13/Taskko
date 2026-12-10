<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";

const props = defineProps<{
  authenticated: boolean;
  homePage: boolean;
  userId: number | null;
  userLabel: string;
}>();

const guideSteps = [
  {
    title: "Start with a task",
    description: "Add a task from your workspace. Select its title to edit it inline, or use the checkbox when it is done.",
  },
  {
    title: "Check your daily progress",
    description: "Review your total, completed, and uncompleted tasks in your progress chart.",
  },
  {
    title: "Explore your journal",
    description: "Use the Tasks and Journal navigation at the bottom of the screen to switch between your work and articles.",
  },
];

const showPrivacy = ref(false);
const showWelcome = ref(false);
const showGuide = ref(false);
const dateTimeConsent = ref<"accepted" | "rejected" | null>(null);
const isFirstLogin = ref(false);
const guideStep = ref(0);
const clock = ref(new Date());
const welcomeKey = ref(0);
const currentDateTime = computed(() =>
  new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(clock.value),
);
const currentLocalDate = computed(() =>
  new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(clock.value),
);
const guideProgress = computed(() => ((guideStep.value + 1) / guideSteps.length) * 100);

let startedForUser: string | null = null;
let welcomeTimeout: number | undefined;
const clockInterval = window.setInterval(() => {
  clock.value = new Date();
}, 60_000);

function consentKey(userId: number): string {
  return `daymark:local-date-consent:${userId}`;
}

function guidePendingKey(userId: number): string {
  return `daymark:onboarding-pending:${userId}`;
}

function guideSeenKey(userId: number): string {
  return `daymark:onboarding-seen:${userId}`;
}

function welcomeDayKey(userId: number): string {
  return `daymark:welcome-day:${userId}`;
}

function localDayKey(): string {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function clearWelcome() {
  showWelcome.value = false;
  if (welcomeTimeout !== undefined) {
    window.clearTimeout(welcomeTimeout);
    welcomeTimeout = undefined;
  }
}

function showWelcomeToast() {
  clearWelcome();
  welcomeKey.value += 1;
  showWelcome.value = true;
  welcomeTimeout = window.setTimeout(clearWelcome, 6000);
}

function continueAfterConsent() {
  showPrivacy.value = false;
  const userId = props.userId;
  if (userId === null) return;

  isFirstLogin.value =
    localStorage.getItem(guidePendingKey(userId)) === "true" &&
    localStorage.getItem(guideSeenKey(userId)) !== "true";
  const today = localDayKey();
  if (localStorage.getItem(welcomeDayKey(userId)) !== today) {
    showWelcomeToast();
    localStorage.setItem(welcomeDayKey(userId), today);
  }

  if (isFirstLogin.value) {
    guideStep.value = 0;
    showGuide.value = true;
  }
}

function chooseDateTimeConsent(choice: "accepted" | "rejected") {
  const userId = props.userId;
  if (userId === null) return;

  localStorage.setItem(consentKey(userId), choice);
  dateTimeConsent.value = choice;
  continueAfterConsent();
}

function beginWelcomeFlow() {
  const userId = props.userId;
  if (!props.authenticated || !props.homePage || userId === null) return;
  if (startedForUser === String(userId)) return;

  startedForUser = String(userId);
  const consent = localStorage.getItem(consentKey(userId));
  if (consent !== "accepted" && consent !== "rejected") {
    showPrivacy.value = true;
    return;
  }

  dateTimeConsent.value = consent;
  continueAfterConsent();
}

function dismissGuide() {
  const userId = props.userId;
  if (userId !== null) {
    localStorage.setItem(guideSeenKey(userId), "true");
    localStorage.removeItem(guidePendingKey(userId));
  }
  showGuide.value = false;
}

watch(
  () => props.authenticated,
  (authenticated) => {
    if (!authenticated) {
      startedForUser = null;
      showPrivacy.value = false;
      showGuide.value = false;
      clearWelcome();
    }
  },
  { immediate: true },
);

watch(
  () => [props.authenticated, props.homePage, props.userId] as const,
  beginWelcomeFlow,
  { immediate: true },
);

onBeforeUnmount(() => {
  window.clearInterval(clockInterval);
  if (welcomeTimeout !== undefined) window.clearTimeout(welcomeTimeout);
});
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="translate-y-2 opacity-0"
    enter-to-class="translate-y-0 opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="translate-y-0 opacity-100"
    leave-to-class="translate-y-1 opacity-0"
  >
    <aside
      v-if="showWelcome"
      :key="welcomeKey"
      class="fixed right-4 top-4 z-[90] w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-xl shadow-slate-950/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
      role="status"
      aria-live="polite"
    >
      <div class="flex items-start gap-3 p-4">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="1.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 3.75 14.6 9l5.8.85-4.2 4.1 1 5.8-5.2-2.75-5.2 2.75 1-5.8-4.2-4.1L9.4 9 12 3.75Z" />
          </svg>
        </span>
        <div class="min-w-0 flex-1">
          <p class="font-bold">{{ isFirstLogin ? `Welcome to Daymark, ${userLabel}` : `Welcome back, ${userLabel}` }}</p>
          <p v-if="dateTimeConsent === 'accepted'" class="mt-1 text-sm text-slate-600 dark:text-slate-200">{{ currentDateTime }}</p>
          <p v-else-if="dateTimeConsent === 'rejected'" class="mt-1 text-sm text-slate-600 dark:text-slate-200">{{ currentLocalDate }}</p>
        </div>
        <button type="button" aria-label="Dismiss welcome message" title="Dismiss" class="grid size-8 shrink-0 place-items-center rounded-full text-slate-500 transition hover:text-slate-900 dark:text-slate-200 dark:hover:text-white" @click="clearWelcome">
          <svg viewBox="0 0 24 24" fill="none" class="size-4" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div class="h-1 bg-slate-100 dark:bg-slate-800" aria-hidden="true">
        <div :key="welcomeKey" class="welcome-progress h-full w-full origin-left bg-blue-600 dark:bg-blue-400"></div>
      </div>
    </aside>
  </Transition>

  <div v-if="showPrivacy" class="fixed inset-0 z-[80] grid place-items-center bg-slate-950/65 p-4 backdrop-blur-sm">
    <section role="dialog" aria-modal="true" aria-labelledby="date-consent-title" class="w-full max-w-md rounded-3xl border border-white/10 bg-white p-6 text-slate-900 shadow-2xl dark:bg-slate-900 dark:text-white sm:p-8">
      <span class="mb-4 grid size-12 place-items-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" class="size-6" stroke="currentColor" stroke-width="1.8">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 3 4.5 6v5.25c0 4.4 3.2 8.3 7.5 9.75 4.3-1.45 7.5-5.35 7.5-9.75V6L12 3Z" />
          <path stroke-linecap="round" stroke-linejoin="round" d="m9 12 2 2 4-4" />
        </svg>
      </span>
      <h2 id="date-consent-title" class="text-xl font-bold">Date and time privacy</h2>
      <p class="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-100">
        Accept to show the date and time from this device’s local timezone. Reject to show the local date only. Both are calculated on your device; Daymark does not collect or send your precise location.
      </p>
      <p class="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-100">
        Weather forecasts are currently disabled. You can change this choice by clearing this site’s saved data.
      </p>
      <div class="mt-6 flex justify-end gap-3">
        <button type="button" aria-label="Reject date and time display" title="Reject" class="grid size-11 place-items-center rounded-xl border border-slate-300 text-blue-700 transition hover:border-blue-400 dark:border-slate-700 dark:text-blue-300 dark:hover:border-blue-400" @click="chooseDateTimeConsent('rejected')">
          <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
        <button type="button" aria-label="Accept date and time display" title="Accept" class="grid size-11 place-items-center rounded-xl bg-blue-700 text-white transition hover:bg-blue-600" @click="chooseDateTimeConsent('accepted')">
          <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="m5 12 4 4L19 6" />
          </svg>
        </button>
      </div>
    </section>
  </div>

  <div v-if="showGuide" class="fixed inset-0 z-[80] grid place-items-center bg-slate-950/65 p-4 backdrop-blur-sm">
    <section role="dialog" aria-modal="true" aria-labelledby="guide-title" class="w-full max-w-lg rounded-3xl border border-white/10 bg-white p-6 text-slate-900 shadow-2xl dark:bg-slate-900 dark:text-white sm:p-8">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="text-xs font-bold uppercase tracking-[0.18em] text-blue-700 dark:text-blue-300">Getting started</p>
          <h2 id="guide-title" class="mt-2 text-2xl font-bold">{{ guideSteps[guideStep].title }}</h2>
        </div>
        <button type="button" aria-label="Skip getting started guide" title="Skip guide" class="grid size-9 place-items-center rounded-full text-slate-500 transition hover:text-slate-900 dark:text-slate-200 dark:hover:text-white" @click="dismissGuide">
          <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      <p class="mt-4 min-h-14 text-sm leading-6 text-slate-600 dark:text-slate-100">{{ guideSteps[guideStep].description }}</p>
      <div class="mt-6" role="progressbar" :aria-valuenow="guideStep + 1" :aria-valuemin="1" :aria-valuemax="guideSteps.length" :aria-label="`Getting started step ${guideStep + 1} of ${guideSteps.length}`">
        <div class="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div class="h-full rounded-full bg-blue-600 transition-all duration-300 dark:bg-blue-400" :style="{ width: `${guideProgress}%` }"></div>
        </div>
      </div>

      <div class="mt-3 flex items-center justify-between">
        <span class="text-xs font-medium text-slate-600 dark:text-slate-200">Step {{ guideStep + 1 }} of {{ guideSteps.length }}</span>
        <div class="flex gap-2">
          <button v-if="guideStep > 0" type="button" aria-label="Previous guide step" title="Previous" class="grid size-10 place-items-center rounded-xl border border-slate-300 text-blue-700 transition hover:border-blue-400 dark:border-slate-700 dark:text-blue-300 dark:hover:border-blue-400" @click="guideStep -= 1">
            <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button v-if="guideStep < guideSteps.length - 1" type="button" aria-label="Next guide step" title="Next" class="grid size-10 place-items-center rounded-xl bg-blue-700 text-white transition hover:bg-blue-600" @click="guideStep += 1">
            <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </button>
          <button v-else type="button" aria-label="Finish getting started guide" title="Finish" class="grid size-10 place-items-center rounded-xl bg-blue-700 text-white transition hover:bg-blue-600" @click="dismissGuide">
            <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="m5 12 4 4L19 6" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.welcome-progress {
  animation: welcome-progress 6s linear forwards;
}

@keyframes welcome-progress {
  to {
    transform: scaleX(0);
  }
}
</style>
