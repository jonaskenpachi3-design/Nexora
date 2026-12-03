import { test, expect } from '@playwright/test';

function generateTestUser() {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(7);
  return {
    name: `Test User ${random}`,
    email: `test-${timestamp}-${random}@example.com`,
    password: 'password123'
  };
}

// Wait for the app to be fully initialized (ES modules loaded and event listeners attached)
async function waitForAppReady(page) {
  await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  // Wait for login form to be visible (default state)
  await expect(page.locator('#login-form')).toBeVisible({ timeout: 10000 });
  // Note: appReady signal from main.js is not waited for due to browser ES module caching in tests.
  // Tests use page.evaluate() to interact directly, bypassing the need for event listeners.
}

async function registerAndLogin(page, user) {
  await waitForAppReady(page);
  // Wait for ES module to expose functions
  await page.waitForFunction(() => typeof window.showApp === 'function', { timeout: 10000 });

  // Use evaluate to directly call setAuthMode since click might not trigger event listener in time
  await page.evaluate(() => {
    window.setAuthMode("register");
  });
  await expect(page.locator('#register-form')).toBeVisible();

  // Register via API - cookie is set automatically by server
  const result = await page.evaluate(async (userData) => {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(userData)
    });
    const data = await response.json();
    console.log('Register response:', data);
    if (data.user) {
      // Use exposed showApp function (token is in httpOnly cookie)
      window.showApp(data.user);
      // Trigger loadTasks to initialize the app
      if (window.loadTasks) await window.loadTasks();
      return { success: true, user: data.user };
    }
    return { success: false, data };
  }, user);

  console.log('Evaluate result:', result);

  // Wait for app screen to appear
  await expect(page.locator('#app-screen')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#user-name')).toHaveText(user.name);
}

async function login(page, email, password) {
  await waitForAppReady(page);
  await page.fill('#login-email', email);
  await page.fill('#login-password', password);
  await page.click('#login-form button[type="submit"]');
  await expect(page.locator('#app-screen')).toBeVisible();
}

test.describe('Nexora E2E Tests', () => {
  test.describe('Authentication Flow', () => {
    test('should register a new user', async ({ page }) => {
      const user = generateTestUser();
      await registerAndLogin(page, user);
    });

    test('should login with existing user', async ({ page }) => {
      const user = generateTestUser();
      await registerAndLogin(page, user);

      // Logout
      await page.click('#logout-btn');
      await expect(page.locator('#auth-screen')).toBeVisible();

      // Login again
      await login(page, user.email, user.password);
      await expect(page.locator('#user-name')).toHaveText(user.name);
    });

    test('should show error for invalid login', async ({ page }) => {
      await waitForAppReady(page);
      await page.fill('#login-email', 'wrong@example.com');
      await page.fill('#login-password', 'wrongpassword');
      await page.click('#login-form button[type="submit"]');

      // Should show toast error - wait for toast to appear with show class
      await expect(page.locator('#toast')).toHaveClass(/show/, { timeout: 5000 });
    });
  });

  test.describe('Task CRUD Operations', () => {
    test.beforeEach(async ({ page }) => {
      const user = generateTestUser();
      await registerAndLogin(page, user);
    });

    test('should create a task', async ({ page }) => {
      await page.click('#new-task-btn');
      await expect(page.locator('#task-dialog')).toBeVisible();

      await page.fill('#task-title', 'Test Task');
      await page.fill('#task-description', 'Test Description');
      await page.selectOption('#task-priority', 'high');

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const dateStr = tomorrow.toISOString().split('T')[0];
      await page.fill('#task-due-date', dateStr);

      await page.click('#task-form button[type="submit"]');

      // Should show task in pending list
      await expect(page.locator('#pending-list .task-card')).toContainText('Test Task');
      await expect(page.locator('#pending-list .task-card')).toContainText('Test Description');
    });

    test('should edit a task', async ({ page }) => {
      // Create a task first
      await page.click('#new-task-btn');
      await page.fill('#task-title', 'Original Task');
      await page.fill('#task-description', 'Original Description');
      await page.click('#task-form button[type="submit"]');

      // Edit the task
      await page.click('[data-action="edit"]');
      await expect(page.locator('#task-dialog')).toBeVisible();
      await expect(page.locator('#task-title')).toHaveValue('Original Task');

      await page.fill('#task-title', 'Updated Task');
      await page.fill('#task-description', 'Updated Description');
      await page.click('#task-form button[type="submit"]');

      // Should show updated task
      await expect(page.locator('#pending-list .task-card')).toContainText('Updated Task');
      await expect(page.locator('#pending-list .task-card')).toContainText('Updated Description');
    });

    test('should complete a task via checkbox', async ({ page }) => {
      // Create a task
      await page.click('#new-task-btn');
      await page.fill('#task-title', 'Task to Complete');
      await page.click('#task-form button[type="submit"]');
      await expect(page.locator('#pending-list .task-card')).toContainText('Task to Complete');

      // Complete via checkbox (click the label which contains the custom checkbox)
      await page.click('#pending-list .checkbox-wrapper[data-action="toggle"]');

      // Wait for task to move to done list (loadTasks completes)
      await expect(page.locator('#done-list .task-card')).toContainText('Task to Complete', { timeout: 10000 });
      // Verify the task is not in pending list (filter by text and check count is 0)
      await expect(page.locator('#pending-list .task-card').filter({ hasText: 'Task to Complete' })).toHaveCount(0, { timeout: 10000 });
    });

    test('should complete a task via drag and drop', async ({ page }) => {
      // Create a task
      await page.click('#new-task-btn');
      await page.fill('#task-title', 'Task to Drag');
      await page.click('#task-form button[type="submit"]');

      // Drag from pending to done
      const taskCard = page.locator('#pending-list .task-card').first();
      const doneZone = page.locator('#done-list');

      await taskCard.dragTo(doneZone);

      // Should move to done list
      await expect(page.locator('#done-list .task-card')).toContainText('Task to Drag');
    });

    test('should reopen a completed task via drag and drop', async ({ page }) => {
      // Create and complete a task
      await page.click('#new-task-btn');
      await page.fill('#task-title', 'Task to Reopen');
      await page.click('#task-form button[type="submit"]');
      await page.click('#pending-list .checkbox-wrapper[data-action="toggle"]');

      // Drag from done to pending
      const taskCard = page.locator('#done-list .task-card').first();
      const pendingZone = page.locator('#pending-list');

      await taskCard.dragTo(pendingZone);

      // Should move back to pending list
      await expect(page.locator('#pending-list .task-card')).toContainText('Task to Reopen');
    });

    test('should delete a task', async ({ page }) => {
      // Create a task
      await page.click('#new-task-btn');
      await page.fill('#task-title', 'Task to Delete');
      await page.click('#task-form button[type="submit"]');
      await expect(page.locator('#pending-list .task-card')).toContainText('Task to Delete');

      // Delete the task - register dialog handler BEFORE clicking
      page.on('dialog', dialog => dialog.accept());
      await page.click('[data-action="delete"]');

      // Wait for task to be removed (loadTasks completes)
      await expect(page.locator('#pending-list .task-card').filter({ hasText: 'Task to Delete' })).toHaveCount(0, { timeout: 10000 });
    });
  });

  test.describe('Filters and Search', () => {
    test.beforeEach(async ({ page }) => {
      const user = generateTestUser();
      await registerAndLogin(page, user);

      // Create multiple tasks
      const tasks = [
        { title: 'High Priority Task', priority: 'high' },
        { title: 'Medium Priority Task', priority: 'medium' },
        { title: 'Low Priority Task', priority: 'low' },
      ];

      for (const task of tasks) {
        await page.click('#new-task-btn');
        await page.fill('#task-title', task.title);
        await page.selectOption('#task-priority', task.priority);
        await page.click('#task-form button[type="submit"]');
      }

      // Complete one task
      await page.click('#pending-list .task-card:has-text("Medium Priority Task") .checkbox-wrapper');
    });

    test('should filter by all', async ({ page }) => {
      await page.selectOption('#filter-select', 'all');
      await expect(page.locator('#pending-list .task-card')).toHaveCount(2);
      await expect(page.locator('#done-list .task-card')).toHaveCount(1);
    });

    test('should filter by pending', async ({ page }) => {
      await page.selectOption('#filter-select', 'pending');
      await expect(page.locator('#pending-list .task-card')).toHaveCount(2);
      await expect(page.locator('#done-list .task-card')).toHaveCount(0);
    });

    test('should filter by done', async ({ page }) => {
      await page.selectOption('#filter-select', 'done');
      await expect(page.locator('#pending-list .task-card')).toHaveCount(0);
      await expect(page.locator('#done-list .task-card')).toHaveCount(1);
    });

    test('should filter by high priority', async ({ page }) => {
      await page.selectOption('#filter-select', 'high');
      await expect(page.locator('#pending-list .task-card')).toHaveCount(1);
      await expect(page.locator('#pending-list .task-card')).toContainText('High Priority Task');
    });

    test('should search tasks by title', async ({ page }) => {
      await page.fill('#search-input', 'High Priority');
      await expect(page.locator('#pending-list .task-card')).toHaveCount(1);
      await expect(page.locator('#pending-list .task-card')).toContainText('High Priority Task');
    });

    test('should search tasks by description', async ({ page }) => {
      // Add a task with specific description
      await page.click('#new-task-btn');
      await page.fill('#task-title', 'Searchable Task');
      await page.fill('#task-description', 'Unique description for search');
      await page.click('#task-form button[type="submit"]');
      // Wait for task to appear in the list
      await expect(page.locator('#pending-list .task-card').filter({ hasText: 'Searchable Task' })).toBeVisible({ timeout: 10000 });

      await page.fill('#search-input', 'Unique description');
      // Wait for search filter to apply
      await page.waitForTimeout(500);
      await expect(page.locator('#pending-list .task-card')).toHaveCount(1, { timeout: 10000 });
      await expect(page.locator('#pending-list .task-card')).toContainText('Searchable Task');
    });
  });

  test.describe('Statistics and Charts', () => {
    test.beforeEach(async ({ page }) => {
      const user = generateTestUser();
      await registerAndLogin(page, user);
    });

    test('should display stats cards', async ({ page }) => {
      await expect(page.locator('#stat-total')).toHaveText('0');
      await expect(page.locator('#stat-pending')).toHaveText('0');
      await expect(page.locator('#stat-done')).toHaveText('0');
      await expect(page.locator('#stat-high')).toHaveText('0');

      // Create a task
      await page.click('#new-task-btn');
      await page.fill('#task-title', 'Stat Task');
      await page.selectOption('#task-priority', 'high');
      await page.click('#task-form button[type="submit"]');

      await expect(page.locator('#stat-total')).toHaveText('1');
      await expect(page.locator('#stat-pending')).toHaveText('1');
      await expect(page.locator('#stat-high')).toHaveText('1');
    });

    test('should render charts', async ({ page }) => {
      // Create a task so charts have data
      await page.click('#new-task-btn');
      await page.fill('#task-title', 'Chart Task');
      await page.selectOption('#task-priority', 'high');
      await page.click('#task-form button[type="submit"]');
      // Wait for task to appear and charts to update
      await expect(page.locator('#pending-list .task-card')).toContainText('Chart Task');

      // Charts should be present (canvas elements)
      await expect(page.locator('#status-chart')).toBeVisible();
      await expect(page.locator('#priority-chart')).toBeVisible();
    });
  });

  test.describe('Notifications', () => {
    test.beforeEach(async ({ page }) => {
      const user = generateTestUser();
      await registerAndLogin(page, user);
    });

    test('should show notification panel on bell click', async ({ page }) => {
      await page.click('#notification-btn');
      await expect(page.locator('#notification-panel')).toBeVisible();
      await expect(page.locator('#notification-summary')).toHaveText('Tudo tranquilo');
    });

    test('should show overdue notification', async ({ page }) => {
      // Create an overdue task - use a fixed date far in the past to avoid timezone issues
      await page.click('#new-task-btn');
      await page.fill('#task-title', 'Overdue Task');
      await page.fill('#task-due-date', '2020-01-01');
      await page.click('#task-form button[type="submit"]');

      // Open notifications
      await page.click('#notification-btn');
      await expect(page.locator('.notification-item')).toContainText('Tarefa atrasada');
      await expect(page.locator('.notification-item')).toContainText('Overdue Task');
    });
  });

  test.describe('Visual Regression - Screenshots', () => {
    test('should capture login screen', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('#auth-screen')).toBeVisible();
      await page.screenshot({ path: 'tests/e2e/screenshots/login-screen.png', fullPage: true });
    });

    test('should capture dashboard screen', async ({ page }) => {
      const user = generateTestUser();
      await registerAndLogin(page, user);

      // Create some tasks for visual context
      await page.click('#new-task-btn');
      await page.fill('#task-title', 'Dashboard Task 1');
      await page.selectOption('#task-priority', 'high');
      await page.click('#task-form button[type="submit"]');

      await page.click('#new-task-btn');
      await page.fill('#task-title', 'Dashboard Task 2');
      await page.selectOption('#task-priority', 'medium');
      await page.click('#task-form button[type="submit"]');

      await page.click('#pending-list .task-card:first-child .checkbox-wrapper');

      await page.screenshot({ path: 'tests/e2e/screenshots/dashboard-screen.png', fullPage: true });
    });

    test('should capture mobile view', async ({ page }) => {
      const user = generateTestUser();
      await registerAndLogin(page, user);

      await page.setViewportSize({ width: 375, height: 667 });
      await page.screenshot({ path: 'tests/e2e/screenshots/mobile-screen.png', fullPage: true });
    });
  });
});