<script setup lang="ts">
    import { ref, onMounted } from "vue";
    import type { Article } from "../types";
    import getCSRFToken  from '../utils/csrf';

    const articles = ref<Article[]>([]);
    const error = ref("");
    const api = import.meta.env.VITE_ENV_API

    const fetchArticle = async () => {
        const response = await fetch(`${api}/articles`);
        if (response.ok) {
            const data = await response.json();
            articles.value = data
        } else{
            error.value = "Error fetching data";
        }
    }


    onMounted(fetchArticle);

    const addArticle = async (body) => {
        const csrfToken = getCSRFToken();

        const response = await fetch(`${api}/articles`, {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json",
                "Csrf-Token": csrfToken
            },
            body: JSON.stringify(body )
        })

        if (!response.ok) {
            error.value = "Failed to create data";
            return;
        }

        const data = await response.json()
        articles.value.push(data)

    }

    const deleteArticle = async (pk: number) => {
        await fetch(`${api}/articles/${pk}`, {
            method: "DELETE"
        })

        articles.value = articles.value.filter(
            (comment) => comment.id !== pk
        )
    }

    const article = ref<Object | null>(null);

    const articleDetails = async (pk: number) => {
        const response = await fetch(`${api}/articles/${pk}`, {
            method: "GET",
            credentials: "include"
        })

        if(response.ok){
            const data = await response.json()
            article.value = data;
        }
    }

</script>