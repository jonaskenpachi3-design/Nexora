# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: app.spec.js >> Nexora E2E Tests >> Task CRUD Operations >> should reopen a completed task via drag and drop
- Location: tests\e2e\app.spec.js:177:5

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator:  locator('#app-screen')
Expected: visible
Received: hidden
Timeout:  10000ms

Call log:
  - Expect "toBeVisible" locator('#app-screen') with timeout 10000ms
  - waiting for locator('#app-screen')
    23 × locator resolved to <section id="app-screen" class="app-screen hidden">…</section>
       - unexpected value "hidden"

```

```yaml
- status
- img "Nexora"
- text: Nexora
- paragraph: FULL-STACK PROJECT
- heading "Organize seu trabalho." [level=1]
- paragraph: Gerencie tarefas, prioridades e prazos em um único lugar.
- button "Entrar"
- button "Criar conta"
- text: Nome
- textbox "Nome":
  - /placeholder: Seu nome
- text: E-mail
- textbox "E-mail":
  - /placeholder: seu@email.com
- text: Senha
- textbox "Senha":
  - /placeholder: Mínimo de 6 caracteres
- button "Criar minha conta →"
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | function generateTestUser() {
  4   |   const timestamp = Date.now();
  5   |   const random = Math.random().toString(36).substring(7);
  6   |   return {
  7   |     name: `Test User ${random}`,
  8   |     email: `test-${timestamp}-${random}@example.com`,
  9   |     password: 'password123'
  10  |   };
  11  | }
  12  | 
  13  | // Wait for the app to be fully initialized (ES modules loaded and event listeners attached)
  14  | async function waitForAppReady(page) {
  15  |   await page.goto('/', { waitUntil: 'domcontentloaded' });
  16  |   // Wait for login form to be visible (default state)
  17  |   await expect(page.locator('#login-form')).toBeVisible();
  18  |   // Note: appReady signal from main.js is not waited for due to browser ES module caching in tests.
  19  |   // Tests use page.evaluate() to interact directly, bypassing the need for event listeners.
  20  | }
  21  | 
  22  | async function registerAndLogin(page, user) {
  23  |   await waitForAppReady(page);
  24  |   // Wait for ES module to expose functions
  25  |   await page.waitForFunction(() => typeof window.showApp === 'function', { timeout: 10000 });
  26  | 
  27  |   // Use evaluate to directly call setAuthMode since click might not trigger event listener in time
  28  |   await page.evaluate(() => {
  29  |     window.setAuthMode("register");
  30  |   });
  31  |   await expect(page.locator('#register-form')).toBeVisible();
  32  | 
  33  |   // Register via API and show app directly using exposed showApp
  34  |   const result = await page.evaluate(async (userData) => {
  35  |     const response = await fetch('/api/auth/register', {
  36  |       method: 'POST',
  37  |       headers: { 'Content-Type': 'application/json' },
  38  |       body: JSON.stringify(userData)
  39  |     });
  40  |     const data = await response.json();
  41  |     console.log('Register response:', data);
  42  |     if (data.token) {
  43  |       // Use exposed setToken function to properly set token in module
  44  |       window.setToken(data.token);
  45  |       // Use exposed showApp function
  46  |       window.showApp(data.user);
  47  |       // Trigger loadTasks to initialize the app
  48  |       if (window.loadTasks) await window.loadTasks();
  49  |       return { success: true, user: data.user };
  50  |     }
  51  |     return { success: false, data };
  52  |   }, user);
  53  | 
  54  |   console.log('Evaluate result:', result);
  55  | 
  56  |   // Wait for app screen to appear
> 57  |   await expect(page.locator('#app-screen')).toBeVisible({ timeout: 10000 });
      |                                             ^ Error: expect(locator).toBeVisible() failed
  58  |   await expect(page.locator('#user-name')).toHaveText(user.name);
  59  | }
  60  | 
  61  | async function login(page, email, password) {
  62  |   await waitForAppReady(page);
  63  |   await page.fill('#login-email', email);
  64  |   await page.fill('#login-password', password);
  65  |   await page.click('#login-form button[type="submit"]');
  66  |   await expect(page.locator('#app-screen')).toBeVisible();
  67  | }
  68  | 
  69  | test.describe('Nexora E2E Tests', () => {
  70  |   test.describe('Authentication Flow', () => {
  71  |     test('should register a new user', async ({ page }) => {
  72  |       const user = generateTestUser();
  73  |       await registerAndLogin(page, user);
  74  |     });
  75  | 
  76  |     test('should login with existing user', async ({ page }) => {
  77  |       const user = generateTestUser();
  78  |       await registerAndLogin(page, user);
  79  | 
  80  |       // Logout
  81  |       await page.click('#logout-btn');
  82  |       await expect(page.locator('#auth-screen')).toBeVisible();
  83  | 
  84  |       // Login again
  85  |       await login(page, user.email, user.password);
  86  |       await expect(page.locator('#user-name')).toHaveText(user.name);
  87  |     });
  88  | 
  89  |     test('should show error for invalid login', async ({ page }) => {
  90  |       await waitForAppReady(page);
  91  |       await page.fill('#login-email', 'wrong@example.com');
  92  |       await page.fill('#login-password', 'wrongpassword');
  93  |       await page.click('#login-form button[type="submit"]');
  94  | 
  95  |       // Should show toast error - wait for toast to appear with show class
  96  |       await expect(page.locator('#toast')).toHaveClass(/show/, { timeout: 5000 });
  97  |     });
  98  |   });
  99  | 
  100 |   test.describe('Task CRUD Operations', () => {
  101 |     test.beforeEach(async ({ page }) => {
  102 |       const user = generateTestUser();
  103 |       await registerAndLogin(page, user);
  104 |     });
  105 | 
  106 |     test('should create a task', async ({ page }) => {
  107 |       await page.click('#new-task-btn');
  108 |       await expect(page.locator('#task-dialog')).toBeVisible();
  109 | 
  110 |       await page.fill('#task-title', 'Test Task');
  111 |       await page.fill('#task-description', 'Test Description');
  112 |       await page.selectOption('#task-priority', 'high');
  113 | 
  114 |       const tomorrow = new Date();
  115 |       tomorrow.setDate(tomorrow.getDate() + 1);
  116 |       const dateStr = tomorrow.toISOString().split('T')[0];
  117 |       await page.fill('#task-due-date', dateStr);
  118 | 
  119 |       await page.click('#task-form button[type="submit"]');
  120 | 
  121 |       // Should show task in pending list
  122 |       await expect(page.locator('#pending-list .task-card')).toContainText('Test Task');
  123 |       await expect(page.locator('#pending-list .task-card')).toContainText('Test Description');
  124 |     });
  125 | 
  126 |     test('should edit a task', async ({ page }) => {
  127 |       // Create a task first
  128 |       await page.click('#new-task-btn');
  129 |       await page.fill('#task-title', 'Original Task');
  130 |       await page.fill('#task-description', 'Original Description');
  131 |       await page.click('#task-form button[type="submit"]');
  132 | 
  133 |       // Edit the task
  134 |       await page.click('[data-action="edit"]');
  135 |       await expect(page.locator('#task-dialog')).toBeVisible();
  136 |       await expect(page.locator('#task-title')).toHaveValue('Original Task');
  137 | 
  138 |       await page.fill('#task-title', 'Updated Task');
  139 |       await page.fill('#task-description', 'Updated Description');
  140 |       await page.click('#task-form button[type="submit"]');
  141 | 
  142 |       // Should show updated task
  143 |       await expect(page.locator('#pending-list .task-card')).toContainText('Updated Task');
  144 |       await expect(page.locator('#pending-list .task-card')).toContainText('Updated Description');
  145 |     });
  146 | 
  147 |     test('should complete a task via checkbox', async ({ page }) => {
  148 |       // Create a task
  149 |       await page.click('#new-task-btn');
  150 |       await page.fill('#task-title', 'Task to Complete');
  151 |       await page.click('#task-form button[type="submit"]');
  152 | 
  153 |       // Complete via checkbox
  154 |       await page.click('#pending-list .check[data-action="toggle"]');
  155 | 
  156 |       // Should move to done list
  157 |       await expect(page.locator('#done-list .task-card')).toContainText('Task to Complete');
```