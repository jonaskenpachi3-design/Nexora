require("dotenv").config();

const { Pool } = require("pg");

const { createApp } = require("./src/app");
const { checkJwtSecret } = require("./lib/security");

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

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,

  // Em produção usa SSL. Defina DATABASE_SSL_STRICT=true para também
  // validar o certificado do banco (recomendado quando o provedor o permite).
  ssl:
    process.env.NODE_ENV === "production"
      ? { rejectUnauthorized: process.env.DATABASE_SSL_STRICT === "true" }
      : false
});

const app = createApp({
  pool,
  jwtSecret: process.env.JWT_SECRET,
  corsOrigin: process.env.CORS_ORIGIN
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Nexora rodando na porta ${PORT}`);
});
