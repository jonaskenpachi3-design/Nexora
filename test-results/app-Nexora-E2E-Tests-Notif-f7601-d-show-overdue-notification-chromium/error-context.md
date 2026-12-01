# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: app.spec.js >> Nexora E2E Tests >> Notifications >> should show overdue notification
- Location: tests\e2e\app.spec.js:317:5

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: locator('.notification-item')
Timeout: 5000ms
- Expected substring  - 1
+ Received string     + 7

- Tarefa atrasada
+
+       ⏰
+       
+         Prazo próximo
+         Overdue Task vence em breve.
+       
+     

Call log:
  - Expect "toContainText" locator('.notification-item') with timeout 5000ms
  - waiting for locator('.notification-item')
    14 × locator resolved to <div class="notification-item warning">…</div>
       - unexpected value "
      ⏰
      
        Prazo próximo
        Overdue Task vence em breve.
      
    "

```

```yaml
- text: ⏰
- strong: Prazo próximo
- paragraph: Overdue Task vence em breve.
```

# Test source

```ts
  230 |     });
  231 | 
  232 |     test('should filter by all', async ({ page }) => {
  233 |       await page.selectOption('#filter-select', 'all');
  234 |       await expect(page.locator('#pending-list .task-card')).toHaveCount(2);
  235 |       await expect(page.locator('#done-list .task-card')).toHaveCount(1);
  236 |     });
  237 | 
  238 |     test('should filter by pending', async ({ page }) => {
  239 |       await page.selectOption('#filter-select', 'pending');
  240 |       await expect(page.locator('#pending-list .task-card')).toHaveCount(2);
  241 |       await expect(page.locator('#done-list .task-card')).toHaveCount(0);
  242 |     });
  243 | 
  244 |     test('should filter by done', async ({ page }) => {
  245 |       await page.selectOption('#filter-select', 'done');
  246 |       await expect(page.locator('#pending-list .task-card')).toHaveCount(0);
  247 |       await expect(page.locator('#done-list .task-card')).toHaveCount(1);
  248 |     });
  249 | 
  250 |     test('should filter by high priority', async ({ page }) => {
  251 |       await page.selectOption('#filter-select', 'high');
  252 |       await expect(page.locator('#pending-list .task-card')).toHaveCount(1);
  253 |       await expect(page.locator('#pending-list .task-card')).toContainText('High Priority Task');
  254 |     });
  255 | 
  256 |     test('should search tasks by title', async ({ page }) => {
  257 |       await page.fill('#search-input', 'High Priority');
  258 |       await expect(page.locator('#pending-list .task-card')).toHaveCount(1);
  259 |       await expect(page.locator('#pending-list .task-card')).toContainText('High Priority Task');
  260 |     });
  261 | 
  262 |     test('should search tasks by description', async ({ page }) => {
  263 |       // Add a task with specific description
  264 |       await page.click('#new-task-btn');
  265 |       await page.fill('#task-title', 'Searchable Task');
  266 |       await page.fill('#task-description', 'Unique description for search');
  267 |       await page.click('#task-form button[type="submit"]');
  268 | 
  269 |       await page.fill('#search-input', 'Unique description');
  270 |       await expect(page.locator('#pending-list .task-card')).toHaveCount(1);
  271 |       await expect(page.locator('#pending-list .task-card')).toContainText('Searchable Task');
  272 |     });
  273 |   });
  274 | 
  275 |   test.describe('Statistics and Charts', () => {
  276 |     test.beforeEach(async ({ page }) => {
  277 |       const user = generateTestUser();
  278 |       await registerAndLogin(page, user);
  279 |     });
  280 | 
  281 |     test('should display stats cards', async ({ page }) => {
  282 |       await expect(page.locator('#stat-total')).toHaveText('0');
  283 |       await expect(page.locator('#stat-pending')).toHaveText('0');
  284 |       await expect(page.locator('#stat-done')).toHaveText('0');
  285 |       await expect(page.locator('#stat-high')).toHaveText('0');
  286 | 
  287 |       // Create a task
  288 |       await page.click('#new-task-btn');
  289 |       await page.fill('#task-title', 'Stat Task');
  290 |       await page.selectOption('#task-priority', 'high');
  291 |       await page.click('#task-form button[type="submit"]');
  292 | 
  293 |       await expect(page.locator('#stat-total')).toHaveText('1');
  294 |       await expect(page.locator('#stat-pending')).toHaveText('1');
  295 |       await expect(page.locator('#stat-high')).toHaveText('1');
  296 |     });
  297 | 
  298 |     test('should render charts', async ({ page }) => {
  299 |       // Charts should be present (canvas elements)
  300 |       await expect(page.locator('#status-chart')).toBeVisible();
  301 |       await expect(page.locator('#priority-chart')).toBeVisible();
  302 |     });
  303 |   });
  304 | 
  305 |   test.describe('Notifications', () => {
  306 |     test.beforeEach(async ({ page }) => {
  307 |       const user = generateTestUser();
  308 |       await registerAndLogin(page, user);
  309 |     });
  310 | 
  311 |     test('should show notification panel on bell click', async ({ page }) => {
  312 |       await page.click('#notification-btn');
  313 |       await expect(page.locator('#notification-panel')).toBeVisible();
  314 |       await expect(page.locator('#notification-summary')).toHaveText('Tudo tranquilo');
  315 |     });
  316 | 
  317 |     test('should show overdue notification', async ({ page }) => {
  318 |       // Create an overdue task
  319 |       await page.click('#new-task-btn');
  320 |       await page.fill('#task-title', 'Overdue Task');
  321 | 
  322 |       const yesterday = new Date();
  323 |       yesterday.setDate(yesterday.getDate() - 1);
  324 |       const dateStr = yesterday.toISOString().split('T')[0];
  325 |       await page.fill('#task-due-date', dateStr);
  326 |       await page.click('#task-form button[type="submit"]');
  327 | 
  328 |       // Open notifications
  329 |       await page.click('#notification-btn');
> 330 |       await expect(page.locator('.notification-item')).toContainText('Tarefa atrasada');
      |                                                        ^ Error: expect(locator).toContainText(expected) failed
  331 |       await expect(page.locator('.notification-item')).toContainText('Overdue Task');
  332 |     });
  333 |   });
  334 | 
  335 |   test.describe('Visual Regression - Screenshots', () => {
  336 |     test('should capture login screen', async ({ page }) => {
  337 |       await page.goto('/');
  338 |       await expect(page.locator('#auth-screen')).toBeVisible();
  339 |       await page.screenshot({ path: 'tests/e2e/screenshots/login-screen.png', fullPage: true });
  340 |     });
  341 | 
  342 |     test('should capture dashboard screen', async ({ page }) => {
  343 |       const user = generateTestUser();
  344 |       await registerAndLogin(page, user);
  345 | 
  346 |       // Create some tasks for visual context
  347 |       await page.click('#new-task-btn');
  348 |       await page.fill('#task-title', 'Dashboard Task 1');
  349 |       await page.selectOption('#task-priority', 'high');
  350 |       await page.click('#task-form button[type="submit"]');
  351 | 
  352 |       await page.click('#new-task-btn');
  353 |       await page.fill('#task-title', 'Dashboard Task 2');
  354 |       await page.selectOption('#task-priority', 'medium');
  355 |       await page.click('#task-form button[type="submit"]');
  356 | 
  357 |       await page.click('#pending-list .task-card:first-child .check');
  358 | 
  359 |       await page.screenshot({ path: 'tests/e2e/screenshots/dashboard-screen.png', fullPage: true });
  360 |     });
  361 | 
  362 |     test('should capture mobile view', async ({ page }) => {
  363 |       const user = generateTestUser();
  364 |       await registerAndLogin(page, user);
  365 | 
  366 |       await page.setViewportSize({ width: 375, height: 667 });
  367 |       await page.screenshot({ path: 'tests/e2e/screenshots/mobile-screen.png', fullPage: true });
  368 |     });
  369 |   });
  370 | });
```