"use strict";

const jwt = require("jsonwebtoken");

const JWT_ALGORITHM = "HS256";
const TOKEN_COOKIE_NAME = "nexora_token";
const CSRF_COOKIE_NAME = "nexora_csrf";
const CSRF_HEADER_NAME = "x-csrf-token";

function createAuthenticate(jwtSecret) {
  return function authenticateToken(req, res, next) {
    // Read token from httpOnly cookie
    const token = req.cookies?.[TOKEN_COOKIE_NAME];

    if (!token) {
      return res.status(401).json({
        message: "Token não informado."
      });
    }

    try {
      req.user = jwt.verify(token, jwtSecret, {
        algorithms: [JWT_ALGORITHM]
      });

      return next();
    } catch (error) {
      return res.status(401).json({
        message: "Token inválido ou expirado."
      });
    }
  };
}

function signToken(user, jwtSecret) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email
    },
    jwtSecret,
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: "7d"
    }
  );
}

/**
 * Set auth token as httpOnly cookie
 */
function setTokenCookie(res, token) {
  const isProduction = process.env.NODE_ENV === "production";
  res.cookie(TOKEN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProduction, // HTTPS only in production
    sameSite: "lax", // CSRF protection with lax + double-submit
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: "/"
  });
}

/**
 * Clear auth token cookie
 */
function clearTokenCookie(res) {
  const isProduction = process.env.NODE_ENV === "production";
  res.clearCookie(TOKEN_COOKIE_NAME, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/"
  });
}

/**
 * Generate CSRF token and set as cookie (accessible to JS for double-submit)
 */
function setCsrfCookie(res) {
  const csrfToken = generateCsrfToken();
  const isProduction = process.env.NODE_ENV === "production";
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false, // JS needs to read this for double-submit
    secure: isProduction,
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/"
  });
  return csrfToken;
}

/**
 * Clear CSRF cookie
 */
function clearCsrfCookie(res) {
  const isProduction = process.env.NODE_ENV === "production";
  res.clearCookie(CSRF_COOKIE_NAME, {
    httpOnly: false,
    secure: isProduction,
    sameSite: "lax",
    path: "/"
  });
}

/**
 * Verify CSRF token from header matches cookie (double-submit pattern)
 */
function verifyCsrf(req) {
  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.headers[CSRF_HEADER_NAME.toLowerCase()];
  return cookieToken && headerToken && cookieToken === headerToken;
}

/**
 * Generate a random CSRF token
 */
function generateCsrfToken() {
  return require("crypto").randomBytes(32).toString("hex");
}

/**
 * CSRF protection middleware for state-changing operations
 */
function csrfProtection(req, res, next) {
  // Skip for safe methods
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    return next();
  }

  // Skip for auth endpoints (login/register don't have CSRF token yet)
  if (req.path.startsWith("/auth/")) {
    return next();
  }

  if (!verifyCsrf(req)) {
    return res.status(403).json({
      message: "Token CSRF inválido. Recarregue a página e tente novamente."
    });
  }

  next();
}

module.exports = {
  createAuthenticate,
  signToken,
  JWT_ALGORITHM,
  setTokenCookie,
  clearTokenCookie,
  setCsrfCookie,
  clearCsrfCookie,
  verifyCsrf,
  csrfProtection,
  TOKEN_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME
};
