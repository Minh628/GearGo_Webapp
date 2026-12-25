/**
 * HTTP Client dùng chung cho toàn bộ Frontend khi kết nối ASP.NET Core Backend.
 * Tự động gắn Bearer token (khớp khóa `geargo-token` với `permissions.tsx`)
 * và chuẩn hóa thông điệp lỗi `{ maLoi, thongDiep }` từ API.
 */

import { permissionsRef } from "../features/permissions/PermissionsContext";

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export const API_BASE = (env.VITE_API_BASE_URL ?? env.VITE_API_URL ?? "").replace(/\/+$/, "");
export const TOKEN_KEY = "geargo-token";

/**
 * Ghép API_BASE cho các đường dẫn tài nguyên tương đối từ Backend (/uploads/...) để tránh 404 trên Vite dev server.
 * Chặn các giao thức nguy hiểm (javascript:, data:, vbscript:, file:) trước khi trả ra <img src>.
 */
export function resolveAssetUrl(url: string | undefined | null): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  const compact = trimmed.replace(/[\u0000-\u001F\s]+/g, "");
  if (/^(javascript|data|vbscript|file):/i.test(compact)) return "";
  if (trimmed.startsWith("frontend/public/images/")) {
    return "/" + trimmed.slice("frontend/public/".length);
  }
  // Chỉ ghép API_BASE cho /uploads/ (file trên Backend); /images/ là static asset của Frontend (public/images)
  if (trimmed.startsWith("/uploads/")) {
    return API_BASE ? `${API_BASE}${trimmed}` : trimmed;
  }
  return trimmed;
}

/**
 * Chuẩn hóa URL đã ghép API_BASE về dạng tương đối (/uploads/...) trước khi gửi lại Backend, tránh trùng lặp bản ghi.
 */
export function toRelativeAssetUrl(url: string): string {
  const trimmed = url.trim();
  if (API_BASE && (trimmed.startsWith(`${API_BASE}/uploads/`) || trimmed.startsWith(`${API_BASE}/images/`))) {
    return trimmed.slice(API_BASE.length);
  }
  return trimmed;
}

// Kích hoạt API thật mặc định khi có VITE_API_URL; khi chạy unit test cô lập không nạp URL sẽ tự fallback
export function isRealApiEnabled(): boolean {
  return Boolean(API_BASE);
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_KEY);
  }
}

export const DEFAULT_TIMEOUT_MS = 15_000;
export const DEFAULT_BLOB_TIMEOUT_MS = 30_000;

export interface ApiRequestOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  detail?: unknown;

  constructor(message: string, status: number, code?: string, detail?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}

/**
 * Bọc fetch bằng AbortController để tránh treo vô hạn khi mạng/n8n chậm;
 * đồng thời giữ nguyên tín hiệu hủy từ caller nếu có truyền options.signal.
 */
async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const effectiveTimeout = Math.max(1, timeoutMs);
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, effectiveTimeout);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (timedOut) {
      throw new ApiError("Yêu cầu quá thời gian chờ. Vui lòng thử lại.", 408, "REQUEST_TIMEOUT");
    }
    throw err;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  options?: ApiRequestOptions
): Promise<{ data: T; status: number }> {
  const token = getAuthToken();
  const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(init.body && !isFormData ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(init.headers as Record<string, string> | undefined),
  };

  const response = await fetchWithTimeout(
    `${API_BASE}${path}`,
    {
      ...init,
      headers,
      credentials: "include",
    },
    options?.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    options?.signal ?? init.signal ?? undefined
  );

  if (response.status === 204) {
    return { data: undefined as T, status: 204 };
  }

  let payload: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    payload = await response.json();
  } else {
    const text = await response.text();
    payload = text ? { thongDiep: text } : null;
  }

  if (!response.ok) {
    const errObj = (payload && typeof payload === "object" ? payload : {}) as {
      maLoi?: string;
      MaLoi?: string;
      thongDiep?: string;
      ThongDiep?: string;
      message?: string;
      chiTiet?: unknown;
      ChiTiet?: unknown;
    };
    const msg = errObj.thongDiep ?? errObj.ThongDiep ?? errObj.message ?? `Lỗi HTTP ${response.status}`;
    const code = errObj.maLoi ?? errObj.MaLoi;
    const detail = errObj.chiTiet ?? errObj.ChiTiet;
    if (response.status === 401) {
      setAuthToken(null);
    }
    // Khi backend báo quyền/vai trò trong token đã lệch với DB, phát sự kiện để App và hook phân quyền làm mới ngay
    if (response.status === 403 && typeof window !== "undefined") {
      if (code === "QUYEN_DA_THAY_DOI") {
        window.dispatchEvent(new CustomEvent("geargo:permissions-changed", { detail: { code, message: msg } }));
        window.dispatchEvent(new CustomEvent("geargo-permissions-changed"));
        setAuthToken(null);
      } else {
        // v2 §P3: bị từ chối do thiếu quyền → refetch quyền hiện tại để UI đồng bộ
        void permissionsRef.current?.();
      }
    }
    throw new ApiError(msg, response.status, code, detail);
  }

  return { data: payload as T, status: response.status };
}

/**
 * Tải tệp nhị phân (CSV/PDF) kèm JWT Bearer token và tự tách tên tệp từ Content-Disposition.
 */
async function requestBlob(
  path: string,
  options?: ApiRequestOptions
): Promise<{ blob: Blob; fileName: string }> {
  const token = getAuthToken();
  const response = await fetchWithTimeout(
    `${API_BASE}${path}`,
    {
      method: "GET",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: "include",
    },
    options?.timeoutMs ?? DEFAULT_BLOB_TIMEOUT_MS,
    options?.signal
  );

  if (!response.ok) {
    let msg = `Lỗi tải tệp HTTP ${response.status}`;
    let code: string | undefined;
    try {
      const ct = response.headers.get("content-type") ?? "";
      if (ct.includes("application/json")) {
        const errObj = (await response.json()) as { maLoi?: string; thongDiep?: string; message?: string };
        msg = errObj.thongDiep ?? errObj.message ?? msg;
        code = errObj.maLoi;
      }
    } catch {
      // Giữ thông điệp mặc định khi response lỗi không phải JSON
    }
    if (response.status === 401) {
      setAuthToken(null);
    }
    if (response.status === 403 && code === "QUYEN_DA_THAY_DOI" && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("geargo:permissions-changed", { detail: { code, message: msg } }));
    }
    throw new ApiError(msg, response.status, code);
  }

  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") ?? "";
  let fileName = "geargo-export.csv";
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  const asciiMatch = disposition.match(/filename="?([^";]+)"?/i);
  if (utf8Match?.[1]) {
    fileName = decodeURIComponent(utf8Match[1].trim());
  } else if (asciiMatch?.[1]) {
    fileName = asciiMatch[1].trim();
  }
  return { blob, fileName };
}

export const apiClient = {
  get: <T>(path: string, options?: ApiRequestOptions) => request<T>(path, { method: "GET" }, options),
  getBlob: (path: string, options?: ApiRequestOptions) => requestBlob(path, options),
  post: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    request<T>(path, { method: "POST", body: body !== undefined ? JSON.stringify(body) : undefined }, options),
  postFormData: <T>(path: string, formData: FormData, options?: ApiRequestOptions) =>
    request<T>(path, { method: "POST", body: formData }, options),
  put: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    request<T>(path, { method: "PUT", body: body !== undefined ? JSON.stringify(body) : undefined }, options),
  patch: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    request<T>(path, { method: "PATCH", body: body !== undefined ? JSON.stringify(body) : undefined }, options),
  del: <T>(path: string, options?: ApiRequestOptions) => request<T>(path, { method: "DELETE" }, options),
};

