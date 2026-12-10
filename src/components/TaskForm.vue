<template>
    <div>
      <input 
      type="text" 
      @input="error=''" 
      :aria-invalid="!!error || undefined" 
      v-model="newTask" 
      @keyup.enter="submitTask"
      @keyup.esc="cancelTask"
      >
      <span v-if="error" class="invalid-msg">{{error }}</span>
      <div class="button-container">
        <button @click="submitTask"> Add </button>
      </div>
    </div>
</template>

<script setup lang="ts">
    import { ref } from "vue";

    const error = ref("");
    const newTask = ref("");

    const emit = defineEmits<{
        addTask: [newTask: string]
    }>();

    function cancelTask() {
        newTask.value = "";
    }

    function submitTask(){
        if(newTask.value.trim() === ""){
            error.value = "Please enter a task to proceed"
            return;
        }
        emit("addTask", newTask.value.trim())
        newTask.value = "";
    }
</script>