import {
  createRouter,
  createWebHistory,
  type RouteRecordRaw,
  type RouterHistory,
} from "vue-router";
import AppLayout from "@/components/AppLayout.vue";
import CalendarPage from "@/pages/CalendarPage.vue";
import LoginPage from "@/pages/LoginPage.vue";
import MyRequestsPage from "@/pages/MyRequestsPage.vue";
import ReviewPage from "@/pages/ReviewPage.vue";
import { authGuard } from "./guard";

const routes: RouteRecordRaw[] = [
  {
    path: "/login",
    name: "login",
    component: LoginPage,
    meta: { public: true },
  },
  {
    path: "/",
    component: AppLayout,
    children: [
      // The guard always sends "home" on to the page for the role.
      { path: "", name: "home", component: { render: () => null } },
      {
        path: "requests",
        name: "my-requests",
        component: MyRequestsPage,
        meta: { role: "REQUESTER" },
      },
      {
        path: "review",
        name: "review",
        component: ReviewPage,
        meta: { role: "VALIDATOR" },
      },
      { path: "calendar", name: "calendar", component: CalendarPage },
    ],
  },
  { path: "/:pathMatch(.*)*", redirect: "/" },
];

export function createAppRouter(history: RouterHistory = createWebHistory()) {
  const router = createRouter({ history, routes });
  router.beforeEach(authGuard);
  return router;
}
