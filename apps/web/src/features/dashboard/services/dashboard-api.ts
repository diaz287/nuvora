import { api } from "@/lib/api-client";
import type { ApiResponse } from "@/types/api";
import type { DashboardData } from "../types/dashboard";

// Kembalikan Promise<DashboardData> agar halaman menerima data intinya saja
export async function getDashboard(): Promise<DashboardData> {
  // Suntikkan ApiResponse<DashboardData> ke dalam tipe generic Axios
  const response = await api.get<ApiResponse<DashboardData>>("/dashboard");

  // Akses lapis kedua dari respons standar Nuvora (.data dari Axios, .data dari NestJS)
  return response.data.data;
}
