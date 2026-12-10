<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import api from "../api/axios";

const props = withDefaults(defineProps<{ reserveDockSpace?: boolean }>(), {
  reserveDockSpace: false,
});

interface Quote {
  id: number;
  quote_author: string;
  quote_body: string;
  context?: string;
  source?: string;
}

interface Article {
  id: number;
  title: string;
  active: boolean;
  published_date: string;
}

type Paginated<T> = {
  results: T[];
};

const quote = ref<Quote | null>(null);
const article = ref<Article | null>(null);
const errorMessage = ref("");
const visible = ref(false);
let dismissTimer: number | undefined;

function localDateKey(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

async function loadLatestQuote(): Promise<void> {
  const { data } = await api.get<Quote[] | Paginated<Quote>>("/quotes/");
  const quotes = Array.isArray(data) ? data : data.results;
  if (!Array.isArray(quotes)) throw new Error("The quotes response was not a list.");
  quote.value = [...quotes].sort((a, b) => b.id - a.id)[0] ?? null;
}

async function loadTodayArticle(): Promise<void> {
  const { data } = await api.get<Article[] | Paginated<Article>>("/articles/");
  const articles = Array.isArray(data) ? data : data.results;
  if (!Array.isArray(articles)) throw new Error("The articles response was not a list.");

  const today = localDateKey(new Date().toISOString());
  article.value = articles
    .filter((item) => item.active && localDateKey(item.published_date) === today)
    .sort((a, b) => {
      const dateDifference = new Date(b.published_date).getTime() - new Date(a.published_date).getTime();
      return dateDifference || b.id - a.id;
    })[0] ?? null;
}

function closeHighlights() {
  visible.value = false;
  if (dismissTimer !== undefined) window.clearTimeout(dismissTimer);
}

onMounted(async () => {
  const results = await Promise.allSettled([loadLatestQuote(), loadTodayArticle()]);
  const failures = results.filter((result) => result.status === "rejected");
  if (failures.length) {
    errorMessage.value = "Some daily highlights couldn’t be loaded.";
  }
  if (quote.value || article.value || errorMessage.value) {
    visible.value = true;
    dismissTimer = window.setTimeout(closeHighlights, 15000);
  }
});

onBeforeUnmount(() => {
  if (dismissTimer !== undefined) window.clearTimeout(dismissTimer);
});
</script>

<template>
  <Transition name="daily-highlight">
    <aside v-if="visible" class="fixed z-50 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20 dark:border-slate-700 dark:bg-slate-900" :class="props.reserveDockSpace ? 'bottom-24 right-20 w-[min(24rem,calc(100vw-6.5rem))]' : 'bottom-5 right-5 w-[min(24rem,calc(100vw-2.5rem))]'" aria-label="Daily highlights" aria-live="polite">
      <div class="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
        <div>
          <p class="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-700 dark:text-indigo-300">Daymark</p>
          <h2 class="mt-1 text-sm font-bold text-slate-900 dark:text-white">A little inspiration</h2>
        </div>
        <button type="button" class="grid size-8 shrink-0 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white" aria-label="Close daily highlights" @click="closeHighlights">
          <svg viewBox="0 0 24 24" fill="none" class="size-4" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div class="space-y-4 p-5">
        <blockquote v-if="quote">
          <p class="text-sm leading-6 text-slate-700 dark:text-white">“{{ quote.quote_body }}”</p>
          <footer class="mt-2 text-xs font-semibold text-slate-500 dark:text-slate-200">— {{ quote.quote_author }}</footer>
        </blockquote>
        <section v-if="article" class="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60" aria-label="Published today">
          <p class="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-300">Published today</p>
          <router-link :to="{ name: 'ArticleDetail', params: { id: article.id } }" class="mt-2 block text-sm font-bold leading-5 text-slate-900 hover:text-indigo-700 dark:text-white dark:hover:text-indigo-300">
            {{ article.title }}
          </router-link>
        </section>
        <p v-if="errorMessage" class="text-xs text-rose-700 dark:text-rose-300">{{ errorMessage }}</p>
      </div>
    </aside>
  </Transition>
</template>

<style scoped>
.daily-highlight-enter-active,
.daily-highlight-leave-active {
  transition: opacity 240ms ease, transform 240ms ease;
}

.daily-highlight-enter-from,
.daily-highlight-leave-to {
  opacity: 0;
  transform: translateX(110%);
}
</style>
