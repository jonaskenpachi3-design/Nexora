"use strict";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const LIMITS = {
  name: 100,
  email: 255,
  passwordMin: 6,
  // bcrypt ignora tudo que passa de 72 bytes
  passwordMax: 72,
  title: 160,
  description: 2000
};

const ALLOWED_PRIORITIES = ["low", "medium", "high"];

function normalizePriority(priority) {
  return ALLOWED_PRIORITIES.includes(priority) ? priority : "medium";
}

function isValidDate(value) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Retorna { error } ou { value } com os campos já limpos. */
function validateRegister(body = {}) {
  const { name, email, password } = body;

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string" ||
    !name.trim() ||
    !email.trim() ||
    !password
  ) {
    return { error: "Preencha todos os campos." };
  }

  if (name.trim().length > LIMITS.name) {
    return { error: `O nome pode ter no máximo ${LIMITS.name} caracteres.` };
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (normalizedEmail.length > LIMITS.email || !EMAIL_PATTERN.test(normalizedEmail)) {
    return { error: "Informe um e-mail válido." };
  }

  if (password.length < LIMITS.passwordMin) {
    return {
      error: `A senha precisa ter pelo menos ${LIMITS.passwordMin} caracteres.`
    };
  }

  if (Buffer.byteLength(password, "utf8") > LIMITS.passwordMax) {
    return { error: "A senha é longa demais (máximo de 72 bytes)." };
  }

  return {
    value: { name: name.trim(), email: normalizedEmail, password }
  };
}

function validateLogin(body = {}) {
  const { email, password } = body;

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password
  ) {
    return { error: "Informe e-mail e senha." };
  }

  return { value: { email: email.trim().toLowerCase(), password } };
}

function validateTask(body = {}) {
  const { title, description, due_date: dueDate } = body;

  if (typeof title !== "string" || !title.trim()) {
    return { error: "O título da tarefa é obrigatório." };
  }

  if (title.trim().length > LIMITS.title) {
    return { error: `O título pode ter no máximo ${LIMITS.title} caracteres.` };
  }

  if (description != null && typeof description !== "string") {
    return { error: "A descrição deve ser um texto." };
  }

  if ((description || "").length > LIMITS.description) {
    return {
      error: `A descrição pode ter no máximo ${LIMITS.description} caracteres.`
    };
  }

  let finalDate = null;

  if (dueDate != null && dueDate !== "") {
    // aceita "2026-11-28" ou "2026-11-28T00:00:00.000Z"
    const dateOnly = typeof dueDate === "string" ? dueDate.slice(0, 10) : dueDate;

    if (!isValidDate(dateOnly)) {
      return { error: "Data de vencimento inválida." };
    }

    finalDate = dateOnly;
  }

  return {
    value: {
      title: title.trim(),
      description: description || "",
      due_date: finalDate
    }
  };
}

module.exports = {
  LIMITS,
  isValidDate,
  normalizePriority,
  validateRegister,
  validateLogin,
  validateTask
};
