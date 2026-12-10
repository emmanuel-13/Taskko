import { createRouter, createWebHistory} from "vue-router";
import BaseView from "../views/BaseView.vue";
import TaskList from "../components/TaskList.vue";
import ArticleView from "../views/ArticleView.vue";
import ArticleDetail from "../views/ArticleDetail.vue";
import ProfileView from "../views/ProfileView.vue";
import Login from "../views/Login.vue";
import NotFound from "../views/NotFound.vue";
import ServerError from "../views/ServerError.vue";
// import RegisterView from "../views/RegisterView.vue";
import { useAuthStore } from "../store/auth.ts";
import Register from "../views/Register.vue";

const route = [{
    path: "/", name: "Base", component: BaseView,
    children: [
    {
        path: "", name: "Home", component: TaskList,
        meta: {
            requiresAuth: true
        }
    },
    {
        path: "/article", name: "Article", component: ArticleView
    },

    {
        path: "/article/:id", name: "ArticleDetail", component: ArticleDetail
    },
    {
        path: "/profile", name: "Profile", component: ProfileView,
        meta: {
            requiresAuth: true
        }
    },

    {
        path: "/login", name: "Login", component: Login,
        meta: {
            guestOnly: true
        }
    },

    {
        path: "/register", name: "Register", component: Register,
        meta: {
            guestOnly: true
        }
    },
    {
        path: "/404", name: "NotFound", component: NotFound
    },
    {
        path: "/500", name: "ServerError", component: ServerError
    },
    {
        path: "/:pathMatch(.*)*", redirect: { name: "NotFound" }
    },
]
}]

const routes = createRouter({
    history: createWebHistory(),
    routes: route,
    // linkActiveClass: true
});

routes.beforeEach(async (to) => {
    const authStore = useAuthStore();

    if (!authStore.isAuthenticated && authStore.refreshToken) {
        await authStore.restoreSession();
    }

    // redirect unauthenticated users to login
    if(to.meta.requiresAuth && !authStore.isAuthenticated){
        return { name: 'Login'}
    }

    // Redirect already login user if already login
    if (to.meta.guestOnly && authStore.isAuthenticated) {
        return { name: 'Home'}
    }

    return true;
})

export default routes;