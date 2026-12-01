"use strict";

import { getTasks } from "./tasks.js";
import { escapeHtml } from "./render.js";

export function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

export function getNotifications() {
  const notifications = [];
  const now = new Date();
  // Use date-only comparison to avoid timezone issues
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  getTasks().forEach(task => {
    if (task.completed || !task.due_date) return;
    // Parse due_date as date-only (YYYY-MM-DD) to avoid timezone issues
    const dueStr = String(task.due_date).slice(0, 10);
    const [year, month, day] = dueStr.split('-').map(Number);
    const due = new Date(year, month - 1, day); // month is 0-indexed
    if (due < today) {
      notifications.push({
        type: "danger",
        icon: "⚠",
        title: "Tarefa atrasada",
        message: `${task.title} está atrasada.`
      });
      return;
    }
    if (due <= tomorrow) {
      notifications.push({
        type: "warning",
        icon: "⏰",
        title: "Prazo próximo",
        message: `${task.title} vence em breve.`
      });
    }
  });
  return notifications;
}

export function updateNotifications() {
  const notifications = getNotifications();
  const count = notifications.length;

  const countElement = document.getElementById("notification-count");
  const summary = document.getElementById("notification-summary");
  const list = document.getElementById("notification-list");

  if (countElement) {
    countElement.textContent = count > 9 ? "9+" : count;
    countElement.classList.toggle("hidden", count === 0);
  }
  if (summary) {
    summary.textContent = count === 0 ? "Tudo tranquilo" : `${count} aviso${count > 1 ? "s" : ""}`;
  }
  if (!list) return;

  if (!count) {
    list.innerHTML = `<div class="notification-empty">Nenhuma notificação.</div>`;
    return;
  }

  list.innerHTML = notifications.map(item => `
    <div class="notification-item ${item.type === "warning" ? "warning" : ""}">
      <div class="notification-icon">${item.icon}</div>
      <div>
        <strong>${escapeHtml(item.title)}</strong>
        <p>${escapeHtml(item.message)}</p>
      </div>
    </div>
  `).join("");
}

export async function enableBrowserNotifications() {
  if (!("Notification" in window)) {
    showToast("Seu navegador não suporta notificações.");
    return;
  }
  const permission = await Notification.requestPermission();
  if (permission === "granted") {
    showToast("Notificações ativadas.");
    sendBrowserNotifications();
  } else {
    showToast("Permissão de notificações não concedida.");
  }
}

export function sendBrowserNotifications() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const notifications = getNotifications();
  if (!notifications.length) return;
  const first = notifications[0];
  new Notification(`Nexora — ${first.title}`, {
    body: first.message,
    icon: "/nexora-logo.png"
  });
}