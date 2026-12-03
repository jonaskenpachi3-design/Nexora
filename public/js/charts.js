"use strict";

import { getTasks } from "./tasks.js";

let statusChart = null;
let priorityChart = null;

function getChartColors() {
  const isDark = document.documentElement.getAttribute("data-theme") !== "light";
  return {
    text: isDark ? "#8fa1bd" : "#475569",
    grid: isDark ? "rgba(148,163,184,.08)" : "rgba(15,23,42,.06)",
    surface: isDark ? "#0c192c" : "#ffffff",
    border: isDark ? "#1d2d44" : "#e2e8f0"
  };
}

function updateChartEmptyStates(hasData) {
  const statusEmpty = document.getElementById("status-chart-empty");
  const priorityEmpty = document.getElementById("priority-chart-empty");
  const statusCanvas = document.getElementById("status-chart");
  const priorityCanvas = document.getElementById("priority-chart");

  if (statusEmpty && statusCanvas) {
    statusEmpty.classList.toggle("hidden", hasData);
    statusCanvas.style.display = hasData ? "block" : "none";
  }
  if (priorityEmpty && priorityCanvas) {
    priorityEmpty.classList.toggle("hidden", hasData);
    priorityCanvas.style.display = hasData ? "block" : "none";
  }
}

export function updateCharts() {
  if (typeof Chart === "undefined") return;

  const tasks = getTasks();
  const pending = tasks.filter(t => !t.completed).length;
  const done = tasks.filter(t => t.completed).length;
  const low = tasks.filter(t => t.priority === "low").length;
  const medium = tasks.filter(t => t.priority === "medium").length;
  const high = tasks.filter(t => t.priority === "high").length;

  const hasData = tasks.length > 0;
  updateChartEmptyStates(hasData);

  if (!hasData) {
    // Destroy charts if they exist
    if (statusChart) { statusChart.destroy(); statusChart = null; }
    if (priorityChart) { priorityChart.destroy(); priorityChart = null; }
    return;
  }

  const colors = getChartColors();

  /* STATUS CHART */
  const statusCanvas = document.getElementById("status-chart");
  if (statusCanvas) {
    if (statusChart) statusChart.destroy();
    statusChart = new Chart(statusCanvas, {
      type: "doughnut",
      data: {
        labels: ["Pendentes", "Concluídas"],
        datasets: [{
          data: [pending, done],
          backgroundColor: [
            "rgba(245, 166, 35, 0.85)",
            "rgba(30, 201, 123, 0.85)"
          ],
          borderColor: colors.surface,
          borderWidth: 4,
          borderAlign: "inner"
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "70%",
        animation: {
          animateRotate: true,
          animateScale: true,
          duration: 800,
          easing: "easeOutQuart"
        },
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              color: colors.text,
              padding: 20,
              usePointStyle: true,
              pointStyle: "circle",
              font: { size: 12, weight: "500" }
            }
          },
          tooltip: {
            backgroundColor: colors.surface,
            titleColor: colors.text,
            bodyColor: colors.text,
            borderColor: colors.border,
            borderWidth: 1,
            padding: 12,
            cornerRadius: 8,
            displayColors: true
          }
        }
      }
    });
  }

  /* PRIORITY CHART */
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
          backgroundColor: [
            "rgba(30, 201, 123, 0.85)",
            "rgba(245, 166, 35, 0.85)",
            "rgba(255, 77, 90, 0.85)"
          ],
          borderColor: [
            "rgba(30, 201, 123, 1)",
            "rgba(245, 166, 35, 1)",
            "rgba(255, 77, 90, 1)"
          ],
          borderWidth: 1,
          borderRadius: 10,
          borderSkipped: false,
          maxBarThickness: 48
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 800,
          easing: "easeOutQuart"
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: colors.surface,
            titleColor: colors.text,
            bodyColor: colors.text,
            borderColor: colors.border,
            borderWidth: 1,
            padding: 12,
            cornerRadius: 8,
            displayColors: true,
            callbacks: {
              label: (context) => `${context.parsed.y} tarefa${context.parsed.y !== 1 ? "s" : ""}`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: colors.text, font: { size: 12, weight: "500" } },
            border: { display: false }
          },
          y: {
            beginAtZero: true,
            ticks: {
              precision: 0,
              color: colors.text,
              font: { size: 11 },
              stepSize: 1
            },
            grid: { color: colors.grid, drawBorder: false },
            border: { display: false }
          }
        }
      }
    });
  }
}

/* Re-render charts when theme changes */
export function onThemeChange() {
  updateCharts();
}

export function destroyCharts() {
  if (statusChart) { statusChart.destroy(); statusChart = null; }
  if (priorityChart) { priorityChart.destroy(); priorityChart = null; }
}