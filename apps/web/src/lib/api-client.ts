import axios from "axios";

export const api = axios.create({
  // Gunakan environment variable untuk production, fallback ke localhost untuk development
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1",
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 10000,
});

// Request Interceptor: Menyuntikkan token JWT secara otomatis ke setiap request
api.interceptors.request.use(
  (config) => {
    // Pengecekan typeof window memastikan kode ini aman dieksekusi di sisi klien (browser) Next.js
    if (typeof window !== "undefined") {
      // Sesuaikan 'accessToken' dengan kunci penyimpanan yang Anda gunakan
      const token = localStorage.getItem("accessToken");

      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Response Interceptor: Menangani error global
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    // Tangani error 401 Unauthorized dari AccessTokenGuard backend
    if (typeof window !== "undefined") {
      if (status === 401) {
        // Bersihkan sisa sesi dan tendang pengguna kembali ke halaman login
        localStorage.removeItem("accessToken");
        localStorage.removeItem("activeOrganizationId");
        window.location.href = "/login";
      }

      if (status === 403) {
        // Hapus paksa konteks organisasi yang ditolak
        localStorage.removeItem("activeOrganizationId");

        // Lempar kembali pengguna ke halaman daftar organisasi mereka
        window.location.href = "/organizations";
      }
    }
    return Promise.reject(error);
  },
);
