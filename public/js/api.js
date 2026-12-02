"use strict";

const API = "/api";
const CSRF_COOKIE_NAME = "nexora_csrf";
const CSRF_HEADER_NAME = "x-csrf-token";

/**
 * Get CSRF token from cookie for double-submit pattern
 */
function getCsrfToken() {
  const cookies = document.cookie.split("; ");
  for (const cookie of cookies) {
    const [name, value] = cookie.split("=");
    if (name === CSRF_COOKIE_NAME) {
      return value;
    }
  }
  return null;
}

export async function request(url, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  // Add CSRF token for state-changing methods (except auth endpoints)
  const method = (options.method || "GET").toUpperCase();
  const isAuthEndpoint = url.startsWith("/auth/");
  const isSafeMethod = ["GET", "HEAD", "OPTIONS"].includes(method);

  if (!isAuthEndpoint && !isSafeMethod) {
    const csrfToken = getCsrfToken();
    if (csrfToken) {
      headers[CSRF_HEADER_NAME] = csrfToken;
    }
  }

  // Cookie is sent automatically with credentials: 'same-origin'
  const response = await fetch(`${API}${url}`, {
    ...options,
    headers,
    credentials: "same-origin"
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      // Token expired or invalid - user will be redirected to login by caller
    }
    throw new Error(data.message || "Não foi possível concluir a operação.");
  }

  return data;
}