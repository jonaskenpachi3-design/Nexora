const test = require("node:test");
const assert = require("node:assert/strict");

const load = () => import("../public/js/dates.mjs");

test("toDateKey e parseDateKey são inversos e usam o dia local", async () => {
  const { toDateKey, parseDateKey } = await load();

  assert.equal(toDateKey(new Date(2026, 11, 4, 23, 59)), "2026-12-04");
  assert.equal(toDateKey(parseDateKey("2026-01-09")), "2026-01-09");
});

test("buildMonthGrid gera 42 células começando no domingo", async () => {
  const { buildMonthGrid } = await load();
  const grid = buildMonthGrid(2026, 11); // dezembro de 2026 começa numa terça

  assert.equal(grid.length, 42);
  assert.equal(grid[0].key, "2026-11-29");
  assert.equal(grid[0].inMonth, false);
  assert.equal(grid[2].key, "2026-12-01");
  assert.equal(grid[2].inMonth, true);
  assert.equal(grid.filter((cell) => cell.inMonth).length, 31);
  assert.equal(grid[41].key, "2027-01-09");
});

test("buildMonthGrid lida com fevereiro bissexto", async () => {
  const { buildMonthGrid } = await load();
  const inMonth = buildMonthGrid(2028, 1).filter((cell) => cell.inMonth);

  assert.equal(inMonth.length, 29);
});

test("groupTasksByDate agrupa por dia e ignora tarefas sem prazo", async () => {
  const { groupTasksByDate } = await load();
  const groups = groupTasksByDate([
    { id: 1, due_date: "2026-12-04" },
    { id: 2, due_date: "2026-12-04T00:00:00.000Z" },
    { id: 3, due_date: null },
    { id: 4, due_date: "lixo" }
  ]);

  assert.equal(groups.size, 1);
  assert.deepEqual(groups.get("2026-12-04").map((task) => task.id), [1, 2]);
});

test("planReminders classifica atrasadas, de hoje e de amanhã", async () => {
  const { planReminders } = await load();
  const now = new Date(2026, 11, 4, 9, 0);

  const reminders = planReminders(
    [
      { id: 1, title: "Amanhã", due_date: "2026-12-05", completed: false },
      { id: 2, title: "Atrasada", due_date: "2026-12-01", completed: false },
      { id: 3, title: "Hoje", due_date: "2026-12-04", completed: false },
      { id: 4, title: "Longe", due_date: "2026-12-20", completed: false },
      { id: 5, title: "Feita", due_date: "2026-12-01", completed: true },
      { id: 6, title: "Sem prazo", due_date: null, completed: false }
    ],
    now
  );

  assert.deepEqual(
    reminders.map((item) => [item.taskId, item.kind]),
    [[2, "overdue"], [3, "today"], [1, "tomorrow"]]
  );
});

test("planReminders não repete lembretes já enviados no dia", async () => {
  const { planReminders } = await load();
  const now = new Date(2026, 11, 4, 9, 0);
  const tasks = [{ id: 3, title: "Hoje", due_date: "2026-12-04", completed: false }];

  const first = planReminders(tasks, now);
  assert.equal(first.length, 1);

  const second = planReminders(tasks, now, new Set([first[0].id]));
  assert.equal(second.length, 0);

  // no dia seguinte a mesma tarefa vira "atrasada" e avisa de novo
  const nextDay = planReminders(tasks, new Date(2026, 11, 5, 9, 0), new Set([first[0].id]));
  assert.equal(nextDay.length, 1);
  assert.equal(nextDay[0].kind, "overdue");
});

test("rótulos em português com só a primeira letra maiúscula", async () => {
  const { monthLabel, longDateLabel } = await load();

  assert.equal(monthLabel(2026, 11), "Dezembro de 2026");
  assert.match(longDateLabel("2026-12-04"), /^Sexta-feira, 4 de dezembro$/);
});
