import axios from "axios";

// The session is an HttpOnly cookie, so there is no token to read or send here.
export const api = axios.create({
  baseURL: "/api",
  // The backend refuses writes without this header (CSRF protection).
  headers: { "X-Requested-With": "XMLHttpRequest" },
});
