<script setup lang="ts">
import { computed } from "vue";
import type { Article } from "../types";

const props = defineProps<{
  article: Article;
}>();

const authorName = computed(
  () => props.article.journalist.name.trim() || "Unknown journalist",
);

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}
</script>

<template>
  <article
    class="group flex h-full flex-col overflow-hidden rounded-3xl border shadow-sm transition duration-300"
    :class="article.active
      ? 'border-slate-200 bg-white hover:-translate-y-1 hover:border-indigo-200 hover:shadow-xl hover:shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/50 dark:hover:shadow-black/20'
      : 'border-slate-300 bg-slate-100 grayscale dark:border-slate-700 dark:bg-slate-800'"
  >
    <div class="relative flex h-40 items-end overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-sky-500 p-6">
      <div class="absolute -right-7 -top-14 size-44 rounded-full border border-white/20"></div>
      <div class="absolute -right-1 -top-7 size-32 rounded-full border border-white/20"></div>
      <div class="absolute right-10 top-8 size-12 rounded-2xl border border-white/20 bg-white/10 backdrop-blur-sm"></div>
      <span class="relative z-10 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-white backdrop-blur">
        Field note · {{ article.id }}
      </span>
      <span
        class="absolute right-5 top-5 rounded-full px-3 py-1 text-[11px] font-bold"
        :class="article.active ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'"
      >
        {{ article.active ? "Published" : "Draft" }}
      </span>
    </div>

    <div class="flex flex-1 flex-col p-6">
      <time v-if="article.active" class="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-300" :datetime="article.published_date">
        {{ formatDate(article.published_date) }}
      </time>
      <span v-else class="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-100">Unpublished draft</span>
      <h2 class="mt-3 text-xl font-bold leading-snug tracking-tight text-slate-950 transition group-hover:text-indigo-700 dark:text-white dark:group-hover:text-indigo-300">
        <article v-if="article.active" class="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
          {{ article.title }}
        </article>
        <span v-else class="text-slate-600 dark:text-white">{{ article.title }}</span>
      </h2>
      <p v-if="article.active" class="mt-3 line-clamp-2 text-sm font-medium leading-6 text-slate-600 dark:text-slate-100">
        {{ article.description || "A story worth taking a moment to read." }}
      </p>
      <p v-if="article.active" class="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-slate-600 dark:text-slate-100">{{ article.body }}</p>
      <p v-else class="mt-3 flex-1 text-sm leading-6 text-slate-600 dark:text-slate-100">This draft is not available until it is published.</p>

      <div class="mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
        <div class="min-w-0">
          <span class="block text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-100">Written by</span>
          <strong class="mt-1 block truncate text-sm font-semibold text-slate-800 dark:text-white">{{ authorName }}</strong>
        </div>
        <router-link
          v-if="article.active"
          :to="{ name: 'ArticleDetail', params: { id: article.id } }"
          class="inline-flex shrink-0 items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-indigo-700 transition group-hover:bg-indigo-50 dark:bg-slate-800 dark:text-indigo-300 dark:group-hover:bg-indigo-400/10"
        >
          Read story <span aria-hidden="true">→</span>
        </router-link>
        <span v-else class="shrink-0 text-xs font-bold text-slate-600 dark:text-slate-100">Not published</span>
      </div>
    </div>
  </article>
</template>
