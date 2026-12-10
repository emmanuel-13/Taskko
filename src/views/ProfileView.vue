<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { useAuthStore } from "../store/auth";

const authStore = useAuthStore();
const profileForm = reactive({
  first_name: "",
  last_name: "",
  city: "",
  bibiography: "",
});
const loading = ref(true);
const saving = ref(false);
const uploading = ref(false);
const errorMessage = ref("");
const successMessage = ref("");
const selectedFile = ref<File | null>(null);
const previewUrl = ref("");

const avatarUrl = computed(() => {
  const avatar = authStore.user?.profile?.avarter;
  if (!avatar) return "";
  try {
    return new URL(avatar, import.meta.env.VITE_ENV_API || window.location.origin).toString();
  } catch {
    return avatar;
  }
});
const visibleAvatarUrl = computed(() => previewUrl.value || avatarUrl.value);

onMounted(async () => {
  loading.value = true;
  errorMessage.value = "";
  try {
    await authStore.fetchProfile();
    const user = authStore.user;
    profileForm.first_name = user?.first_name ?? "";
    profileForm.last_name = user?.last_name ?? "";
    profileForm.city = user?.profile?.city ?? "";
    profileForm.bibiography = user?.profile?.bibiography ?? "";
  } catch (error) {
    errorMessage.value = error instanceof Error
      ? error.message
      : "Could not load your profile. Please try again.";
  } finally {
    loading.value = false;
  }
});

onBeforeUnmount(() => {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
});

async function saveProfile() {
  errorMessage.value = "";
  successMessage.value = "";
  saving.value = true;
  try {
    await authStore.updateProfile(profileForm);
    successMessage.value = "Your profile details have been updated.";
  } catch (error) {
    errorMessage.value = error instanceof Error
      ? error.message
      : "Could not save your profile. Please try again.";
  } finally {
    saving.value = false;
  }
}

function selectAvatar(event: Event) {
  errorMessage.value = "";
  successMessage.value = "";
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    errorMessage.value = "Choose an image file for your profile photo.";
    input.value = "";
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    errorMessage.value = "Choose an image smaller than 5 MB.";
    input.value = "";
    return;
  }

  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
  selectedFile.value = file;
  previewUrl.value = URL.createObjectURL(file);
}

async function uploadAvatar() {
  if (!selectedFile.value || uploading.value) return;

  errorMessage.value = "";
  successMessage.value = "";
  uploading.value = true;
  try {
    await authStore.updateProfileImage(selectedFile.value);
    selectedFile.value = null;
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
    previewUrl.value = "";
    successMessage.value = "Your profile photo has been updated.";
  } catch (error) {
    errorMessage.value = error instanceof Error
      ? error.message
      : "Could not upload your profile photo. Please try again.";
  } finally {
    uploading.value = false;
  }
}
</script>

<template>
  <section class="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
    <header class="mb-8">
      <p class="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-300">Your account</p>
      <h1 class="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">Profile settings</h1>
      <p class="mt-3 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-200">Update your personal details and the photo shown in your Daymark header.</p>
    </header>

    <p v-if="errorMessage" role="alert" class="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
      {{ errorMessage }}
    </p>
    <p v-if="successMessage" role="status" class="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
      {{ successMessage }}
    </p>

    <div v-if="loading" class="grid min-h-64 place-items-center rounded-3xl border border-slate-200 bg-white text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200" role="status">
      Loading your profile…
    </div>

    <div v-else class="grid gap-5 lg:grid-cols-[0.75fr_1.25fr]">
      <section class="h-fit rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8" aria-labelledby="profile-photo-title">
        <h2 id="profile-photo-title" class="text-lg font-bold text-slate-900 dark:text-white">Profile photo</h2>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-200">This photo appears beside your name in the header.</p>
        <div class="my-7 flex justify-center">
          <img v-if="visibleAvatarUrl" :src="visibleAvatarUrl" alt="Profile preview" class="size-32 rounded-full border border-slate-200 object-cover dark:border-slate-700" />
          <span v-else class="grid size-32 place-items-center rounded-full border border-slate-200 text-indigo-700 dark:border-slate-700 dark:text-indigo-300" aria-label="Default profile image">
            <svg viewBox="0 0 24 24" fill="none" class="size-14" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
              <circle cx="12" cy="8" r="3.25" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M5.5 20c.7-3.1 3-5 6.5-5s5.8 1.9 6.5 5" />
            </svg>
          </span>
        </div>
        <label for="profile-avatar" :aria-label="selectedFile ? 'Choose a different profile image' : 'Choose a profile image'" :title="selectedFile ? 'Choose a different profile image' : 'Choose a profile image'" class="mx-auto grid size-11 cursor-pointer place-items-center rounded-xl border border-slate-300 text-blue-700 transition hover:border-blue-400 hover:text-blue-600 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-500 dark:border-slate-700 dark:text-blue-300 dark:hover:text-blue-200">
          <svg viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v4.25A1.75 1.75 0 0 0 6.75 20h10.5A1.75 1.75 0 0 0 19 18.25V14" />
          </svg>
          <span class="sr-only">{{ selectedFile ? "Choose a different profile image" : "Choose a profile image" }}</span>
        </label>
        <input id="profile-avatar" type="file" accept="image/*" class="sr-only" @change="selectAvatar" />
        <p v-if="selectedFile" class="mt-2 truncate text-center text-xs text-slate-500 dark:text-slate-200">{{ selectedFile.name }}</p>
        <button
          type="button"
          :disabled="!selectedFile || uploading"
          :aria-label="uploading ? 'Uploading profile photo' : 'Update profile photo'"
          :title="uploading ? 'Uploading profile photo' : 'Update profile photo'"
          class="mx-auto mt-3 grid size-11 place-items-center rounded-xl bg-blue-700 text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
          @click="uploadAvatar"
        >
          <svg v-if="!uploading" viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v4.25A1.75 1.75 0 0 0 6.75 20h10.5A1.75 1.75 0 0 0 19 18.25V14" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" class="size-5 animate-spin" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" d="M12 3a9 9 0 1 0 9 9" />
          </svg>
          <span class="sr-only">{{ uploading ? "Uploading profile photo" : "Update profile photo" }}</span>
        </button>
        <p class="mt-3 text-center text-xs text-slate-400">Image files up to 5 MB.</p>
      </section>

      <form class="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8" @submit.prevent="saveProfile">
        <div class="mb-6">
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">Personal details</h2>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-200">Your username can’t be changed here.</p>
        </div>
        <div class="mb-5">
          <label for="profile-username" class="mb-2 block text-sm font-semibold text-slate-700 dark:text-white">Username</label>
          <input id="profile-username" :value="authStore.user?.username" readonly class="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200" />
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label for="profile-first-name" class="mb-2 block text-sm font-semibold text-slate-700 dark:text-white">First name</label>
            <input id="profile-first-name" v-model="profileForm.first_name" maxlength="150" autocomplete="given-name" class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </div>
          <div>
            <label for="profile-last-name" class="mb-2 block text-sm font-semibold text-slate-700 dark:text-white">Last name</label>
            <input id="profile-last-name" v-model="profileForm.last_name" maxlength="150" autocomplete="family-name" class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </div>
        </div>
        <div class="mt-5">
          <label for="profile-city" class="mb-2 block text-sm font-semibold text-slate-700 dark:text-white">City</label>
          <input id="profile-city" v-model="profileForm.city" maxlength="20" autocomplete="address-level2" class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        </div>
        <div class="mt-5">
          <label for="profile-biography" class="mb-2 block text-sm font-semibold text-slate-700 dark:text-white">Biography</label>
          <textarea id="profile-biography" v-model="profileForm.bibiography" rows="5" class="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm leading-6 text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"></textarea>
        </div>
        <button type="submit" :disabled="saving" :aria-label="saving ? 'Saving profile' : 'Save profile'" :title="saving ? 'Saving profile' : 'Save profile'" class="mt-6 grid size-11 place-items-center rounded-xl bg-blue-700 text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60">
          <svg v-if="!saving" viewBox="0 0 24 24" fill="none" class="size-5" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 12.5 9.5 17 19 7.5" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" class="size-5 animate-spin" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" d="M12 3a9 9 0 1 0 9 9" />
          </svg>
          <span class="sr-only">{{ saving ? "Saving profile" : "Save profile" }}</span>
        </button>
      </form>
    </div>
  </section>
</template>
