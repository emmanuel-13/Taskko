<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import type { Task, TaskFilter } from "../types";
import { useAuthStore } from "../store/auth";

const authStore = useAuthStore();
const filter = ref<TaskFilter>("All");
const searchQuery = ref("");
const newTask = ref("");
const editingId = ref<Task["id"] | null>(null);
const editingTitle = ref("");
const currentPage = ref(1);
const pageSize = ref(3);
const totalTaskCount = ref(0);
const nextPage = ref<string | null>(null);
const previousPage = ref<string | null>(null);
const loading = ref(true);
const saving = ref(false);
const errorMessage = ref("");

const filteredTasks = computed(() => {
  const query = searchQuery.value.trim().toLocaleLowerCase();

  return authStore.tasks.filter((task) => {
    const matchesStatus =
      filter.value === "All" ||
      (filter.value === "Todo" && !task.completed) ||
      (filter.value === "Done" && task.completed);

    return matchesStatus && task.title.toLocaleLowerCase().includes(query);
  });
});

const totalPages = computed(() =>
  Math.max(1, Math.ceil(totalTaskCount.value / pageSize.value)),
);
const paginatedTasks = computed(() => filteredTasks.value);
const completedCount = computed(
  () => authStore.tasks.filter((task) => task.completed).length,
);
const progress = computed(() =>
  authStore.tasks.length
    ? Math.round((completedCount.value / authStore.tasks.length) * 100)
    : 0,
);

watch([filter, searchQuery], () => {
  if (currentPage.value !== 1) {
    currentPage.value = 1;
    void loadTodoPage(1);
  }
});

onMounted(() => {
  void loadTodoPage(1);
});

async function loadTodoPage(page: number | string): Promise<void> {
  loading.value = true;
  errorMessage.value = "";
  try {
    const response = await authStore.fetchTodos(page);
    const pageNumber = typeof page === "number"
      ? page
      : pageNumberFromLink(page, currentPage.value);
    totalTaskCount.value = response.count;
    nextPage.value = response.next;
    previousPage.value = response.previous;
    if (pageNumber === 1 && response.results.length) {
      pageSize.value = response.results.length;
    }
    currentPage.value = pageNumber;
  } catch (error) {
    errorMessage.value = error instanceof Error
      ? `Could not load your todos: ${error.message}`
      : "Could not load your todos. Please try again.";
  } finally {
    loading.value = false;
  }
}

function pageNumberFromLink(link: string | null, fallback: number): number {
  if (!link) return fallback;
  const page = Number(new URL(link, window.location.origin).searchParams.get("page"));
  return Number.isSafeInteger(page) && page > 0 ? page : fallback;
}

function goToPage(link: string | null, fallback: number) {
  if (loading.value || !link) return;
  const page = pageNumberFromLink(link, fallback);
  if (page < 1) return;
  void loadTodoPage(link);
}

function showError(message: string) {
  errorMessage.value = message;
}

async function addTodo() {
  const title = newTask.value.trim();
  if (!title || saving.value) return;

  errorMessage.value = "";
  saving.value = true;
  try {
    await authStore.createTodo(title);
    newTask.value = "";
    currentPage.value = 1;
    filter.value = "All";
    searchQuery.value = "";
    await loadTodoPage(1);
  } catch {
    showError("Could not add this todo. Please try again.");
  } finally {
    saving.value = false;
  }
}

async function toggleTodo(task: Task) {
  if (saving.value) return;
  errorMessage.value = "";
  saving.value = true;
  try {
    await authStore.toggleTodo(task.id);
    await loadTodoPage(currentPage.value);
  } catch {
    showError("Could not update the todo status. Please try again.");
  } finally {
    saving.value = false;
  }
}

function startEditing(task: Task) {
  editingId.value = task.id;
  editingTitle.value = task.title;
}

function cancelEditing() {
  editingId.value = null;
  editingTitle.value = "";
}

async function saveTodo(id: Task["id"]) {
  const title = editingTitle.value.trim();
  if (!title || saving.value) return;

  errorMessage.value = "";
  saving.value = true;
  try {
    await authStore.updateTodo(id, title);
    await loadTodoPage(currentPage.value);
    cancelEditing();
  } catch {
    showError("Could not save your changes. Please try again.");
  } finally {
    saving.value = false;
  }
}

async function deleteTodo(id: Task["id"]) {
  if (saving.value) return;
  errorMessage.value = "";
  saving.value = true;
  try {
    await authStore.deleteTodo(id);
    const remainingPages = Math.max(1, Math.ceil((totalTaskCount.value - 1) / pageSize.value));
    await loadTodoPage(Math.min(currentPage.value, remainingPages));
  } catch {
    showError("Could not delete this todo. Please try again.");
  } finally {
    saving.value = false;
  }
}

function setFilter(value: TaskFilter) {
  filter.value = value;
}
</script>

<template>
  <main class="todo-page">
    <header class="page-header">
      <div>
        <p class="eyebrow">YOUR PERSONAL SPACE</p>
        <h1>Today’s focus</h1>
        <p class="subtitle">Make a little progress, one todo at a time.</p>
      </div>
      <div class="date-badge">{{ new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) }}</div>
    </header>

    <section class="summary-card" aria-label="Todo progress">
      <div class="summary-copy">
        <span class="summary-label">Your progress</span>
        <strong>{{ completedCount }} <span>/ {{ authStore.tasks.length }} completed on this page</span></strong>
        <p>{{ progress === 100 && authStore.tasks.length ? "Everything on this page is checked off. Nice work!" : "Keep going — you’re doing great." }}</p>
      </div>
      <div class="progress-ring" :style="{ '--progress': `${progress}%` }" :aria-label="`${progress}% complete`">
        <span>{{ progress }}%</span>
      </div>
    </section>

    <form class="add-form" @submit.prevent="addTodo">
      <span class="add-icon" aria-hidden="true">+</span>
      <input
        v-model="newTask"
        type="text"
        aria-label="New todo"
        placeholder="What needs to get done?"
        maxlength="240"
      />
      <button class="add-button" type="submit" :disabled="!newTask.trim() || saving">
        {{ saving ? "Adding…" : "Add todo" }}
      </button>
    </form>

    <p v-if="errorMessage" class="error-message" role="alert">{{ errorMessage }}</p>

    <section class="todo-section">
      <div class="list-heading">
        <div>
          <h2>Your todos</h2>
          <p>{{ filteredTasks.length }} shown on this page · {{ totalTaskCount }} total</p>
        </div>
        <label class="search-box">
          <span class="search-icon" aria-hidden="true">⌕</span>
          <input v-model="searchQuery" type="search" placeholder="Search todos" aria-label="Search todos" />
        </label>
      </div>

      <div class="toolbar">
        <div class="filter-group" aria-label="Filter todos">
          <button
            v-for="option in (['All', 'Todo', 'Done'] as TaskFilter[])"
            :key="option"
            type="button"
            :class="{ active: filter === option }"
            :aria-pressed="filter === option"
            @click="setFilter(option)"
          >
            {{ option === "Todo" ? "To do" : option }}
          </button>
        </div>
        <span class="page-count" v-if="filteredTasks.length">
          {{ (currentPage - 1) * pageSize + 1 }}–{{ Math.min((currentPage - 1) * pageSize + authStore.tasks.length, totalTaskCount) }} of {{ totalTaskCount }}
        </span>
      </div>

      <div v-if="loading" class="empty-state" aria-live="polite">
        <span class="loader" aria-hidden="true"></span>
        <p>Loading your todos…</p>
      </div>
      <div v-else-if="!filteredTasks.length" class="empty-state">
        <span class="empty-icon" aria-hidden="true">✓</span>
        <h3>{{ totalTaskCount ? "No todos match this page view" : "A fresh start" }}</h3>
        <p>{{ totalTaskCount ? "Try another filter or search term." : "Add a todo above and it’ll show up here." }}</p>
      </div>

      <TransitionGroup v-else name="todo-list" tag="div" class="todo-list">
        <article v-for="task in paginatedTasks" :key="task.id" class="todo-item" :class="{ completed: task.completed }">
          <template v-if="editingId === task.id">
            <form class="edit-form" @submit.prevent="saveTodo(task.id)">
              <input
                v-model="editingTitle"
                :aria-label="`Edit ${task.title}`"
                maxlength="240"
                autofocus
                @keydown.esc="cancelEditing"
              />
              <button type="submit" class="icon-button save-button" aria-label="Save todo" :disabled="!editingTitle.trim() || saving">Save</button>
              <button type="button" class="icon-button" aria-label="Cancel editing" @click="cancelEditing">Cancel</button>
            </form>
          </template>
          <template v-else>
            <label class="todo-check">
              <input type="checkbox" :checked="task.completed" :disabled="saving" @change="toggleTodo(task)" />
              <span class="checkmark" aria-hidden="true"></span>
            </label>
            <span class="todo-title">{{ task.title }}</span>
            <span class="status-tag" :class="task.completed ? 'status-done' : 'status-todo'">{{ task.completed ? "Done" : "In progress" }}</span>
            <div class="item-actions">
              <button type="button" class="icon-button" :disabled="saving" :aria-label="`Edit ${task.title}`" @click="startEditing(task)">Edit</button>
              <button type="button" class="icon-button delete-button" :disabled="saving" :aria-label="`Delete ${task.title}`" @click="deleteTodo(task.id)">Delete</button>
            </div>
          </template>
        </article>
      </TransitionGroup>

      <nav v-if="!loading && (nextPage || previousPage)" class="pagination" aria-label="Todo pages">
        <button type="button" :disabled="!previousPage || loading" @click="goToPage(previousPage, currentPage - 1)">← Previous</button>
        <span>Page <strong>{{ currentPage }}</strong> of {{ totalPages }}</span>
        <button type="button" :disabled="!nextPage || loading" @click="goToPage(nextPage, currentPage + 1)">Next →</button>
      </nav>
    </section>
  </main>
</template>

<style scoped>
.todo-page {
  --ink: #202b3c;
  --muted: #8290a3;
  --line: #e9edf3;
  --accent: #6d64d8;
  max-width: 860px;
  margin: 0 auto;
  padding: 52px 24px 72px;
  color: var(--ink);
}

.page-header, .list-heading, .toolbar, .pagination, .todo-item, .edit-form {
  display: flex;
  align-items: center;
}

.page-header, .list-heading, .toolbar, .pagination {
  justify-content: space-between;
}

.eyebrow {
  margin: 0 0 11px;
  color: var(--accent);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1.8px;
}

h1, h2, h3, p { margin-top: 0; }
h1 { margin-bottom: 8px; font-size: clamp(30px, 5vw, 42px); letter-spacing: -1.5px; }
.subtitle { margin-bottom: 0; color: var(--muted); font-size: 15px; }
.date-badge { padding: 10px 14px; border: 1px solid var(--line); border-radius: 12px; color: #647187; font-size: 13px; font-weight: 650; }

.summary-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 32px 0 20px;
  padding: 24px 28px;
  border: 1px solid #eeedff;
  border-radius: 18px;
  background: linear-gradient(110deg, #f8f7ff, #f4f8ff);
}
.summary-label { display: block; margin-bottom: 8px; color: #68758a; font-size: 13px; }
.summary-copy strong { font-size: 27px; letter-spacing: -0.8px; }
.summary-copy strong span { color: #68758a; font-size: 15px; font-weight: 500; letter-spacing: 0; }
.summary-copy p { margin: 6px 0 0; color: var(--muted); font-size: 13px; }
.progress-ring {
  position: relative;
  display: grid;
  width: 72px;
  height: 72px;
  place-items: center;
  border-radius: 50%;
  background: conic-gradient(var(--accent) var(--progress), #e5e3fb 0);
}
.progress-ring::before { position: absolute; width: 58px; height: 58px; border-radius: 50%; background: #f7f7ff; content: ""; }
.progress-ring span { z-index: 1; color: var(--accent); font-size: 15px; font-weight: 750; }

.add-form { display: flex; align-items: center; gap: 12px; padding: 10px; border: 1px solid #e4e8f0; border-radius: 14px; background: white; box-shadow: 0 5px 18px #29385108; }
.add-icon { display: grid; width: 38px; height: 38px; flex: 0 0 auto; place-items: center; border-radius: 10px; background: #f0efff; color: var(--accent); font-size: 25px; }
.add-form input, .search-box input, .edit-form input { width: 100%; min-width: 0; border: 0; outline: 0; color: var(--ink); background: transparent; font: inherit; }
.add-form input::placeholder, .search-box input::placeholder { color: #a0a9b8; }
button { font: inherit; cursor: pointer; }
.add-button { padding: 11px 17px; border: 0; border-radius: 9px; background: var(--accent); color: white; font-size: 13px; font-weight: 700; white-space: nowrap; }
.add-button:hover:not(:disabled) { background: #5850c1; }
button:disabled { cursor: not-allowed; opacity: .48; }
.error-message { margin: 12px 0 0; color: #b83c4a; font-size: 13px; }

.todo-section { margin-top: 36px; }
.list-heading { align-items: flex-end; margin-bottom: 22px; }
h2 { margin-bottom: 4px; font-size: 21px; letter-spacing: -.5px; }
.list-heading p { margin: 0; color: var(--muted); font-size: 13px; }
.search-box { display: flex; align-items: center; gap: 8px; width: min(240px, 45%); padding: 9px 12px; border: 1px solid var(--line); border-radius: 9px; color: #8d98a9; }
.search-icon { font-size: 20px; line-height: 1; transform: rotate(-20deg); }
.search-box input { font-size: 13px; }
.toolbar { min-height: 39px; margin-bottom: 10px; }
.filter-group { display: flex; gap: 5px; }
.filter-group button { padding: 8px 13px; border: 0; border-radius: 8px; background: transparent; color: #8490a2; font-size: 13px; font-weight: 650; }
.filter-group button.active { background: #f0efff; color: var(--accent); }
.page-count { color: var(--muted); font-size: 12px; }
.todo-list { border-top: 1px solid var(--line); }
.todo-item { min-height: 70px; gap: 14px; border-bottom: 1px solid var(--line); }
.todo-check { position: relative; display: grid; width: 21px; height: 21px; flex: 0 0 auto; place-items: center; cursor: pointer; }
.todo-check input { position: absolute; width: 21px; height: 21px; margin: 0; opacity: 0; cursor: pointer; }
.checkmark { width: 20px; height: 20px; border: 1.5px solid #cbd2df; border-radius: 7px; background: white; }
.todo-check input:checked + .checkmark { border-color: var(--accent); background: var(--accent); }
.todo-check input:checked + .checkmark::after { display: block; width: 5px; height: 9px; margin: 3px 0 0 6px; border: solid white; border-width: 0 2px 2px 0; content: ""; transform: rotate(45deg); }
.todo-title { flex: 1; overflow-wrap: anywhere; font-size: 14px; }
.completed .todo-title { color: #9ba5b3; text-decoration: line-through; }
.status-tag { padding: 5px 9px; border-radius: 20px; font-size: 11px; font-weight: 650; white-space: nowrap; }
.status-todo { background: #fff5e7; color: #b77920; }
.status-done { background: #eaf7f0; color: #36825d; }
.item-actions { display: flex; gap: 3px; }
.icon-button { padding: 7px 9px; border: 0; border-radius: 7px; background: transparent; color: #818da0; font-size: 12px; }
.icon-button:hover:not(:disabled) { background: #f1f3f7; color: var(--ink); }
.delete-button:hover:not(:disabled) { background: #fff0f1; color: #bd4d59; }
.edit-form {
  display: grid;
  flex: 1 1 auto;
  grid-template-columns: minmax(0, 1fr) auto auto;
  min-width: 0;
  gap: 8px;
}
.edit-form input { box-sizing: border-box; width: 100%; min-width: 0; padding: 9px 11px; border: 1px solid #dcd9ff; border-radius: 8px; }
.save-button { background: #f0efff; color: var(--accent); font-weight: 700; }
.empty-state { display: flex; min-height: 220px; flex-direction: column; align-items: center; justify-content: center; border-top: 1px solid var(--line); text-align: center; }
.empty-icon { display: grid; width: 42px; height: 42px; margin-bottom: 13px; place-items: center; border-radius: 14px; background: #f0efff; color: var(--accent); font-size: 22px; }
.empty-state h3 { margin-bottom: 5px; font-size: 15px; }
.empty-state p { margin-bottom: 0; color: var(--muted); font-size: 13px; }
.loader { width: 25px; height: 25px; margin-bottom: 12px; border: 3px solid #e6e4fb; border-top-color: var(--accent); border-radius: 50%; animation: spin .8s linear infinite; }
.pagination { padding-top: 19px; color: #7d899a; font-size: 12px; }
.pagination button { padding: 8px 11px; border: 1px solid var(--line); border-radius: 8px; background: white; color: #536176; font-size: 12px; }
.pagination strong { color: var(--ink); }
.todo-list-enter-active, .todo-list-leave-active { transition: opacity .18s ease, transform .18s ease; }
.todo-list-enter-from, .todo-list-leave-to { opacity: 0; transform: translateY(6px); }
@keyframes spin { to { transform: rotate(360deg); } }

@media (max-width: 600px) {
  .todo-page { padding: 32px 16px 50px; }
  .date-badge { padding: 8px 10px; font-size: 11px; }
  .summary-card { padding: 19px; }
  .progress-ring { width: 62px; height: 62px; }
  .progress-ring::before { width: 50px; height: 50px; }
  .add-form { gap: 8px; }
  .add-button { padding: 10px 12px; }
  .list-heading { align-items: flex-start; gap: 14px; flex-direction: column; }
  .search-box { width: 100%; }
  .todo-item { gap: 10px; }
  .status-tag { display: none; }
  .item-actions { gap: 0; }
  .icon-button { padding: 7px 6px; }
}
</style>
