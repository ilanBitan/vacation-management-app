import { createPinia } from "pinia";
import { createApp } from "vue";
import { api } from "@/api/client";
import App from "@/App.vue";
import { createAppRouter } from "@/router";
import { redirectWhenSessionExpires } from "@/router/sessionExpiry";
import "@/style.css";

const app = createApp(App);
app.use(createPinia());

const router = createAppRouter();
redirectWhenSessionExpires(api, router);
app.use(router);

app.mount("#app");
