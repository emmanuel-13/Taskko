<script setup lang="ts">
function reloadPage() {
  window.location.reload();
}
</script>

<template>
  <section class="mx-auto flex min-h-[calc(100vh-10rem)] max-w-7xl items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
    <div class="w-full max-w-2xl text-center">
      <p class="text-sm font-bold uppercase tracking-[0.24em] text-indigo-600 dark:text-indigo-300">Error 500</p>
      <h1 class="mt-4 text-5xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-6xl">
        Something went wrong
      </h1>
      <p class="mx-auto mt-5 max-w-xl text-base leading-7 text-slate-600 dark:text-slate-300 sm:text-lg">
        We could not complete your request. Please try again or return to your dashboard.
      </p>
      <div class="mt-8 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          class="inline-flex min-h-11 items-center justify-center rounded-xl bg-indigo-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400"
          @click="reloadPage"
        >
          Try again
        </button>
        <router-link
          :to="{ name: 'Home' }"
          class="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:border-indigo-400 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
        >
          Back to home
        </router-link>
      </div>
    </div>
  </section>
</template>
