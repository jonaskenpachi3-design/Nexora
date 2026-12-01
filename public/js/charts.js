"use strict";

import { getTasks } from "./tasks.js";

let statusChart = null;
let priorityChart = null;

export function updateCharts() {
  if (typeof Chart === "undefined") return;

  const tasks = getTasks();
  const pending = tasks.filter(t => !t.completed).length;
  const done = tasks.filter(t => t.completed).length;
  const low = tasks.filter(t => t.priority === "low").length;
  const medium = tasks.filter(t => t.priority === "medium").length;
  const high = tasks.filter(t => t.priority === "high").length;

  /* STATUS */
  const statusCanvas = document.getElementById("status-chart");
  if (statusCanvas) {
    if (statusChart) statusChart.destroy();
    statusChart = new Chart(statusCanvas, {
      type: "doughnut",
      data: {
        labels: ["Pendentes", "Concluídas"],
        datasets: [{
          data: [pending, done],
          backgroundColor: ["#f6b84b", "#35d49a"],
          borderColor: "#0c192c",
          borderWidth: 5
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "68%",
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: "#8fa1bd", padding: 18, usePointStyle: true }
          }
        }
      }
    });
  }

  /* PRIORITY */
  const priorityCanvas = document.getElementById("priority-chart");
  if (priorityCanvas) {
    if (priorityChart) priorityChart.destroy();
    priorityChart = new Chart(priorityCanvas, {
      type: "bar",
      data: {
        labels: ["Baixa", "Média", "Alta"],
        datasets: [{
          label: "Tarefas",
          data: [low, medium, high],
          backgroundColor: ["#35d49a", "#f6b84b", "#ff6b7a"],
          borderRadius: 8,
          borderSkipped: false
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { color: "#8fa1bd" } },
          y: {
            beginAtZero: true,
            ticks: { precision: 0, color: "#8fa1bd" },
            grid: { color: "rgba(148,163,184,.08)" }
          }
        }
      }
    });
  }
}

export function destroyCharts() {
  if (statusChart) { statusChart.destroy(); statusChart = null; }
  if (priorityChart) { priorityChart.destroy(); priorityChart = null; }
}