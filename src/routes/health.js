"use strict";

const express = require("express");

function healthRoutes({ pool }) {
  const router = express.Router();

  router.get("/health", async (req, res) => {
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

  return router;
}

module.exports = { healthRoutes };
