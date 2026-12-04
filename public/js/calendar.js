"use strict";

import { getFilteredTasks, escapeHtml } from "./render.js";
import { findTask } from "./tasks.js";
import { openTaskDialog } from "./dialog.js";
import {
  buildMonthGrid,
  groupTasksByDate,
  monthLabel,
  longDateLabel,
  todayKey,
  parseDateKey
} from "./dates.mjs";

const VIEW_KEY = "nexora-view";
const MAX_CHIPS = 3;
const PRIORITY_LABEL = { low: "Baixa", medium: "Média", high: "Alta" };

const today = parseDateKey(todayKey());
let year = today.getFullYear();
let month = today.getMonth();
let selectedKey = todayKey();

const $ = (selector) => document.querySelector(selector);

function readView() {
  try {
    return localStorage.getItem(VIEW_KEY) === "calendar" ? "calendar" : "list";
  } catch {
    return "list";
  }
}

export function getView() {
  return $("#app-screen")?.dataset.view === "calendar" ? "calendar" : "list";
}

export function setView(view) {
  const next = view === "calendar" ? "calendar" : "list";
  const screen = $("#app-screen");
  if (screen) screen.dataset.view = next;

  document.querySelectorAll("[data-view-toggle]").forEach((button) => {
    const active = button.dataset.viewToggle === next;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  try {
    localStorage.setItem(VIEW_KEY, next);
  } catch {
    /* sem armazenamento: não lembra a escolha */
  }

  if (next === "calendar") renderCalendar();
}

function taskChip(task) {
  return `
    <span class="cal-chip priority-${task.priority} ${task.completed ? "done" : ""}" title="${escapeHtml(task.title)}">
      ${escapeHtml(task.title)}
    </span>
  `;
}

function dayCell(cell, tasks, nowKey) {
  const classes = ["calendar-day"];
  if (!cell.inMonth) classes.push("outside");
  if (cell.key === nowKey) classes.push("today");
  if (cell.key === selectedKey) classes.push("selected");
  if (tasks.length) classes.push("has-tasks");

  const pending = tasks.filter((task) => !task.completed).length;
  const overdue = cell.key < nowKey && pending > 0;
  if (overdue) classes.push("overdue");

  const label = `${longDateLabel(cell.key)}, ${tasks.length === 0
    ? "sem tarefas"
    : `${tasks.length} tarefa${tasks.length > 1 ? "s" : ""}`}`;

  const visible = tasks.slice(0, MAX_CHIPS).map(taskChip).join("");
  const extra = tasks.length > MAX_CHIPS
    ? `<span class="cal-more">+${tasks.length - MAX_CHIPS}</span>`
    : "";

  return `
    <button type="button" class="${classes.join(" ")}" data-date="${cell.key}"
      aria-label="${escapeHtml(label)}" aria-pressed="${cell.key === selectedKey}">
      <span class="cal-number">${cell.day}</span>
      <span class="cal-chips">${visible}${extra}</span>
      ${tasks.length ? `<span class="cal-dots" aria-hidden="true">${tasks.slice(0, 4)
        .map((task) => `<i class="priority-${task.priority}"></i>`).join("")}</span>` : ""}
    </button>
  `;
}

function renderDetail(tasks) {
  const detail = $("#calendar-detail");
  if (!detail) return;

  const items = tasks.length
    ? tasks.map((task) => `
        <li class="cal-task priority-${task.priority} ${task.completed ? "done" : ""}">
          <button type="button" class="cal-task-open" data-cal-task="${task.id}">
            <strong>${escapeHtml(task.title)}</strong>
            <span>${PRIORITY_LABEL[task.priority] || ""}${task.completed ? " · Concluída" : ""}</span>
          </button>
        </li>`).join("")
    : `<li class="cal-empty">Nenhuma tarefa neste dia.</li>`;

  detail.innerHTML = `
    <div class="cal-detail-head">
      <h3>${escapeHtml(longDateLabel(selectedKey))}</h3>
      <button type="button" class="btn btn-primary cal-new" data-cal-new>+ Nova tarefa neste dia</button>
    </div>
    <ul class="cal-task-list">${items}</ul>
  `;
}

export function renderCalendar() {
  const grid = $("#calendar-grid");
  if (!grid) return;

  const title = $("#calendar-title");
  if (title) title.textContent = monthLabel(year, month);

  const byDate = groupTasksByDate(getFilteredTasks());
  const nowKey = todayKey();

  grid.innerHTML = buildMonthGrid(year, month)
    .map((cell) => dayCell(cell, byDate.get(cell.key) || [], nowKey))
    .join("");

  renderDetail(byDate.get(selectedKey) || []);
}

function shiftMonth(delta) {
  const target = new Date(year, month + delta, 1);
  year = target.getFullYear();
  month = target.getMonth();
  renderCalendar();
}

function goToToday() {
  const now = parseDateKey(todayKey());
  year = now.getFullYear();
  month = now.getMonth();
  selectedKey = todayKey();
  renderCalendar();
}

export function initCalendar() {
  document.querySelectorAll("[data-view-toggle]").forEach((button) => {
    button.addEventListener("click", () => setView(button.dataset.viewToggle));
  });

  $("#calendar-view")?.addEventListener("click", (event) => {
    const nav = event.target.closest("[data-cal-nav]");
    if (nav) {
      if (nav.dataset.calNav === "prev") shiftMonth(-1);
      if (nav.dataset.calNav === "next") shiftMonth(1);
      if (nav.dataset.calNav === "today") goToToday();
      return;
    }

    const day = event.target.closest("[data-date]");
    if (day) {
      selectedKey = day.dataset.date;
      const picked = parseDateKey(selectedKey);
      // clicar num dia de outro mês leva para aquele mês
      if (picked.getMonth() !== month || picked.getFullYear() !== year) {
        year = picked.getFullYear();
        month = picked.getMonth();
      }
      renderCalendar();
      return;
    }

    const open = event.target.closest("[data-cal-task]");
    if (open) {
      const task = findTask(Number(open.dataset.calTask));
      if (task) openTaskDialog(task);
      return;
    }

    if (event.target.closest("[data-cal-new]")) {
      openTaskDialog();
      document.getElementById("task-due-date").value = selectedKey;
    }
  });

  setView(readView());
}
