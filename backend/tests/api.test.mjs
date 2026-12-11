import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";
import mongoose from "mongoose";
import XLSX from "xlsx";
import User from "../models/userModel.js";
import Income from "../models/incomeModel.js";
import Expense from "../models/expenseModel.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_DIR = path.resolve(__dirname, "..");
const TEST_PORT = 4099;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

let serverProc;
const createdUserIds = [];

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {
      // retry until timeout
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Test backend server did not become ready in time.");
}

async function api(pathName, { method = "GET", token, body, headers = {} } = {}) {
  const reqHeaders = { ...headers };
  if (token) reqHeaders.Authorization = `Bearer ${token}`;
  if (body !== undefined) reqHeaders["Content-Type"] = "application/json";

  const res = await fetch(`${BASE_URL}${pathName}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const json = await res.json();
    return { status: res.status, headers: res.headers, data: json };
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  return { status: res.status, headers: res.headers, buffer };
}

before(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  serverProc = spawn(process.execPath, ["server.js"], {
    cwd: BACKEND_DIR,
    env: { ...process.env, PORT: String(TEST_PORT) },
    stdio: ["ignore", "pipe", "pipe"],
  });

  await waitForServer(BASE_URL);
});

after(async () => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill("SIGTERM");
  }
  if (createdUserIds.length > 0) {
    await Promise.all([
      Expense.deleteMany({ userId: { $in: createdUserIds } }),
      Income.deleteMany({ userId: { $in: createdUserIds } }),
      User.deleteMany({ _id: { $in: createdUserIds } }),
    ]);
  }
  await mongoose.disconnect();
});

test("End-to-End API Workflow: Auth, CRUD, Dashboard, Isolation, and Excel Export", async (t) => {
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const emailA = `e2e_user_a_${suffix}@example.com`;
  const emailB = `e2e_user_b_${suffix}@example.com`;
  let tokenA = "";
  let tokenB = "";
  let expenseIdA = "";
  let incomeIdA = "";
  let expenseIdB = "";

  await t.test("TEST 1: User Registration & validation", async () => {
    const badRes = await api("/api/user/register", {
      method: "POST",
      body: { name: "Test", email: "bad-email", password: "123" },
    });
    assert.equal(badRes.status, 400);
    assert.equal(badRes.data.success, false);

    const regA = await api("/api/user/register", {
      method: "POST",
      body: { name: "Alice Tester", email: emailA, password: "Password123!" },
    });
    assert.equal(regA.status, 201);
    assert.equal(regA.data.success, true);
    assert.ok(regA.data.token);
    assert.equal(regA.data.user.email, emailA);
    createdUserIds.push(regA.data.user.id);

    const storedUser = await User.findById(regA.data.user.id);
    assert.ok(storedUser);
    assert.notEqual(storedUser.password, "Password123!");
    assert.ok(storedUser.password.startsWith("$2"));

    const dupRes = await api("/api/user/register", {
      method: "POST",
      body: { name: "Alice Dup", email: emailA, password: "Password123!" },
    });
    assert.equal(dupRes.status, 409);
  });

  await t.test("TEST 2: User Login, Password Change, and Logout invalidation", async () => {
    const badLogin = await api("/api/user/login", {
      method: "POST",
      body: { email: emailA, password: "WrongPassword!" },
    });
    assert.equal(badLogin.status, 401);

    const loginRes = await api("/api/user/login", {
      method: "POST",
      body: { email: emailA.toUpperCase(), password: "Password123!" },
    });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.data.token);
    tokenA = loginRes.data.token;

    const meRes = await api("/api/user/me", { token: tokenA });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.user.name, "Alice Tester");

    const logoutRes = await api("/api/user/logout", {
      method: "POST",
      token: tokenA,
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutMe = await api("/api/user/me", { token: tokenA });
    assert.equal(afterLogoutMe.status, 401);

    // Re-login for remaining tests
    const relogin = await api("/api/user/login", {
      method: "POST",
      body: { email: emailA, password: "Password123!" },
    });
    assert.equal(relogin.status, 200);
    tokenA = relogin.data.token;
  });

  await t.test("TEST 3: Expense CRUD & Duplicate Request Guard", async () => {
    const invalidExp = await api("/api/expense/add", {
      method: "POST",
      token: tokenA,
      body: { title: "Bad", amount: -10, category: "Food", date: "2026-12-11" },
    });
    assert.equal(invalidExp.status, 400);

    const todayStr = new Date().toISOString().split("T")[0];
    const idempKey = `exp-${suffix}`;
    const addRes = await api("/api/expense/add", {
      method: "POST",
      token: tokenA,
      headers: { "X-Idempotency-Key": idempKey },
      body: {
        title: "Team Lunch",
        amount: 45.5,
        category: "Food",
        date: todayStr,
        notes: "Client meeting lunch",
      },
    });
    assert.equal(addRes.status, 201);
    assert.equal(addRes.data.success, true);
    expenseIdA = addRes.data.data._id;

    // Duplicate request with same idempotency key should not create a second record
    const dupAdd = await api("/api/expense/add", {
      method: "POST",
      token: tokenA,
      headers: { "X-Idempotency-Key": idempKey },
      body: {
        title: "Team Lunch",
        amount: 45.5,
        category: "Food",
        date: todayStr,
        notes: "Client meeting lunch",
      },
    });
    assert.equal(dupAdd.status, 200);
    assert.equal(dupAdd.data.duplicate, true);

    const listRes = await api("/api/expense/get", { token: tokenA });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.data.data.length, 1);

    const updRes = await api(`/api/expense/update/${expenseIdA}`, {
      method: "PUT",
      token: tokenA,
      body: {
        title: "Updated Lunch",
        amount: 60,
        category: "Food",
        date: todayStr,
        notes: "Updated note",
      },
    });
    assert.equal(updRes.status, 200);
    assert.equal(updRes.data.data.amount, 60);
    assert.equal(updRes.data.data.title, "Updated Lunch");
    assert.equal(updRes.data.data.notes, "Updated note");

    const delRes = await api(`/api/expense/delete/${expenseIdA}`, {
      method: "DELETE",
      token: tokenA,
    });
    assert.equal(delRes.status, 200);

    const delAgain = await api(`/api/expense/delete/${expenseIdA}`, {
      method: "DELETE",
      token: tokenA,
    });
    assert.equal(delAgain.status, 404);
  });

  await t.test("TEST 4: Income CRUD", async () => {
    const todayStr = new Date().toISOString().split("T")[0];
    const addInc = await api("/api/income/add", {
      method: "POST",
      token: tokenA,
      body: {
        title: "Monthly Salary",
        amount: 5000,
        category: "Salary",
        date: todayStr,
        notes: "December payroll",
      },
    });
    assert.equal(addInc.status, 201);
    incomeIdA = addInc.data.data._id;

    const updInc = await api(`/api/income/update/${incomeIdA}`, {
      method: "PUT",
      token: tokenA,
      body: {
        title: "Updated Salary",
        amount: 5200,
        category: "Salary",
        date: todayStr,
      },
    });
    assert.equal(updInc.status, 200);
    assert.equal(updInc.data.data.amount, 5200);

    const delInc = await api(`/api/income/delete/${incomeIdA}`, {
      method: "DELETE",
      token: tokenA,
    });
    assert.equal(delInc.status, 200);
  });

  await t.test("TEST 5: Dashboard Calculations & Charts Data", async () => {
    const todayStr = new Date().toISOString().split("T")[0];
    await api("/api/income/add", {
      method: "POST",
      token: tokenA,
      body: { title: "Base Salary", amount: 5000, category: "Salary", date: todayStr },
    });
    await api("/api/income/add", {
      method: "POST",
      token: tokenA,
      body: { title: "Consulting", amount: 1200, category: "Freelance", date: todayStr },
    });
    await api("/api/expense/add", {
      method: "POST",
      token: tokenA,
      body: { title: "Apartment Rent", amount: 1500, category: "Housing", date: todayStr },
    });
    const foodExp = await api("/api/expense/add", {
      method: "POST",
      token: tokenA,
      body: { title: "Groceries", amount: 300, category: "Food", date: todayStr },
    });

    const dash = await api("/api/dashboard?range=monthly", { token: tokenA });
    assert.equal(dash.status, 200);
    assert.equal(dash.data.data.totalIncome, 6200);
    assert.equal(dash.data.data.totalExpense, 1800);
    assert.equal(dash.data.data.totalBalance, 4400);
    assert.equal(dash.data.data.savings, 4400);
    assert.equal(dash.data.data.savingsRate, 71);
    assert.equal(dash.data.data.monthlySummary.length, 6);
    assert.equal(dash.data.data.expenseDistribution.length, 2);

    // Delete food expense and verify dashboard updates immediately
    await api(`/api/expense/delete/${foodExp.data.data._id}`, {
      method: "DELETE",
      token: tokenA,
    });
    const dashAfter = await api("/api/dashboard?range=monthly", { token: tokenA });
    assert.equal(dashAfter.data.data.totalExpense, 1500);
    assert.equal(dashAfter.data.data.totalBalance, 4700);
  });

  await t.test("TEST 6: User Security & Data Isolation", async () => {
    const unauthDash = await api("/api/dashboard");
    assert.equal(unauthDash.status, 401);

    const regB = await api("/api/user/register", {
      method: "POST",
      body: { name: "Bob Private", email: emailB, password: "Password123!" },
    });
    assert.equal(regB.status, 201);
    tokenB = regB.data.token;
    createdUserIds.push(regB.data.user.id);

    const todayStr = new Date().toISOString().split("T")[0];
    const addB = await api("/api/expense/add", {
      method: "POST",
      token: tokenB,
      body: { title: "Bob Secret", amount: 999, category: "Other", date: todayStr },
    });
    assert.equal(addB.status, 201);
    expenseIdB = addB.data.data._id;

    // User A must NOT see, edit, or delete User B's record
    const listA = await api("/api/expense/get", { token: tokenA });
    assert.equal(
      listA.data.data.some((item) => item._id === expenseIdB),
      false
    );

    const crossUpdate = await api(`/api/expense/update/${expenseIdB}`, {
      method: "PUT",
      token: tokenA,
      body: { title: "Hacked", amount: 1 },
    });
    assert.equal(crossUpdate.status, 404);

    const crossDelete = await api(`/api/expense/delete/${expenseIdB}`, {
      method: "DELETE",
      token: tokenA,
    });
    assert.equal(crossDelete.status, 404);

    // Verify Bob's record is untouched
    const listB = await api("/api/expense/get", { token: tokenB });
    assert.equal(listB.data.data.length, 1);
    assert.equal(listB.data.data[0].title, "Bob Secret");
  });

  await t.test("TEST 7: Excel Export (Expenses, Income, Combined)", async () => {
    const expXlsx = await api("/api/expense/downloadexcel", { token: tokenA });
    assert.equal(expXlsx.status, 200);
    assert.ok(
      expXlsx.headers
        .get("content-type")
        .includes("spreadsheetml.sheet")
    );
    const expBook = XLSX.read(expXlsx.buffer, { type: "buffer" });
    const expRows = XLSX.utils.sheet_to_json(expBook.Sheets["Expenses"]);
    assert.equal(expRows.length, 1);
    assert.equal(expRows[0].Title, "Apartment Rent");
    assert.equal(expRows[0].Amount, 1500);

    const incXlsx = await api("/api/income/downloadexcel", { token: tokenA });
    assert.equal(incXlsx.status, 200);
    const incBook = XLSX.read(incXlsx.buffer, { type: "buffer" });
    const incRows = XLSX.utils.sheet_to_json(incBook.Sheets["Income"]);
    assert.equal(incRows.length, 2);

    const allXlsx = await api("/api/dashboard/downloadexcel?type=all", {
      token: tokenA,
    });
    assert.equal(allXlsx.status, 200);
    const allBook = XLSX.read(allXlsx.buffer, { type: "buffer" });
    const allRows = XLSX.utils.sheet_to_json(
      allBook.Sheets["All Transactions"]
    );
    assert.equal(allRows.length, 3);
    assert.equal(
      allRows.some((r) => r.Title === "Bob Secret"),
      false
    );
  });
});
