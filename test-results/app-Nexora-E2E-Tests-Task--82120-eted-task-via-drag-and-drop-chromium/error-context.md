# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: app.spec.js >> Nexora E2E Tests >> Task CRUD Operations >> should reopen a completed task via drag and drop
- Location: tests\e2e\app.spec.js:177:5

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.dragTo: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('#done-list .task-card').first()

```

# Page snapshot

```yaml
- generic [ref=e1]:
  - status: Tarefa criada.
  - generic [ref=e2]:
    - generic [ref=e3]:
      - generic [ref=e4]:
        - img "Nexora" [ref=e5]
        - generic [ref=e6]: Nexora
      - generic [ref=e7]:
        - button "Notificações" [ref=e9] [cursor=pointer]: 🔔
        - generic [ref=e10]:
          - generic [aria-hidden] [ref=e11]: TL
          - generic [ref=e12]:
            - strong [ref=e13]: Test User lrc32o
            - generic [ref=e14]: Online
          - button "Sair" [ref=e15] [cursor=pointer]
    - main [ref=e16]:
      - generic [ref=e17]:
        - generic [ref=e18]:
          - paragraph [ref=e19]: SEU PAINEL
          - heading "Olá, Test 👋" [level=2] [ref=e20]
          - paragraph [ref=e21]: Acompanhe suas tarefas e mantenha o foco no que importa.
        - button "+ Nova tarefa" [ref=e22] [cursor=pointer]:
          - generic [ref=e23]: +
          - text: Nova tarefa
      - generic [ref=e24]:
        - article [ref=e25]:
          - generic [ref=e26]: ◈
          - generic [ref=e27]:
            - generic [ref=e28]: Total de tarefas
            - strong [ref=e29]: "1"
        - article [ref=e30]:
          - generic [ref=e31]: ◷
          - generic [ref=e32]:
            - generic [ref=e33]: Pendentes
            - strong [ref=e34]: "1"
        - article [ref=e35]:
          - generic [ref=e36]: ✓
          - generic [ref=e37]:
            - generic [ref=e38]: Concluídas
            - strong [ref=e39]: "0"
        - article [ref=e40]:
          - generic [ref=e41]: "!"
          - generic [ref=e42]:
            - generic [ref=e43]: Alta prioridade
            - strong [ref=e44]: "0"
      - generic [ref=e45]:
        - article [ref=e46]:
          - generic [ref=e47]:
            - generic [ref=e48]:
              - paragraph [ref=e49]: DESEMPENHO
              - heading "Status das tarefas" [level=3] [ref=e50]
            - generic [ref=e51]: Atualizado agora
        - article [ref=e54]:
          - generic [ref=e55]:
            - generic [ref=e56]:
              - paragraph [ref=e57]: PRIORIDADES
              - heading "Distribuição" [level=3] [ref=e58]
            - generic [ref=e59]: Total
      - generic [ref=e62]:
        - searchbox "Pesquisar tarefas..." [ref=e63]
        - combobox [ref=e64]:
          - option "Todas" [selected]
          - option "Pendentes"
          - option "Concluídas"
          - option "Alta prioridade"
      - generic [ref=e65]:
        - generic [ref=e66]:
          - generic [ref=e67]:
            - generic [ref=e68]:
              - generic [ref=e69]: Pendentes
              - generic [ref=e71]: Arraste tarefas para concluir
            - generic [ref=e72]: "1"
          - article [ref=e74]:
            - generic "Arrastar tarefa" [ref=e75]: ⋮⋮
            - checkbox "Concluir tarefa" [checked] [active] [ref=e76]
            - generic [ref=e77]:
              - heading "Task to Reopen" [level=3] [ref=e78]
              - paragraph [ref=e79]: Sem descrição.
              - generic [ref=e80]:
                - generic [ref=e81]: Média
                - generic [ref=e82]: Pendente
            - generic [ref=e83]:
              - button "Editar" [ref=e84] [cursor=pointer]
              - button "Excluir" [ref=e85] [cursor=pointer]
        - generic [ref=e86]:
          - generic [ref=e87]:
            - generic [ref=e88]:
              - generic [ref=e89]: Concluídas
              - generic [ref=e91]: Arraste tarefas para reabrir
            - generic [ref=e92]: "0"
          - generic [ref=e93]: Nenhuma tarefa concluída.
```

# Test source

```ts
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
  158 |       await expect(page.locator('#pending-list .task-card')).not.toContainText('Task to Complete');
  159 |     });
  160 | 
  161 |     test('should complete a task via drag and drop', async ({ page }) => {
  162 |       // Create a task
  163 |       await page.click('#new-task-btn');
  164 |       await page.fill('#task-title', 'Task to Drag');
  165 |       await page.click('#task-form button[type="submit"]');
  166 | 
  167 |       // Drag from pending to done
  168 |       const taskCard = page.locator('#pending-list .task-card').first();
  169 |       const doneZone = page.locator('#done-list');
  170 | 
  171 |       await taskCard.dragTo(doneZone);
  172 | 
  173 |       // Should move to done list
  174 |       await expect(page.locator('#done-list .task-card')).toContainText('Task to Drag');
  175 |     });
  176 | 
  177 |     test('should reopen a completed task via drag and drop', async ({ page }) => {
  178 |       // Create and complete a task
  179 |       await page.click('#new-task-btn');
  180 |       await page.fill('#task-title', 'Task to Reopen');
  181 |       await page.click('#task-form button[type="submit"]');
  182 |       await page.click('#pending-list .check[data-action="toggle"]');
  183 | 
  184 |       // Drag from done to pending
  185 |       const taskCard = page.locator('#done-list .task-card').first();
  186 |       const pendingZone = page.locator('#pending-list');
  187 | 
> 188 |       await taskCard.dragTo(pendingZone);
      |                      ^ Error: locator.dragTo: Test timeout of 30000ms exceeded.
  189 | 
  190 |       // Should move back to pending list
  191 |       await expect(page.locator('#pending-list .task-card')).toContainText('Task to Reopen');
  192 |     });
  193 | 
  194 |     test('should delete a task', async ({ page }) => {
  195 |       // Create a task
  196 |       await page.click('#new-task-btn');
  197 |       await page.fill('#task-title', 'Task to Delete');
  198 |       await page.click('#task-form button[type="submit"]');
  199 | 
  200 |       // Delete the task
  201 |       page.on('dialog', dialog => dialog.accept());
  202 |       await page.click('[data-action="delete"]');
  203 | 
  204 |       // Should be removed
  205 |       await expect(page.locator('#pending-list .task-card')).not.toContainText('Task to Delete');
  206 |     });
  207 |   });
  208 | 
  209 |   test.describe('Filters and Search', () => {
  210 |     test.beforeEach(async ({ page }) => {
  211 |       const user = generateTestUser();
  212 |       await registerAndLogin(page, user);
  213 | 
  214 |       // Create multiple tasks
  215 |       const tasks = [
  216 |         { title: 'High Priority Task', priority: 'high' },
  217 |         { title: 'Medium Priority Task', priority: 'medium' },
  218 |         { title: 'Low Priority Task', priority: 'low' },
  219 |       ];
  220 | 
  221 |       for (const task of tasks) {
  222 |         await page.click('#new-task-btn');
  223 |         await page.fill('#task-title', task.title);
  224 |         await page.selectOption('#task-priority', task.priority);
  225 |         await page.click('#task-form button[type="submit"]');
  226 |       }
  227 | 
  228 |       // Complete one task
  229 |       await page.click('#pending-list .task-card:has-text("Medium Priority Task") .check');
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
```