"use strict";

const express = require("express");
const bcrypt = require("bcryptjs");

const { validateRegister, validateLogin } = require("../../lib/validation");
const {
  signToken,
  setTokenCookie,
  clearTokenCookie,
  setCsrfCookie,
  clearCsrfCookie
} = require("../middleware/auth");

function authRoutes({ pool, jwtSecret, authenticate, authLimiter }) {
  const router = express.Router();

  /* REGISTER */
  router.post("/auth/register", authLimiter, async (req, res) => {
    try {
      const { error, value } = validateRegister(req.body);

      if (error) {
        return res.status(400).json({ message: error });
      }

      const { name, email, password } = value;

      const existingUser = await pool.query(
        "SELECT id FROM users WHERE email = $1",
        [email]
      );

      if (existingUser.rows.length > 0) {
        return res.status(409).json({
          message: "Este e-mail já está cadastrado."
        });
      }

      const passwordHash = await bcrypt.hash(password, 10);

      const result = await pool.query(
        `
        INSERT INTO users
        (name, email, password_hash)
        VALUES ($1, $2, $3)
        RETURNING id, name, email
        `,
        [name, email, passwordHash]
      );

      const user = result.rows[0];
      const token = signToken(user, jwtSecret);

      // Set httpOnly cookie with token
      setTokenCookie(res, token);
      // Set CSRF cookie for double-submit pattern
      setCsrfCookie(res);

      res.status(201).json({
        message: "Conta criada com sucesso.",
        user
      });
    } catch (error) {
      console.error("REGISTER ERROR:", error);

      res.status(500).json({
        message: "Erro ao criar conta."
      });
    }
  });

  /* LOGIN */
  router.post("/auth/login", authLimiter, async (req, res) => {
    try {
      const { error, value } = validateLogin(req.body);

      if (error) {
        return res.status(400).json({ message: error });
      }

      const { email, password } = value;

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
        [email]
      );

      if (result.rows.length === 0) {
        return res.status(401).json({
          message: "E-mail ou senha incorretos."
        });
      }

      const user = result.rows[0];

      const validPassword = await bcrypt.compare(
        password,
        user.password_hash
      );

      if (!validPassword) {
        return res.status(401).json({
          message: "E-mail ou senha incorretos."
        });
      }

      const token = signToken(user, jwtSecret);

      // Set httpOnly cookie with token
      setTokenCookie(res, token);
      // Set CSRF cookie for double-submit pattern
      setCsrfCookie(res);

      res.json({
        message: "Login realizado com sucesso.",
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

  /* LOGOUT */
  router.post("/auth/logout", authenticate, (req, res) => {
    clearTokenCookie(res);
    clearCsrfCookie(res);
    res.json({ message: "Você saiu da sua conta." });
  });

  /* CURRENT USER */
  router.get("/me", authenticate, async (req, res) => {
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
  });

  return router;
}

module.exports = { authRoutes };
