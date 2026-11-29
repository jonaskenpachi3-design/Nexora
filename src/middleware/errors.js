"use strict";

const path = require("path");

const INDEX_FILE = path.join(__dirname, "..", "..", "public", "index.html");

function apiNotFound(req, res) {
  res.status(404).json({
    message: "Endpoint da API não encontrado."
  });
}

function spaFallback(req, res) {
  res.sendFile(INDEX_FILE);
}

// eslint-disable-next-line no-unused-vars
function errorHandler(error, req, res, next) {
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

  return res.status(500).json({
    message: "Erro interno do servidor."
  });
}

module.exports = { apiNotFound, spaFallback, errorHandler };
