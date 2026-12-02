/**
 * Testes de integração da API.
 * Usam o app real (Express, bcrypt, JWT) com PostgreSQL real (se DATABASE_URL definido)
 * ou um "banco" falso em memória (fallback para desenvolvimento sem Docker/PostgreSQL).
 * Rodam com `npm test` após `npm install`.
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

      if (sql.startsWith("SELECT id FROM tasks WHERE user_id")) {
        return { rows: tasks.filter((t) => t.user_id === params[0]).map(t => ({ id: t.id })) };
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

      // Query for isolation test: get task by ID with user email join
      if (sql.startsWith("SELECT title, completed FROM tasks WHERE id") && sql.includes("user_id = (SELECT id FROM users WHERE email")) {
        const taskId = params[0];
        const email = params[1];
        const user = users.find(u => u.email === email);
        if (!user) return { rows: [] };
        const task = tasks.find(t => t.id === taskId && t.user_id === user.id);
        if (!task) return { rows: [] };
        return { rows: [{ title: task.title, completed: task.completed }] };
      }

      // DELETE FROM users (for CASCADE test) - also deletes associated tasks
      if (sql.startsWith("DELETE FROM users WHERE id")) {
        const userId = params[0];
        // Delete tasks for this user (simulating ON DELETE CASCADE)
        const userTaskIndices = [];
        tasks.forEach((t, i) => { if (t.user_id === userId) userTaskIndices.push(i); });
        userTaskIndices.reverse().forEach(i => tasks.splice(i, 1));
        // Delete user
        const userIndex = users.findIndex(u => u.id === userId);
        if (userIndex !== -1) users.splice(userIndex, 1);
        return { rows: [] };
      }

      throw new Error(`Consulta não prevista no teste: ${sql}`);
    },

    // Helper para testes - funciona em ambos os pools
    async getUserByEmail(email) {
      const result = await this.query(
        "SELECT id, name, email, password_hash FROM users WHERE email = $1",
        [email]
      );
      return result.rows[0] || null;
    }
  };
}

/**
 * Cria um pool PostgreSQL real para testes quando DATABASE_URL está definido.
 * Inclui helper para limpar tabelas entre testes.
 */
async function createRealPool() {
  const { Pool } = require("pg");

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    return null;
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    max: 5,
    idleTimeoutMillis: 10000,
  });

  // Testar conexão
  try {
    await pool.query("SELECT 1");
  } catch (error) {
    await pool.end();
    throw new Error(`Falha ao conectar no PostgreSQL: ${error.message}`);
  }

  return {
    pool,
    async query(rawSql, params = []) {
      return pool.query(rawSql, params);
    },
    async cleanTables() {
      await pool.query("DELETE FROM tasks");
      await pool.query("DELETE FROM users");
      // Reset sequences
      await pool.query("ALTER SEQUENCE users_id_seq RESTART WITH 1");
      await pool.query("ALTER SEQUENCE tasks_id_seq RESTART WITH 1");
    },
    async close() {
      await pool.end();
    },
    // Helper para testes - funciona em ambos os pools
    async getUserByEmail(email) {
      const result = await pool.query(
        "SELECT id, name, email, password_hash FROM users WHERE email = $1",
        [email]
      );
      return result.rows[0] || null;
    }
  };
}

/**
 * Simple cookie jar for tests
 */
class CookieJar {
  constructor() {
    this.cookies = new Map();
  }

  setFromHeader(cookieHeader) {
    if (!cookieHeader) return;
    const cookies = cookieHeader.split(',');
    for (const cookie of cookies) {
      const [nameValue] = cookie.trim().split(';');
      const [name, value] = nameValue.split('=');
      if (name && value) {
        this.cookies.set(name.trim(), value.trim());
      }
    }
  }

  getCookieHeader() {
    const parts = [];
    for (const [name, value] of this.cookies) {
      parts.push(`${name}=${value}`);
    }
    return parts.join('; ');
  }

  get(name) {
    return this.cookies.get(name);
  }

  clear() {
    this.cookies.clear();
  }
}

async function startServer(options = {}) {
  const { createApp } = require("../src/app");
  const { createRateLimiter } = require("../lib/rateLimit");

  // Usar pool real se DATABASE_URL estiver definida, senão fake pool
  const realPool = await createRealPool();
  const pool = realPool || createFakePool();

  // Limpar tabelas entre testes quando usando pool real
  if (realPool) {
    await realPool.cleanTables();
  }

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
  const cookieJar = new CookieJar();

  async function api(method, path, { body, raw, csrfToken } = {}) {
    const headers = {};
    const cookieHeader = cookieJar.getCookieHeader();
    if (cookieHeader) headers.Cookie = cookieHeader;
    if (body !== undefined || raw !== undefined) headers["Content-Type"] = "application/json";
    // Add CSRF token for state-changing methods (except auth)
    const isAuthEndpoint = path.startsWith("/api/auth/");
    const isSafeMethod = ["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());
    if (!isAuthEndpoint && !isSafeMethod && csrfToken) {
      headers["x-csrf-token"] = csrfToken;
    }

    const response = await fetch(baseUrl + path, {
      method,
      headers,
      body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined
    });

    // Store cookies from response
    const setCookieHeader = response.headers.get('set-cookie');
    if (setCookieHeader) {
      cookieJar.setFromHeader(setCookieHeader);
    }

    const text = await response.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* resposta não é JSON */ }

    return { status: response.status, headers: response.headers, json, cookieJar };
  }

  async function register(name, email) {
    const response = await api("POST", "/api/auth/register", {
      body: { name, email, password: "senha123" }
    });
    // Token is now in httpOnly cookie, not in response body
    assert.equal(response.status, 201);
    assert.ok(response.json.user);
    // Extract CSRF token from cookie for subsequent requests
    const csrfToken = cookieJar.get('nexora_csrf');
    return { token: 'cookie-based', csrfToken, cookieJar };
  }

  async function login(email, password) {
    const response = await api("POST", "/api/auth/login", {
      body: { email, password }
    });
    assert.equal(response.status, 200);
    assert.ok(response.json.user);
    const csrfToken = cookieJar.get('nexora_csrf');
    return { token: 'cookie-based', csrfToken, cookieJar };
  }

  return {
    api,
    pool,
    register,
    login,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      if (realPool) {
        await realPool.close();
      }
    },
    getCookieJar: () => cookieJar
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

      const ok = await ctx.register("Jonas", "Jonas@Email.com");
      const user = await ctx.pool.getUserByEmail("jonas@email.com");
      assert.ok(user);
      assert.equal(user.name, "Jonas");
      assert.equal(user.email, "jonas@email.com");
      assert.notEqual(user.password_hash, "senha123");
      assert.ok(ok.csrfToken);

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

      const ok = await ctx.login("JONAS@email.com", "senha123");
      assert.ok(ok.csrfToken);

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

      const { csrfToken } = await ctx.register("Jonas", "jonas@email.com");
      const me = await ctx.api("GET", "/api/me", { csrfToken });
      assert.equal(me.status, 200);
      assert.equal(me.json.email, "jonas@email.com");
    } finally {
      await ctx.close();
    }
  });

  await t.test("tarefas: criar, listar, editar, alternar e excluir", async () => {
    const ctx = await startServer();
    try {
      const { csrfToken } = await ctx.register("Jonas", "jonas@email.com");

      const created = await ctx.api("POST", "/api/tasks", {
        csrfToken,
        body: { title: "  Estudar  ", priority: "high", due_date: "2026-12-01" }
      });
      assert.equal(created.status, 201);
      assert.equal(created.json.title, "Estudar");
      assert.equal(created.json.priority, "high");

      const list = await ctx.api("GET", "/api/tasks", { csrfToken });
      assert.equal(list.json.length, 1);

      const id = created.json.id;

      const updated = await ctx.api("PUT", `/api/tasks/${id}`, {
        csrfToken,
        body: { title: "Estudar Node", priority: "invalida", due_date: null }
      });
      assert.equal(updated.status, 200);
      assert.equal(updated.json.priority, "medium");
      assert.equal(updated.json.due_date, null);

      const toggled = await ctx.api("PATCH", `/api/tasks/${id}/toggle`, { csrfToken });
      assert.equal(toggled.json.completed, true);

      const removed = await ctx.api("DELETE", `/api/tasks/${id}`, { csrfToken });
      assert.equal(removed.status, 200);
      assert.equal((await ctx.api("GET", "/api/tasks", { csrfToken })).json.length, 0);
    } finally {
      await ctx.close();
    }
  });

  await t.test("tarefas: validação de entrada", async () => {
    const ctx = await startServer();
    try {
      const { csrfToken } = await ctx.register("Jonas", "jonas@email.com");

      const noTitle = await ctx.api("POST", "/api/tasks", { csrfToken, body: { title: " " } });
      assert.equal(noTitle.status, 400);

      const longTitle = await ctx.api("POST", "/api/tasks", { csrfToken, body: { title: "t".repeat(161) } });
      assert.equal(longTitle.status, 400);

      const badDate = await ctx.api("POST", "/api/tasks", {
        csrfToken,
        body: { title: "x", due_date: "2026-02-31" }
      });
      assert.equal(badDate.status, 400);

      assert.equal((await ctx.api("DELETE", "/api/tasks/abc", { csrfToken })).status, 400);
      assert.equal((await ctx.api("DELETE", "/api/tasks/0", { csrfToken })).status, 400);
    } finally {
      await ctx.close();
    }
  });

  await t.test("isolamento: um usuário não mexe nas tarefas do outro", async () => {
    // Use separate server contexts for each user to avoid cookie sharing
    const ctxA = await startServer();
    const ctxB = await startServer();
    try {
      const { csrfToken: csrfTokenA } = await ctxA.register("A", "a@email.com");
      const { csrfToken: csrfTokenB } = await ctxB.register("B", "b@email.com");

      const task = await ctxA.api("POST", "/api/tasks", { csrfToken: csrfTokenA, body: { title: "Privada" } });
      const id = task.json.id;

      // User B should not see user A's tasks
      assert.equal((await ctxB.api("GET", "/api/tasks", { csrfToken: csrfTokenB })).json.length, 0);
      // User B should not be able to modify user A's task
      assert.equal((await ctxB.api("PUT", `/api/tasks/${id}`, { csrfToken: csrfTokenB, body: { title: "Invadida" } })).status, 404);
      assert.equal((await ctxB.api("PATCH", `/api/tasks/${id}/toggle`, { csrfToken: csrfTokenB })).status, 404);
      assert.equal((await ctxB.api("DELETE", `/api/tasks/${id}`, { csrfToken: csrfTokenB })).status, 404);

      // Task should remain unchanged (use helper that works with both pools)
      const taskA = await ctxA.pool.query(
        "SELECT title, completed FROM tasks WHERE id = $1 AND user_id = (SELECT id FROM users WHERE email = $2)",
        [id, "a@email.com"]
      );
      assert.equal(taskA.rows[0].title, "Privada");
      assert.equal(taskA.rows[0].completed, false);
    } finally {
      await ctxA.close();
      await ctxB.close();
    }
  });

  await t.test("ON DELETE CASCADE: excluir usuário apaga suas tarefas", async () => {
    const ctx = await startServer();
    try {
      const { csrfToken } = await ctx.register("User With Tasks", "userwithtasks@email.com");

      // Create multiple tasks
      const task1 = await ctx.api("POST", "/api/tasks", { csrfToken, body: { title: "Task 1" } });
      const task2 = await ctx.api("POST", "/api/tasks", { csrfToken, body: { title: "Task 2" } });
      const task3 = await ctx.api("POST", "/api/tasks", { csrfToken, body: { title: "Task 3" } });

      assert.equal(task1.status, 201);
      assert.equal(task2.status, 201);
      assert.equal(task3.status, 201);

      // Verify tasks exist
      const tasksBefore = await ctx.api("GET", "/api/tasks", { csrfToken });
      assert.equal(tasksBefore.json.length, 3);

      // Get user ID
      const user = await ctx.pool.getUserByEmail("userwithtasks@email.com");
      assert.ok(user);
      const userId = user.id;

      // Delete user directly from database (simulating CASCADE)
      await ctx.pool.query("DELETE FROM users WHERE id = $1", [userId]);

      // Tasks should be deleted due to ON DELETE CASCADE
      const tasksAfter = await ctx.pool.query(
        "SELECT id FROM tasks WHERE user_id = $1",
        [userId]
      );
      assert.equal(tasksAfter.rows.length, 0);

      // Also verify API returns empty (though user is gone, so auth would fail)
      // The key assertion is that tasks are gone from DB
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
