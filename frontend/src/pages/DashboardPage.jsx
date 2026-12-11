import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Plus,
  ArrowRight,
  BarChart3,
  PieChart as PieChartIcon,
  RefreshCw,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  dashboardApi,
  expenseApi,
  extractErrorMessage,
  incomeApi,
} from "../api/client";
import { COLORS } from "../assets/color";
import { TIME_RANGES, formatCurrency } from "../utils/formatters";
import { useToast } from "../context/ToastContext";
import StatCard from "../components/StatCard";
import ExportButton from "../components/ExportButton";
import TransactionRow from "../components/TransactionRow";
import TransactionModal from "../components/TransactionModal";
import ConfirmModal from "../components/ConfirmModal";

export default function DashboardPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [range, setRange] = useState("monthly");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchOverview = useCallback(async (selectedRange) => {
    setLoading(true);
    setError("");
    try {
      const res = await dashboardApi.getOverview(selectedRange);
      setData(res.data?.data || null);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load dashboard data."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview(range);
  }, [range, fetchOverview]);

  const handleSaveTransaction = async (payload, requestId) => {
    const isIncome = payload.type === "income";
    const api = isIncome ? incomeApi : expenseApi;

    if (editingTx?._id) {
      await api.update(editingTx._id, payload);
      showToast(`${isIncome ? "Income" : "Expense"} updated successfully.`);
    } else {
      await api.add(payload, requestId);
      showToast(`${isIncome ? "Income" : "Expense"} added successfully.`);
    }
    setEditingTx(null);
    await fetchOverview(range);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const api = deleteTarget.type === "income" ? incomeApi : expenseApi;
      await api.remove(deleteTarget._id);
      showToast("Transaction deleted successfully.");
      setDeleteTarget(null);
      await fetchOverview(range);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to delete transaction."), "error");
    } finally {
      setDeleting(false);
    }
  };

  const rangeLabel =
    TIME_RANGES.find((r) => r.value === range)?.label || "This Month";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-teal-600/10 via-cyan-600/10 to-emerald-600/10 border border-teal-200/60 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Financial Dashboard
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Track your real-time balance, monthly cash flow, and spending habits
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => fetchOverview(range)}
              disabled={loading}
              className="p-2.5 bg-white border border-slate-300 text-slate-600 hover:bg-slate-50 rounded-xl"
              title="Refresh dashboard"
              aria-label="Refresh dashboard"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <ExportButton
              onExport={() => dashboardApi.downloadExcel({ type: "all" })}
              filename="all_transactions.xlsx"
              label="Export Excel"
            />

            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Transaction</span>
            </button>
          </div>
        </div>

        {/* Timeframe Selector */}
        <div className="mt-4 flex flex-wrap gap-1.5 bg-white/80 p-1 rounded-xl border border-slate-200/80 w-fit">
          {TIME_RANGES.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setRange(item.value)}
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                range === item.value
                  ? "bg-teal-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-sm flex items-center justify-between gap-4">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchOverview(range)}
            className="px-3 py-1.5 bg-white border border-red-200 rounded-lg font-medium hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Balance"
          value={loading ? "..." : formatCurrency(data?.totalBalance ?? 0)}
          subtitle={`Across ${data?.totalTransactionsCount ?? 0} total transactions`}
          icon={Wallet}
          tone="teal"
        />
        <StatCard
          title="Total Income"
          value={loading ? "..." : formatCurrency(data?.totalIncome ?? 0)}
          subtitle={`${rangeLabel}: ${formatCurrency(data?.monthlyIncome ?? 0)}`}
          badge={`${data?.incomeCount ?? 0} entries`}
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          title="Total Expenses"
          value={loading ? "..." : formatCurrency(data?.totalExpense ?? 0)}
          subtitle={`${rangeLabel}: ${formatCurrency(data?.monthlyExpense ?? 0)}`}
          badge={`${data?.expenseCount ?? 0} entries`}
          icon={TrendingDown}
          tone="orange"
        />
        <StatCard
          title={`Net Savings (${rangeLabel})`}
          value={loading ? "..." : formatCurrency(data?.savings ?? 0)}
          subtitle="Income minus expenses"
          badge={`${data?.savingsRate ?? 0}% rate`}
          icon={PiggyBank}
          tone="cyan"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Income vs Expense */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-slate-100">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-teal-600" />
                <span>Monthly Income vs Expense</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Last 6 months comparison from your recorded transactions
              </p>
            </div>
          </div>

          {loading ? (
            <div className="h-72 flex items-center justify-center text-sm text-slate-400">
              Loading chart...
            </div>
          ) : (data?.monthlySummary || []).every(
              (m) => m.income === 0 && m.expense === 0
            ) ? (
            <div className="h-72 flex flex-col items-center justify-center text-center text-slate-500">
              <BarChart3 className="w-10 h-10 text-slate-300 mb-2" />
              <p className="text-sm font-medium">No monthly history yet</p>
              <p className="text-xs text-slate-400 mt-1">
                Add income or expenses to visualize your monthly cash flow.
              </p>
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data?.monthlySummary || []}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#64748b" }} />
                  <YAxis tick={{ fontSize: 12, fill: "#64748b" }} />
                  <Tooltip
                    formatter={(val) => formatCurrency(val)}
                    contentStyle={{
                      borderRadius: "0.75rem",
                      border: "1px solid #e2e8f0",
                    }}
                  />
                  <Legend />
                  <Bar
                    dataKey="income"
                    name="Income"
                    fill="#0d9488"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="expense"
                    name="Expense"
                    fill="#f97316"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Expense Category Breakdown */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-slate-100 flex flex-col">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <PieChartIcon className="w-5 h-5 text-orange-500" />
            <span>Expense Breakdown</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Spending distribution ({rangeLabel})
          </p>

          {loading ? (
            <div className="flex-1 min-h-[220px] flex items-center justify-center text-sm text-slate-400">
              Loading breakdown...
            </div>
          ) : (data?.expenseDistribution || []).length === 0 ? (
            <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center text-slate-500">
              <PieChartIcon className="w-10 h-10 text-slate-300 mb-2" />
              <p className="text-sm font-medium">No expenses in this period</p>
              <p className="text-xs text-slate-400 mt-1">
                Expenses you record will appear here by category.
              </p>
            </div>
          ) : (
            <>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.expenseDistribution}
                      dataKey="amount"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={75}
                      paddingAngle={3}
                    >
                      {data.expenseDistribution.map((entry, idx) => (
                        <Cell
                          key={entry.category}
                          fill={COLORS[idx % COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatCurrency(val)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2.5 mt-3">
                {data.expenseDistribution.slice(0, 5).map((item, idx) => (
                  <div key={item.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: COLORS[idx % COLORS.length],
                          }}
                        />
                        <span className="font-medium text-slate-700">
                          {item.category}
                        </span>
                      </div>
                      <span className="font-semibold text-slate-900">
                        {formatCurrency(item.amount)} ({item.percent}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(item.percent, 100)}%`,
                          backgroundColor: COLORS[idx % COLORS.length],
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Financial Summary + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Financial Summary */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-slate-100 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Financial Summary</h2>
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-100 flex items-center justify-between">
              <span className="text-sm text-slate-600">This Month Income</span>
              <span className="text-sm font-bold text-teal-700">
                {formatCurrency(data?.thisMonthIncome ?? 0)}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-orange-50/70 border border-orange-100 flex items-center justify-between">
              <span className="text-sm text-slate-600">This Month Expense</span>
              <span className="text-sm font-bold text-orange-700">
                {formatCurrency(data?.thisMonthExpense ?? 0)}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-cyan-50/70 border border-cyan-100 flex items-center justify-between">
              <span className="text-sm text-slate-600">
                {rangeLabel} Net Flow
              </span>
              <span
                className={`text-sm font-bold ${
                  (data?.savings ?? 0) >= 0 ? "text-teal-700" : "text-red-600"
                }`}
              >
                {formatCurrency(data?.savings ?? 0)}
              </span>
            </div>
          </div>

          <div className="pt-2 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => navigate("/income")}
              className="px-3 py-2.5 rounded-xl text-xs font-semibold bg-teal-50 text-teal-700 hover:bg-teal-100 transition-colors"
            >
              Manage Income
            </button>
            <button
              type="button"
              onClick={() => navigate("/expenses")}
              className="px-3 py-2.5 rounded-xl text-xs font-semibold bg-orange-50 text-orange-700 hover:bg-orange-100 transition-colors"
            >
              Manage Expenses
            </button>
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-slate-100">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Recent Transactions
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Your latest recorded income and expenses
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/transactions")}
              className="inline-flex items-center gap-1 text-sm font-semibold text-teal-600 hover:text-teal-700"
            >
              <span>View All</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-slate-400">
              Loading recent transactions...
            </div>
          ) : (data?.recentTransactions || []).length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-slate-600">
                No transactions yet
              </p>
              <p className="text-xs text-slate-400 mt-1 mb-4">
                Add your first income or expense to start tracking.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingTx(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-sm font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>Add Transaction</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.recentTransactions.slice(0, 6).map((tx) => (
                <TransactionRow
                  key={`${tx.type}-${tx._id}`}
                  transaction={tx}
                  onEdit={(item) => {
                    setEditingTx(item);
                    setModalOpen(true);
                  }}
                  onDelete={(item) => setDeleteTarget(item)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <TransactionModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSubmit={handleSaveTransaction}
        initialData={editingTx}
      />

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Transaction"
        message={`Are you sure you want to delete "${
          deleteTarget?.title || deleteTarget?.description || "this transaction"
        }"? This action cannot be undone.`}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
