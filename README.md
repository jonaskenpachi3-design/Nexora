<p align="center">
  <img src="public/nexora-logo.png" alt="Nexora Logo" width="120">
</p>

<h1 align="center">Nexora</h1>

<p align="center">
  Sistema Full Stack de gerenciamento de tarefas
</p>

<p align="center">
  <strong>Organize. Priorize. Conclua.</strong>
</p>

<p align="center">
  Node.js • Express • PostgreSQL • JavaScript • JWT • Chart.js
</p>

<p align="center">
  <a href="https://nexora-3gl1.onrender.com/"><strong>🚀 Ver demonstração online</strong></a>
</p>

---

## 📌 Sobre o projeto

O **Nexora** é um sistema Full Stack de gerenciamento de tarefas desenvolvido para demonstrar, na prática, conhecimentos de desenvolvimento web, criação de APIs, autenticação, banco de dados e construção de interfaces modernas.

O sistema permite que usuários criem suas próprias contas e gerenciem suas tarefas através de um dashboard completo.

Cada usuário possui seus próprios dados e tarefas, protegidos por autenticação utilizando **JWT**.

O projeto foi desenvolvido com foco em:

- Desenvolvimento Full Stack
- API REST
- Autenticação
- Banco de dados relacional
- CRUD
- Segurança básica
- Interface responsiva
- Experiência do usuário
- Organização de código
- Deploy em ambiente de produção

---

# 🎯 Objetivo

O objetivo principal do Nexora é demonstrar a construção de uma aplicação completa, conectando:

```text
Frontend
   ↓
JavaScript
   ↓
API REST
   ↓
Node.js + Express
   ↓
PostgreSQL
```

---

## ✨ Funcionalidades

- **Autenticação:** cadastro e login com senha criptografada e sessão via JWT (7 dias).
- **Tarefas:** criar, editar, excluir e marcar como concluída, com título, descrição, prioridade (baixa, média ou alta) e prazo opcional.
- **Quadro:** colunas de pendentes e concluídas, com arrastar e soltar para concluir ou reabrir uma tarefa.
- **Busca e filtros:** busca por título e descrição; filtro por todas, pendentes, concluídas ou prioridade alta.
- **Dashboard:** contadores e gráficos (status e prioridade) com Chart.js.
- **Calendário:** visão mensal com as tarefas nos dias de vencimento (respeita busca e filtros). Clique num dia para ver as tarefas dele ou criar uma nova já com aquela data. A escolha entre Lista e Calendário fica salva no navegador.
- **Avisos:** tarefas atrasadas ou com prazo hoje/amanhã aparecem no painel de notificações.
- **Notificações do navegador:** depois de clicar em *Ativar* no painel, o navegador avisa sobre tarefas atrasadas, que vencem hoje ou amanhã. Funciona também em `localhost`. Cada aviso aparece uma vez por dia, e o botão permite pausar e retomar. Os avisos só chegam com o Nexora aberto em alguma aba do navegador (não há envio em segundo plano com o navegador fechado).
- **Dados isolados:** cada usuário só enxerga e altera as próprias tarefas.

---

## 🛠️ Tecnologias

| Camada | Tecnologias |
| --- | --- |
| Frontend | HTML5, CSS3, JavaScript (ES Modules), [Chart.js](https://www.chartjs.org/) (local, sem CDN) |
| Backend | Node.js, Express 5, API REST |
| Autenticação | `jsonwebtoken`, `bcryptjs` |
| Banco de dados | PostgreSQL, `pg` (node-postgres) |
| Hospedagem | Render |
| Testes | `node:test` (unit/integração), Playwright (E2E) |

---

## 📁 Estrutura do projeto

```text
nexora/
├── db/
│   └── schema.sql        # Tabelas users e tasks
├── lib/                  # Validação, limite de tentativas e cabeçalhos de segurança
├── src/
│   ├── app.js            # Monta o app Express (sem abrir porta)
│   ├── middleware/       # Autenticação JWT e tratamento de erros
│   └── routes/           # health, auth e tasks
├── test/                 # Testes unitários e de integração (node:test)
├── public/               # Frontend estático
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   └── nexora-logo.png
├── .env.example
├── package.json
└── server.js             # Inicialização: variáveis de ambiente, banco e porta
```

---

## 🚀 Como executar

### Pré-requisitos

- [Node.js](https://nodejs.org/) 18.11 ou superior (necessário para `node --watch` e Express 5)
- [PostgreSQL](https://www.postgresql.org/) em execução (local ou na nuvem)

### Instalação

```bash
# 1. Clone o repositório
git clone https://github.com/jonaskenpachi3-design/Nexora.git
cd Nexora

# 2. Instale as dependências
npm install

# 3. Crie o arquivo de ambiente e edite os valores
cp .env.example .env

# 4. Crie as tabelas no banco
psql "$DATABASE_URL" -f db/schema.sql

# 5. Inicie a aplicação
npm run dev     # reinicia a cada alteração
# ou
npm start
```

A aplicação sobe em `http://localhost:3000` (ou na porta definida em `PORT`). O servidor encerra na inicialização se `DATABASE_URL` ou `JWT_SECRET` não estiverem definidas.

### Variáveis de ambiente

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `DATABASE_URL` | Sim | String de conexão do PostgreSQL. |
| `JWT_SECRET` | Sim | Chave usada para assinar os tokens. Use um valor longo e aleatório. |
| `PORT` | Não | Porta do servidor. Padrão: `3000`. |
| `NODE_ENV` | Não | Com `production`, a conexão com o banco usa SSL e o `JWT_SECRET` precisa ter 32+ caracteres. |
| `DATABASE_SSL_STRICT` | Não | Com `true`, valida também o certificado SSL do banco (em produção). |
| `CORS_ORIGIN` | Não | Origens autorizadas a chamar a API de outro site, separadas por vírgula. Sem ela, só o próprio site acessa. |

Para gerar um `JWT_SECRET` forte: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

---

## 🔌 API

Todas as rotas de tarefas exigem o cabeçalho `Authorization: Bearer <token>`. Erros retornam `{ "message": "..." }`.

| Método | Rota | Auth | Descrição |
| --- | --- | :-: | --- |
| GET | `/api/health` | Não | Verifica servidor e banco. |
| POST | `/api/auth/register` | Não | Cria a conta e devolve o token. |
| POST | `/api/auth/login` | Não | Autentica e devolve o token. |
| GET | `/api/me` | Sim | Dados do usuário autenticado. |
| GET | `/api/tasks` | Sim | Lista as tarefas do usuário. |
| POST | `/api/tasks` | Sim | Cria uma tarefa. |
| PUT | `/api/tasks/:id` | Sim | Atualiza uma tarefa. |
| PATCH | `/api/tasks/:id/toggle` | Sim | Alterna entre pendente e concluída. |
| DELETE | `/api/tasks/:id` | Sim | Exclui uma tarefa. |

Corpo de `POST /api/tasks` e `PUT /api/tasks/:id`:

```json
{
  "title": "Entregar relatório",
  "description": "Versão final em PDF",
  "priority": "high",
  "due_date": "2026-10-20"
}
```

`title` é obrigatório. `priority` aceita `low`, `medium` ou `high` (qualquer outro valor vira `medium`). `due_date` é opcional, no formato `YYYY-MM-DD`.

---

## 🔒 Segurança

- Senhas guardadas com hash `bcrypt`; nunca em texto puro.
- Sessão por token JWT assinado com `JWT_SECRET`.
- Consultas SQL parametrizadas e sempre filtradas pelo `user_id` do token.
- Conteúdo das tarefas é escapado antes de ser exibido no navegador.
- Limite de 20 requisições por 15 minutos por IP nas rotas de login e cadastro.
- Tokens aceitos apenas com o algoritmo `HS256`.
- Entradas validadas no servidor (tipos, tamanhos, e-mail e datas reais).
- Cabeçalhos de segurança, incluindo Content-Security-Policy e proteção contra clickjacking.
- Em produção, o servidor recusa iniciar com `JWT_SECRET` fraco ou de exemplo.

---

## ☁️ Deploy

### Render (recomendado)

1. Crie um banco PostgreSQL no Render (ou use provedor externo) e aplique o `db/schema.sql`.
2. Crie um *Web Service* no [Render](https://render.com/) apontando para este repositório.
3. Comando de build: `npm install`. Comando de start: `npm start`.
4. Configure as variáveis de ambiente:

| Variável | Valor recomendado |
| --- | --- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | *string de conexão do PostgreSQL* |
| `JWT_SECRET` | *chave aleatória com 48+ chars (ex: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)* |
| `DATABASE_SSL_STRICT` | `true` (se provedor permitir validação de certificado) |
| `CORS_ORIGIN` | *apenas se outro site precisar chamar a API* |

5. O servidor validará automaticamente: JWT_SECRET forte (32+ chars), SSL no banco, headers de segurança (HSTS, CSP, etc.).

**Demonstração online:** <https://nexora-3gl1.onrender.com/>

### Checklist de produção

- [ ] `JWT_SECRET` ≥ 32 caracteres, gerado aleatoriamente
- [ ] `NODE_ENV=production`
- [ ] `DATABASE_SSL_STRICT=true` (se provedor permitir)
- [ ] `CORS_ORIGIN` definido apenas se necessário
- [ ] `/api/health` responde `{"status":"ok","database":"connected"}`
- [ ] Login, cadastro e criação de tarefa funcionando em produção

---

## ⚠️ Limitações conhecidas

- O limite de tentativas (rate limiting) é guardado em memória, então vale para uma única instância do servidor (não escala horizontalmente sem Redis).
- O frontend usa ES Modules, mas ainda não foi feito o redesign visual completo (Issue #4).

---

## 👤 Autor

Desenvolvido por **Jonas Sousa**.

---

## 📄 Licença

Distribuído sob a licença **MIT**. Veja o arquivo [LICENSE](LICENSE).
