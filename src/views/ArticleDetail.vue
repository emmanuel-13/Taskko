<template>
  <section class="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
    <div v-if="loading" class="animate-pulse overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" aria-busy="true">
      <div class="h-52 bg-slate-200 dark:bg-slate-800 sm:h-64"></div>
      <div class="space-y-5 p-7 sm:p-10">
        <div class="h-4 w-32 rounded bg-slate-200 dark:bg-slate-800"></div>
        <div class="h-10 w-4/5 rounded bg-slate-200 dark:bg-slate-800"></div>
        <div class="h-5 w-3/5 rounded bg-slate-100 dark:bg-slate-800"></div>
      </div>
      <span class="sr-only">Loading article…</span>
    </div>

    <div v-else-if="error" role="alert" class="rounded-3xl border border-rose-200 bg-rose-50 p-7 dark:border-rose-900 dark:bg-rose-950/30">
      <h1 class="text-xl font-bold text-rose-900 dark:text-rose-200">Unable to load this story</h1>
      <p class="mt-2 text-sm text-rose-700 dark:text-rose-300">{{ error }}</p>
      <button type="button" aria-label="Retry loading story" title="Try again" class="mt-5 grid size-11 place-items-center rounded-xl bg-blue-700 text-white transition hover:bg-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500" @click="fetchDetails()">
        <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M20 7v5h-5M4 17v-5h5m-4.1-3a8 8 0 0 1 13.2-2L20 12M4 12l1.9 5a8 8 0 0 0 13.2-2" />
        </svg>
        <span class="sr-only">Try again</span>
      </button>
    </div>

    <div v-else-if="unpublished" class="rounded-3xl border border-slate-200 bg-slate-100 p-8 text-center dark:border-slate-800 dark:bg-slate-900">
      <p class="text-xs font-bold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-200">Draft</p>
      <h1 class="mt-3 text-xl font-bold text-slate-700 dark:text-white">This story isn’t published yet.</h1>
      <p class="mt-2 text-sm text-slate-500 dark:text-slate-200">Its content will be available after publication.</p>
      <router-link :to="{ name: 'Article' }" class="mt-5 inline-flex rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-400 dark:border-slate-700 dark:text-white">
        Back to stories
      </router-link>
    </div>

    <article v-else-if="article" class="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="relative flex min-h-52 items-end overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-800 p-6 sm:min-h-64 sm:p-9">
        <div class="absolute -right-10 -top-32 size-80 rounded-full border border-white/10"></div>
        <div class="absolute right-10 -top-20 size-56 rounded-full border border-white/10"></div>
        <div class="relative flex w-full flex-wrap items-end justify-between gap-4">
          <router-link :to="{ name: 'Article' }" class="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20">
            <span aria-hidden="true">←</span> All stories
          </router-link>
          <span class="rounded-full px-3 py-1 text-xs font-bold" :class="article.active ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'">
            {{ article.active ? "Published" : "Draft" }}
          </span>
        </div>
      </div>

      <div class="px-6 py-8 sm:px-10 sm:py-11">
        <div class="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-300">
          <span>Journal entry</span><span class="size-1 rounded-full bg-indigo-400" aria-hidden="true"></span>
          <time :datetime="article.published_date">{{ formatDate(article.published_date) }}</time>
        </div>

        <h1 class="max-w-3xl text-3xl font-extrabold leading-tight tracking-tight text-slate-950 dark:text-white sm:text-5xl">
          {{ article.title }}
        </h1>
        <p class="mt-5 max-w-3xl text-lg leading-8 text-slate-600 dark:text-slate-100">{{ article.description }}</p>

        <div class="my-8 flex flex-wrap items-center justify-between gap-5 border-y border-slate-100 py-5 dark:border-slate-800">
          <div class="flex items-center gap-3">
            <span class="grid size-11 place-items-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-200">
              {{ article.journalist.name.slice(0, 1).toUpperCase() }}
            </span>
            <div>
              <span class="block text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-200">Written by</span>
              <strong class="mt-1 block text-sm font-semibold text-slate-900 dark:text-white">{{ article.journalist.name }}</strong>
            </div>
          </div>
          <div class="text-left sm:text-right">
            <span class="block text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-200">Published</span>
            <time class="mt-1 block text-sm font-semibold text-slate-800 dark:text-white" :datetime="article.published_date">{{ formatDate(article.published_date) }}</time>
          </div>
        </div>

        <div class="whitespace-pre-line text-base leading-8 text-slate-700 dark:text-slate-100 sm:text-lg sm:leading-9">{{ article.body }}</div>

        <footer class="mt-10 flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-200">
          <span>Story #{{ article.id }}</span>
          <span>Updated {{ formatDate(article.updated_at) }}</span>
        </footer>
      </div>
    </article>
  </section>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { useRoute } from "vue-router";
import type { Article } from "../types";

const route = useRoute();
const API_URL = import.meta.env.VITE_ENV_API;
const article = ref<Article | null>(null);
const loading = ref(false);
const error = ref("");
const unpublished = ref(false);
let activeRequest = 0;

async function fetchDetails(id = String(route.params.id)) {
  const request = ++activeRequest;
  loading.value = true;
  error.value = "";
  unpublished.value = false;
  article.value = null;

  try {
    const response = await fetch(`${API_URL}/articles/${encodeURIComponent(id)}/`, {
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error(`The server responded with ${response.status}.`);
    }

    const data = await response.json() as Article;
    if (request === activeRequest) {
      if (data.active !== true) {
        unpublished.value = true;
      } else {
        article.value = data;
      }
    }
  } catch (fetchError) {
    if (request === activeRequest) {
      error.value = fetchError instanceof Error
        ? fetchError.message
        : "Please check your connection and try again.";
    }
  } finally {
    if (request === activeRequest) loading.value = false;
  }
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

watch(
  () => route.params.id,
  (id) => {
    if (typeof id === "string") {
      void fetchDetails(id);
    } else {
      error.value = "No story was specified.";
      article.value = null;
      loading.value = false;
    }
  },
  { immediate: true },
);
</script>
