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
  getFilteredTasks
} from "./render.js";
import { updateCharts as updateChartsFn, destroyCharts } from "./charts.js";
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

// Make functions globally available for inline handlers (if any remain)
// and for modules that need them
window.currentUser = null;

// Expose key functions to window for E2E testing
window.showApp = showApp;
window.loadTasks = loadTasks;
window.showAuth = showAuth;
window.setAuthMode = setAuthMode;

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
  try {
    await login(
      document.getElementById("login-email").value,
      document.getElementById("login-password").value
    );
  } catch (error) {
    showToast(error.message);
  }
});

/* REGISTER */
document.getElementById("register-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  try {
    await register(
      document.getElementById("register-name").value,
      document.getElementById("register-email").value,
      document.getElementById("register-password").value
    );
  } catch (error) {
    showToast(error.message);
  }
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

/* CHECKBOX (toggle) */
document.getElementById("app-screen")?.addEventListener("change", async event => {
  const input = event.target.closest('[data-action="toggle"]');
  if (!input) return;
  await toggleTask(Number(input.dataset.id));
  await loadTasks();
});

/* NOTIFICATION UI */
document.getElementById("notification-btn")?.addEventListener("click", event => {
  event.stopPropagation();
  document.getElementById("notification-panel")?.classList.toggle("hidden");
});

document.getElementById("enable-notifications")?.addEventListener("click", enableBrowserNotifications);

document.addEventListener("click", event => {
  const wrapper = event.target.closest(".notification-wrapper");
  if (!wrapper) {
    document.getElementById("notification-panel")?.classList.add("hidden");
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