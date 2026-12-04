"use strict";

import { getTasks, getCurrentUser } from "./tasks.js";
import { escapeHtml } from "./render.js";
import { planReminders, todayKey } from "./dates.mjs";

const REMINDERS_KEY = "nexora-reminders";
const SENT_KEY = "nexora-notified";
const CHECK_INTERVAL_MS = 60 * 1000;
const MAX_INDIVIDUAL = 3;

/* =========================
   TOAST
========================= */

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

/* =========================
   ARMAZENAMENTO (por navegador)
========================= */

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* sem armazenamento: segue sem lembrar */
  }
}

const remindersEnabled = () => readStorage(REMINDERS_KEY) !== "off";

function loadSent() {
  try {
    const saved = JSON.parse(readStorage(SENT_KEY) || "null");
    if (saved?.day === todayKey() && Array.isArray(saved.ids)) {
      return new Set(saved.ids);
    }
  } catch {
    /* valor corrompido: recomeça */
  }
  return new Set();
}

function saveSent(sent) {
  writeStorage(SENT_KEY, JSON.stringify({ day: todayKey(), ids: [...sent] }));
}

/* =========================
   PAINEL DE AVISOS
========================= */

const PANEL_TEXT = {
  overdue: (title) => `${title} está atrasada.`,
  today: (title) => `${title} vence hoje.`,
  tomorrow: (title) => `${title} vence amanhã.`
};

export function getNotifications() {
  return planReminders(getTasks(), new Date()).map((item) => ({
    kind: item.kind,
    taskId: item.taskId,
    type: item.kind === "overdue" ? "danger" : "warning",
    icon: item.kind === "overdue" ? "⚠" : "⏰",
    title: item.kind === "overdue" ? "Tarefa atrasada" : item.title,
    message: PANEL_TEXT[item.kind](item.message)
  }));
}

function permissionState() {
  if (!("Notification" in window)) return "unsupported";
  return Notification.permission; // default | granted | denied
}

function refreshEnableButton() {
  const button = document.getElementById("enable-notifications");
  if (!button) return;

  const state = permissionState();
  let label = "Ativar";
  let title = "Receber avisos de prazos no navegador";

  if (state === "unsupported") {
    label = "Indisponível";
    title = "Este navegador não suporta notificações";
  } else if (state === "denied") {
    label = "Bloqueadas";
    title = "Libere as notificações nas configurações do site (ícone de cadeado)";
  } else if (state === "granted") {
    label = remindersEnabled() ? "Pausar" : "Retomar";
    title = remindersEnabled()
      ? "Os avisos estão ativos enquanto o Nexora estiver aberto"
      : "Os avisos estão pausados";
  }

  button.textContent = label;
  button.title = title;
  button.disabled = state === "unsupported" || state === "denied";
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

  refreshEnableButton();

  if (list) {
    list.innerHTML = count
      ? notifications.map((item) => `
        <div class="notification-item ${item.type === "warning" ? "warning" : ""}">
          <div class="notification-icon">${item.icon}</div>
          <div>
            <strong>${escapeHtml(item.title)}</strong>
            <p>${escapeHtml(item.message)}</p>
          </div>
        </div>
      `).join("")
      : `<div class="notification-empty">Nenhuma notificação.</div>`;
  }

  // sempre que as tarefas mudam, vê se há algo novo para avisar
  checkReminders();
}

/* =========================
   NOTIFICAÇÕES DO NAVEGADOR
========================= */

function pushNotification(title, body, tag) {
  try {
    const notification = new Notification(title, {
      body,
      tag,
      icon: "/nexora-logo.png"
    });

    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch (error) {
    console.error("Não foi possível exibir a notificação:", error);
  }
}

/**
 * Avisa sobre tarefas atrasadas e com prazo hoje/amanhã.
 * Cada aviso aparece uma vez por dia. Só funciona com o Nexora aberto
 * (uma aba aberta, mesmo em segundo plano) e com a permissão concedida.
 */
export function checkReminders() {
  if (permissionState() !== "granted" || !remindersEnabled()) return;
  if (document.getElementById("app-screen")?.classList.contains("hidden")) return;

  // os registros são separados por usuário, caso duas pessoas usem o mesmo navegador
  const prefix = `${getCurrentUser()?.id ?? "me"}|`;
  const sent = loadSent();
  const scoped = new Set(
    [...sent].filter((id) => id.startsWith(prefix)).map((id) => id.slice(prefix.length))
  );

  const fresh = planReminders(getTasks(), new Date(), scoped);
  if (!fresh.length) return;

  if (fresh.length <= MAX_INDIVIDUAL) {
    fresh.forEach((item) => {
      pushNotification(`Nexora — ${item.title}`, item.message, `nexora-${item.id}`);
    });
  } else {
    const overdue = fresh.filter((item) => item.kind === "overdue").length;
    const upcoming = fresh.length - overdue;
    const parts = [];
    if (overdue) parts.push(`${overdue} atrasada${overdue > 1 ? "s" : ""}`);
    if (upcoming) parts.push(`${upcoming} com prazo próximo`);
    pushNotification("Nexora — Suas tarefas", parts.join(" e "), "nexora-summary");
  }

  fresh.forEach((item) => sent.add(`${prefix}${item.id}`));
  saveSent(sent);
}

export function sendBrowserNotifications() {
  checkReminders();
}

export async function enableBrowserNotifications() {
  const state = permissionState();

  if (state === "unsupported") {
    showToast("Seu navegador não suporta notificações.");
    return;
  }

  if (state === "granted") {
    // alterna entre pausar e retomar
    const next = remindersEnabled() ? "off" : "on";
    writeStorage(REMINDERS_KEY, next);
    showToast(next === "off" ? "Lembretes pausados." : "Lembretes retomados.");
    refreshEnableButton();
    if (next === "on") checkReminders();
    return;
  }

  if (state === "denied") {
    showToast("Notificações bloqueadas. Libere nas configurações do site.");
    return;
  }

  const permission = await Notification.requestPermission();

  if (permission === "granted") {
    writeStorage(REMINDERS_KEY, "on");
    showToast("Notificações ativadas.");
    pushNotification(
      "Nexora — Notificações ativadas",
      "Você será avisado sobre tarefas atrasadas e com prazo próximo.",
      "nexora-welcome"
    );
    checkReminders();
  } else {
    showToast("Permissão de notificações não concedida.");
  }

  refreshEnableButton();
}

/* =========================
   VERIFICAÇÃO PERIÓDICA
========================= */

let timerStarted = false;

function startReminderTimer() {
  if (timerStarted) return;
  timerStarted = true;

  setInterval(checkReminders, CHECK_INTERVAL_MS);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkReminders();
  });
}

startReminderTimer();
