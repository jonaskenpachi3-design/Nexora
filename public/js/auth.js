"use strict";

import { request } from "./api.js";
import { loadTasks } from "./tasks.js";
import { showToast } from "./notifications.js";

export function getInitials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "NX";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function setAuthMode(mode) {
  document.querySelectorAll(".tab").forEach(button => {
    button.classList.toggle("active", button.dataset.authTab === mode);
  });
  document.getElementById("login-form").classList.toggle("hidden", mode !== "login");
  document.getElementById("register-form").classList.toggle("hidden", mode !== "register");
}

export function showApp(user) {
  window.currentUser = user;
  document.getElementById("auth-screen").classList.add("hidden");
  document.getElementById("app-screen").classList.remove("hidden");
  document.getElementById("user-name").textContent = user.name || "Usuário";
  document.getElementById("hero-name").textContent = (user.name || "Usuário").split(" ")[0];
  document.getElementById("user-avatar").textContent = getInitials(user.name);
}

export function showAuth() {
  window.currentUser = null;
  document.getElementById("app-screen").classList.add("hidden");
  document.getElementById("auth-screen").classList.remove("hidden");
}

export async function login(email, password) {
  const data = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
  // Token is set as httpOnly cookie by server
  showApp(data.user);
  await loadTasks();
  showToast("Login realizado.");
}

export async function register(name, email, password) {
  const data = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password })
  });
  // Token is set as httpOnly cookie by server
  showApp(data.user);
  await loadTasks();
  showToast("Conta criada com sucesso.");
}

export async function logout(showMessage = true) {
  try {
    await request("/auth/logout", { method: "POST" });
  } catch (error) {
    // Ignore logout errors, clear UI anyway
    console.error("Logout error:", error);
  }
  showAuth();
  if (showMessage) showToast("Você saiu da sua conta.");
}

export async function loadMe() {
  const user = await request("/me");
  showApp(user);
  await loadTasks();
}