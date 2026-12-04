"use strict";

import { request } from "./api.js";
import {
  setAuthMode,
  getInitials,
  showApp,
  showAuth,
  login,
  register,
  logout,
  loadMe
} from "./auth.js";
import {
  getTasks,
  setCurrentUser,
  loadTasks,
  createTask,
  updateTask,
  deleteTask,
  toggleTask,
  findTask,
  getEditingId,
  setEditingId
} from "./tasks.js";
import {
  escapeHtml,
  renderTasks,
  updateStats,
  updateCharts,
  getFilteredTasks,
  renderSkeleton
} from "./render.js";
import { updateCharts as updateChartsFn, destroyCharts, onThemeChange } from "./charts.js";
import {
  showToast,
  getNotifications,
  updateNotifications,
  enableBrowserNotifications,
  sendBrowserNotifications
} from "./notifications.js";
import {
  openTaskDialog,
  closeTaskDialog,
  handleTaskSubmit
} from "./dialog.js";
import { initCalendar } from "./calendar.js";

// Make functions globally available for inline handlers (if any remain)
// and for modules that need them
window.currentUser = null;

// Expose key functions to window for E2E testing
window.showApp = showApp;
window.loadTasks = loadTasks;
window.showAuth = showAuth;
window.setAuthMode = setAuthMode;

/* =========================
   THEME MANAGEMENT
========================= */

const THEME_KEY = "nexora-theme";

function getPreferredTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved) return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);
  updateThemeToggle(theme);
  // Re-render charts with new theme colors
  onThemeChange();
}

function updateThemeToggle(theme) {
  const btn = document.getElementById("theme-toggle");
  if (btn) {
    btn.setAttribute("aria-pressed", theme === "light");
  }
}

function initTheme() {
  const theme = getPreferredTheme();
  applyTheme(theme);

  // Listen for system theme changes
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
    if (!localStorage.getItem(THEME_KEY)) {
      applyTheme(e.matches ? "dark" : "light");
    }
  });
}

/* =========================
   AUTH EVENTS
========================= */

document.querySelectorAll("[data-auth-tab]").forEach(button => {
  button.addEventListener("click", () => {
    setAuthMode(button.dataset.authTab);
  });
});

/* LOGIN */
document.getElementById("login-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  const submitBtn = event.target.querySelector('button[type="submit"]');
  const email = document.getElementById("login-email").value;
  const password = document.getElementById("login-password").value;

  if (submitBtn) submitBtn.setAttribute("data-loading", "true");

  try {
    await login(email, password);
  } catch (error) {
    showToast(error.message);
    const errorEl = document.getElementById("login-error");
    if (errorEl) {
      errorEl.textContent = error.message;
      errorEl.classList.add("visible");
    }
  } finally {
    if (submitBtn) submitBtn.removeAttribute("data-loading");
  }
});

/* REGISTER */
document.getElementById("register-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  const submitBtn = event.target.querySelector('button[type="submit"]');
  const name = document.getElementById("register-name").value;
  const email = document.getElementById("register-email").value;
  const password = document.getElementById("register-password").value;

  if (submitBtn) submitBtn.setAttribute("data-loading", "true");

  try {
    await register(name, email, password);
  } catch (error) {
    showToast(error.message);
    const errorEl = document.getElementById("register-error");
    if (errorEl) {
      errorEl.textContent = error.message;
      errorEl.classList.add("visible");
    }
  } finally {
    if (submitBtn) submitBtn.removeAttribute("data-loading");
  }
});

/* PASSWORD TOGGLE */
document.querySelectorAll(".password-toggle").forEach(btn => {
  btn.addEventListener("click", () => {
    const targetId = btn.dataset.target;
    const input = document.getElementById(targetId);
    const eyeOpen = btn.querySelector(".eye-open");
    const eyeClosed = btn.querySelector(".eye-closed");

    if (input && eyeOpen && eyeClosed) {
      const isPassword = input.type === "password";
      input.type = isPassword ? "text" : "password";
      eyeOpen.classList.toggle("hidden", isPassword);
      eyeClosed.classList.toggle("hidden", !isPassword);
      btn.setAttribute("aria-label", isPassword ? "Ocultar senha" : "Mostrar senha");
    }
  });
});

/* LOGOUT */
document.getElementById("logout-btn")?.addEventListener("click", () => logout(true));

/* NEW TASK */
document.getElementById("new-task-btn")?.addEventListener("click", () => openTaskDialog());

/* DIALOG */
document.getElementById("close-dialog")?.addEventListener("click", closeTaskDialog);
document.getElementById("cancel-dialog")?.addEventListener("click", closeTaskDialog);
document.getElementById("task-form")?.addEventListener("submit", handleTaskSubmit);

/* SEARCH */
document.getElementById("search-input")?.addEventListener("input", renderTasks);

/* FILTER */
document.getElementById("filter-select")?.addEventListener("change", renderTasks);

/* THEME TOGGLE */
document.getElementById("theme-toggle")?.addEventListener("click", () => {
  const currentTheme = document.documentElement.getAttribute("data-theme");
  const newTheme = currentTheme === "dark" ? "light" : "dark";
  applyTheme(newTheme);
});

/* TASK ACTIONS (edit, delete) */
document.getElementById("app-screen")?.addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const id = Number(button.dataset.id);
  const action = button.dataset.action;

  if (action === "edit") {
    const task = findTask(id);
    if (task) openTaskDialog(task);
  }
  if (action === "delete") {
    await handleDeleteTask(id);
  }
});

/* CHECKBOX (toggle) - with animation */
document.getElementById("app-screen")?.addEventListener("change", async event => {
  const input = event.target.closest('[data-action="toggle"]');
  if (!input) return;

  const taskId = Number(input.dataset.id);
  const taskCard = input.closest(".task-card");

  // Add animation class before toggle
  if (taskCard) {
    const willComplete = !input.checked; // checkbox state is already toggled by browser
    taskCard.classList.add(willComplete ? "completing" : "reopening");

    // Wait for animation to complete before reloading
    await new Promise(resolve => setTimeout(resolve, 250));
  }

  await toggleTask(taskId);
  await loadTasks();
});

/* NOTIFICATION UI */
document.getElementById("notification-btn")?.addEventListener("click", event => {
  event.stopPropagation();
  const panel = document.getElementById("notification-panel");
  if (panel) {
    const isHidden = panel.classList.toggle("hidden");
    document.getElementById("notification-btn")?.setAttribute("aria-expanded", !isHidden);
  }
});

document.getElementById("enable-notifications")?.addEventListener("click", enableBrowserNotifications);

document.addEventListener("click", event => {
  const wrapper = event.target.closest(".notification-wrapper");
  if (!wrapper) {
    document.getElementById("notification-panel")?.classList.add("hidden");
    document.getElementById("notification-btn")?.setAttribute("aria-expanded", "false");
  }
});

async function handleDeleteTask(id) {
  if (!confirm("Excluir esta tarefa?")) return;
  try {
    await deleteTask(id);
    showToast("Tarefa excluída.");
    await loadTasks();
  } catch (error) {
    showToast(error.message);
  }
}

/* =========================
   INIT
========================= */

(async function init() {
  // Initialize theme first
  initTheme();
  initCalendar();

  // With httpOnly cookies, we can't check token in JS.
  // Try to load user data; if unauthorized, show auth screen.
  try {
    await loadMe();
  } catch {
    showAuth();
  }
})();

// Signal that app is fully initialized for E2E tests
window.appReady = true;