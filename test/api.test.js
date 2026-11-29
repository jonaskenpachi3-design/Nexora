/**
 * Testes de integração da API.
 * Usam o app real (Express, bcrypt, JWT) com um "banco" falso em memória,
 * então não precisam de PostgreSQL. Rodam com `npm test` após `npm install`.
 */
const test = require("node:test");
const assert = require("node:assert/strict");

const hasDependencies = (() => {
  try {
    require.resolve("express");
    require.resolve("bcryptjs");
    require.resolve("jsonwebtoken");
    require.resolve("cors");
    return true;
  } catch {
    return false;
  }
})();

const SECRET = "segredo-de-teste-com-mais-de-trinta-e-dois-caracteres";

function createFakePool() {
  const users = [];
  const tasks = [];
  let userSeq = 1;
  let taskSeq = 1;

  const clean = (sql) => sql.replace(/\s+/g, " ").trim();

  return {
    users,
    tasks,

    async query(rawSql, params = []) {
      const sql = clean(rawSql);

      if (sql === "SELECT 1") {
        return { rows: [{ "?column?": 1 }] };
      }

      if (sql.startsWith("SELECT id FROM users WHERE email")) {
        return { rows: users.filter((u) => u.email === params[0]).map((u) => ({ id: u.id })) };
      }

      if (sql.startsWith("INSERT INTO users")) {
        const user = {
          id: userSeq++,
          name: params[0],
          email: params[1],
          password_hash: params[2],
          created_at: new Date().toISOString()
        };
        users.push(user);
        return { rows: [{ id: user.id, name: user.name, email: user.email }] };
      }

      if (sql.startsWith("SELECT id, name, email, password_hash FROM users")) {
        return { rows: users.filter((u) => u.email === params[0]) };
      }

      if (sql.startsWith("SELECT id, name, email, created_at FROM users")) {
        return { rows: users.filter((u) => u.id === params[0]) };
      }

      if (sql.startsWith("SELECT id, title")) {
        return { rows: tasks.filter((t) => t.user_id === params[0]) };
      }

      if (sql.startsWith("INSERT INTO tasks")) {
        const task = {
          id: taskSeq++,
          user_id: params[0],
          title: params[1],
          description: params[2],
          priority: params[3],
          due_date: params[4],
          completed: false
        };
        tasks.push(task);
        return { rows: [task] };
      }

      if (sql.startsWith("UPDATE tasks SET title")) {
        const task = tasks.find((t) => t.id === params[4] && t.user_id === params[5]);
        if (!task) return { rows: [] };
        Object.assign(task, {
          title: params[0],
          description: params[1],
          priority: params[2],
          due_date: params[3]
        });
        return { rows: [task] };
      }

      if (sql.startsWith("UPDATE tasks SET completed")) {
        const task = tasks.find((t) => t.id === params[0] && t.user_id === params[1]);
        if (!task) return { rows: [] };
        task.completed = !task.completed;
        return { rows: [task] };
      }

      if (sql.startsWith("DELETE FROM tasks")) {
        const index = tasks.findIndex((t) => t.id === params[0] && t.user_id === params[1]);
        if (index === -1) return { rows: [] };
        const [removed] = tasks.splice(index, 1);
        return { rows: [{ id: removed.id }] };
      }

      throw new Error(`Consulta não prevista no teste: ${sql}`);
    }
  };
}

async function startServer(options = {}) {
  const { createApp } = require("../src/app");
  const { createRateLimiter } = require("../lib/rateLimit");

  const pool = createFakePool();

  const app = createApp({
    pool,
    jwtSecret: SECRET,
    authLimiter:
      options.authLimiter ||
      createRateLimiter({ windowMs: 60_000, max: 1000, message: "limite" })
  });

  const server = await new Promise((resolve) => {
    const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  async function api(method, path, { token, body, raw } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined || raw !== undefined) headers["Content-Type"] = "application/json";

    const response = await fetch(baseUrl + path, {
      method,
      headers,
      body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined
    });

    const text = await response.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* resposta não é JSON */ }

    return { status: response.status, headers: response.headers, json };
  }

  async function register(name, email) {
    const response = await api("POST", "/api/auth/register", {
      body: { name, email, password: "senha123" }
    });
    return response.json.token;
  }

  return {
    api,
    pool,
    register,
    close: () => new Promise((resolve) => server.close(resolve))
  };
}

test("API de integração", { skip: !hasDependencies && "dependências não instaladas (rode npm install)" }, async (t) => {
  await t.test("health check e cabeçalhos de segurança", async () => {
    const ctx = await startServer();
    try {
      const res = await ctx.api("GET", "/api/health");
      assert.equal(res.status, 200);
      assert.equal(res.json.database, "connected");
      assert.match(res.headers.get("content-security-policy"), /default-src 'self'/);
      assert.equal(res.headers.get("x-frame-options"), "DENY");
      assert.equal(res.headers.get("x-powered-by"), null);
    } finally {
      await ctx.close();
    }
  });

  await t.test("cadastro: valida, cria, impede e-mail repetido", async () => {
    const ctx = await startServer();
    try {
      const invalid = await ctx.api("POST", "/api/auth/register", {
        body: { name: "A", email: "invalido", password: "123456" }
      });
      assert.equal(invalid.status, 400);

      const ok = await ctx.api("POST", "/api/auth/register", {
        body: { name: "Jonas", email: "Jonas@Email.com", password: "senha123" }
      });
      assert.equal(ok.status, 201);
      assert.equal(ok.json.user.email, "jonas@email.com");
      assert.ok(ok.json.token);
      assert.notEqual(ctx.pool.users[0].password_hash, "senha123");

      const duplicate = await ctx.api("POST", "/api/auth/register", {
        body: { name: "Outro", email: "jonas@email.com", password: "senha123" }
      });
      assert.equal(duplicate.status, 409);
    } finally {
      await ctx.close();
    }
  });

  await t.test("login: senha certa entra, errada não", async () => {
    const ctx = await startServer();
    try {
      await ctx.register("Jonas", "jonas@email.com");

      const ok = await ctx.api("POST", "/api/auth/login", {
        body: { email: "JONAS@email.com", password: "senha123" }
      });
      assert.equal(ok.status, 200);
      assert.ok(ok.json.token);

      const wrong = await ctx.api("POST", "/api/auth/login", {
        body: { email: "jonas@email.com", password: "errada" }
      });
      assert.equal(wrong.status, 401);

      const unknown = await ctx.api("POST", "/api/auth/login", {
        body: { email: "ninguem@email.com", password: "senha123" }
      });
      assert.equal(unknown.status, 401);
      assert.equal(unknown.json.message, wrong.json.message);
    } finally {
      await ctx.close();
    }
  });

  await t.test("rotas protegidas exigem token válido", async () => {
    const ctx = await startServer();
    try {
      assert.equal((await ctx.api("GET", "/api/me")).status, 401);
      assert.equal((await ctx.api("GET", "/api/tasks")).status, 401);
      assert.equal((await ctx.api("GET", "/api/tasks", { token: "lixo" })).status, 401);

      const token = await ctx.register("Jonas", "jonas@email.com");
      const me = await ctx.api("GET", "/api/me", { token });
      assert.equal(me.status, 200);
      assert.equal(me.json.email, "jonas@email.com");
    } finally {
      await ctx.close();
    }
  });

  await t.test("tarefas: criar, listar, editar, alternar e excluir", async () => {
    const ctx = await startServer();
    try {
      const token = await ctx.register("Jonas", "jonas@email.com");

      const created = await ctx.api("POST", "/api/tasks", {
        token,
        body: { title: "  Estudar  ", priority: "high", due_date: "2026-12-01" }
      });
      assert.equal(created.status, 201);
      assert.equal(created.json.title, "Estudar");
      assert.equal(created.json.priority, "high");

      const list = await ctx.api("GET", "/api/tasks", { token });
      assert.equal(list.json.length, 1);

      const id = created.json.id;

      const updated = await ctx.api("PUT", `/api/tasks/${id}`, {
        token,
        body: { title: "Estudar Node", priority: "invalida", due_date: null }
      });
      assert.equal(updated.status, 200);
      assert.equal(updated.json.priority, "medium");
      assert.equal(updated.json.due_date, null);

      const toggled = await ctx.api("PATCH", `/api/tasks/${id}/toggle`, { token });
      assert.equal(toggled.json.completed, true);

      const removed = await ctx.api("DELETE", `/api/tasks/${id}`, { token });
      assert.equal(removed.status, 200);
      assert.equal((await ctx.api("GET", "/api/tasks", { token })).json.length, 0);
    } finally {
      await ctx.close();
    }
  });

  await t.test("tarefas: validação de entrada", async () => {
    const ctx = await startServer();
    try {
      const token = await ctx.register("Jonas", "jonas@email.com");

      const noTitle = await ctx.api("POST", "/api/tasks", { token, body: { title: " " } });
      assert.equal(noTitle.status, 400);

      const longTitle = await ctx.api("POST", "/api/tasks", { token, body: { title: "t".repeat(161) } });
      assert.equal(longTitle.status, 400);

      const badDate = await ctx.api("POST", "/api/tasks", {
        token,
        body: { title: "x", due_date: "2026-02-31" }
      });
      assert.equal(badDate.status, 400);

      assert.equal((await ctx.api("DELETE", "/api/tasks/abc", { token })).status, 400);
      assert.equal((await ctx.api("DELETE", "/api/tasks/0", { token })).status, 400);
    } finally {
      await ctx.close();
    }
  });

  await t.test("isolamento: um usuário não mexe nas tarefas do outro", async () => {
    const ctx = await startServer();
    try {
      const tokenA = await ctx.register("A", "a@email.com");
      const tokenB = await ctx.register("B", "b@email.com");

      const task = await ctx.api("POST", "/api/tasks", { token: tokenA, body: { title: "Privada" } });
      const id = task.json.id;

      assert.equal((await ctx.api("GET", "/api/tasks", { token: tokenB })).json.length, 0);
      assert.equal((await ctx.api("PUT", `/api/tasks/${id}`, { token: tokenB, body: { title: "Invadida" } })).status, 404);
      assert.equal((await ctx.api("PATCH", `/api/tasks/${id}/toggle`, { token: tokenB })).status, 404);
      assert.equal((await ctx.api("DELETE", `/api/tasks/${id}`, { token: tokenB })).status, 404);

      assert.equal(ctx.pool.tasks[0].title, "Privada");
      assert.equal(ctx.pool.tasks[0].completed, false);
    } finally {
      await ctx.close();
    }
  });

  await t.test("limite de tentativas devolve 429", async () => {
    const { createRateLimiter } = require("../lib/rateLimit");
    const ctx = await startServer({
      authLimiter: createRateLimiter({ windowMs: 60_000, max: 2, message: "muitas tentativas" })
    });
    try {
      const attempt = () =>
        ctx.api("POST", "/api/auth/login", { body: { email: "a@a.com", password: "x" } });

      assert.equal((await attempt()).status, 401);
      assert.equal((await attempt()).status, 401);

      const blocked = await attempt();
      assert.equal(blocked.status, 429);
      assert.ok(blocked.headers.get("retry-after"));
    } finally {
      await ctx.close();
    }
  });

  await t.test("JSON inválido e rota inexistente da API", async () => {
    const ctx = await startServer();
    try {
      const bad = await ctx.api("POST", "/api/auth/login", { raw: "{nao-e-json" });
      assert.equal(bad.status, 400);
      assert.equal(bad.json.message, "JSON inválido.");

      const missing = await ctx.api("GET", "/api/nao-existe");
      assert.equal(missing.status, 404);
    } finally {
      await ctx.close();
    }
  });
});
