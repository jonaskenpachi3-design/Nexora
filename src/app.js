"use strict";

const path = require("path");
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const { securityHeaders } = require("../lib/security");
const { createRateLimiter } = require("../lib/rateLimit");
const { createAuthenticate, csrfProtection } = require("./middleware/auth");
const {
  apiNotFound,
  spaFallback,
  errorHandler
} = require("./middleware/errors");
const { healthRoutes } = require("./routes/health");
const { authRoutes } = require("./routes/auth");
const { taskRoutes } = require("./routes/tasks");

/**
 * Monta o app Express sem abrir porta, para poder ser usado
 * tanto pelo servidor real quanto pelos testes de integração.
 */
function createApp({ pool, jwtSecret, corsOrigin, authLimiter }) {
  const app = express();

  // Atrás do proxy do Render, para o IP real chegar ao limitador de tentativas.
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(securityHeaders);

  // O frontend é servido por este mesmo servidor, então CORS só é necessário
  // se outro site precisar chamar a API (defina CORS_ORIGIN nesse caso).
  if (corsOrigin) {
    app.use(
      cors({
        origin: corsOrigin.split(",").map((item) => item.trim()),
        credentials: true // Allow cookies for cross-origin if needed
      })
    );
  }

  app.use(express.json({ limit: "20kb" }));
  app.use(cookieParser()); // Parse cookies for httpOnly JWT token

  // Serve static files with no-cache for ES modules and HTML to avoid browser caching issues in tests
  app.use(express.static(path.join(__dirname, "..", "public"), {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.js') || filePath.endsWith('.mjs') || filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-store, must-revalidate');
      }
    }
  }));

  const authenticate = createAuthenticate(jwtSecret);

  // Disable rate limiting in test environment
  console.log('CREATEAPP: NODE_ENV =', process.env.NODE_ENV);
  console.log('CREATEAPP: DISABLE_RATE_LIMIT =', process.env.DISABLE_RATE_LIMIT);
  const limiter =
    authLimiter ||
    (process.env.NODE_ENV === 'test' || process.env.DISABLE_RATE_LIMIT === 'true'
      ? (req, res, next) => next()
      : createRateLimiter({
          windowMs: 15 * 60 * 1000,
          max: 20,
          message: "Muitas tentativas. Aguarde alguns minutos e tente novamente."
        }));

  app.use("/api", healthRoutes({ pool }));
  app.use("/api", authRoutes({ pool, jwtSecret, authenticate, authLimiter: limiter }));
  // Apply CSRF protection to task routes (state-changing operations)
  app.use("/api/tasks", csrfProtection, taskRoutes({ pool, authenticate }));
  app.use("/api", apiNotFound);

  app.use(spaFallback);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
