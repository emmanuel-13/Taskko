import { ref, computed } from 'vue';
import { defineStore } from 'pinia';
import axios from "axios";
import api, { refreshAccessToken } from "../api/axios";
import type { RegisterDetails, Task, TodoPage, User, UserProfile } from "../types"

interface ProfileResponse {
    id?: number;
    url?: string;
    city?: string;
    bibiography?: string;
    avarter?: string | null;
    user?: {
        first_name?: string;
        last_name?: string;
        username?: string;
    };
}

interface ProfileChanges {
    first_name: string;
    last_name: string;
    city: string;
    bibiography: string;
}

export const useAuthStore = defineStore('auth', () => {

    // safely parsing user
    const getStoredUser = () : User | null => {
        const savedUser = localStorage.getItem('user');
        if(!savedUser || savedUser === "undefined"){
            return null;
        }
        try {
            return JSON.parse(savedUser);
        } catch {
            localStorage.removeItem('user');
            return null
        }
    };

    const user = ref<User | null>(getStoredUser());
    const isStaff = ref<boolean | null>(
        typeof user.value?.is_staff === "boolean" ? user.value.is_staff : null,
    );
    const accessToken = ref<string | null>(localStorage.getItem("access_token") || null)
    const refreshToken = ref<string | null>(localStorage.getItem("refresh_token") || null)
    const tasks = ref<Task[]>([])

    window.addEventListener("daymark:token-refreshed", (event) => {
        const detail = (event as CustomEvent<{ access?: unknown; refresh?: unknown }>).detail;
        if (typeof detail?.access !== "string") return;
        accessToken.value = detail.access;
        if (typeof detail.refresh === "string") {
            refreshToken.value = detail.refresh;
        }
    });

    window.addEventListener("daymark:auth-expired", () => {
        accessToken.value = null;
        refreshToken.value = null;
        user.value = null;
        isStaff.value = null;
        tasks.value = [];
    });

    // getter
    const isAuthenticated = computed(() => !!accessToken.value);

    // actions
    async function login(credentials: { phone_number: string; password: string }) {
        const { data } = await api.post("/rest-auth/login/", credentials);

        if (data.user?.phone_verified === false || data.phone_verified === false) {
            throw new Error("Phone number is not verified.");
        }

        accessToken.value = data.access;
        refreshToken.value = data.refresh;
        tasks.value = [];
        user.value = data.user;
        isStaff.value = typeof data.user?.is_staff === "boolean"
            ? data.user.is_staff
            : typeof data.is_staff === "boolean"
                ? data.is_staff
                : null;

        localStorage.setItem('access_token', data.access);
        localStorage.setItem('refresh_token', data.refresh);
        localStorage.setItem('user', JSON.stringify(data.user));
    }

    async function refreshStaffStatus(): Promise<void> {
        const { data } = await api.get<{ is_staff?: unknown }>("/rest-auth/user/");
        if (typeof data.is_staff !== "boolean") {
            throw new Error("The authenticated user endpoint did not return a boolean is_staff field.");
        }

        isStaff.value = data.is_staff;
        if (user.value) {
            user.value = { ...user.value, is_staff: data.is_staff };
            localStorage.setItem("user", JSON.stringify(user.value));
        }
    }

    async function restoreSession(): Promise<boolean> {
        if (accessToken.value) return true;

        const savedRefreshToken = localStorage.getItem("refresh_token");
        if (!savedRefreshToken) return false;

        try {
            const tokens = await refreshAccessToken(savedRefreshToken);
            const nextRefreshToken = tokens.refresh ?? savedRefreshToken;
            accessToken.value = tokens.access;
            refreshToken.value = nextRefreshToken;
            localStorage.setItem("access_token", tokens.access);
            localStorage.setItem("refresh_token", nextRefreshToken);
            return true;
        } catch (error) {
            if (
                !axios.isAxiosError(error) ||
                [400, 401, 403].includes(error.response?.status ?? 0)
            ) {
                accessToken.value = null;
                refreshToken.value = null;
                user.value = null;
                isStaff.value = null;
                tasks.value = [];
                localStorage.removeItem("access_token");
                localStorage.removeItem("refresh_token");
                localStorage.removeItem("user");
            }
            return false;
        }
    }

    async function register(credentials: RegisterDetails) : Promise<void> {
        await api.post("/rest-auth/registration/", credentials);
    }

    async function logout(){
        try{
            await api.post("/rest-auth/logout/");
        } finally {

        accessToken.value = null
        refreshToken.value = null;
        user.value = null;
        isStaff.value = null;
        tasks.value = [];

        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');
        }
    }

    async function fetchTodos(page: number | string = 1, updateStore = true): Promise<TodoPage> {
        const endpointUrl = new URL(api.getUri({ url: "/todos/" }), window.location.origin);
        let requestUrl = "/todos/";
        let requestConfig: { params: { page: number } } | undefined;

        if (typeof page === "number") {
            if (!Number.isSafeInteger(page) || page < 1) {
                throw new Error("Todo page must be a positive whole number.");
            }
            if (page > 1) requestConfig = { params: { page } };
        } else {
            const pageUrl = new URL(page, endpointUrl);
            if (pageUrl.origin !== endpointUrl.origin) {
                throw new Error("The todo page link does not match the configured API origin.");
            }
            requestUrl = pageUrl.href;
        }

        const { data } = await api.get<TodoPage | Task[]>(requestUrl, requestConfig);
        if (Array.isArray(data)) {
            const ownTasks = data.filter(
                (task) => task.user?.id === undefined || task.user.id === user.value?.id,
            );
            if (updateStore) tasks.value = ownTasks;
            return {
                count: ownTasks.length,
                next: null,
                previous: null,
                results: ownTasks,
            };
        }
        if (
            !data ||
            !Array.isArray(data.results) ||
            !Number.isSafeInteger(data.count) ||
            data.count < 0 ||
            (data.next !== null && typeof data.next !== "string") ||
            (data.previous !== null && typeof data.previous !== "string")
        ) {
            throw new Error("The todos endpoint returned an invalid paginated response.");
        }

        const requestedPage = typeof page === "number"
            ? page
            : Number(new URL(page, endpointUrl).searchParams.get("page") || 1);
        const previousPageNumber = data.previous
            ? Number(new URL(data.previous, endpointUrl).searchParams.get("page") || 1)
            : 0;
        const responsePage = data.previous ? previousPageNumber + 1 : 1;
        if (
            !Number.isSafeInteger(requestedPage) ||
            !Number.isSafeInteger(responsePage) ||
            requestedPage !== responsePage
        ) {
            throw new Error(
                `The todos endpoint returned page ${responsePage} instead of page ${requestedPage}. Check that the backend pagination cache varies by page.`,
            );
        }

        const ownTasks = data.results.filter(
            (task) => task.user?.id === undefined || task.user.id === user.value?.id,
        );
        const existingTasks = new Map(tasks.value.map((task) => [task.id, task]));
        const pageTasks = ownTasks.map((task) => {
            const existingTask = existingTasks.get(task.id);
            if (
                task.completed_at === undefined &&
                task.completed &&
                existingTask?.completed &&
                existingTask.completed_at
            ) {
                return { ...task, completed_at: existingTask.completed_at };
            }
            return task;
        });
        if (updateStore) tasks.value = pageTasks;

        return {
            count: data.count,
            next: data.next,
            previous: data.previous,
            results: pageTasks,
        };
    }

    function profileEndpoint(): string {
        const profile = user.value?.profile;
        if (profile?.url) return profile.url;
        if (profile?.id) return `/profile/${profile.id}/`;
        throw new Error("Your account does not include a profile URL or profile ID.");
    }

    function applyProfileResponse(data: ProfileResponse): void {
        if (!user.value) throw new Error("You must be signed in to update your profile.");

        const currentProfile: UserProfile = user.value.profile ?? {};
        user.value = {
            ...user.value,
            first_name: data.user?.first_name ?? user.value.first_name,
            last_name: data.user?.last_name ?? user.value.last_name,
            username: data.user?.username ?? user.value.username,
            profile: {
                ...currentProfile,
                id: data.id ?? currentProfile.id,
                url: data.url ?? currentProfile.url,
                city: data.city ?? currentProfile.city,
                bibiography: data.bibiography ?? currentProfile.bibiography,
                avarter: data.avarter ?? currentProfile.avarter,
            },
        };
        localStorage.setItem("user", JSON.stringify(user.value));
    }

    async function fetchProfile(): Promise<void> {
        const { data } = await api.get<ProfileResponse>(profileEndpoint());
        applyProfileResponse(data);
    }

    async function updateProfile(changes: ProfileChanges): Promise<void> {
        const { data } = await api.patch<ProfileResponse>(profileEndpoint(), {
            city: changes.city,
            bibiography: changes.bibiography,
            user: {
                first_name: changes.first_name,
                last_name: changes.last_name,
            },
        });
        applyProfileResponse(data);
    }

    async function updateProfileImage(file: File): Promise<void> {
        const formData = new FormData();
        formData.append("avarter", file);

        const apiOrigin = new URL(api.defaults.baseURL || window.location.origin, window.location.origin).origin;
        const imageEndpoint = `${apiOrigin}/api/profile/me/image/`;
        const { data } = await api.patch<ProfileResponse>(imageEndpoint, formData);
        applyProfileResponse(data);
    }

    async function createTodo(title: string): Promise<Task> {
        const { data } = await api.post<Task>("/todos/", { title, completed: false });
        return data;
    }

    async function updateTodo(id: Task["id"], title: string): Promise<void> {
        await api.patch(`/todos/${id}/`, { title });
        const task = tasks.value.find((todo) => todo.id === id);
        if (task) {
            task.title = title;
            task.updated_at = new Date().toISOString();
        }
    }

    async function toggleTodo(id: Task["id"]): Promise<void> {
        const task = tasks.value.find((todo) => todo.id === id);
        if (!task) throw new Error(`Todo ${id} was not found.`);

        const completed = !task.completed;
        const completedAt = completed ? new Date().toISOString() : null;
        await api.patch(`/todos/${id}/`, { completed });
        task.completed = completed;
        task.updated_at = new Date().toISOString();
        task.completed_at = completedAt;
    }

    async function deleteTodo(id: Task["id"]): Promise<void> {
        await api.delete(`/todos/${id}/`);
        tasks.value = tasks.value.filter((task) => task.id !== id);
    }

    return {
        user, isStaff, accessToken, refreshToken, isAuthenticated, login, refreshStaffStatus, restoreSession, logout, register,
        tasks, fetchTodos, createTodo, updateTodo, toggleTodo, deleteTodo,
        fetchProfile, updateProfile, updateProfileImage,
    }
})