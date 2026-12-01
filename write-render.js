const fs = require('fs');
const content = `"use strict";

import { getTasks } from "./tasks.js";
import { showToast } from "./notifications.js";
import { updateCharts } from "./charts.js";
import { setupDragAndDrop } from "./drag-drop.js";

const $ = (selector) => document.querySelector(selector);

export function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&")
    .replaceAll("<", "<")
    .replaceAll(">", ">")
    .replaceAll('"', """)
    .replaceAll("'", "&#039;");
}

function formatDate(date) {
  if (!date) return "";
  const [year, month, day] = String(date).slice(0, 10).split("-");
  return \`${day}/${month}/${year}\`;
}

function getDateStatus(date) {
  if (!date) return "normal";
  const due = new Date(\`${String(date).slice(0, 10)}T23:59:59\`);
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
    return \`<span class="badge overdue">⚠ Atrasada · ${date}</span>\`;
  }
  if (status === "soon" && !task.completed) {
    return \`<span class="badge due-soon">⏰ ${date}</span>\`;
  }
  return \`<span class="badge">📅 ${date}</span>\`;
}

function priorityLabel(priority) {
  return { low: "Baixa", medium: "Média", high: "Alta" }[priority] || priority;
}

function createTaskCard(task) {
  return \`
    <article
      class="task-card ${task.completed ? "done" : ""}"
      draggable="true"
      data-task-id="${task.id}"
    >
      <div
        class="drag-handle"
        title="Arrastar tarefa"
        aria-label="Arrastar tarefa"
      >
        ⋮⋮
      </div>
      <input
        class="check"
        type="checkbox"
        data-action="toggle"
        data-id="${task.id}"
        ${task.completed ? "checked" : ""}
        aria-label="Concluir tarefa"
      >
      <div>
        <h3>${escapeHtml(task.title)}</h3>
        <p class="task-description">${escapeHtml(task.description || "Sem descrição.")}</p>
        <div class="meta">
          <span class="badge priority-${task.priority}">${priorityLabel(task.priority)}</span>
          ${dueBadge(task)}
          <span class="badge">${task.completed ? "Concluída" : "Pendente"}</span>
        </div>
      </div>
      <div class="task-actions">
        <button type="button" data-action="edit" data-id="${task.id}">Editar</button>
        <button type="button" data-action="delete" data-id="${task.id}">Excluir</button>
      </div>
    </article>
  \`;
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
      : \`<div class="empty">Nenhuma tarefa pendente.</div>\`;
  }
  if (doneList) {
    doneList.innerHTML = done.length
      ? done.map(createTaskCard).join("")
      : \`<div class="empty">Nenhuma tarefa concluída.</div>\`;
  }

  const pendingCount = $("#pending-count");
  const doneCount = $("#done-count");
  if (pendingCount) pendingCount.textContent = pending.length;
  if (doneCount) doneCount.textContent = done.length;

  const emptyState = $("#empty-state");
  if (emptyState) emptyState.classList.toggle("hidden", visible.length !== 0);

  setupDragAndDrop();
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
}

// Re-export updateCharts from charts.js
export { updateCharts };
`;

fs.writeFileSync('c:/Users/Jonas Sousa/Desktop/TESTES E PORTIFÓLIO/nexora/public/js/render.js', content, 'utf8');
console.log('File written successfully');