"use strict";

const API = "/api";
const tokenKey = "nexora_token";

let token = localStorage.getItem(tokenKey);

export function getToken() {
  return token;
}

export function setToken(newToken) {
  token = newToken;
  if (newToken) {
    localStorage.setItem(tokenKey, newToken);
  } else {
    localStorage.removeItem(tokenKey);
  }
}

export function clearToken() {
  token = null;
  localStorage.removeItem(tokenKey);
}

export async function request(url, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API}${url}`, {
    ...options,
    headers
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      clearToken();
    }
    throw new Error(data.message || "Não foi possível concluir a operação.");
  }

  return data;
}