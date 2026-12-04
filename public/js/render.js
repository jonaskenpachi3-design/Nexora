"use strict";

import { getTasks } from "./tasks.js";
import { showToast } from "./notifications.js";
import { updateCharts } from "./charts.js";
import { setupDragAndDrop } from "./drag-drop.js";
import { renderCalendar } from "./calendar.js";

const $ = (selector) => document.querySelector(selector);

export function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDate(date) {
  if (!date) return "";
  const [year, month, day] = String(date).slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

function getDateStatus(date) {
  if (!date) return "normal";
  const due = new Date(`${String(date).slice(0, 10)}T23:59:59`);
  const now = new Date();
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (due < now) return "overdue";
  if (due <= tomorrow) return "soon";
  return "normal";
}

function dueBadge(task) {
  if (!task.due_date) return "";
  const status = getDateStatus(task.due_date);
  const date = formatDate(task.due_date);
  if (status === "overdue" && !task.completed) {
    return `<span class="badge badge-danger">⚠ Atrasada · ${date}</span>`;
  }
  if (status === "soon" && !task.completed) {
    return `<span class="badge badge-warning">⏰ ${date}</span>`;
  }
  return `<span class="badge badge-outline">📅 ${date}</span>`;
}

function priorityLabel(priority) {
  return { low: "Baixa", medium: "Média", high: "Alta" }[priority] || priority;
}

function priorityBadgeClass(priority) {
  return `badge-priority-${priority}`;
}

function statusBadgeClass(completed) {
  return completed ? "badge-status-done" : "badge-status-pending";
}

function statusLabel(completed) {
  return completed ? "Concluída" : "Pendente";
}

/**
 * Create a single task card with the new design
 */
function createTaskCard(task) {
  const priorityClasses = {
    high: "priority-high",
    medium: "priority-medium",
    low: "priority-low"
  };

  return `
    <article
      class="task-card ${task.completed ? "completed" : ""} ${priorityClasses[task.priority] || "priority-medium"}"
      draggable="true"
      data-task-id="${task.id}"
      data-priority="${task.priority}"
    >
      <!-- Drag Handle -->
      <button
        class="drag-handle"
        type="button"
        aria-label="Arrastar tarefa"
        title="Arrastar tarefa"
        tabindex="-1"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/></svg>
      </button>

      <!-- Custom Checkbox -->
      <label class="checkbox-wrapper task-checkbox" data-action="toggle">
        <input
          type="checkbox"
          class="sr-only"
          data-action="toggle"
          data-id="${task.id}"
          ${task.completed ? "checked" : ""}
          aria-label="${task.completed ? "Marcar como pendente" : "Marcar como concluída"}"
        >
        <span class="checkbox-custom" aria-hidden="true"></span>
      </label>

      <!-- Task Content -->
      <div class="task-content">
        <div class="task-header">
          <h3 class="task-title">${escapeHtml(task.title)}</h3>
        </div>
        <p class="task-description">${escapeHtml(task.description || "Sem descrição.")}</p>
        <div class="task-meta">
          <span class="badge ${priorityBadgeClass(task.priority)}">${priorityLabel(task.priority)}</span>
          ${dueBadge(task)}
          <span class="badge ${statusBadgeClass(task.completed)}">${statusLabel(task.completed)}</span>
        </div>
      </div>

      <!-- Task Actions -->
      <div class="task-actions">
        <button
          type="button"
          class="task-action-btn edit"
          data-action="edit"
          data-id="${task.id}"
          aria-label="Editar tarefa"
          title="Editar"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
        <button
          type="button"
          class="task-action-btn delete"
          data-action="delete"
          data-id="${task.id}"
          aria-label="Excluir tarefa"
          title="Excluir"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
        </button>
      </div>
    </article>
  `;
}

/**
 * Create skeleton cards for loading state
 */
function createSkeletonCard() {
  return `
    <article class="skeleton-card">
      <div class="skeleton-checkbox"></div>
      <div>
        <div class="skeleton-title"></div>
        <div class="skeleton-desc"></div>
        <div class="skeleton-meta">
          <div class="skeleton-badge"></div>
          <div class="skeleton-badge"></div>
          <div class="skeleton-badge"></div>
        </div>
      </div>
      <div class="skeleton-actions">
        <div class="skeleton-action"></div>
        <div class="skeleton-action"></div>
      </div>
    </article>
  `;
}

export function getFilteredTasks() {
  const search = $("#search-input")?.value.trim().toLowerCase() || "";
  const filter = $("#filter-select")?.value || "all";
  return getTasks().filter(task => {
    const matchesSearch = task.title.toLowerCase().includes(search) ||
      (task.description || "").toLowerCase().includes(search);
    const matchesFilter = filter === "all" ||
      (filter === "pending" && !task.completed) ||
      (filter === "done" && task.completed) ||
      (filter === "high" && task.priority === "high");
    return matchesSearch && matchesFilter;
  });
}

export function renderTasks() {
  const visible = getFilteredTasks();
  const pending = visible.filter(task => !task.completed);
  const done = visible.filter(task => task.completed);

  const pendingList = $("#pending-list");
  const doneList = $("#done-list");

  if (pendingList) {
    pendingList.innerHTML = pending.length
      ? pending.map(createTaskCard).join("")
      : `<div class="empty-state" style="grid-column: 1 / -1;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg><h3>Nenhuma tarefa pendente</h3><p>Tudo certo por aqui! Aproveite o momento.</p></div>`;
  }
  if (doneList) {
    doneList.innerHTML = done.length
      ? done.map(createTaskCard).join("")
      : `<div class="empty-state" style="grid-column: 1 / -1;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="20 6 9 17 4 12"/></svg><h3>Nenhuma tarefa concluída</h3><p>Conclua tarefas para vê-las aqui.</p></div>`;
  }

  const pendingCount = $("#pending-count");
  const doneCount = $("#done-count");
  if (pendingCount) pendingCount.textContent = pending.length;
  if (doneCount) doneCount.textContent = done.length;

  const emptyState = $("#empty-state");
  if (emptyState) emptyState.classList.toggle("hidden", visible.length !== 0);

  setupDragAndDrop();
  renderCalendar();
}

/**
 * Render skeleton loading cards
 */
export function renderSkeleton(count = 4) {
  const pendingList = $("#pending-list");
  const doneList = $("#done-list");

  if (pendingList) {
    pendingList.innerHTML = Array(count).fill(createSkeletonCard()).join("");
  }
  if (doneList) {
    doneList.innerHTML = "";
  }

  const pendingCount = $("#pending-count");
  const doneCount = $("#done-count");
  if (pendingCount) pendingCount.textContent = "—";
  if (doneCount) doneCount.textContent = "—";

  const emptyState = $("#empty-state");
  if (emptyState) emptyState.classList.add("hidden");
}

export function updateStats() {
  const tasks = getTasks();
  const total = tasks.length;
  const pending = tasks.filter(t => !t.completed).length;
  const done = tasks.filter(t => t.completed).length;
  const high = tasks.filter(t => t.priority === "high" && !t.completed).length;

  const statTotal = $("#stat-total");
  const statPending = $("#stat-pending");
  const statDone = $("#stat-done");
  const statHigh = $("#stat-high");

  if (statTotal) statTotal.textContent = total;
  if (statPending) statPending.textContent = pending;
  if (statDone) statDone.textContent = done;
  if (statHigh) statHigh.textContent = high;

  // Update trends (could be enhanced with historical data)
  updateStatTrends(total, pending, done, high);
}

function updateStatTrends(total, pending, done, high) {
  // For now, show neutral trends. Could be enhanced with weekly comparison
  const trends = {
    "stat-total-trend": "neutral",
    "stat-pending-trend": pending > 0 ? "neutral" : "positive",
    "stat-done-trend": done > 0 ? "positive" : "neutral",
    "stat-high-trend": high > 0 ? "warning" : "neutral"
  };

  const trendLabels = {
    positive: { text: "↑ Esta semana", class: "positive" },
    negative: { text: "↓ Esta semana", class: "negative" },
    warning: { text: "⚠ Atenção", class: "negative" },
    neutral: { text: "—", class: "neutral" }
  };

  Object.entries(trends).forEach(([id, type]) => {
    const el = $(`#${id}`);
    if (el) {
      el.textContent = trendLabels[type].text;
      el.className = `stat-trend ${trendLabels[type].class}`;
    }
  });
}

// Re-export updateCharts from charts.js
export { updateCharts };
// Re-export updateNotifications from notifications.js (for backward compatibility with cached main.js)
export { updateNotifications } from "./notifications.js";