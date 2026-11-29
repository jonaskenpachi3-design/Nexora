require("dotenv").config();

const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Pool } = require("pg");
const path = require("path");

const {
  validateRegister,
  validateLogin,
  validateTask
} = require("./lib/validation");
const { createRateLimiter } = require("./lib/rateLimit");
const { checkJwtSecret, securityHeaders } = require("./lib/security");

const app = express();

const PORT = process.env.PORT || 3000;

const missingEnv = ["DATABASE_URL", "JWT_SECRET"].filter(
  (name) => !process.env[name]
);

if (missingEnv.length > 0) {
  console.error(
    `ERRO: variáveis de ambiente não configuradas: ${missingEnv.join(", ")}.`
  );

  process.exit(1);
}

const secretProblem = checkJwtSecret(
  process.env.JWT_SECRET,
  process.env.NODE_ENV
);

if (secretProblem) {
  console.error(`ERRO: ${secretProblem}`);

  process.exit(1);
}

const JWT_ALGORITHM = "HS256";

const ALLOWED_PRIORITIES = ["low", "medium", "high"];

function normalizePriority(priority) {
  return ALLOWED_PRIORITIES.includes(priority)
    ? priority
    : "medium";
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,

  // Em produção usa SSL. Defina DATABASE_SSL_STRICT=true para também
  // validar o certificado do banco (recomendado quando o provedor o permite).
  ssl:
    process.env.NODE_ENV === "production"
      ? { rejectUnauthorized: process.env.DATABASE_SSL_STRICT === "true" }
      : false
});

// Atrás do proxy do Render, para o IP real chegar ao limitador de tentativas.
app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use(securityHeaders);

// O frontend é servido por este mesmo servidor, então CORS só é necessário
// se outro site precisar chamar a API (defina CORS_ORIGIN nesse caso).
if (process.env.CORS_ORIGIN) {
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN.split(",").map((item) => item.trim())
    })
  );
}

app.use(express.json({ limit: "20kb" }));

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Muitas tentativas. Aguarde alguns minutos e tente novamente."
});

app.use(express.static(path.join(__dirname, "public")));


/* =========================
   AUTH MIDDLEWARE
========================= */

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({
      message: "Token não informado."
    });
  }

  const token = authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      message: "Token inválido."
    });
  }

  try {
    const user = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        algorithms: [JWT_ALGORITHM]
      }
    );

    req.user = user;

    next();
  } catch (error) {
    return res.status(401).json({
      message: "Token inválido ou expirado."
    });
  }
}


/* =========================
   HEALTH CHECK
========================= */

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.json({
      status: "ok",
      application: "Nexora",
      database: "connected"
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      status: "error",
      application: "Nexora",
      database: "disconnected"
    });
  }
});


/* =========================
   REGISTER
========================= */

app.post("/api/auth/register", authLimiter, async (req, res) => {
  try {
    const { error, value } = validateRegister(req.body);

    if (error) {
      return res.status(400).json({
        message: error
      });
    }

    const {
      name,
      email: normalizedEmail,
      password
    } = value;

    const existingUser = await pool.query(
      "SELECT id FROM users WHERE email = $1",
      [normalizedEmail]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        message: "Este e-mail já está cadastrado."
      });
    }

    const passwordHash = await bcrypt.hash(
      password,
      10
    );

    const result = await pool.query(
      `
      INSERT INTO users
      (name, email, password_hash)
      VALUES ($1, $2, $3)
      RETURNING id, name, email
      `,
      [
        name,
        normalizedEmail,
        passwordHash
      ]
    );

    const user = result.rows[0];

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email
      },
      process.env.JWT_SECRET,
      {
        algorithm: JWT_ALGORITHM,
        expiresIn: "7d"
      }
    );

    res.status(201).json({
      message: "Conta criada com sucesso.",
      token,
      user
    });

  } catch (error) {
    console.error("REGISTER ERROR:", error);

    res.status(500).json({
      message: "Erro ao criar conta."
    });
  }
});


/* =========================
   LOGIN
========================= */

app.post("/api/auth/login", authLimiter, async (req, res) => {
  try {
    const { error, value } = validateLogin(req.body);

    if (error) {
      return res.status(400).json({
        message: error
      });
    }

    const {
      email: normalizedEmail,
      password
    } = value;

    const result = await pool.query(
      `
      SELECT
        id,
        name,
        email,
        password_hash
      FROM users
      WHERE email = $1
      `,
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        message: "E-mail ou senha incorretos."
      });
    }

    const user = result.rows[0];

    const validPassword =
      await bcrypt.compare(
        password,
        user.password_hash
      );

    if (!validPassword) {
      return res.status(401).json({
        message: "E-mail ou senha incorretos."
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email
      },
      process.env.JWT_SECRET,
      {
        algorithm: JWT_ALGORITHM,
        expiresIn: "7d"
      }
    );

    res.json({
      message: "Login realizado com sucesso.",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });

  } catch (error) {
    console.error("LOGIN ERROR:", error);

    res.status(500).json({
      message: "Erro ao fazer login."
    });
  }
});


/* =========================
   CURRENT USER
========================= */

app.get(
  "/api/me",
  authenticateToken,
  async (req, res) => {
    try {
      const result = await pool.query(
        `
        SELECT id, name, email, created_at
        FROM users
        WHERE id = $1
        `,
        [req.user.id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: "Usuário não encontrado."
        });
      }

      res.json(result.rows[0]);

    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: "Erro ao carregar usuário."
      });
    }
  }
);


/* =========================
   VALIDATE TASK ID
========================= */

function validateTaskId(req, res, next) {
  const taskId = Number(req.params.id);

  if (!Number.isInteger(taskId) || taskId <= 0) {
    return res.status(400).json({
      message: "Identificador de tarefa inválido."
    });
  }

  next();
}


/* =========================
   GET TASKS
========================= */

app.get(
  "/api/tasks",
  authenticateToken,
  async (req, res) => {
    try {
      const result = await pool.query(
        `
        SELECT
          id,
          title,
          description,
          priority,
          due_date,
          completed,
          created_at,
          updated_at
        FROM tasks
        WHERE user_id = $1
        ORDER BY
          completed ASC,
          due_date ASC NULLS LAST,
          created_at DESC
        `,
        [req.user.id]
      );

      res.json(result.rows);

    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: "Erro ao carregar tarefas."
      });
    }
  }
);


/* =========================
   CREATE TASK
========================= */

app.post(
  "/api/tasks",
  authenticateToken,
  async (req, res) => {
    try {
      const { error, value } = validateTask(req.body);

      if (error) {
        return res.status(400).json({
          message: error
        });
      }

      const finalPriority =
        normalizePriority(req.body.priority);

      const result = await pool.query(
        `
        INSERT INTO tasks
        (
          user_id,
          title,
          description,
          priority,
          due_date
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
        `,
        [
          req.user.id,
          value.title,
          value.description,
          finalPriority,
          value.due_date
        ]
      );

      res.status(201).json(result.rows[0]);

    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: "Erro ao criar tarefa."
      });
    }
  }
);


/* =========================
   UPDATE TASK
========================= */

app.put(
  "/api/tasks/:id",
  authenticateToken,
  validateTaskId,
  async (req, res) => {
    try {
      const taskId = Number(req.params.id);

      const { error, value } = validateTask(req.body);

      if (error) {
        return res.status(400).json({
          message: error
        });
      }

      const result = await pool.query(
        `
        UPDATE tasks
        SET
          title = $1,
          description = $2,
          priority = $3,
          due_date = $4,
          updated_at = NOW()
        WHERE
          id = $5
          AND user_id = $6
        RETURNING *
        `,
        [
          value.title,
          value.description,
          normalizePriority(req.body.priority),
          value.due_date,
          taskId,
          req.user.id
        ]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: "Tarefa não encontrada."
        });
      }

      res.json(result.rows[0]);

    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: "Erro ao atualizar tarefa."
      });
    }
  }
);


/* =========================
   TOGGLE TASK
========================= */

app.patch(
  "/api/tasks/:id/toggle",
  authenticateToken,
  validateTaskId,
  async (req, res) => {
    try {
      const taskId = Number(req.params.id);

      const result = await pool.query(
        `
        UPDATE tasks
        SET
          completed = NOT completed,
          updated_at = NOW()
        WHERE
          id = $1
          AND user_id = $2
        RETURNING *
        `,
        [
          taskId,
          req.user.id
        ]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: "Tarefa não encontrada."
        });
      }

      res.json(result.rows[0]);

    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: "Erro ao alterar tarefa."
      });
    }
  }
);


/* =========================
   DELETE TASK
========================= */

app.delete(
  "/api/tasks/:id",
  authenticateToken,
  validateTaskId,
  async (req, res) => {
    try {
      const taskId = Number(req.params.id);

      const result = await pool.query(
        `
        DELETE FROM tasks
        WHERE
          id = $1
          AND user_id = $2
        RETURNING id
        `,
        [
          taskId,
          req.user.id
        ]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: "Tarefa não encontrada."
        });
      }

      res.json({
        message: "Tarefa excluída com sucesso."
      });

    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: "Erro ao excluir tarefa."
      });
    }
  }
);


/* =========================
   API 404
========================= */

app.use("/api", (req, res) => {
  res.status(404).json({
    message: "Endpoint da API não encontrado."
  });
});


/* =========================
   FRONTEND
========================= */

app.use((req, res) => {
  res.sendFile(
    path.join(
      __dirname,
      "public",
      "index.html"
    )
  );
});


/* =========================
   ERROR HANDLER
========================= */

app.use((error, req, res, next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      message: "JSON inválido."
    });
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({
      message: "Requisição grande demais."
    });
  }

  console.error(error);

  res.status(500).json({
    message: "Erro interno do servidor."
  });
});


/* =========================
   START SERVER
========================= */

app.listen(
  PORT,
  "0.0.0.0",
  () => {
    console.log(
      `Nexora rodando na porta ${PORT}`
    );
  }
);