let isRedirectingToLogin = false;

export function clearAuthState() {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem("accessToken");
    window.localStorage.removeItem("activeOrganizationId");
    window.localStorage.removeItem("nuvora_auth_user");
    window.sessionStorage.removeItem("nuvora_active_org");
  } catch {
    // Ignore storage errors when restricted by the browser
  }
}

export function clearAuthAndRedirectToLogin(loginPath = "/login") {
  if (typeof window === "undefined") return;

  clearAuthState();

  if (window.location.pathname === loginPath || isRedirectingToLogin) {
    return;
  }

  isRedirectingToLogin = true;
  window.location.replace(loginPath);
}

export function resetAuthRedirectFlag() {
  isRedirectingToLogin = false;
}
