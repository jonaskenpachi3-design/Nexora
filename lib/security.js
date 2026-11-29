"use strict";

const PLACEHOLDER_SECRETS = [
  "troque-esta-chave-por-uma-chave-forte"
];

/** Retorna uma mensagem de erro se o JWT_SECRET não for aceitável em produção. */
function checkJwtSecret(secret, nodeEnv) {
  if (nodeEnv !== "production") {
    return null;
  }

  if (PLACEHOLDER_SECRETS.includes(secret)) {
    return "JWT_SECRET está com o valor de exemplo. Gere uma chave própria.";
  }

  if (secret.length < 32) {
    return "JWT_SECRET precisa ter pelo menos 32 caracteres em produção.";
  }

  return null;
}

const CSP = [
  "default-src 'self'",
  "script-src 'self' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join("; ");

/** Cabeçalhos de segurança básicos (equivalente enxuto ao helmet). */
function securityHeaders(req, res, next) {
  res.setHeader("Content-Security-Policy", CSP);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.removeHeader("X-Powered-By");

  if (process.env.NODE_ENV === "production") {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=15552000; includeSubDomains"
    );
  }

  next();
}

module.exports = { checkJwtSecret, securityHeaders, CSP };
