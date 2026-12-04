// Funções puras de data, calendário e lembretes.
// Ficam em .mjs, sem acesso ao DOM, para poderem ser testadas no Node.

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

const pad = (value) => String(value).padStart(2, "0");

/** "2026-12-04" a partir de uma data local (sem passar por UTC). */
export function toDateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Converte "2026-12-04" em uma data local à meia-noite. */
export function parseDateKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function todayKey(now = new Date()) {
  return toDateKey(now);
}

export function addDaysToKey(key, amount) {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + amount);
  return toDateKey(date);
}

/** Dia de vencimento da tarefa como "AAAA-MM-DD", ou null se não houver. */
export function taskDueKey(task) {
  if (!task?.due_date) return null;
  const key = String(task.due_date).slice(0, 10);
  return DATE_KEY.test(key) ? key : null;
}

export function groupTasksByDate(tasks) {
  const groups = new Map();

  for (const task of tasks) {
    const key = taskDueKey(task);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(task);
  }

  return groups;
}

/** 42 células (6 semanas, começando no domingo) para o mês informado. */
export function buildMonthGrid(year, month) {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  const cells = [];

  for (let index = 0; index < 42; index += 1) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);

    cells.push({
      key: toDateKey(date),
      day: date.getDate(),
      inMonth: date.getMonth() === month
    });
  }

  return cells;
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** Ex.: "Dezembro de 2026". */
export function monthLabel(year, month) {
  return capitalize(
    new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" })
      .format(new Date(year, month, 1))
  );
}

/** Ex.: "Sexta-feira, 4 de dezembro". */
export function longDateLabel(key) {
  return capitalize(
    new Intl.DateTimeFormat("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long"
    }).format(parseDateKey(key))
  );
}

/**
 * Decide quais lembretes mostrar agora.
 * - atrasada: vencimento antes de hoje
 * - hoje / amanhã: vencimento nesses dias
 * Tarefas concluídas ou sem prazo são ignoradas, e cada lembrete só
 * aparece uma vez por dia (controlado por `alreadySent`).
 */
export function planReminders(tasks, now = new Date(), alreadySent = new Set()) {
  const today = todayKey(now);
  const tomorrow = addDaysToKey(today, 1);
  const reminders = [];

  for (const task of tasks) {
    if (task.completed) continue;

    const due = taskDueKey(task);
    if (!due) continue;

    let kind = null;
    if (due < today) kind = "overdue";
    else if (due === today) kind = "today";
    else if (due === tomorrow) kind = "tomorrow";
    if (!kind) continue;

    const id = `${kind}:${task.id}:${today}`;
    if (alreadySent.has(id)) continue;

    reminders.push({
      id,
      kind,
      taskId: task.id,
      title: {
        overdue: "Tarefa atrasada",
        today: "Vence hoje",
        tomorrow: "Vence amanhã"
      }[kind],
      message: task.title
    });
  }

  // atrasadas primeiro, depois hoje, depois amanhã
  const order = { overdue: 0, today: 1, tomorrow: 2 };
  return reminders.sort((a, b) => order[a.kind] - order[b.kind]);
}
