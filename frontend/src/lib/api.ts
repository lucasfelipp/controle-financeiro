import axios from "axios";

// Cria a conexão apontando para o nosso backend no FastAPI
export const api = axios.create({
  baseURL: "http://127.0.0.1:8000/api/v1",
});

// Antes de cada requisição, verifica se temos um token salvo e o adiciona no cabeçalho
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("cf_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Se o backend responder com erro 401 (não autorizado), limpa o token e manda pro login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("cf_token");
      // Se não estiver na tela de login/setup, redireciona
      if (!window.location.pathname.includes("login") && !window.location.pathname.includes("setup")) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);