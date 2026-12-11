# Expense Tracker (MERN Stack)

A full-stack personal finance and expense tracking web application built with MongoDB, Express.js, React.js, and Node.js. Authenticated users can manage income and expenses, view real-time financial summaries and charts, filter and search transactions, manage account security, and export records to Excel (`.xlsx`).

## Features

- **JWT Authentication & Security**: User registration, login, bcrypt password hashing, server-side logout token invalidation (`tokenVersion`), protected routes, and strict per-user data isolation.
- **Financial Dashboard**:
  - Real-time Total Balance, Total Income, Total Expenses, and Net Savings / Savings Rate.
  - Timeframe filtering (`Today`, `This Week`, `This Month`, `This Year`, `All Time`).
  - Monthly Income vs Expense bar chart (6-month history) and Expense Category Breakdown donut chart powered by Recharts.
  - Recent Transactions feed with quick edit/delete actions.
- **Transaction Management**:
  - Full CRUD for both Income and Expenses (`title`, `description`, `amount`, `category`, `date`, `notes`).
  - Unified All Transactions view plus dedicated Income and Expenses pages.
  - Search by keyword, filter by transaction type, category, and date range.
  - Confirmation modal before deleting records and idempotency protection against duplicate submissions.
- **Excel (`.xlsx`) Export**:
  - Export All Transactions (multi-sheet workbook), Income only, or Expenses only using `xlsx`.
  - Respects active filters and isolates exports strictly to the authenticated user's records.
- **Profile & Password Management**: Update display name/email and change password with current password verification.
- **Responsive Design**: Works across desktop, tablet, and mobile viewports with a collapsible sidebar and mobile navigation drawer.

## Tech Stack

- **Frontend**: React 19, Vite, React Router DOM, Tailwind CSS v4, Axios, Recharts, Lucide React
- **Backend**: Node.js, Express 5, Mongoose, JSON Web Token (`jsonwebtoken`), `bcryptjs`, `validator`, `xlsx`, `cors`, `dotenv`
- **Database**: MongoDB

## Project Folder Structure

```text
Expense-Tracker/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── server.js
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── dashboardController.js
│   │   ├── expenseController.js
│   │   ├── incomeController.js
│   │   └── userController.js
│   ├── middleware/
│   │   ├── auth.js
│   │   └── errorHandler.js
│   ├── models/
│   │   ├── expenseModel.js
│   │   ├── incomeModel.js
│   │   └── userModel.js
│   ├── routes/
│   │   ├── dashboardRoute.js
│   │   ├── expenseRoute.js
│   │   ├── incomeRoute.js
│   │   └── userRoute.js
│   ├── tests/
│   │   └── api.test.mjs
│   └── utils/
│       ├── dateFilter.js
│       └── transactionHelpers.js
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        ├── api/
        │   └── client.js
        ├── assets/
        │   ├── color.jsx
        │   └── logo.png
        ├── components/
        │   ├── CategoryManagerPage.jsx
        │   ├── ConfirmModal.jsx
        │   ├── ExportButton.jsx
        │   ├── Layout.jsx
        │   ├── ProtectedRoute.jsx
        │   ├── StatCard.jsx
        │   ├── TransactionModal.jsx
        │   └── TransactionRow.jsx
        ├── context/
        │   ├── AuthContext.jsx
        │   └── ToastContext.jsx
        ├── pages/
        │   ├── DashboardPage.jsx
        │   ├── ExpensesPage.jsx
        │   ├── IncomePage.jsx
        │   ├── LoginPage.jsx
        │   ├── ProfilePage.jsx
        │   ├── SignupPage.jsx
        │   └── TransactionsPage.jsx
        └── utils/
            └── formatters.js
```

## Prerequisites

- **Node.js** (v20.13+ LTS required for native `--watch` mode) and **npm**
- **MongoDB** (local MongoDB Community Server or MongoDB Atlas URI)

## Installation Instructions

1. Clone the repository:
   ```bash
   git clone https://github.com/Avesh2707/Expense-Tracker.git
   cd Expense-Tracker
   ```

2. Install backend dependencies:
   ```bash
   cd backend
   npm install
   ```

3. Install frontend dependencies:
   ```bash
   cd ../frontend
   npm install
   ```

## Environment Variable Setup

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and configure your values:

```env
PORT=4000
MONGO_URI=mongodb://127.0.0.1:27017/expense_tracker
JWT_SECRET=your_super_secret_jwt_key_change_this
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

| Variable | Description |
| --- | --- |
| `PORT` | Port the Express server listens on (default `4000`) |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret key used to sign and verify JWT tokens |
| `JWT_EXPIRES_IN` | Token lifetime (e.g., `7d`) |
| `CLIENT_URL` | Allowed CORS origin(s) for the frontend |

### Frontend (`frontend/.env`)

Optionally copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_URL=http://localhost:4000
```

| Variable | Description |
| --- | --- |
| `VITE_API_URL` | Base URL of the backend API server |

## Running the Application

### Backend Startup Command

```bash
cd backend
npm run dev
```

Or for production:

```bash
cd backend
npm start
```

### Frontend Startup Command

```bash
cd frontend
npm run dev
```

Then open `http://localhost:5173` in your browser.

### Running Automated Backend Tests

```bash
cd backend
npm test
```

## API Overview

### User & Authentication (`/api/user`)
- `POST /api/user/register` — Register a new user
- `POST /api/user/login` — Authenticate and receive a JWT
- `POST /api/user/logout` — Invalidate active tokens (protected)
- `GET /api/user/me` — Get current user profile (protected)
- `PUT /api/user/profile` — Update name and email (protected)
- `PUT /api/user/password` — Change password (protected)

### Income (`/api/income`) — Protected
- `POST /api/income/add` — Add an income entry
- `GET /api/income/get` — List user's income entries (supports `category`, `search`, `startDate`, `endDate`, `range`)
- `PUT /api/income/update/:id` — Update an income entry
- `DELETE /api/income/delete/:id` — Delete an income entry
- `GET /api/income/overview` — Get income summary for timeframe
- `GET /api/income/downloadexcel` — Download income records as `.xlsx`

### Expenses (`/api/expense`) — Protected
- `POST /api/expense/add` — Add an expense entry
- `GET /api/expense/get` — List user's expense entries (supports `category`, `search`, `startDate`, `endDate`, `range`)
- `PUT /api/expense/update/:id` — Update an expense entry
- `DELETE /api/expense/delete/:id` — Delete an expense entry
- `GET /api/expense/overview` — Get expense summary for timeframe
- `GET /api/expense/downloadexcel` — Download expense records as `.xlsx`

### Dashboard & Combined Transactions (`/api/dashboard`) — Protected
- `GET /api/dashboard` — Get balance, income, expenses, savings, category breakdown, 6-month history, and recent transactions
- `GET /api/dashboard/transactions` — List combined filtered/searchable transactions across income and expenses
- `GET /api/dashboard/downloadexcel` — Download combined or filtered transactions as `.xlsx`
