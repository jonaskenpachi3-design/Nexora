"use strict";

import { getEditingId, setEditingId, createTask, updateTask } from "./tasks.js";
import { loadTasks } from "./tasks.js";
import { showToast } from "./notifications.js";

export function openTaskDialog(task = null) {
  setEditingId(task?.id || null);
  document.getElementById("dialog-title").textContent = task ? "Editar tarefa" : "Nova tarefa";
  document.getElementById("task-id").value = task?.id || "";
  document.getElementById("task-title").value = task?.title || "";
  document.getElementById("task-description").value = task?.description || "";
  document.getElementById("task-priority").value = task?.priority || "medium";
  document.getElementById("task-due-date").value = task?.due_date ? task.due_date.slice(0, 10) : "";
  document.getElementById("task-dialog").showModal();
  document.getElementById("task-title").focus();
}

export function closeTaskDialog() {
  const dialog = document.getElementById("task-dialog");
  if (dialog?.open) dialog.close();
  setEditingId(null);
}

export async function handleTaskSubmit(event) {
  event.preventDefault();

  const payload = {
    title: document.getElementById("task-title").value.trim(),
    description: document.getElementById("task-description").value.trim(),
    priority: document.getElementById("task-priority").value,
    due_date: document.getElementById("task-due-date").value || null
  };

  if (!payload.title) {
    showToast("Digite um título para a tarefa.");
    return;
  }

  try {
    const editingId = getEditingId();
    if (editingId) {
      await updateTask(editingId, payload);
      showToast("Tarefa atualizada.");
    } else {
      await createTask(payload);
      showToast("Tarefa criada.");
    }
    closeTaskDialog();
    await loadTasks();
  } catch (error) {
    showToast(error.message);
  }
}