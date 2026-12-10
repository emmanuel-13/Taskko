<template>
  <section class="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
    <header class="relative mb-10 overflow-hidden rounded-[2rem] border border-slate-200 bg-slate-100 px-6 py-10 text-slate-900 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-950 dark:text-white sm:px-10 sm:py-14">
      <div class="absolute -right-20 -top-32 size-96 rounded-full border border-slate-300/60 dark:border-white/10"></div>
      <div class="absolute -right-2 -top-20 size-72 rounded-full border border-slate-300/60 dark:border-white/10"></div>
      <div class="absolute right-24 top-14 size-24 rounded-3xl border border-slate-300/60 bg-slate-200/50 backdrop-blur dark:border-white/10 dark:bg-white/5"></div>
      <div class="relative flex flex-wrap items-end justify-between gap-6">
        <div class="max-w-2xl">
          <p class="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-indigo-700 dark:text-indigo-300">The Daymark journal</p>
          <h1 class="text-4xl font-extrabold tracking-tight sm:text-5xl">Stories for a more thoughtful day.</h1>
          <p class="mt-5 max-w-xl text-base leading-7 text-slate-600 dark:text-slate-100">
            Ideas, perspectives, and practical notes to help you see the everyday a little differently.
          </p>
          <div class="mt-8 inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white/70 px-4 py-2 text-sm text-slate-600 dark:border-white/15 dark:bg-white/5 dark:text-white">
            <span class="size-2 rounded-full bg-indigo-500 dark:bg-indigo-400"></span>
            <strong class="font-bold text-slate-950 dark:text-white">{{ totalArticles }}</strong>
            {{ totalArticles === 1 ? "story" : "stories" }} in the collection
          </div>
        </div>
        <button
          v-if="isStaff"
          type="button"
          class="rounded-xl bg-indigo-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
          @click="openCreateModal"
        >
          Create article
        </button>
      </div>
    </header>

    <p v-if="staffStatusError" role="status" class="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
      Could not confirm staff access: {{ staffStatusError }}
    </p>

    <section v-if="articlesLoaded && !dashboardLoading && !dashboardError" class="mb-10" aria-label="Article dashboard">
      <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-300">At a glance</p>
          <h2 class="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">Journal dashboard</h2>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-200">Collection-wide totals and activity, updated as articles change.</p>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-200">
            Chart range
            <select v-model.number="chartRangeMonths" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
              <option :value="6">Last 6 months</option>
              <option :value="12">Last 12 months</option>
              <option :value="24">Last 24 months</option>
            </select>
          </label>
          <span class="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
            <span class="size-2 rounded-full" :class="channelStatus === 'connected' ? 'bg-emerald-500' : 'bg-slate-400'"></span>
            {{ channelStatusLabel }}
          </span>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <p class="text-xs font-semibold text-slate-500 dark:text-slate-100">All stories</p>
          <p class="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">{{ totalArticles }}</p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-100">Every loaded article</p>
        </article>
        <article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <p class="text-xs font-semibold text-slate-500 dark:text-slate-100">Published</p>
          <p class="mt-2 text-2xl font-extrabold text-emerald-700 dark:text-emerald-300">{{ publishedCount }}</p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-100">Available to read</p>
        </article>
        <article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <p class="text-xs font-semibold text-slate-500 dark:text-slate-100">Drafts</p>
          <p class="mt-2 text-2xl font-extrabold text-slate-600 dark:text-slate-100">{{ draftsCount }}</p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-100">Not yet published</p>
        </article>
        <article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <p class="text-xs font-semibold text-slate-500 dark:text-slate-100">Publish rate</p>
          <p class="mt-2 text-2xl font-extrabold text-indigo-700 dark:text-indigo-300">{{ publishRate }}<span class="ml-0.5 text-base">%</span></p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-100">Published share of the collection</p>
        </article>
      </div>

      <div class="mt-4 grid gap-4 lg:grid-cols-2">
        <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900" aria-labelledby="created-chart-title">
          <div class="mb-4">
            <h3 id="created-chart-title" class="text-sm font-bold text-slate-800 dark:text-white">Articles created</h3>
            <p class="mt-1 text-xs text-slate-500 dark:text-slate-200">Articles created per month over the selected range</p>
          </div>
          <svg viewBox="0 0 680 240" class="w-full" role="img" :aria-label="createdChartLabel">
            <line v-for="tick in chartTicks" :key="`created-${tick}`" x1="48" :y1="chartY(tick, chartMax)" x2="660" :y2="chartY(tick, chartMax)" stroke="currentColor" class="text-slate-200 dark:text-slate-700" stroke-dasharray="3 5" />
            <text v-for="tick in chartTicks" :key="`created-label-${tick}`" x="38" :y="chartY(tick, chartMax) + 4" text-anchor="end" class="fill-slate-500 text-[11px]">{{ tick }}</text>
            <g v-for="(month, index) in monthlyActivity" :key="month.key">
              <rect :x="barX(index)" :y="chartY(month.created, chartMax)" :width="barWidth" :height="chartHeight(month.created, chartMax)" rx="6" class="fill-indigo-600 dark:fill-indigo-400" />
              <text v-if="showMonthLabel(index)" :x="chartPointX(index)" y="220" text-anchor="middle" class="fill-slate-500 text-[11px]">{{ month.label }}</text>
              <text v-if="month.created" :x="chartPointX(index)" :y="chartY(month.created, chartMax) - 7" text-anchor="middle" class="fill-slate-600 text-[10px] dark:fill-slate-200">{{ month.created }}</text>
            </g>
          </svg>
          <p class="sr-only">{{ createdChartLabel }}</p>
        </section>

        <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900" aria-labelledby="published-chart-title">
          <div class="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 id="published-chart-title" class="text-sm font-bold text-slate-800 dark:text-white">Publication trend</h3>
              <p class="mt-1 text-xs text-slate-500 dark:text-slate-200">Articles published per month over the selected range</p>
            </div>
            <span class="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-200">
              <span class="h-0.5 w-4 bg-emerald-500"></span>Published
            </span>
          </div>
          <svg viewBox="0 0 680 240" class="w-full" role="img" :aria-label="publishedChartLabel">
            <line v-for="tick in chartTicks" :key="`published-${tick}`" x1="48" :y1="chartY(tick, chartMax)" x2="660" :y2="chartY(tick, chartMax)" stroke="currentColor" class="text-slate-200 dark:text-slate-700" stroke-dasharray="3 5" />
            <text v-for="tick in chartTicks" :key="`published-label-${tick}`" x="38" :y="chartY(tick, chartMax) + 4" text-anchor="end" class="fill-slate-500 text-[11px]">{{ tick }}</text>
            <path v-if="publicationLine" :d="publicationLine" fill="none" stroke="#10b981" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
            <g v-for="(month, index) in monthlyActivity" :key="month.key">
              <circle :cx="chartPointX(index)" :cy="chartY(month.published, chartMax)" r="4.5" fill="#10b981" />
              <text v-if="showMonthLabel(index)" :x="chartPointX(index)" y="220" text-anchor="middle" class="fill-slate-500 text-[11px]">{{ month.label }}</text>
              <text v-if="month.published" :x="chartPointX(index)" :y="chartY(month.published, chartMax) - 9" text-anchor="middle" class="fill-slate-600 text-[10px] dark:fill-slate-200">{{ month.published }}</text>
            </g>
          </svg>
          <p class="sr-only">{{ publishedChartLabel }}</p>
        </section>
      </div>
      <p v-if="channelError" role="status" class="mt-3 text-xs text-amber-700 dark:text-amber-300">{{ channelError }}</p>
    </section>
    <p v-if="dashboardLoading" role="status" class="mb-5 text-sm text-slate-500 dark:text-slate-200">Loading collection-wide dashboard…</p>
    <p v-if="dashboardError" role="alert" class="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
      Dashboard data could not be refreshed: {{ dashboardError }}
      <button type="button" class="ml-2 font-bold underline" @click="refreshDashboard">Retry</button>
    </p>

    <div class="mb-6 flex items-end justify-between gap-4">
      <div>
        <p class="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-300">Explore</p>
        <h2 class="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">Latest stories</h2>
      </div>
      <span v-if="articlesLoaded && articles.length" class="text-sm text-slate-600 dark:text-slate-100">
        Page {{ currentPage }} of {{ totalPage }}
      </span>
    </div>

    <div v-if="articlesLoaded && articles.length" class="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div class="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label="Filter stories by publication status">
        <button
          v-for="option in articleFilterOptions"
          :key="option.value"
          type="button"
          :aria-pressed="articleFilter === option.value"
          :class="articleFilter === option.value
            ? 'rounded-lg bg-white px-4 py-2 text-sm font-semibold text-blue-700 shadow-sm dark:bg-slate-700 dark:text-blue-300'
            : 'rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 transition hover:text-blue-600 dark:text-slate-200 dark:hover:text-blue-200'"
          @click="setArticleFilter(option.value)"
        >
          {{ option.label }}
        </button>
      </div>
      <span class="text-xs text-slate-600 dark:text-slate-100">
        {{ filteredArticles.length }} {{ filteredArticles.length === 1 ? "story" : "stories" }} in the collection
      </span>
    </div>

    <div v-if="error && !articlesLoaded" role="alert" class="rounded-3xl border border-rose-200 bg-rose-50 p-7 dark:border-rose-900 dark:bg-rose-950/30">
      <h2 class="font-bold text-rose-900 dark:text-rose-200">We couldn’t load the journal.</h2>
      <p class="mt-2 text-sm text-rose-700 dark:text-rose-300">{{ error }}</p>
      <button type="button" class="mt-4 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-600" @click="fetchArticles()">Try again</button>
    </div>

    <div v-else-if="loading && !articlesLoaded" class="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading articles">
      <div v-for="item in 3" :key="item" class="overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div class="h-40 animate-pulse bg-slate-200 dark:bg-slate-800"></div>
        <div class="space-y-4 p-6">
          <div class="h-3 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-800"></div>
          <div class="h-6 w-4/5 animate-pulse rounded bg-slate-200 dark:bg-slate-800"></div>
          <div class="h-4 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800"></div>
          <div class="h-4 w-3/4 animate-pulse rounded bg-slate-100 dark:bg-slate-800"></div>
        </div>
      </div>
      <span class="sr-only">Gathering the latest stories…</span>
    </div>

    <p v-if="error && articlesLoaded" role="alert" class="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
      Could not refresh the stories: {{ error }}
      <button type="button" class="ml-2 font-bold underline" @click="refreshArticleData()">Retry</button>
    </p>
    <p v-if="loading && articlesLoaded" role="status" class="mb-4 text-xs text-slate-500 dark:text-slate-300">Refreshing stories…</p>

    <div v-if="articlesLoaded && pageArticles.length" class="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
      <div v-for="article in pageArticles" :key="article.id" class="relative">
        <ArticleList :article="article" />
        <button
          v-if="isStaff"
          type="button"
          class="absolute right-4 top-4 rounded-lg border border-white/40 bg-slate-950/80 px-3 py-2 text-xs font-bold text-white shadow transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          :aria-label="`Manage ${article.title}`"
          @click="openEditModal(article)"
        >
          Manage
        </button>
      </div>
    </div>

    <div v-else-if="articlesLoaded && articles.length" class="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
      <h2 class="text-lg font-bold text-slate-900 dark:text-white">No stories match this filter</h2>
      <p class="mt-2 text-sm text-slate-500 dark:text-slate-200">Choose another publication status to see more stories.</p>
    </div>

    <div v-else-if="articlesLoaded && !loading && !error" class="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
      <span class="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-300" aria-hidden="true">✦</span>
      <h2 class="text-lg font-bold text-slate-900 dark:text-white">No stories just yet</h2>
      <p class="mt-2 text-sm text-slate-500 dark:text-slate-200">Check back soon for something new to read.</p>
      <button v-if="isStaff" type="button" class="mt-5 rounded-xl bg-indigo-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-600" @click="openCreateModal">Create the first article</button>
    </div>

    <nav
      v-if="articlesLoaded && totalPage > 1"
      class="mt-8 flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
      aria-label="Article pages"
    >
      <button type="button" aria-label="Previous article page" title="Previous page" class="grid size-11 place-items-center rounded-xl border border-slate-200 text-blue-700 transition hover:border-blue-400 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-blue-300" :disabled="!previousPage" @click="fetchArticles(previousPage)">
        <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="m15 18-6-6 6-6" /></svg>
      </button>
      <span class="text-sm text-slate-500 dark:text-slate-200">Page <strong class="text-slate-900 dark:text-white">{{ currentPage }}</strong> of {{ totalPage }}</span>
      <button type="button" aria-label="Next article page" title="Next page" class="grid size-11 place-items-center rounded-xl border border-slate-200 text-blue-700 transition hover:border-blue-400 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-blue-300" :disabled="!nextPage" @click="fetchArticles(nextPage)">
        <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="m9 18 6-6-6-6" /></svg>
      </button>
    </nav>

    <div v-if="modalOpen" class="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4" @click.self="closeModal">
      <section
        class="my-auto w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:p-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="article-modal-title"
      >
        <div class="mb-6 flex items-start justify-between gap-4">
          <div>
            <p class="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-300">{{ editingArticle ? "Article management" : "New story" }}</p>
            <h2 id="article-modal-title" class="mt-2 text-2xl font-bold text-slate-950 dark:text-white">{{ editingArticle ? "Update article" : "Create article" }}</h2>
          </div>
          <button type="button" aria-label="Close article editor" class="grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" :disabled="saving || deleting" @click="closeModal">✕</button>
        </div>

        <div v-if="formError" role="alert" class="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{{ formError }}</div>

        <form v-if="!confirmDelete" class="space-y-4" @submit.prevent="saveArticle">
          <label class="block text-sm font-semibold text-slate-700 dark:text-slate-200">
            Title
            <input v-model.trim="form.title" required minlength="3" maxlength="49" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label class="block text-sm font-semibold text-slate-700 dark:text-slate-200">
            Author
            <select v-model="form.author" required :disabled="journalistsLoading || !!journalistError" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white">
              <option value="" disabled>{{ journalistsLoading ? "Loading journalists…" : "Choose an author" }}</option>
              <option v-for="journalist in journalists" :key="journalist.id" :value="String(journalist.id)">
                {{ journalistLabel(journalist) }}
              </option>
            </select>
            <span v-if="journalistError" role="alert" class="mt-1 block text-xs font-medium text-rose-700 dark:text-rose-300">{{ journalistError }}</span>
          </label>
          <label class="block text-sm font-semibold text-slate-700 dark:text-slate-200">
            Description
            <textarea v-model.trim="form.description" rows="2" class="mt-1.5 w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"></textarea>
          </label>
          <label class="block text-sm font-semibold text-slate-700 dark:text-slate-200">
            Article body
            <textarea v-model.trim="form.body" required rows="7" class="mt-1.5 w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"></textarea>
          </label>
          <div class="flex flex-wrap items-end justify-between gap-4">
            <label class="block text-sm font-semibold text-slate-700 dark:text-slate-200">
              Publication date
              <input v-model="form.published_date" type="date" required class="mt-1.5 block rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            </label>
            <label class="inline-flex items-center gap-2 pb-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
              <input v-model="form.active" type="checkbox" class="size-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
              Publish article
            </label>
          </div>
          <div class="flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
            <button v-if="editingArticle" type="button" class="rounded-xl border border-rose-300 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/40" :disabled="saving || deleting" @click="confirmDelete = true">Delete article</button>
            <span v-else></span>
            <div class="ml-auto flex gap-3">
              <button type="button" class="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" :disabled="saving" @click="closeModal">Cancel</button>
              <button type="submit" class="rounded-xl bg-indigo-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-600 disabled:cursor-wait disabled:opacity-60" :disabled="saving || journalistsLoading || !form.author">{{ saving ? "Saving…" : editingArticle ? "Save changes" : "Create article" }}</button>
            </div>
          </div>
        </form>

        <div v-else class="rounded-2xl border border-rose-200 bg-rose-50 p-5 dark:border-rose-900 dark:bg-rose-950/30">
          <h3 class="font-bold text-rose-900 dark:text-rose-200">Delete this article?</h3>
          <p class="mt-2 text-sm text-rose-800 dark:text-rose-300">“{{ editingArticle?.title }}” will be permanently removed.</p>
          <div class="mt-5 flex justify-end gap-3">
            <button type="button" class="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-white dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" :disabled="deleting" @click="confirmDelete = false">Keep article</button>
            <button type="button" class="rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-600 disabled:opacity-60" :disabled="deleting" @click="deleteArticle">{{ deleting ? "Deleting…" : "Delete permanently" }}</button>
          </div>
        </div>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import type { Article } from "../types";
import ArticleList from "../components/ArticleList.vue";
import api from "../api/axios";
import { getCSRFToken } from "../utils/csrf";
import { useAuthStore } from "../store/auth";

interface ArticlePage {
  count: number;
  next: string | null;
  previous: string | null;
  results: Article[];
}

interface JournalistOption {
  id: number;
  name?: string;
  first_name?: string;
  last_name?: string;
}

interface JournalistPage {
  count: number;
  next: string | null;
  results: JournalistOption[];
}

type ArticleFilter = "all" | "published" | "drafts";
type ArticleForm = {
  title: string;
  author: string;
  description: string;
  body: string;
  published_date: string;
  active: boolean;
};
type DashboardMessage = { event?: string };

const API_URL = import.meta.env.VITE_ENV_API;
const authStore = useAuthStore();
const articleFilterOptions: { label: string; value: ArticleFilter }[] = [
  { label: "All", value: "all" },
  { label: "Published", value: "published" },
  { label: "Drafts", value: "drafts" },
];
const articles = ref<Article[]>([]);
const dashboardArticles = ref<Article[]>([]);
const journalists = ref<JournalistOption[]>([]);
const articleFilter = ref<ArticleFilter>("all");
const chartRangeMonths = ref(6);
const currentPage = ref(1);
const pageSize = 3;
const totalArticles = ref(0);
const totalPage = ref(0);
const nextPage = ref<string | null>(null);
const previousPage = ref<string | null>(null);
const loading = ref(false);
const articlesLoaded = ref(false);
const error = ref("");
const dashboardLoading = ref(false);
const dashboardError = ref("");
const journalistsLoading = ref(false);
const journalistError = ref("");
const modalOpen = ref(false);
const editingArticle = ref<Article | null>(null);
const saving = ref(false);
const deleting = ref(false);
const confirmDelete = ref(false);
const formError = ref("");
const form = reactive<ArticleForm>(newArticleForm());
const staffStatusError = ref("");
const channelStatus = ref<"connecting" | "connected" | "reconnecting" | "offline">("connecting");
const channelError = ref("");
let socket: WebSocket | null = null;
let reconnectTimer: number | undefined;
let articlePollTimer: number | undefined;
let unmounted = false;
let articlePollInProgress = false;
let activeListRequest = 0;
let activeDashboardRequest = 0;
let dashboardLoaded = false;
let journalistsLoaded = false;

const isStaff = computed(() => authStore.isStaff === true);
const publishedCount = computed(() => dashboardArticles.value.filter((article) => article.active).length);
const draftsCount = computed(() => dashboardArticles.value.length - publishedCount.value);
const publishRate = computed(() => dashboardArticles.value.length ? Math.round((publishedCount.value / dashboardArticles.value.length) * 100) : 0);
const filteredArticles = computed(() => {
  if (articleFilter.value === "published") return articles.value.filter((article) => article.active);
  if (articleFilter.value === "drafts") return articles.value.filter((article) => !article.active);
  return articles.value;
});
const pageArticles = computed(() => filteredArticles.value);
const monthlyActivity = computed(() => {
  const now = new Date();
  const months = Array.from({ length: chartRangeMonths.value }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - chartRangeMonths.value + 1 + index, 1);
    return {
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: new Intl.DateTimeFormat(undefined, {
        month: "short",
        ...(chartRangeMonths.value > 6 ? { year: "2-digit" } : {}),
      }).format(date),
      year: date.getFullYear(),
      month: date.getMonth(),
      created: 0,
      published: 0,
    };
  });

  for (const article of dashboardArticles.value) {
    const created = new Date(article.created_at);
    const createdMonth = months.find((month) => month.year === created.getFullYear() && month.month === created.getMonth());
    if (createdMonth) createdMonth.created += 1;

    if (article.active) {
      const published = new Date(article.published_date);
      const publishedMonth = months.find((month) => month.year === published.getFullYear() && month.month === published.getMonth());
      if (publishedMonth) publishedMonth.published += 1;
    }
  }
  return months;
});
const chartMax = computed(() => Math.max(1, ...monthlyActivity.value.flatMap((month) => [month.created, month.published])));
const chartTicks = computed(() => [chartMax.value, Math.ceil(chartMax.value / 2), 0].filter((value, index, values) => values.indexOf(value) === index));
const chartStep = computed(() => 600 / monthlyActivity.value.length);
const barWidth = computed(() => Math.min(44, chartStep.value * 0.58));
const publicationLine = computed(() => monthlyActivity.value
  .map((month, index) => `${index === 0 ? "M" : "L"} ${chartPointX(index)} ${chartY(month.published, chartMax.value)}`)
  .join(" "));
const createdChartLabel = computed(() => `Articles created in the last ${chartRangeMonths.value} months: ${monthlyActivity.value.map((month) => `${month.label} ${month.created}`).join(", ")}.`);
const publishedChartLabel = computed(() => `Articles published in the last ${chartRangeMonths.value} months: ${monthlyActivity.value.map((month) => `${month.label} ${month.published}`).join(", ")}.`);
const channelStatusLabel = computed(() => ({
  connecting: "Connecting live updates",
  connected: "Live updates on",
  reconnecting: "Reconnecting",
  offline: "Live updates unavailable",
})[channelStatus.value]);

function newArticleForm(): ArticleForm {
  return {
    title: "",
    author: "",
    description: "",
    body: "",
    published_date: new Date().toISOString().slice(0, 10),
    active: false,
  };
}

function chartY(value: number, max: number): number {
  return 190 - (value / max) * 150;
}

function chartHeight(value: number, max: number): number {
  return value ? 190 - chartY(value, max) : 0;
}

function chartPointX(index: number): number {
  return 48 + chartStep.value * (index + 0.5);
}

function barX(index: number): number {
  return chartPointX(index) - barWidth.value / 2;
}

function showMonthLabel(index: number): boolean {
  return monthlyActivity.value.length <= 12 || index % 2 === 0;
}

function setArticleFilter(filter: ArticleFilter) {
  articleFilter.value = filter;
}

function readPage(data: ArticlePage | Article[]): ArticlePage {
  if (Array.isArray(data)) {
    return { count: data.length, next: null, previous: null, results: data };
  }
  if (
    !data ||
    !Array.isArray(data.results) ||
    !Number.isSafeInteger(data.count) ||
    (data.next !== null && typeof data.next !== "string") ||
    (data.previous !== null && typeof data.previous !== "string")
  ) {
    throw new Error("The articles endpoint returned an invalid paginated response.");
  }
  return data;
}

function apiEndpointUrl(path: string): URL {
  return new URL(api.getUri({ url: path }), window.location.origin);
}

function articlePageUrl(page: number): string {
  const url = apiEndpointUrl("/articles/");
  if (page > 1) url.searchParams.set("page", String(page));
  return url.href;
}

function checkedPageUrl(url: string, endpointUrl: URL): URL {
  const parsedUrl = new URL(url, endpointUrl);
  if (parsedUrl.origin !== endpointUrl.origin) {
    throw new Error("The API returned a page link outside the configured API origin.");
  }
  return parsedUrl;
}

async function fetchArticles(
  url: string | null = "/articles/",
  loadDashboard = true,
  bypassCache = false,
): Promise<void> {
  if (!url) return;
  const request = ++activeListRequest;
  loading.value = true;
  error.value = "";
  try {
    const articleEndpoint = apiEndpointUrl("/articles/");
    const requestUrl = url === "/articles/"
      ? articleEndpoint
      : checkedPageUrl(url, articleEndpoint);
    if (bypassCache) requestUrl.searchParams.set("_refresh", String(Date.now()));
    const { data } = await api.get<ArticlePage | Article[]>(requestUrl.href);
    const page = readPage(data);
    if (request === activeListRequest) {
      articles.value = page.results;
      articlesLoaded.value = true;
      totalArticles.value = page.count;
      nextPage.value = page.next;
      previousPage.value = page.previous;
      totalPage.value = page.next || page.previous ? Math.ceil(page.count / pageSize) : 1;
      const requestedPage = Number(requestUrl.searchParams.get("page") || 1);
      currentPage.value = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
      if (loadDashboard && !dashboardLoaded && !dashboardLoading.value) {
        void fetchDashboardArticles(requestedPage === 1 ? page : undefined);
      }
    }
  } catch (fetchError) {
    if (request === activeListRequest) {
      error.value = fetchError instanceof Error ? fetchError.message : "Please check your connection and try again.";
    }
  } finally {
    if (request === activeListRequest) loading.value = false;
  }
}

async function fetchDashboardArticles(firstPage?: ArticlePage, bypassCache = false): Promise<void> {
  const request = ++activeDashboardRequest;
  dashboardLoading.value = true;
  dashboardError.value = "";
  try {
    const articleEndpoint = apiEndpointUrl("/articles/");
    if (bypassCache) articleEndpoint.searchParams.set("_refresh", String(Date.now()));
    const first = firstPage ?? readPage((await api.get<ArticlePage | Article[]>(articleEndpoint.href)).data);
    const allArticles = [...first.results];
    let next = first.next;
    const visited = new Set<string>();

    while (next) {
      const nextUrl = checkedPageUrl(next, articleEndpoint);
      if (visited.has(nextUrl.href)) {
        throw new Error("The articles endpoint returned a repeated page link.");
      }
      visited.add(nextUrl.href);
      const page = readPage((await api.get<ArticlePage | Article[]>(nextUrl.href)).data);
      allArticles.push(...page.results);
      next = page.next;
    }

    if (request === activeDashboardRequest) {
      dashboardArticles.value = allArticles;
      dashboardLoaded = true;
    }
  } catch (fetchError) {
    if (request === activeDashboardRequest) {
      dashboardError.value = fetchError instanceof Error ? fetchError.message : "Please check your connection and try again.";
    }
  } finally {
    if (request === activeDashboardRequest) dashboardLoading.value = false;
  }
}

async function refreshDashboard() {
  dashboardLoaded = false;
  await fetchDashboardArticles();
}

async function refreshArticleData(page = currentPage.value) {
  dashboardLoaded = false;
  await Promise.all([
    fetchArticles(articlePageUrl(page), false, true),
    fetchDashboardArticles(undefined, true),
  ]);
}

function getWebSocketUrl(): string {
  if (!API_URL) throw new Error("Set VITE_ENV_API to connect to the article dashboard.");
  const apiUrl = new URL(API_URL, window.location.origin);
  const protocol = apiUrl.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${apiUrl.host}/ws/article/`;
}

function scheduleReconnect() {
  if (unmounted || reconnectTimer !== undefined) return;
  channelStatus.value = "reconnecting";
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = undefined;
    connectChannel();
  }, 5000);
}

function connectChannel() {
  if (unmounted) return;
  channelStatus.value = "connecting";
  channelError.value = "";
  try {
    socket = new WebSocket(getWebSocketUrl());
  } catch (socketError) {
    channelStatus.value = "offline";
    channelError.value = socketError instanceof Error ? socketError.message : "Could not open the article dashboard connection.";
    scheduleReconnect();
    return;
  }

  socket.onopen = () => {
    channelStatus.value = "connected";
    channelError.value = "";
    socket?.send(JSON.stringify({ action: "refresh_dashboard" }));
  };
  socket.onmessage = (event) => {
    try {
      const message = JSON.parse(event.data) as DashboardMessage;
      if (message.event === "dashboard.update") void refreshArticleData();
    } catch {
      channelError.value = "Could not read the article dashboard update.";
    }
  };
  socket.onerror = () => {
    channelError.value = "The live article dashboard connection encountered an error.";
  };
  socket.onclose = () => {
    if (unmounted) return;
    channelStatus.value = "offline";
    scheduleReconnect();
  };
}

async function checkForNewArticles() {
  if (
    unmounted ||
    document.visibilityState !== "visible" ||
    loading.value ||
    dashboardLoading.value ||
    articlePollInProgress
  ) {
    return;
  }

  articlePollInProgress = true;
  try {
    const articleEndpoint = apiEndpointUrl("/articles/");
    articleEndpoint.searchParams.set("_refresh", String(Date.now()));
    const { data } = await api.get<ArticlePage | Article[]>(articleEndpoint.href);
    const latestPage = readPage(data);
    const firstPageChanged = currentPage.value === 1 && (
      latestPage.results.length !== articles.value.length ||
      latestPage.results.some((latest, index) => {
        const current = articles.value[index];
        return !current ||
          latest.id !== current.id ||
          latest.updated_at !== current.updated_at ||
          latest.active !== current.active;
      })
    );
    if (latestPage.count !== totalArticles.value || firstPageChanged) {
      await refreshArticleData();
    }
  } catch (pollError) {
    channelError.value = pollError instanceof Error
      ? `Could not check for new articles: ${pollError.message}`
      : "Could not check for new articles.";
  } finally {
    articlePollInProgress = false;
  }
}

function resetForm() {
  Object.assign(form, newArticleForm());
  formError.value = "";
  confirmDelete.value = false;
}

function openCreateModal() {
  editingArticle.value = null;
  resetForm();
  modalOpen.value = true;
  void fetchJournalists();
}

function openEditModal(article: Article) {
  editingArticle.value = article;
  Object.assign(form, {
    title: article.title,
    author: String(article.journalist?.id ?? ""),
    description: article.description ?? "",
    body: article.body,
    published_date: article.published_date.slice(0, 10),
    active: article.active,
  });
  formError.value = "";
  confirmDelete.value = false;
  modalOpen.value = true;
  void fetchJournalists();
}

function readJournalistPage(data: JournalistPage | JournalistOption[]): {
  results: JournalistOption[];
  next: string | null;
} {
  if (Array.isArray(data)) return { results: data, next: null };
  if (!data || !Array.isArray(data.results) || (data.next !== null && typeof data.next !== "string")) {
    throw new Error("The journalists endpoint returned an invalid paginated response.");
  }
  return { results: data.results, next: data.next };
}

function journalistLabel(journalist: JournalistOption): string {
  const name = journalist.name?.trim() ||
    [journalist.first_name, journalist.last_name].filter(Boolean).join(" ").trim();
  return name || `Journalist #${journalist.id}`;
}

async function fetchJournalists() {
  if (journalistsLoaded || journalistsLoading.value) return;
  journalistsLoading.value = true;
  journalistError.value = "";
  try {
    const journalistEndpoint = apiEndpointUrl("/journalists/");
    let page = readJournalistPage((await api.get<JournalistPage | JournalistOption[]>("/journalists/")).data);
    const allJournalists = [...page.results];
    const visited = new Set<string>();

    while (page.next) {
      const nextUrl = checkedPageUrl(page.next, journalistEndpoint);
      if (visited.has(nextUrl.href)) {
        throw new Error("The journalists endpoint returned a repeated page link.");
      }
      visited.add(nextUrl.href);
      page = readJournalistPage((await api.get<JournalistPage | JournalistOption[]>(nextUrl.href)).data);
      allJournalists.push(...page.results);
    }

    journalists.value = allJournalists;
    journalistsLoaded = true;
    if (!allJournalists.length) {
      journalistError.value = "No journalists are available. Create a journalist before adding an article.";
    }
  } catch (fetchError) {
    journalistError.value = fetchError instanceof Error
      ? fetchError.message
      : "Could not load journalists. Please try again.";
  } finally {
    journalistsLoading.value = false;
  }
}

function closeModal() {
  if (saving.value || deleting.value) return;
  modalOpen.value = false;
}

function getMutationError(mutationError: unknown): string {
  if (typeof mutationError === "object" && mutationError !== null && "response" in mutationError) {
    const response = (mutationError as { response?: { data?: unknown } }).response;
    if (response?.data && typeof response.data === "object") {
      const data = response.data as Record<string, unknown>;
      return Object.entries(data).map(([field, messages]) =>
        `${field}: ${Array.isArray(messages) ? messages.join(", ") : String(messages)}`,
      ).join(" ");
    }
  }
  return mutationError instanceof Error ? mutationError.message : "The article could not be saved. Please try again.";
}

async function saveArticle() {
  if (!isStaff.value) {
    formError.value = "Only staff members can manage articles.";
    return;
  }
  const authorId = Number(form.author);
  if (!Number.isSafeInteger(authorId) || authorId < 1) {
    formError.value = "Choose a valid journalist before saving.";
    return;
  }
  saving.value = true;
  formError.value = "";
  const payload = {
    title: form.title,
    author: authorId,
    description: form.description,
    body: form.body,
    published_date: form.published_date,
    active: form.active,
  };
  try {
    const config = { withCredentials: true, headers: { "X-CSRFToken": getCSRFToken() } };
    const pageToLoad = editingArticle.value ? currentPage.value : 1;
    if (editingArticle.value) {
      await api.patch(`/articles/${editingArticle.value.id}/`, payload, config);
    } else {
      await api.post("/articles/", payload, config);
    }
    modalOpen.value = false;
    await refreshArticleData(pageToLoad);
  } catch (saveError) {
    formError.value = getMutationError(saveError);
  } finally {
    saving.value = false;
  }
}

async function deleteArticle() {
  if (!editingArticle.value || !isStaff.value) {
    formError.value = "Only staff members can manage articles.";
    return;
  }
  deleting.value = true;
  formError.value = "";
  try {
    const pageToLoad = Math.min(
      currentPage.value,
      Math.max(1, Math.ceil((totalArticles.value - 1) / pageSize)),
    );
    await api.delete(`/articles/${editingArticle.value.id}/`, {
      withCredentials: true,
      headers: { "X-CSRFToken": getCSRFToken() },
    });
    modalOpen.value = false;
    await refreshArticleData(pageToLoad);
  } catch (deleteError) {
    formError.value = getMutationError(deleteError);
    confirmDelete.value = false;
  } finally {
    deleting.value = false;
  }
}

async function verifyStaffStatus() {
  if (!authStore.isAuthenticated) return;
  try {
    await authStore.refreshStaffStatus();
    staffStatusError.value = "";
  } catch (verificationError) {
    staffStatusError.value = verificationError instanceof Error
      ? verificationError.message
      : "The API could not confirm whether this account is staff.";
  }
}

onMounted(() => {
  void verifyStaffStatus();
  void fetchArticles();
  connectChannel();
  articlePollTimer = window.setInterval(() => {
    void checkForNewArticles();
  }, 15000);
});

onBeforeUnmount(() => {
  unmounted = true;
  if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
  if (articlePollTimer !== undefined) window.clearInterval(articlePollTimer);
  socket?.close(1000, "Article page closed");
});
</script>
