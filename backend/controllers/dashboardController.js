import incomeModel from "../models/incomeModel.js";
import expenseModel from "../models/expenseModel.js";
import getDateRange from "../utils/dateFilter.js";
import {
  buildExcelWorkbookBuffer,
  buildFilterQuery,
  formatTransactionForExcel,
} from "../utils/transactionHelpers.js";

function buildMonthlySeries(incomes, expenses, monthsCount = 6) {
  const now = new Date();
  const buckets = [];
  const bucketMap = new Map();

  for (let i = monthsCount - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });
    const entry = { month: key, label, income: 0, expense: 0, savings: 0 };
    buckets.push(entry);
    bucketMap.set(key, entry);
  }

  for (const inc of incomes) {
    const d = new Date(inc.date);
    if (Number.isNaN(d.getTime())) continue;
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const bucket = bucketMap.get(key);
    if (bucket) {
      bucket.income += Number(inc.amount || 0);
    }
  }

  for (const exp of expenses) {
    const d = new Date(exp.date);
    if (Number.isNaN(d.getTime())) continue;
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const bucket = bucketMap.get(key);
    if (bucket) {
      bucket.expense += Number(exp.amount || 0);
    }
  }

  for (const bucket of buckets) {
    bucket.income = Math.round(bucket.income * 100) / 100;
    bucket.expense = Math.round(bucket.expense * 100) / 100;
    bucket.savings = Math.round((bucket.income - bucket.expense) * 100) / 100;
  }

  return buckets;
}

export async function getDashboardOverview(req, res, next) {
  const userId = req.user._id;
  const { range = "monthly" } = req.query;
  const { start, end } = getDateRange(range);

  try {
    const [allIncomes, allExpenses] = await Promise.all([
      incomeModel.find({ userId }).lean(),
      expenseModel.find({ userId }).lean(),
    ]);

    const totalIncome = allIncomes.reduce(
      (acc, cur) => acc + Number(cur.amount || 0),
      0
    );
    const totalExpense = allExpenses.reduce(
      (acc, cur) => acc + Number(cur.amount || 0),
      0
    );
    const totalBalance = totalIncome - totalExpense;

    const filterByRange = (items) => {
      if (range === "all") return items;
      return items.filter((item) => {
        const d = new Date(item.date);
        return d >= start && d <= end;
      });
    };

    const rangeIncomes = filterByRange(allIncomes);
    const rangeExpenses = filterByRange(allExpenses);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const monthEnd = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23,
      59,
      59,
      999
    );

    const currentMonthIncomes = allIncomes.filter((item) => {
      const d = new Date(item.date);
      return d >= monthStart && d <= monthEnd;
    });
    const currentMonthExpenses = allExpenses.filter((item) => {
      const d = new Date(item.date);
      return d >= monthStart && d <= monthEnd;
    });

    const monthlyIncome = rangeIncomes.reduce(
      (acc, cur) => acc + Number(cur.amount || 0),
      0
    );
    const monthlyExpense = rangeExpenses.reduce(
      (acc, cur) => acc + Number(cur.amount || 0),
      0
    );
    const savings = monthlyIncome - monthlyExpense;
    const savingsRate =
      monthlyIncome <= 0 ? 0 : Math.round((savings / monthlyIncome) * 100);

    const thisMonthIncome = currentMonthIncomes.reduce(
      (acc, cur) => acc + Number(cur.amount || 0),
      0
    );
    const thisMonthExpense = currentMonthExpenses.reduce(
      (acc, cur) => acc + Number(cur.amount || 0),
      0
    );

    const recentTransactions = [
      ...allIncomes.map((i) => ({ ...i, type: "income" })),
      ...allExpenses.map((e) => ({ ...e, type: "expense" })),
    ]
      .sort((a, b) => {
        const dateDiff = new Date(b.date) - new Date(a.date);
        if (dateDiff !== 0) return dateDiff;
        return new Date(b.createdAt) - new Date(a.createdAt);
      })
      .slice(0, 10);

    const spendByCategory = {};
    for (const exp of rangeExpenses) {
      const cat = exp.category || "Other";
      spendByCategory[cat] =
        (spendByCategory[cat] || 0) + Number(exp.amount || 0);
    }

    const expenseDistribution = Object.entries(spendByCategory)
      .map(([category, amount]) => ({
        category,
        amount: Math.round(amount * 100) / 100,
        percent:
          monthlyExpense === 0
            ? 0
            : Math.round((amount / monthlyExpense) * 100),
      }))
      .sort((a, b) => b.amount - a.amount);

    const monthlySummary = buildMonthlySeries(allIncomes, allExpenses, 6);

    return res.status(200).json({
      success: true,
      data: {
        range,
        totalBalance: Math.round(totalBalance * 100) / 100,
        totalIncome: Math.round(totalIncome * 100) / 100,
        totalExpense: Math.round(totalExpense * 100) / 100,
        monthlyIncome: Math.round(monthlyIncome * 100) / 100,
        monthlyExpense: Math.round(monthlyExpense * 100) / 100,
        thisMonthIncome: Math.round(thisMonthIncome * 100) / 100,
        thisMonthExpense: Math.round(thisMonthExpense * 100) / 100,
        savings: Math.round(savings * 100) / 100,
        savingsRate,
        incomeCount: rangeIncomes.length,
        expenseCount: rangeExpenses.length,
        totalTransactionsCount: allIncomes.length + allExpenses.length,
        recentTransactions,
        spendByCategory,
        expenseDistribution,
        monthlySummary,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAllTransactions(req, res, next) {
  try {
    const userId = req.user._id;
    const { type = "all" } = req.query;
    const filter = buildFilterQuery(userId, req.query);

    const fetchIncomes =
      type === "all" || type === "income"
        ? incomeModel.find(filter).lean()
        : Promise.resolve([]);
    const fetchExpenses =
      type === "all" || type === "expense"
        ? expenseModel.find(filter).lean()
        : Promise.resolve([]);

    const [incomes, expenses] = await Promise.all([
      fetchIncomes,
      fetchExpenses,
    ]);

    const combined = [
      ...incomes.map((i) => ({ ...i, type: "income" })),
      ...expenses.map((e) => ({ ...e, type: "expense" })),
    ].sort((a, b) => {
      const dateDiff = new Date(b.date) - new Date(a.date);
      if (dateDiff !== 0) return dateDiff;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    return res.status(200).json({
      success: true,
      count: combined.length,
      data: combined,
    });
  } catch (err) {
    return next(err);
  }
}

export async function downloadTransactionsExcel(req, res, next) {
  try {
    const userId = req.user._id;
    const { type = "all" } = req.query;
    const filter = buildFilterQuery(userId, req.query);

    const fetchIncomes =
      type === "all" || type === "income"
        ? incomeModel.find(filter).sort({ date: -1, createdAt: -1 }).lean()
        : Promise.resolve([]);
    const fetchExpenses =
      type === "all" || type === "expense"
        ? expenseModel.find(filter).sort({ date: -1, createdAt: -1 }).lean()
        : Promise.resolve([]);

    const [incomes, expenses] = await Promise.all([
      fetchIncomes,
      fetchExpenses,
    ]);

    const combined = [
      ...incomes.map((i) => ({ ...i, type: "income" })),
      ...expenses.map((e) => ({ ...e, type: "expense" })),
    ].sort((a, b) => new Date(b.date) - new Date(a.date));

    const allRows = combined.map((item) =>
      formatTransactionForExcel(item, item.type)
    );
    const incomeRows = incomes.map((item) =>
      formatTransactionForExcel(item, "income")
    );
    const expenseRows = expenses.map((item) =>
      formatTransactionForExcel(item, "expense")
    );

    const sheets = [{ name: "All Transactions", rows: allRows }];
    if (type === "all" || type === "income") {
      sheets.push({ name: "Income", rows: incomeRows });
    }
    if (type === "all" || type === "expense") {
      sheets.push({ name: "Expenses", rows: expenseRows });
    }

    const buffer = buildExcelWorkbookBuffer(sheets);
    const filename =
      type === "income"
        ? "income_transactions.xlsx"
        : type === "expense"
          ? "expense_transactions.xlsx"
          : "all_transactions.xlsx";

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`
    );
    return res.status(200).send(buffer);
  } catch (err) {
    return next(err);
  }
}
