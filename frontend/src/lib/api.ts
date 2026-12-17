import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api/v1",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("cf_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("cf_token");
      if (
        !window.location.pathname.includes("login") &&
        !window.location.pathname.includes("setup")
      ) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);