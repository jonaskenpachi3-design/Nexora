"use strict";

const express = require("express");

const { validateTask, normalizePriority } = require("../../lib/validation");

function validateTaskId(req, res, next) {
  const taskId = Number(req.params.id);

  if (!Number.isInteger(taskId) || taskId <= 0) {
    return res.status(400).json({
      message: "Identificador de tarefa inválido."
    });
  }

  next();
}

function taskRoutes({ pool, authenticate }) {
  const router = express.Router();

  router.use(authenticate);

  /* LIST */
  router.get("/", async (req, res) => {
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
  });

  /* CREATE */
  router.post("/", async (req, res) => {
    try {
      const { error, value } = validateTask(req.body);

      if (error) {
        return res.status(400).json({ message: error });
      }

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
          normalizePriority(req.body.priority),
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
  });

  /* UPDATE */
  router.put("/:id", validateTaskId, async (req, res) => {
    try {
      const taskId = Number(req.params.id);
      const { error, value } = validateTask(req.body);

      if (error) {
        return res.status(400).json({ message: error });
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
  });

  /* TOGGLE */
  router.patch("/:id/toggle", validateTaskId, async (req, res) => {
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
        [taskId, req.user.id]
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
  });

  /* DELETE */
  router.delete("/:id", validateTaskId, async (req, res) => {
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
        [taskId, req.user.id]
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
  });

  return router;
}

module.exports = { taskRoutes };
