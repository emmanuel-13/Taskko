<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useAuthStore } from "../store/auth";
import { useRoute, useRouter } from "vue-router";
import DailyHighlights from "../components/DailyHighlights.vue";
import WelcomeExperience from "../components/WelcomeExperience.vue";

const authStore = useAuthStore();
const route = useRoute();
const router = useRouter();
const darkMode = ref(false);
const logoutMessage = ref("");
const accountControlsOpen = ref(true);
let logoutMessageTimeout: number | undefined;

const taskPageActive = computed(() => route.name === "Home");
const journalPageActive = computed(
  () => route.name === "Article" || route.name === "ArticleDetail",
);
const userLabel = computed(
  () => authStore.user?.username || authStore.user?.phone_number || "Account",
);
const profileAvatarUrl = computed(() => {
  const avatar = authStore.user?.profile?.avarter;
  if (!avatar) return "";
  try {
    return new URL(avatar, import.meta.env.VITE_ENV_API || window.location.origin).toString();
  } catch {
    return avatar;
  }
});

onMounted(() => {
  const savedTheme = localStorage.getItem("theme");
  darkMode.value = savedTheme
    ? savedTheme === "dark"
    : window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("dark", darkMode.value);
});

watch(darkMode, (enabled) => {
  document.documentElement.classList.toggle("dark", enabled);
  localStorage.setItem("theme", enabled ? "dark" : "light");
});

onBeforeUnmount(() => {
  if (logoutMessageTimeout !== undefined) window.clearTimeout(logoutMessageTimeout);
});

async function handleLogout() {
  try {
    await authStore.logout();
  } catch {
    console.warn("Remote sign out did not complete; local credentials were cleared.");
  } finally {
    logoutMessage.value = "Goodbye! See you again soon.";
    if (logoutMessageTimeout !== undefined) window.clearTimeout(logoutMessageTimeout);
    logoutMessageTimeout = window.setTimeout(() => {
      logoutMessage.value = "";
      logoutMessageTimeout = undefined;
    }, 4500);
    await router.replace({ name: "Login" });
  }
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100">
    <p
      v-if="logoutMessage"
      class="fixed right-4 top-4 z-60 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-semibold text-emerald-800 shadow-xl shadow-slate-950/15 dark:border-emerald-900 dark:bg-slate-900 dark:text-emerald-300"
      role="status"
      aria-live="polite"
    >
      {{ logoutMessage }}
    </p>
    <header v-if="!authStore.isAuthenticated" class="sticky top-0 z-40 border-b border-[#d1d3c7] bg-[#e6e8df] text-slate-800 shadow-sm shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
      <nav class="relative mx-auto flex h-16 max-w-7xl items-center justify-between px-3 sm:px-6 lg:px-8" aria-label="Main navigation">
        <router-link :to="{ name: 'Home' }" class="group flex h-10 w-fit shrink-0 items-center justify-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 sm:gap-2.5">
          <span class="grid size-8 place-items-center text-indigo-700 transition group-hover:text-indigo-500 dark:text-indigo-300 dark:group-hover:text-indigo-200 sm:size-10" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="1.8">
              <path stroke-linecap="round" stroke-linejoin="round" d="m8 12 2.5 2.5L16.5 8M5.5 3.75h13A2.75 2.75 0 0 1 21.25 6.5v13A1.75 1.75 0 0 1 19.5 21.25h-13A2.75 2.75 0 0 1 3.75 18.5v-12A2.75 2.75 0 0 1 6.5 3.75Z" />
            </svg>
          </span>
          <span class="relative hidden h-10 items-center min-[380px]:flex">
            <span class="text-base font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-lg">Daymark</span>
            <span v-if="taskPageActive" class="absolute bottom-0 left-0 h-0.5 w-full rounded-full bg-indigo-400" aria-hidden="true"></span>
          </span>
        </router-link>

        <div
          class="flex h-12 items-center gap-1 rounded-full border border-slate-300/80 bg-white/90 p-1 shadow-lg shadow-slate-900/15 backdrop-blur-md dark:border-slate-700 dark:bg-slate-800/95 dark:shadow-black/30"
          :class="authStore.isAuthenticated
            ? 'fixed bottom-5 left-1/2 z-50 -translate-x-1/2'
            : 'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2'"
        >
          <router-link
            :to="{ name: 'Home' }"
            :aria-current="taskPageActive ? 'page' : undefined"
            :class="taskPageActive ? 'bg-slate-200/80 text-slate-950 after:scale-x-100 dark:bg-slate-700 dark:text-white' : 'text-slate-600 after:scale-x-0 hover:text-slate-950 hover:after:scale-x-100 dark:text-slate-100 dark:hover:text-white'"
            class="relative flex h-10 items-center justify-center rounded-full px-3 text-xs font-semibold transition after:absolute after:bottom-0 after:left-3 after:right-3 after:h-0.5 after:origin-left after:rounded-full after:bg-indigo-500 after:transition-transform sm:px-5 sm:text-sm sm:after:left-5 sm:after:right-5"
          >
            Tasks
          </router-link>
          <router-link
            :to="{ name: 'Article' }"
            :aria-current="journalPageActive ? 'page' : undefined"
            :class="journalPageActive ? 'bg-slate-200/80 text-slate-950 after:scale-x-100 dark:bg-slate-700 dark:text-white' : 'text-slate-600 after:scale-x-0 hover:text-slate-950 hover:after:scale-x-100 dark:text-slate-100 dark:hover:text-white'"
            class="relative flex h-10 items-center justify-center rounded-full px-3 text-xs font-semibold transition after:absolute after:bottom-0 after:left-3 after:right-3 after:h-0.5 after:origin-left after:rounded-full after:bg-indigo-500 after:transition-transform sm:px-5 sm:text-sm sm:after:left-5 sm:after:right-5"
          >
            Journal
          </router-link>
        </div>

        <div v-if="!authStore.isAuthenticated" class="ml-auto flex h-10 items-center justify-center gap-2">
          <router-link
            :to="{ name: 'Login' }"
            title="Sign in"
            aria-label="Sign in"
            class="header-icon-control header-action-icon text-blue-700 dark:text-blue-300"
            :style="{ color: darkMode ? '#60a5fa' : '#2563eb' }"
          >
            <svg viewBox="0 0 24 24" fill="none" class="block size-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 8V5.75A1.75 1.75 0 0 0 13.25 4h-7.5A1.75 1.75 0 0 0 4 5.75v12.5A1.75 1.75 0 0 0 5.75 20h7.5A1.75 1.75 0 0 0 15 18.25V16M10 12h10m0 0-3.5-3.5M20 12l-3.5 3.5" />
            </svg>
            <span class="sr-only">Sign in</span>
          </router-link>

          <button
            type="button"
            :title="darkMode ? 'Switch to light mode' : 'Switch to dark mode'"
            :aria-label="darkMode ? 'Switch to light mode' : 'Switch to dark mode'"
            :aria-pressed="darkMode"
            class="header-icon-control header-action-icon text-blue-700 dark:text-blue-300"
            :style="{ color: darkMode ? '#60a5fa' : '#2563eb' }"
            @click="darkMode = !darkMode"
          >
            <svg v-if="darkMode" viewBox="0 0 24 24" fill="none" class="block size-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path stroke-linecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
            </svg>
            <svg v-else viewBox="0 0 24 24" fill="none" class="block size-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.463.402.807a6.5 6.5 0 0 0 8.268 8.268c.344-.215.829-.003.807.397Z" />
            </svg>
          </button>
        </div>
      </nav>
    </header>

    <router-link
      v-if="authStore.isAuthenticated"
      :to="{ name: 'Home' }"
      class="fixed left-4 top-4 z-40 flex h-10 items-center gap-2 rounded-lg text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-white sm:left-6"
      aria-label="Daymark home"
    >
      <span class="grid size-9 place-items-center text-blue-700 dark:text-blue-300" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" class="size-6" stroke="currentColor" stroke-width="1.8">
          <path stroke-linecap="round" stroke-linejoin="round" d="m8 12 2.5 2.5L16.5 8M5.5 3.75h13A2.75 2.75 0 0 1 21.25 6.5v13A1.75 1.75 0 0 1 19.5 21.25h-13A2.75 2.75 0 0 1 3.75 18.5v-12A2.75 2.75 0 0 1 6.5 3.75Z" />
        </svg>
      </span>
      <span class="text-base font-extrabold tracking-tight">Daymark</span>
    </router-link>

    <nav
      v-if="authStore.isAuthenticated"
      class="fixed bottom-5 left-1/2 z-50 flex h-12 -translate-x-1/2 items-center gap-1 rounded-full border border-slate-300/80 bg-white/90 p-1 shadow-lg shadow-slate-900/15 backdrop-blur-md dark:border-slate-700 dark:bg-slate-800/95 dark:shadow-black/30"
      aria-label="Main navigation"
    >
      <router-link
        :to="{ name: 'Home' }"
        :aria-current="taskPageActive ? 'page' : undefined"
        :class="taskPageActive ? 'bg-slate-200/80 text-slate-950 after:scale-x-100 dark:bg-slate-700 dark:text-white' : 'text-slate-600 after:scale-x-0 hover:text-slate-950 hover:after:scale-x-100 dark:text-slate-100 dark:hover:text-white'"
        class="relative flex h-10 items-center justify-center rounded-full px-3 text-xs font-semibold transition after:absolute after:bottom-0 after:left-3 after:right-3 after:h-0.5 after:origin-left after:rounded-full after:bg-indigo-500 after:transition-transform sm:px-5 sm:text-sm sm:after:left-5 sm:after:right-5"
      >
        Tasks
      </router-link>
      <router-link
        :to="{ name: 'Article' }"
        :aria-current="journalPageActive ? 'page' : undefined"
        :class="journalPageActive ? 'bg-slate-200/80 text-slate-950 after:scale-x-100 dark:bg-slate-700 dark:text-white' : 'text-slate-600 after:scale-x-0 hover:text-slate-950 hover:after:scale-x-100 dark:text-slate-100 dark:hover:text-white'"
        class="relative flex h-10 items-center justify-center rounded-full px-3 text-xs font-semibold transition after:absolute after:bottom-0 after:left-3 after:right-3 after:h-0.5 after:origin-left after:rounded-full after:bg-indigo-500 after:transition-transform sm:px-5 sm:text-sm sm:after:left-5 sm:after:right-5"
      >
        Journal
      </router-link>
    </nav>

    <div v-if="authStore.isAuthenticated" class="fixed bottom-5 right-4 z-50 flex flex-col items-end gap-2" aria-label="Account and display controls">
      <Transition name="account-dock">
        <div v-if="accountControlsOpen" id="account-controls-panel" class="account-controls-panel">
          <router-link :to="{ name: 'Profile' }" :aria-label="`Edit profile for ${userLabel}`" title="Profile settings" class="header-icon-control flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-1 text-indigo-800 outline-none transition hover:bg-indigo-50 hover:text-indigo-600 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-200 dark:hover:bg-slate-800 dark:hover:text-indigo-100">
            <img v-if="profileAvatarUrl" :src="profileAvatarUrl" alt="" class="size-10 rounded-full object-cover" />
            <svg v-else viewBox="0 0 24 24" fill="none" class="size-10" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
              <circle cx="12" cy="8" r="3.25" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M5.5 20c.7-3.1 3-5 6.5-5s5.8 1.9 6.5 5" />
            </svg>
            <span class="max-w-20 truncate text-[10px] font-semibold text-slate-600 dark:text-white">{{ userLabel }}</span>
          </router-link>
          <button type="button" title="Sign out" aria-label="Sign out" class="header-icon-control header-action-icon text-blue-700 dark:text-blue-300" :style="{ color: darkMode ? '#60a5fa' : '#2563eb' }" @click="handleLogout">
            <svg viewBox="0 0 24 24" fill="none" class="block size-6" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 8V5.75A1.75 1.75 0 0 1 10.75 4h7.5A1.75 1.75 0 0 1 20 5.75v12.5A1.75 1.75 0 0 1 18.25 20h-7.5A1.75 1.75 0 0 1 9 18.25V16M14 12H4m0 0 3.5-3.5M4 12l3.5 3.5" />
            </svg>
            <span class="sr-only">Sign out</span>
          </button>
          <button
            type="button"
            :title="darkMode ? 'Switch to light mode' : 'Switch to dark mode'"
            :aria-label="darkMode ? 'Switch to light mode' : 'Switch to dark mode'"
            :aria-pressed="darkMode"
            class="header-icon-control header-action-icon text-blue-700 dark:text-blue-300"
            :style="{ color: darkMode ? '#60a5fa' : '#2563eb' }"
            @click="darkMode = !darkMode"
          >
            <svg v-if="darkMode" viewBox="0 0 24 24" fill="none" class="block size-6" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path stroke-linecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
            </svg>
            <svg v-else viewBox="0 0 24 24" fill="none" class="block size-6" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.463.402.807a6.5 6.5 0 0 0 8.268 8.268c.344-.215.829-.003.807.397Z" />
            </svg>
            <span class="sr-only">{{ darkMode ? "Switch to light mode" : "Switch to dark mode" }}</span>
          </button>
        </div>
      </Transition>

      <button
        type="button"
        class="account-controls-toggle"
        :aria-expanded="accountControlsOpen"
        aria-controls="account-controls-panel"
        :aria-label="accountControlsOpen ? 'Close account controls' : 'Open account controls'"
        :title="accountControlsOpen ? 'Close account controls' : 'Open account controls'"
        @click="accountControlsOpen = !accountControlsOpen"
      >
        <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" :d="accountControlsOpen ? 'm6 9 6 6 6-6' : 'm6 15 6-6 6 6'" />
        </svg>
      </button>
    </div>

    <main class="min-h-[calc(100vh-4.5rem)]">
      <router-view />
    </main>
    <footer class="border-t border-slate-200/80 px-4 py-6 text-center text-xs text-slate-400 dark:border-slate-800">
      Built for a calmer, more focused day.
    </footer>
    <DailyHighlights :reserve-dock-space="authStore.isAuthenticated" />
    <WelcomeExperience
      :authenticated="authStore.isAuthenticated"
      :home-page="route.name === 'Home'"
      :user-id="authStore.user?.id ?? null"
      :user-label="userLabel"
    />
  </div>
</template>

<style scoped>
.header-icon-control {
  appearance: none;
  -webkit-appearance: none;
  border: 0;
  padding: 0;
  background: transparent;
  box-shadow: none;
}

.header-action-icon {
  display: grid;
  width: 40px;
  min-width: 40px;
  height: 40px;
  flex: 0 0 40px;
  margin: 0;
  padding: 0;
  place-items: center;
  border: 0;
  border-radius: 50%;
  background: transparent;
  box-shadow: none;
  font-size: 0;
  line-height: 0;
  text-align: center;
  text-decoration: none;
  vertical-align: middle;
}

.header-action-icon svg {
  display: block;
  flex: none;
}

.header-action-icon:hover,
.header-action-icon:focus,
.header-action-icon:active {
  background: transparent;
  box-shadow: none;
}

.header-action-icon:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

.header-icon-control svg {
  display: block;
  flex: none;
}

.header-icon-control:hover,
.header-icon-control:focus-visible,
.header-icon-control:active {
  background: transparent;
  box-shadow: none;
}

.account-controls-panel {
  display: flex;
  max-height: 300px;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  overflow: hidden;
  padding: 0.5rem;
  border: 1px solid rgb(203 213 225 / 0.85);
  border-radius: 1.25rem;
  background: rgb(255 255 255 / 0.94);
  box-shadow: 0 14px 35px rgb(15 23 42 / 0.16);
  backdrop-filter: blur(14px);
  transform-origin: bottom center;
}

.account-controls-toggle {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  border: 1px solid rgb(203 213 225 / 0.85);
  border-radius: 9999px;
  background: rgb(255 255 255 / 0.94);
  color: rgb(29 78 216);
  box-shadow: 0 8px 22px rgb(15 23 42 / 0.14);
  backdrop-filter: blur(14px);
  cursor: pointer;
  transition:
    transform 180ms ease,
    background-color 180ms ease,
    color 180ms ease;
}

.account-controls-toggle:hover {
  transform: translateY(-2px);
  background: rgb(239 246 255);
}

.account-controls-toggle:focus-visible {
  outline: 2px solid rgb(99 102 241);
  outline-offset: 3px;
}

.account-dock-enter-active,
.account-dock-leave-active {
  transition:
    opacity 220ms ease,
    transform 260ms cubic-bezier(0.22, 1, 0.36, 1),
    max-height 260ms cubic-bezier(0.22, 1, 0.36, 1),
    padding 260ms cubic-bezier(0.22, 1, 0.36, 1),
    margin 260ms cubic-bezier(0.22, 1, 0.36, 1);
}

.account-dock-enter-from,
.account-dock-leave-to {
  max-height: 0;
  padding-top: 0;
  padding-bottom: 0;
  opacity: 0;
  transform: translateY(12px) scale(0.94);
}

:global(.dark) .account-controls-panel,
:global(.dark) .account-controls-toggle {
  border-color: rgb(51 65 85);
  background: rgb(30 41 59 / 0.96);
  color: rgb(147 197 253);
  box-shadow: 0 14px 35px rgb(0 0 0 / 0.36);
}

:global(.dark) .account-controls-toggle:hover {
  background: rgb(51 65 85);
}
</style>
