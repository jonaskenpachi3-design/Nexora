"use strict";

import { request } from "./api.js";
import { renderTasks, updateStats, updateCharts, updateNotifications } from "./render.js";

let tasks = [];
export let currentUser = null;
let editingId = null;
let draggedTaskId = null;

export function getTasks() {
  return tasks;
}

export function setTasks(newTasks) {
  tasks = newTasks;
}

export function getEditingId() {
  return editingId;
}

export function setEditingId(id) {
  editingId = id;
}

export function getDraggedTaskId() {
  return draggedTaskId;
}

export function setDraggedTaskId(id) {
  draggedTaskId = id;
}

export function getCurrentUser() {
  return currentUser;
}

export function setCurrentUser(user) {
  currentUser = user;
}

export async function loadTasks() {
  tasks = await request("/tasks");
  renderTasks();
  updateStats();
  updateCharts();
  updateNotifications();
}

export async function createTask(payload) {
  return await request("/tasks", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function updateTask(id, payload) {
  return await request(`/tasks/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export async function deleteTask(id) {
  return await request(`/tasks/${id}`, {
    method: "DELETE"
  });
}

export async function toggleTask(id) {
  return await request(`/tasks/${id}/toggle`, {
    method: "PATCH"
  });
}

export function findTask(id) {
  return tasks.find(item => item.id === id);
}