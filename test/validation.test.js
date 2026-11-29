const test = require("node:test");
const assert = require("node:assert/strict");

const {
  isValidDate,
  validateRegister,
  validateLogin,
  validateTask
} = require("../lib/validation");

test("isValidDate aceita datas reais e rejeita inexistentes", () => {
  assert.equal(isValidDate("2026-11-28"), true);
  assert.equal(isValidDate("2028-02-29"), true);
  assert.equal(isValidDate("2027-02-29"), false);
  assert.equal(isValidDate("2026-13-01"), false);
  assert.equal(isValidDate("28/11/2026"), false);
  assert.equal(isValidDate(20261128), false);
});

test("validateRegister normaliza e valida os campos", () => {
  const ok = validateRegister({
    name: "  Jonas  ",
    email: "  JONAS@Email.com ",
    password: "123456"
  });

  assert.deepEqual(ok.value, {
    name: "Jonas",
    email: "jonas@email.com",
    password: "123456"
  });

  assert.ok(validateRegister({}).error);
  assert.ok(validateRegister({ name: "a", email: "invalido", password: "123456" }).error);
  assert.ok(validateRegister({ name: "a", email: "a@b.co", password: "123" }).error);
  assert.ok(validateRegister({ name: "a", email: "a@b.co", password: 123456 }).error);
  assert.ok(validateRegister({ name: "a", email: "a@b.co", password: "x".repeat(73) }).error);
  assert.ok(validateRegister({ name: "n".repeat(101), email: "a@b.co", password: "123456" }).error);
});

test("validateLogin exige textos", () => {
  assert.deepEqual(
    validateLogin({ email: " A@B.co ", password: "x" }).value,
    { email: "a@b.co", password: "x" }
  );
  assert.ok(validateLogin({ email: ["a"], password: "x" }).error);
  assert.ok(validateLogin({ email: "a@b.co" }).error);
});

test("validateTask valida título, descrição e data", () => {
  const ok = validateTask({
    title: "  Estudar  ",
    description: null,
    due_date: "2026-12-01T00:00:00.000Z"
  });

  assert.deepEqual(ok.value, {
    title: "Estudar",
    description: "",
    due_date: "2026-12-01"
  });

  assert.equal(validateTask({ title: "x", due_date: "" }).value.due_date, null);
  assert.ok(validateTask({ title: "   " }).error);
  assert.ok(validateTask({ title: "t".repeat(161) }).error);
  assert.ok(validateTask({ title: "x", description: 5 }).error);
  assert.ok(validateTask({ title: "x", description: "d".repeat(2001) }).error);
  assert.ok(validateTask({ title: "x", due_date: "2026-02-31" }).error);
});
