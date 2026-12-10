<template>
    <button :class="{constrast: currentFilter === filter }" @click="setFilter"> {{ filter }} </button>
</template>

<script setup lang="ts">
    import type { TaskFilter } from '../types';

    const props = defineProps<{
        filter: TaskFilter,
        currentFilter: TaskFilter;
    }>();

    const emit = defineEmits<{
        setFilter: [filter: TaskFilter]
    }>();

    function setFilter(){
        emit("setFilter", props.filter)
    }

</script>