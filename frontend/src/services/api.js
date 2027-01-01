import axios from "axios";

// No default Content-Type: axios sets JSON or multipart itself. Forcing JSON
// turns image uploads (FormData) into JSON and breaks them.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

// Automatically attach JWT token to protected API requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("nammaCivicToken");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Send the user back to login when the session expires
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || "";
    const isAuthCall = url.includes("login") || url.includes("change-password");

    if (error.response?.status === 401 && !isAuthCall) {
      localStorage.removeItem("nammaCivicToken");
      localStorage.removeItem("nammaCivicUser");
      window.location.assign(`${import.meta.env.BASE_URL}login`);
    }

    return Promise.reject(error);
  }
);

export default api;