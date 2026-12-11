
<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from "vue";

import type { Task, TaskFilter } from "../types";
import { useAuthStore } from "../store/auth";
import { ensureFreshAccessToken } from "../api/axios";

interface DashboardMessage {
  event?: string;
  data?: unknown;
  message?: string;
}

const authStore = useAuthStore();

const filterOptions: TaskFilter[] = ["All", "Todo", "Done"];
const filter = ref<TaskFilter>("All");
const searchQuery = ref("");
const newTask = ref("");
const editingId = ref<Task["id"] | null>(null);
const editingTitle = ref("");
const editingInput = ref<HTMLInputElement | null>(null);
const draggedTaskId = ref<Task["id"] | null>(null);
const archivedTasks = ref<Task[]>([]);
const archiveModalOpen = ref(false);
const pendingDeleteTask = ref<Task | null>(null);
const pendingDeleteFromArchive = ref(false);
const currentPage = ref(1);
const pageSize = 3;
const totalTaskCount = ref(0);

const loading = ref(authStore.tasks.length === 0);
const pageLoading = ref(false);
const saving = ref(false);

const errorMessage = ref("");
const taskNotice = ref("");

const channelStatus = ref<
  "connecting" | "connected" | "reconnecting" | "offline"
>("connecting");

const channelError = ref("");

let socket: WebSocket | null = null;
let reconnectTimer: number | undefined;
let taskNoticeTimeout: number | undefined;
let unmounted = false;
let sessionExpired = false;
let reconnectAttempts = 0;
let connectionAttemptInProgress = false;

function taskOrderStorageKey(): string {
  return `task-order:${authStore.user?.id ?? "default"}`;
}

function taskArchiveStorageKey(): string {
  return `task-archive:${authStore.user?.id ?? "default"}`;
}

function isArchivedTask(value: unknown): value is Task {
  if (typeof value !== "object" || value === null) return false;
  const task = value as Record<string, unknown>;
  return (
    (typeof task.id === "string" || typeof task.id === "number") &&
    typeof task.title === "string" &&
    task.completed === true &&
    typeof task.created_at === "string" &&
    typeof task.updated_at === "string"
  );
}

function readArchivedTasks(): Task[] {
  const storedTasks = localStorage.getItem(taskArchiveStorageKey());
  if (!storedTasks) return [];

  try {
    const parsed: unknown = JSON.parse(storedTasks);
    if (Array.isArray(parsed) && parsed.every(isArchivedTask)) return parsed;
    localStorage.removeItem(taskArchiveStorageKey());
    return [];
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    localStorage.removeItem(taskArchiveStorageKey());
    return [];
  }
}

function readTaskOrder(): string[] {
  const storedOrder = localStorage.getItem(taskOrderStorageKey());
  if (!storedOrder) return [];

  try {
    const parsed: unknown = JSON.parse(storedOrder);
    if (Array.isArray(parsed)) {
      const ids = parsed.filter(
        (id: unknown): id is string => typeof id === "string",
      );
      if (ids.length === parsed.length) return ids;
    }
    localStorage.removeItem(taskOrderStorageKey());
    return [];
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    localStorage.removeItem(taskOrderStorageKey());
    return [];
  }
}

function orderTasks(tasks: Task[], preferredTaskId?: Task["id"]): Task[] {
  const savedOrder = new Map(readTaskOrder().map((id, index) => [id, index]));

  return tasks
    .map((task, index) => ({ task, index }))
    .sort((first, second) => {
      const completionOrder = Number(first.task.completed) - Number(second.task.completed);
      if (completionOrder !== 0) return completionOrder;

      if (preferredTaskId !== undefined) {
        const preferredOrder =
          Number(String(first.task.id) !== String(preferredTaskId)) -
          Number(String(second.task.id) !== String(preferredTaskId));
        if (preferredOrder !== 0) return preferredOrder;
      }

      const firstOrder = savedOrder.get(String(first.task.id)) ?? savedOrder.size + first.index;
      const secondOrder = savedOrder.get(String(second.task.id)) ?? savedOrder.size + second.index;
      return firstOrder - secondOrder;
    })
    .map(({ task }) => task);
}

const filteredTasks = computed(() => {
  const query = searchQuery.value.trim().toLocaleLowerCase();

  const matchingTasks = authStore.tasks.filter((task) => {
    const matchesStatus =
      filter.value === "All" ||
      (filter.value === "Todo" && !task.completed) ||
      (filter.value === "Done" && task.completed);

    return matchesStatus &&
      task.title.toLocaleLowerCase().includes(query);
  });

  return [
    ...matchingTasks.filter((task) => !task.completed),
    ...matchingTasks.filter((task) => task.completed),
  ];
});

const totalPages = computed(() =>
  Math.max(1, Math.ceil(filteredTasks.value.length / pageSize)),
);

const paginatedTasks = computed(() =>
  filteredTasks.value.slice(
    (currentPage.value - 1) * pageSize,
    currentPage.value * pageSize,
  ),
);

const completedCount = computed(
  () => paginatedTasks.value.filter((task) => task.completed).length,
);

const progress = computed(() =>
  paginatedTasks.value.length
    ? Math.round(
        (completedCount.value / paginatedTasks.value.length) * 10000,
      ) / 100
    : 0,
);

const overviewStats = computed(() => ({
  total: paginatedTasks.value.length,
  completed_count: completedCount.value,
  incomplete_count: paginatedTasks.value.length - completedCount.value,
  completion_percentage: progress.value,
}));

const taskCountBars = computed(() => [
  {
    label: "Tasks on this page",
    value: overviewStats.value.total,
    color: "bg-blue-600 dark:bg-blue-400",
  },
  {
    label: "Completed on this page",
    value: overviewStats.value.completed_count,
    color: "bg-emerald-600 dark:bg-emerald-400",
  },
  {
    label: "Uncompleted on this page",
    value: overviewStats.value.incomplete_count,
    color: "bg-amber-500 dark:bg-amber-400",
  },
]);

const maxTaskCount = computed(() =>
  Math.max(1, ...taskCountBars.value.map((bar) => bar.value)),
);

const channelStatusLabel = computed(
  () =>
    ({
      connecting: "Connecting",
      connected: "Live",
      reconnecting: "Reconnecting",
      offline: "Offline",
    })[channelStatus.value],
);

watch([filter, searchQuery], () => {
  currentPage.value = 1;
});

/*
 * Register authentication listeners BEFORE loading todos.
 * This ensures that a token refresh during the initial API
 * request is not missed.
 */
onMounted(async () => {
  console.log("TASKLIST: Component mounted.");

  sessionExpired = false;
  unmounted = false;

  window.addEventListener(
    "daymark:token-refreshed",
    handleTokenRefreshed,
  );

  window.addEventListener(
    "daymark:auth-expired",
    handleAuthExpired,
  );

  await loadTodoPage(1);

  if (unmounted || sessionExpired) return;

  console.log("TASKLIST: Initial todo loading finished.");
  console.log("TASKLIST: Starting WebSocket connection.");

  void connectChannel();
});

onBeforeUnmount(() => {
  console.warn("TASKLIST: Component is being unmounted!");

  unmounted = true;

  window.removeEventListener(
    "daymark:token-refreshed",
    handleTokenRefreshed,
  );

  window.removeEventListener(
    "daymark:auth-expired",
    handleAuthExpired,
  );

  if (reconnectTimer !== undefined) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = undefined;
  }

  if (taskNoticeTimeout !== undefined) {
    window.clearTimeout(taskNoticeTimeout);
    taskNoticeTimeout = undefined;
  }

  if (socket) {
    const currentSocket = socket;
    socket = null;

    currentSocket.close(1000, "Task page closed");
  }
});

async function loadTodoPage(
  page: number,
  showLoading = true,
  preferredTaskId?: Task["id"],
): Promise<boolean> {
  const showInitialLoading = showLoading && loading.value;

  if (!showInitialLoading && showLoading) {
    pageLoading.value = true;
  }

  errorMessage.value = "";

  try {
    const firstPage = await authStore.fetchTodos(1, false);

    const allTasks = [...firstPage.results];
    let next = firstPage.next;

    const visited = new Set<string>();

    while (next) {
      const nextUrl = new URL(next, window.location.origin).href;

      if (visited.has(nextUrl)) {
        throw new Error("The todos endpoint returned a repeated page link.");
      }

      visited.add(nextUrl);

      const response = await authStore.fetchTodos(nextUrl, false);

      allTasks.push(...response.results);
      next = response.next;
    }

    archivedTasks.value = readArchivedTasks();
    const archivedIds = new Set(
      archivedTasks.value.map((task) => String(task.id)),
    );
    const visibleTasks = allTasks.filter(
      (task) => !archivedIds.has(String(task.id)),
    );
    authStore.tasks = orderTasks(visibleTasks, preferredTaskId);

    if (preferredTaskId !== undefined) {
      try {
        localStorage.setItem(
          taskOrderStorageKey(),
          JSON.stringify(authStore.tasks.map((task) => String(task.id))),
        );
      } catch (error) {
        errorMessage.value = error instanceof Error
          ? `Task added, but its order could not be saved: ${error.message}`
          : "Task added, but its order could not be saved.";
      }
    }

    const pageCount = Math.max(
      1,
      Math.ceil(filteredTasks.value.length / pageSize),
    );

    totalTaskCount.value = visibleTasks.length;
    currentPage.value = Math.min(page, pageCount);

    return true;
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? `Could not load your todos: ${error.message}`
        : "Could not load your todos. Please try again.";

    return false;
  } finally {
    if (showInitialLoading) {
      loading.value = false;
    }

    if (showLoading) {
      pageLoading.value = false;
    }
  }
}

function goToPage(page: number) {
  if (
    loading.value ||
    pageLoading.value ||
    page < 1 ||
    page > totalPages.value
  ) {
    return;
  }

  currentPage.value = page;
}

function startTaskDrag(event: DragEvent, task: Task) {
  if (filter.value !== "All" || searchQuery.value.trim()) {
    event.preventDefault();
    return;
  }
  draggedTaskId.value = task.id;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(task.id));
  }
}

function dropTask(event: DragEvent, targetTask: Task) {
  const sourceId = draggedTaskId.value;
  draggedTaskId.value = null;
  if (sourceId === null || sourceId === targetTask.id) return;

  const sourceIndex = authStore.tasks.findIndex((task) => task.id === sourceId);
  if (sourceIndex < 0) return;
  const sourceTask = authStore.tasks[sourceIndex];
  if (!sourceTask) return;
  if (sourceTask.completed !== targetTask.completed) {
    showTaskNotice("Reorder tasks within the same status group.");
    return;
  }

  const reorderedTasks = [...authStore.tasks];
  reorderedTasks.splice(sourceIndex, 1);
  const targetIndex = reorderedTasks.findIndex((task) => task.id === targetTask.id);
  if (targetIndex < 0) return;
  const targetElement = event.currentTarget;
  const insertAfter = targetElement instanceof HTMLElement &&
    event.clientY >= targetElement.getBoundingClientRect().top + targetElement.getBoundingClientRect().height / 2;
  reorderedTasks.splice(targetIndex + Number(insertAfter), 0, sourceTask);

  try {
    localStorage.setItem(
      taskOrderStorageKey(),
      JSON.stringify(reorderedTasks.map((task) => String(task.id))),
    );
    authStore.tasks = reorderedTasks;
    showTaskNotice("Task order saved");
  } catch (error) {
    errorMessage.value = error instanceof Error
      ? `Could not save the task order: ${error.message}`
      : "Could not save the task order.";
  }
}

function archiveTask(task: Task) {
  if (!task.completed) return;

  const nextArchivedTasks = [
    task,
    ...archivedTasks.value.filter(
      (archivedTask) => String(archivedTask.id) !== String(task.id),
    ),
  ];

  try {
    localStorage.setItem(
      taskArchiveStorageKey(),
      JSON.stringify(nextArchivedTasks),
    );
    archivedTasks.value = nextArchivedTasks;
    authStore.tasks = authStore.tasks.filter(
      (currentTask) => String(currentTask.id) !== String(task.id),
    );
    totalTaskCount.value = authStore.tasks.length;
    currentPage.value = Math.min(currentPage.value, totalPages.value);
    showTaskNotice("Task archived on this device");
  } catch (error) {
    errorMessage.value = error instanceof Error
      ? `Could not archive this task: ${error.message}`
      : "Could not archive this task.";
  }
}

function restoreArchivedTask(taskId: Task["id"]) {
  const archivedTask = archivedTasks.value.find(
    (task) => String(task.id) === String(taskId),
  );
  if (!archivedTask) return;

  const nextArchivedTasks = archivedTasks.value.filter(
    (task) => String(task.id) !== String(taskId),
  );

  try {
    const restoredTasks = orderTasks(
      [...authStore.tasks, { ...archivedTask, completed: true }],
      archivedTask.id,
    );
    localStorage.setItem(
      taskArchiveStorageKey(),
      JSON.stringify(nextArchivedTasks),
    );
    archivedTasks.value = nextArchivedTasks;
    authStore.tasks = restoredTasks;
    totalTaskCount.value = authStore.tasks.length;
    filter.value = "All";
    searchQuery.value = "";
    const restoredIndex = filteredTasks.value.findIndex(
      (task) => String(task.id) === String(archivedTask.id),
    );
    currentPage.value = restoredIndex >= 0
      ? Math.floor(restoredIndex / pageSize) + 1
      : Math.min(currentPage.value, totalPages.value);
    archiveModalOpen.value = false;
    showTaskNotice("Task restored");
  } catch (error) {
    errorMessage.value = error instanceof Error
      ? `Could not restore this task: ${error.message}`
      : "Could not restore this task.";
  }
}

async function deleteArchivedTask(task: Task) {
  if (saving.value) return;

  saving.value = true;
  errorMessage.value = "";
  const previousArchivedTasks = archivedTasks.value;
  const nextArchivedTasks = previousArchivedTasks.filter(
    (archivedTask) => String(archivedTask.id) !== String(task.id),
  );

  try {
    localStorage.setItem(
      taskArchiveStorageKey(),
      JSON.stringify(nextArchivedTasks),
    );
    archivedTasks.value = nextArchivedTasks;
  } catch (storageError) {
    errorMessage.value = storageError instanceof Error
      ? `Could not remove this task from the archive: ${storageError.message}`
      : "Could not remove this task from the archive.";
    saving.value = false;
    return;
  }

  try {
    await authStore.deleteTodo(task.id);
    showTaskNotice("Archived task deleted");
  } catch (deleteError) {
    try {
      localStorage.setItem(
        taskArchiveStorageKey(),
        JSON.stringify(previousArchivedTasks),
      );
      archivedTasks.value = previousArchivedTasks;
      errorMessage.value = deleteError instanceof Error
        ? `Could not delete this task: ${deleteError.message}`
        : "Could not delete this task.";
    } catch (restoreError) {
      errorMessage.value = restoreError instanceof Error
        ? `The task could not be deleted, and its archive entry could not be restored: ${restoreError.message}`
        : "The task could not be deleted, and its archive entry could not be restored.";
    }
  } finally {
    saving.value = false;
  }
}

function showTaskNotice(message: string) {
  taskNotice.value = message;

  if (taskNoticeTimeout !== undefined) {
    window.clearTimeout(taskNoticeTimeout);
  }

  taskNoticeTimeout = window.setTimeout(() => {
    taskNotice.value = "";
    taskNoticeTimeout = undefined;
  }, 3000);
}

function dismissTaskNotice() {
  taskNotice.value = "";

  if (taskNoticeTimeout !== undefined) {
    window.clearTimeout(taskNoticeTimeout);
    taskNoticeTimeout = undefined;
  }
}

function getWebSocketUrl(): string {
  const configuredUrl = import.meta.env.VITE_WS_URL;

  if (configuredUrl) {
    return configuredUrl;
  }

  const apiUrl = import.meta.env.VITE_ENV_API;

  if (!apiUrl) {
    throw new Error(
      "Set VITE_WS_URL or VITE_ENV_API to connect to the Channels dashboard.",
    );
  }

  const baseUrl = new URL(apiUrl, window.location.origin);

  const protocol =
    baseUrl.protocol === "https:" ? "wss:" : "ws:";

  return `${protocol}//${baseUrl.host}/ws/todo/`;
}

function requestDashboardRefresh() {
  if (socket?.readyState !== WebSocket.OPEN) {
    console.warn(
      "WebSocket: Cannot request dashboard refresh. Socket is not open.",
    );
    return;
  }

  try {
    socket.send(
      JSON.stringify({
        action: "refresh_dashboard",
      }),
    );

    console.log("WebSocket: Dashboard refresh requested.");
  } catch (error) {
    console.error("WebSocket: Failed to send refresh request:", error);
  }
}

async function refreshOwnTasks() {
  console.log("WebSocket: Refreshing the user's todos.");

  const loaded = await loadTodoPage(currentPage.value, false);

  if (!loaded) {
    channelError.value =
      "Could not refresh your tasks after a live update.";
  } else {
    channelError.value = "";
    console.log("WebSocket: Todos refreshed successfully.");
  }
}

function scheduleReconnect() {
  if (
    unmounted ||
    sessionExpired ||
    reconnectTimer !== undefined
  ) {
    return;
  }

  reconnectAttempts += 1;

  const delay = Math.min(
    5000 * Math.pow(2, reconnectAttempts - 1),
    30000,
  );

  console.log(
    `WebSocket: Reconnecting in ${delay / 1000} seconds.`,
  );

  channelStatus.value = "reconnecting";

  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = undefined;
    void connectChannel();
  }, delay);
}

/*
 * Obtain a valid access token before opening the socket.
 * Axios interceptors do not handle WebSocket connections,
 * so this function must explicitly refresh the token.
 */
async function connectChannel() {
  if (
    unmounted ||
    sessionExpired ||
    connectionAttemptInProgress
  ) {
    return;
  }

  if (
    socket &&
    (
      socket.readyState === WebSocket.CONNECTING ||
      socket.readyState === WebSocket.OPEN ||
      socket.readyState === WebSocket.CLOSING
    )
  ) {
    console.log("WebSocket: An existing connection is active.");
    return;
  }

  connectionAttemptInProgress = true;
  channelStatus.value = "connecting";
  channelError.value = "";

  try {
    console.log("WebSocket: Checking access token.");

    const token = await ensureFreshAccessToken();

    if (unmounted || sessionExpired) {
      return;
    }

    if (!token) {
      throw new Error("No valid access token is available.");
    }

    // Another connection might have been opened while awaiting refresh.
    if (
      socket &&
      (
        socket.readyState === WebSocket.CONNECTING ||
        socket.readyState === WebSocket.OPEN ||
        socket.readyState === WebSocket.CLOSING
      )
    ) {
      return;
    }

    const wsUrl = getWebSocketUrl();

    console.log("WebSocket: Connecting to:", wsUrl);

    const currentSocket = new WebSocket(
      wsUrl,
      ["access_token", token],
    );

    socket = currentSocket;

    console.log("WebSocket: Connection attempt started.");

    currentSocket.onopen = () => {
      if (socket !== currentSocket || unmounted) {
        return;
      }

      console.log("WebSocket: Connection opened successfully.");

      reconnectAttempts = 0;
      channelStatus.value = "connected";
      channelError.value = "";

      requestDashboardRefresh();
    };

    currentSocket.onmessage = (event: MessageEvent) => {
      console.log("WebSocket: Message received:", event.data);

      try {
        const message = JSON.parse(event.data) as DashboardMessage;

        if (message.event === "dashboard.update") {
          console.log("WebSocket: Dashboard update received.");
          void refreshOwnTasks();
        }

        if (message.event === "dashboard.error") {
          console.error("WebSocket dashboard error:", message);

          channelError.value =
            message.message ||
            "The dashboard could not be updated.";
        }
      } catch (error) {
        console.error("WebSocket message parsing error:", error);
      }
    };

    currentSocket.onerror = (event) => {
      console.error("WebSocket error:", event);

      channelError.value =
        "The live dashboard connection encountered an error.";
    };

    currentSocket.onclose = (event: CloseEvent) => {
      console.warn("WebSocket closed:", {
        code: event.code,
        reason: event.reason,
        wasClean: event.wasClean,
      });

      if (socket === currentSocket) {
        socket = null;
      }

      if (unmounted || sessionExpired) {
        return;
      }

      channelStatus.value = "offline";

      if (event.code === 4001) {
        channelError.value =
          "Channels rejected this connection. Please check your login session.";

        console.error(
          "WebSocket: Authentication rejected by the backend.",
        );

        return;
      }

      if (event.code === 4000) {
        console.log(
          "WebSocket: Old connection closed after token refresh.",
        );

        // Reconnect immediately with the newly stored token.
        void connectChannel();
        return;
      }

      scheduleReconnect();
    };
  } catch (error) {
    if (unmounted || sessionExpired) {
      return;
    }

    console.error(
      "WebSocket: Could not establish connection:",
      error,
    );

    channelStatus.value = "offline";

    channelError.value =
      error instanceof Error
        ? error.message
        : "Could not connect to the live dashboard.";

    // If there is no access token, don't retry indefinitely.
    if (!localStorage.getItem("access_token")) {
      return;
    }

    scheduleReconnect();
  } finally {
    connectionAttemptInProgress = false;
  }
}

function handleTokenRefreshed() {
  if (unmounted || sessionExpired) {
    return;
  }

  console.log(
    "WebSocket: Access token refreshed. Preparing reconnection.",
  );

  if (reconnectTimer !== undefined) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = undefined;
  }

  if (
    socket &&
    (
      socket.readyState === WebSocket.OPEN ||
      socket.readyState === WebSocket.CONNECTING
    )
  ) {
    const oldSocket = socket;

    oldSocket.close(4000, "Access token refreshed");
    return;
  }

  /*
   * If connectChannel is already awaiting ensureFreshAccessToken(),
   * let that attempt finish. It will receive the fresh token.
   */
  if (connectionAttemptInProgress) {
    return;
  }

  void connectChannel();
}

function handleAuthExpired() {
  console.warn("WebSocket: Authentication session expired.");

  sessionExpired = true;

  if (reconnectTimer !== undefined) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = undefined;
  }

  channelStatus.value = "offline";
  channelError.value =
    "Your session has expired. Please log in again.";

  if (socket) {
    const oldSocket = socket;
    socket = null;

    oldSocket.close(4001, "Authentication expired");
  }
}

async function addTodo() {
  const title = newTask.value.trim();

  if (!title || saving.value) {
    return;
  }

  errorMessage.value = "";
  saving.value = true;

  try {
    const createdTask = await authStore.createTodo(title);

    newTask.value = "";
    currentPage.value = 1;
    filter.value = "All";
    searchQuery.value = "";

    await loadTodoPage(1, true, createdTask.id);

    showTaskNotice("Task created");
  } catch {
    errorMessage.value =
      "Could not add this todo. Please try again.";
  } finally {
    saving.value = false;
  }
}

async function toggleTodo(task: Task) {
  if (saving.value) {
    return;
  }

  errorMessage.value = "";
  saving.value = true;

  try {
    await authStore.toggleTodo(task.id);

    await loadTodoPage(currentPage.value);

    showTaskNotice(
      task.completed
        ? "Task marked complete"
        : "Task marked active",
    );
  } catch {
    errorMessage.value =
      "Could not update the todo status. Please try again.";
  } finally {
    saving.value = false;
  }
}

async function startEditing(task: Task) {
  editingId.value = task.id;
  editingTitle.value = task.title;

  await nextTick();

  editingInput.value?.focus();
  editingInput.value?.select();
}

function setEditingInput(element: unknown) {
  editingInput.value = element instanceof HTMLInputElement ? element : null;
}

function cancelEditing() {
  editingId.value = null;
  editingTitle.value = "";
}

async function saveTodo(id: Task["id"]) {
  const title = editingTitle.value.trim();

  if (!title || saving.value) {
    return;
  }

  errorMessage.value = "";
  saving.value = true;

  try {
    await authStore.updateTodo(id, title);

    await loadTodoPage(currentPage.value);

    showTaskNotice("Task updated");

    cancelEditing();
  } catch {
    errorMessage.value =
      "Could not save your changes. Please try again.";
  } finally {
    saving.value = false;
  }
}

async function deleteTodo(id: Task["id"]) {
  if (saving.value) {
    return;
  }

  errorMessage.value = "";
  saving.value = true;

  try {
    await authStore.deleteTodo(id);

    const remainingPages = Math.max(
      1,
      Math.ceil((totalTaskCount.value - 1) / pageSize),
    );

    await loadTodoPage(
      Math.min(currentPage.value, remainingPages),
    );

    showTaskNotice("Task deleted");
  } catch {
    errorMessage.value =
      "Could not delete this todo. Please try again.";
  } finally {
    saving.value = false;
  }
}

function requestTaskDeletion(task: Task, fromArchive = false) {
  if (saving.value) return;

  pendingDeleteTask.value = task;
  pendingDeleteFromArchive.value = fromArchive;
}

function cancelTaskDeletion() {
  pendingDeleteTask.value = null;
  pendingDeleteFromArchive.value = false;
}

async function confirmTaskDeletion() {
  const task = pendingDeleteTask.value;
  if (!task || saving.value) return;

  const fromArchive = pendingDeleteFromArchive.value;
  cancelTaskDeletion();

  if (fromArchive) {
    await deleteArchivedTask(task);
  } else {
    await deleteTodo(task.id);
  }
}
</script>

<template>
  <section class="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-y-2 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="translate-y-0 opacity-100"
      leave-to-class="translate-y-1 opacity-0"
    >
      <div
        v-if="taskNotice"
        class="fixed right-4 top-4 z-60 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-xl shadow-slate-950/15 dark:border-emerald-900 dark:bg-slate-900 dark:text-slate-100"
        role="status"
        aria-live="polite"
      >
        <span
          class="grid size-7 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300"
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" fill="none" class="size-4" stroke="currentColor" stroke-width="2.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="m5 12 4 4L19 6" />
          </svg>
        </span>

        <span>{{ taskNotice }}</span>

        <button
          type="button"
          aria-label="Dismiss notification"
          title="Dismiss"
          class="grid size-7 shrink-0 place-items-center rounded-full text-slate-500 transition hover:text-slate-900 dark:text-slate-100 dark:hover:text-white"
          @click="dismissTaskNotice"
        >
          <svg viewBox="0 0 24 24" fill="none" class="size-4" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
    </Transition>

    <header class="mb-9 flex flex-wrap items-end justify-between gap-5">
      <div>
        <p class="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-300">
          Your workspace
        </p>

        <h1 class="text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
          Make room for what matters.
        </h1>

        <p class="mt-3 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-200 sm:text-base">
          Capture the next step, keep your focus, and make steady progress.
        </p>
      </div>
    </header>

    <section class="mb-5" aria-label="Task insights">
      <div class="mb-3 flex items-center justify-between gap-3">
        <h2 class="text-sm font-bold text-slate-800 dark:text-white">
          Your task insights
        </h2>
      </div>

      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <p class="text-xs font-semibold text-slate-600 dark:text-slate-100">
            Tasks on this page
          </p>
          <p class="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {{ overviewStats.total }}
          </p>
        </article>

        <article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <p class="text-xs font-semibold text-slate-600 dark:text-slate-100">
            Completed on this page
          </p>
          <p class="mt-2 text-2xl font-extrabold text-emerald-700 dark:text-emerald-300">
            {{ overviewStats.completed_count }}
          </p>
        </article>

        <article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <p class="text-xs font-semibold text-slate-600 dark:text-slate-100">
            Uncompleted on this page
          </p>
          <p class="mt-2 text-2xl font-extrabold text-amber-700 dark:text-amber-300">
            {{ overviewStats.incomplete_count }}
          </p>
        </article>

        <article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <p class="text-xs font-semibold text-slate-600 dark:text-slate-100">
            Page completion rate
          </p>
          <p class="mt-2 text-2xl font-extrabold text-indigo-700 dark:text-indigo-300">
            {{ overviewStats.completion_percentage }}<span class="ml-0.5 text-base">%</span>
          </p>
        </article>
      </div>

      <section
        class="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5"
        aria-labelledby="activity-chart-title"
      >
        <div class="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 id="activity-chart-title" class="text-sm font-bold text-slate-800 dark:text-white">
              Task counts
            </h3>
            <p class="mt-1 text-xs text-slate-500 dark:text-slate-100">
              Counts for the current database page
            </p>
          </div>
        </div>

        <div
          class="space-y-5"
          role="img"
          :aria-label="`Current page task counts: ${overviewStats.total} total, ${overviewStats.completed_count} completed, ${overviewStats.incomplete_count} uncompleted.`"
        >
          <div v-for="bar in taskCountBars" :key="bar.label">
            <div class="mb-2 flex items-center justify-between gap-3 text-sm">
              <span class="font-medium text-slate-700 dark:text-slate-100">
                {{ bar.label }}
              </span>
              <strong class="text-slate-900 dark:text-white">
                {{ bar.value }}
              </strong>
            </div>

            <div class="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" aria-hidden="true">
              <div
                class="h-full rounded-full transition-all duration-300"
                :class="bar.color"
                :style="{ width: `${(bar.value / maxTaskCount) * 100}%` }"
              ></div>
            </div>
          </div>
        </div>
      </section>

      <div class="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 px-4 py-3 text-xs dark:border-slate-800">
        <div class="flex items-center gap-2 text-slate-600 dark:text-slate-100">
          <span
            class="size-2 rounded-full"
            :class="channelStatus === 'connected' ? 'bg-emerald-500' : channelStatus === 'offline' ? 'bg-rose-500' : 'bg-amber-400'"
            aria-hidden="true"
          ></span>

          <span>
            Channels dashboard:
            <strong class="font-semibold text-slate-700 dark:text-white">
              {{ channelStatusLabel }}
            </strong>
          </span>
        </div>

        <p v-if="channelError" role="status" class="text-rose-700 dark:text-rose-300">
          {{ channelError }}
        </p>

        <p v-else class="text-slate-500 dark:text-slate-100">
          Counts are calculated from tasks loaded for your account.
        </p>
      </div>
    </section>

    <form class="task-create-form" @submit.prevent="addTodo">
      <label class="task-create-field">
        <svg viewBox="0 0 24 24" fill="none" class="task-create-icon" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
        </svg>

        <input
          v-model="newTask"
          type="text"
          aria-label="New todo"
          placeholder="Write a task you want to move forward…"
          maxlength="240"
          class="task-create-input"
        />
      </label>

      <button
        type="submit"
        :disabled="!newTask.trim() || saving"
        :aria-label="saving ? 'Adding task' : 'Add task'"
        :title="saving ? 'Adding task' : 'Add task'"
        class="task-create-button"
      >
        <svg v-if="!saving" viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" d="M12 5v14M5 12h14" />
        </svg>

        <svg v-else viewBox="0 0 24 24" fill="none" class="size-5 animate-spin" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" d="M12 3a9 9 0 1 0 9 9" />
        </svg>
      </button>
    </form>

    <p
      v-if="errorMessage"
      role="alert"
      class="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
    >
      {{ errorMessage }}
    </p>

    <section
      class="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
      :aria-busy="pageLoading"
    >
      <div class="flex flex-col gap-4 border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 class="text-lg font-bold text-slate-950 dark:text-white">
            Your task list
          </h2>

          <p class="mt-1 text-sm text-slate-500 dark:text-slate-200">
            {{ paginatedTasks.length }} shown on this page ·
            {{ filteredTasks.length }} matching ·
            {{ totalTaskCount }} total
          </p>
        </div>

        <label class="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950 sm:w-64">
          <svg viewBox="0 0 24 24" fill="none" class="size-4 shrink-0 text-slate-400" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <circle cx="10.8" cy="10.8" r="6.8" />
            <path stroke-linecap="round" d="m16 16 4.5 4.5" />
          </svg>

          <input
            v-model="searchQuery"
            type="search"
            aria-label="Search tasks"
            placeholder="Search tasks"
            class="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400 dark:text-white"
          />
        </label>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <div class="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label="Filter tasks">
          <button
            v-for="option in filterOptions"
            :key="option"
            type="button"
            :aria-pressed="filter === option"
            :aria-label="`Show ${option === 'Todo' ? 'to do' : option.toLowerCase()} tasks`"
            :title="option === 'Todo' ? 'To do' : option"
            :class="filter === option
              ? 'grid size-10 place-items-center rounded-lg bg-white text-blue-700 shadow-sm dark:bg-slate-700 dark:text-blue-300'
              : 'grid size-10 place-items-center rounded-lg text-blue-700 transition hover:text-blue-600 dark:text-blue-300 dark:hover:text-blue-200'"
            @click="filter = option"
          >
            <svg v-if="option === 'All'" viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path stroke-linecap="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>

            <svg v-else-if="option === 'Todo'" viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <circle cx="12" cy="12" r="8.5" />
            </svg>

            <svg v-else viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <circle cx="12" cy="12" r="8.5" />
              <path stroke-linecap="round" stroke-linejoin="round" d="m8 12 2.5 2.5L16 9" />
            </svg>
          </button>
        </div>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:text-indigo-300"
          :aria-label="`Open archived tasks, ${archivedTasks.length} archived`"
          @click="archiveModalOpen = true"
        >
          <svg viewBox="0 0 24 24" fill="none" class="size-4" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 4h16v4H4zM6 8v12h12V8m-8 4h4m-4 3h4" />
          </svg>
          Archive
          <span class="rounded-full bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-800">
            {{ archivedTasks.length }}
          </span>
        </button>

        <span v-if="paginatedTasks.length" class="text-xs font-medium text-slate-500 dark:text-slate-100">
          {{ (currentPage - 1) * pageSize + 1 }}–{{ Math.min((currentPage - 1) * pageSize + paginatedTasks.length, filteredTasks.length) }} of {{ filteredTasks.length }} matching
        </span>
      </div>

      <div
        v-if="loading || (pageLoading && !authStore.tasks.length)"
        class="grid min-h-64 place-items-center border-t border-slate-100 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-200"
        role="status"
      >
        Loading your tasks…
      </div>

      <div
        v-else-if="!filteredTasks.length"
        class="grid min-h-64 place-items-center border-t border-slate-100 px-5 text-center dark:border-slate-800"
      >
        <div>
          <span class="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-indigo-50 text-xl text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-300" aria-hidden="true">
            ✓
          </span>

          <h3 class="font-bold text-slate-900 dark:text-white">
            {{ authStore.tasks.length
              ? "No matching tasks"
              : archivedTasks.length
                ? "No active tasks"
                : "Start with one small task" }}
          </h3>

          <p class="mt-2 text-sm text-slate-500 dark:text-slate-200">
            {{ authStore.tasks.length
              ? "Try a different filter or search."
              : archivedTasks.length
                ? "Open your archive to restore a task, or add a new one above."
                : "Add your first task above and it will appear here." }}
          </p>
        </div>
      </div>

      <TransitionGroup
        v-else
        name="task"
        tag="div"
        class="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800"
      >
        <article
          v-for="task in paginatedTasks"
          :key="task.id"
          :draggable="filter === 'All' && !searchQuery.trim()"
          class="group flex min-h-20 items-center gap-4 bg-white px-5 py-4 transition hover:bg-slate-50/80 dark:bg-slate-900 dark:hover:bg-slate-800/40 sm:px-6"
          :class="draggedTaskId === task.id ? 'opacity-50' : ''"
          @dragstart="startTaskDrag($event, task)"
          @dragend="draggedTaskId = null"
          @dragover.prevent
          @drop.prevent="dropTask($event, task)"
        >
          <template v-if="editingId === task.id">
            <form
              class="flex min-w-0 flex-1 items-center gap-3"
              @submit.prevent="saveTodo(task.id)"
            >
              <input
                :ref="setEditingInput"
                v-model="editingTitle"
                :aria-label="`Edit ${task.title}`"
                :disabled="saving"
                maxlength="240"
                class="min-w-0 flex-1 rounded-xl border border-indigo-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none ring-4 ring-indigo-500/10 dark:border-indigo-600 dark:bg-slate-950 dark:text-white"
                @keydown.enter.prevent="saveTodo(task.id)"
                @keydown.esc="cancelEditing"
              />

              <span
                v-if="saving"
                class="inline-flex shrink-0 items-center gap-2 text-xs text-indigo-700 dark:text-indigo-300"
                role="status"
                aria-live="polite"
              >
                <svg viewBox="0 0 24 24" fill="none" class="size-4 animate-spin" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" d="M12 3a9 9 0 1 0 9 9" />
                </svg>
                Saving…
              </span>

              <span v-else class="hidden shrink-0 text-xs text-slate-500 dark:text-slate-100 sm:inline">
                Enter to save · Esc to cancel
              </span>

              <div class="flex shrink-0 items-center gap-2 sm:hidden">
                <button
                  type="button"
                  :disabled="saving"
                  class="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  @click="cancelEditing"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  :disabled="saving"
                  class="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600 disabled:cursor-wait disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            </form>
          </template>

          <template v-else>
            <span
              v-if="filter === 'All' && !searchQuery.trim()"
              class="shrink-0 cursor-grab text-slate-400 active:cursor-grabbing dark:text-slate-500"
              :aria-label="`Drag to reorder ${task.title}`"
              title="Drag to reorder"
              aria-hidden="true"
            >
              <svg viewBox="0 0 16 16" fill="currentColor" class="size-4">
                <circle cx="5" cy="3" r="1.25" />
                <circle cx="11" cy="3" r="1.25" />
                <circle cx="5" cy="8" r="1.25" />
                <circle cx="11" cy="8" r="1.25" />
                <circle cx="5" cy="13" r="1.25" />
                <circle cx="11" cy="13" r="1.25" />
              </svg>
            </span>
            <label class="relative grid size-5 shrink-0 place-items-center">
              <input
                type="checkbox"
                :checked="task.completed"
                :disabled="saving"
                :aria-label="`Mark ${task.title} ${task.completed ? 'not done' : 'done'}`"
                class="peer size-5 cursor-pointer appearance-none rounded-md border border-slate-300 bg-white transition checked:border-indigo-600 checked:bg-indigo-600 focus:ring-4 focus:ring-indigo-500/15 disabled:cursor-not-allowed dark:border-slate-600 dark:bg-slate-950"
                @change="toggleTodo(task)"
              />

              <svg viewBox="0 0 16 16" fill="none" class="pointer-events-none absolute size-3 text-white opacity-0 peer-checked:opacity-100" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="m3 8 3.2 3.2L13 4.5" />
              </svg>
            </label>

            <span
              :aria-label="`Edit ${task.title}`"
              tabindex="0"
              class="min-w-0 flex-1 cursor-text wrap-break-word text-sm font-medium outline-none decoration-dotted underline-offset-4 hover:text-indigo-700 hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:text-indigo-300"
              :class="task.completed ? 'text-slate-500 line-through dark:text-slate-200' : 'text-slate-800 dark:text-white'"
              @click="startEditing(task)"
              @keydown.enter.prevent="startEditing(task)"
              @keydown.space.prevent="startEditing(task)"
            >
              {{ task.title }}
            </span>

            <span
              :class="task.completed
                ? 'hidden rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300 sm:inline-flex'
                : 'hidden rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:bg-amber-400/10 dark:text-amber-300 sm:inline-flex'"
            >
              {{ task.completed ? "Complete" : "In progress" }}
            </span>

            <button
              v-if="task.completed"
              type="button"
              :disabled="saving"
              :aria-label="`Archive ${task.title}`"
              title="Archive completed task"
              class="grid size-9 shrink-0 place-items-center rounded-lg bg-transparent text-slate-500 transition hover:bg-transparent hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-300 dark:hover:text-indigo-300"
              @click="archiveTask(task)"
            >
              <svg viewBox="0 0 24 24" fill="none" class="size-4" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 4h16v4H4zM6 8v12h12V8m-8 4h4m-4 3h4" />
              </svg>
            </button>

            <button
              type="button"
              :disabled="saving"
              :aria-label="`Delete ${task.title}`"
              title="Delete task"
              class="task-delete-button"
              @click="requestTaskDeletion(task)"
            >
              <svg viewBox="0 0 24 24" fill="none" class="size-4" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3" />
              </svg>
            </button>
          </template>
        </article>
      </TransitionGroup>

      <nav
        v-if="!loading && totalPages > 1"
        class="flex items-center justify-between border-t border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6"
        aria-label="Task pages"
      >
        <button
          type="button"
          aria-label="Previous task page"
          title="Previous page"
          :disabled="currentPage <= 1 || pageLoading"
          class="grid size-10 place-items-center rounded-lg border border-slate-200 text-blue-700 transition hover:border-blue-300 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-blue-300"
          @click="goToPage(currentPage - 1)"
        >
          <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="m15 18-6-6 6-6" />
          </svg>
        </button>

        <span class="text-xs text-slate-600 dark:text-slate-100">
          Page
          <strong class="text-slate-800 dark:text-white">{{ currentPage }}</strong>
          of {{ totalPages }}

          <span v-if="pageLoading" class="ml-2" role="status">
            Loading…
          </span>
        </span>

        <button
          type="button"
          aria-label="Next task page"
          title="Next page"
          :disabled="currentPage >= totalPages || pageLoading"
          class="grid size-10 place-items-center rounded-lg border border-slate-200 text-blue-700 transition hover:border-blue-300 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-blue-300"
          @click="goToPage(currentPage + 1)"
        >
          <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </nav>
    </section>

    <div
      v-if="archiveModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
      @click.self="archiveModalOpen = false"
    >
      <section
        class="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        role="dialog"
        aria-modal="true"
        aria-labelledby="archive-modal-title"
        @keydown.esc="archiveModalOpen = false"
      >
        <header class="flex items-start justify-between gap-4 border-b border-slate-100 p-5 dark:border-slate-800 sm:p-6">
          <div>
            <p class="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-300">
              Stored on this device
            </p>
            <h2 id="archive-modal-title" class="mt-2 text-xl font-bold text-slate-950 dark:text-white">
              Archived tasks
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close archived tasks"
            class="grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            @click="archiveModalOpen = false"
          >
            ✕
          </button>
        </header>

        <div class="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          <p v-if="errorMessage" role="alert" class="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
            {{ errorMessage }}
          </p>

          <p v-if="!archivedTasks.length" class="rounded-2xl border border-dashed border-slate-300 px-5 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-300">
            No archived tasks. Archive a completed task to keep it here.
          </p>

          <ul v-else class="divide-y divide-slate-100 dark:divide-slate-800">
            <li
              v-for="task in archivedTasks"
              :key="task.id"
              class="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
            >
              <div class="min-w-0">
                <p class="wrap-break-word text-sm font-semibold text-slate-800 line-through dark:text-slate-100">
                  {{ task.title }}
                </p>
                <p class="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                  Completed · archived locally
                </p>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  :disabled="saving"
                  class="rounded-xl bg-indigo-700 px-3 py-2 text-sm font-bold text-white transition hover:bg-indigo-600 disabled:cursor-wait disabled:opacity-50"
                  :aria-label="`Restore ${task.title} as completed`"
                  @click="restoreArchivedTask(task.id)"
                >
                  Restore
                </button>
                <button
                  type="button"
                  :disabled="saving"
                  class="rounded-xl border border-rose-200 px-3 py-2 text-sm font-bold text-rose-700 transition hover:bg-rose-50 disabled:cursor-wait disabled:opacity-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/40"
                  :aria-label="`Permanently delete ${task.title}`"
                  @click="requestTaskDeletion(task, true)"
                >
                  {{ saving ? "Deleting…" : "Delete" }}
                </button>
              </div>
            </li>
          </ul>
        </div>
      </section>
    </div>

    <div
      v-if="pendingDeleteTask"
      class="fixed inset-0 z-70 flex items-center justify-center bg-slate-950/70 p-4"
      @click.self="cancelTaskDeletion"
    >
      <section
        class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:p-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-task-title"
        @keydown.esc="cancelTaskDeletion"
      >
        <p class="text-xs font-bold uppercase tracking-[0.18em] text-rose-700 dark:text-rose-300">
          This cannot be undone
        </p>
        <h2 id="delete-task-title" class="mt-2 text-xl font-bold text-slate-950 dark:text-white">
          Are you sure you want to delete this task?
        </h2>
        <p class="mt-3 wrap-break-word text-sm text-slate-600 dark:text-slate-200">
          “{{ pendingDeleteTask.title }}” will be permanently deleted.
        </p>
        <div class="mt-6 flex justify-end gap-3">
          <button
            type="button"
            :disabled="saving"
            class="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            @click="cancelTaskDeletion"
          >
            Cancel
          </button>
          <button
            type="button"
            :disabled="saving"
            class="rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-600 disabled:cursor-wait disabled:opacity-50"
            @click="confirmTaskDeletion"
          >
            {{ saving ? "Deleting…" : "Delete task" }}
          </button>
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.task-create-form {
  display: grid;
  grid-template-columns: minmax(0, 1fr) max-content;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-width: 0;
  margin-bottom: 2rem;
  padding: 10px 12px;
  border: 1px solid #d6d5c9;
  border-radius: 16px;
  background: #f4f2e9;
  box-shadow: 0 4px 14px rgb(23 31 26 / 5%);
}

.task-create-field {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-width: 0;
  padding: 0 4px;
}

.task-create-icon {
  width: 20px;
  height: 20px;
  flex: 0 0 auto;
  color: #788174;
}

.task-create-input {
  display: block;
  width: 100%;
  min-width: 0;
  flex: 1 1 0%;
  padding: 12px 0;
  border: 0;
  outline: 0;
  color: #242e27;
  background: transparent;
  font: inherit;
  font-size: 14px;
}

.task-create-input::placeholder {
  color: #969d8e;
}

.task-create-input:focus {
  outline: 0;
}

.task-create-button {
  display: inline-flex;
  width: max-content;
  min-width: 0;
  flex: none;
  align-items: center;
  justify-self: end;
  justify-content: center;
  gap: 8px;
  padding: 11px 15px;
  border: 0;
  border-radius: 11px;
  background: #62794f;
  color: #f4f2e9;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 150ms ease, opacity 150ms ease;
}

.task-create-button:hover:not(:disabled) {
  background: #4d6240;
}

.task-create-button:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.task-delete-button {
  display: grid;
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  place-items: center;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #1d4ed8;
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease;
}

.task-delete-button:hover:not(:disabled) {
  background: #f3e7e2;
  color: #935e50;
}

.task-delete-button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.task-enter-active,
.task-leave-active {
  transition: opacity 160ms ease, transform 160ms ease;
}

.task-enter-from,
.task-leave-to {
  opacity: 0;
  transform: translateY(5px);
}

:global(.dark .task-create-form) {
  border-color: #333d35;
  background: #242e27;
  box-shadow: 0 4px 14px rgb(0 0 0 / 15%);
}

:global(.dark .task-create-input) {
  color: #f4f2e9;
}

:global(.dark .task-create-input::placeholder) {
  color: #969d8e;
}

:global(.dark .task-delete-button:hover:not(:disabled)) {
  background: rgb(147 94 80 / 18%);
  color: #d7a999;
}

:global(.dark .task-delete-button) {
  color: #93c5fd;
}

@media (max-width: 420px) {
  .task-create-form {
    gap: 8px;
    padding: 8px;
  }

  .task-create-field {
    gap: 8px;
  }

  .task-create-button {
    gap: 6px;
    padding: 10px;
    font-size: 12px;
  }
}
</style>
