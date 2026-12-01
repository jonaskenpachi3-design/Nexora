"use strict";

import { getTasks, getDraggedTaskId, setDraggedTaskId } from "./tasks.js";
import { toggleTask, loadTasks } from "./tasks.js";
import { showToast } from "./notifications.js";

export function setupDragAndDrop() {
  const cards = document.querySelectorAll(".task-card");
  const zones = document.querySelectorAll(".drop-zone");

  cards.forEach(card => {
    card.addEventListener("dragstart", handleDragStart);
    card.addEventListener("dragend", handleDragEnd);
  });

  zones.forEach(zone => {
    zone.addEventListener("dragover", handleDragOver);
    zone.addEventListener("dragleave", handleDragLeave);
    zone.addEventListener("drop", handleDrop);
  });
}

function handleDragStart(event) {
  const card = event.currentTarget;
  setDraggedTaskId(Number(card.dataset.taskId));
  card.classList.add("dragging");
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", String(getDraggedTaskId()));
}

function handleDragEnd(event) {
  event.currentTarget.classList.remove("dragging");
  setDraggedTaskId(null);
  document.querySelectorAll(".drop-zone").forEach(zone => zone.classList.remove("drag-target"));
  document.querySelectorAll(".task-column").forEach(col => col.classList.remove("drag-over"));
}

function handleDragOver(event) {
  event.preventDefault();
  const zone = event.currentTarget;
  zone.classList.add("drag-target");
  const column = zone.closest(".task-column");
  if (column) column.classList.add("drag-over");
  event.dataTransfer.dropEffect = "move";
}

function handleDragLeave(event) {
  const zone = event.currentTarget;
  if (!zone.contains(event.relatedTarget)) {
    zone.classList.remove("drag-target");
    const column = zone.closest(".task-column");
    if (column) column.classList.remove("drag-over");
  }
}

async function handleDrop(event) {
  event.preventDefault();
  const zone = event.currentTarget;
  const status = zone.dataset.dropStatus;
  const id = Number(event.dataTransfer.getData("text/plain")) || getDraggedTaskId();

  zone.classList.remove("drag-target");
  const column = zone.closest(".task-column");
  if (column) column.classList.remove("drag-over");

  if (!id) return;

  const task = getTasks().find(item => item.id === id);
  if (!task) return;

  const shouldComplete = status === "done";
  if (Boolean(task.completed) === shouldComplete) return;

  try {
    await toggleTask(id);
    showToast(shouldComplete ? "Tarefa concluída." : "Tarefa reaberta.");
    await loadTasks();
  } catch (error) {
    showToast(error.message);
  }
}