import React, { useCallback, useEffect, useState } from "react";
import {
  Search,
  Plus,
  Filter,
  X,
  ArrowLeftRight,
} from "lucide-react";
import {
  dashboardApi,
  expenseApi,
  extractErrorMessage,
  incomeApi,
} from "../api/client";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  formatCurrency,
} from "../utils/formatters";
import { useToast } from "../context/ToastContext";
import ExportButton from "../components/ExportButton";
import TransactionRow from "../components/TransactionRow";
import TransactionModal from "../components/TransactionModal";
import ConfirmModal from "../components/ConfirmModal";

const ALL_CATEGORIES = Array.from(
  new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])
);

export default function TransactionsPage() {
  const { showToast } = useToast();

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [typeFilter, setTypeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const buildParams = useCallback(() => {
    const params = { type: typeFilter };
    if (categoryFilter !== "all") params.category = categoryFilter;
    if (searchTerm.trim()) params.search = searchTerm.trim();
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    return params;
  }, [typeFilter, categoryFilter, searchTerm, startDate, endDate]);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await dashboardApi.getTransactions(buildParams());
      setTransactions(res.data?.data || []);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load transactions."));
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchTransactions();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchTransactions]);

  const handleSave = async (payload, requestId) => {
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
    await fetchTransactions();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const api = deleteTarget.type === "income" ? incomeApi : expenseApi;
      await api.remove(deleteTarget._id);
      showToast("Transaction deleted successfully.");
      setDeleteTarget(null);
      await fetchTransactions();
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to delete transaction."), "error");
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveFilters =
    typeFilter !== "all" ||
    categoryFilter !== "all" ||
    Boolean(searchTerm.trim()) ||
    Boolean(startDate) ||
    Boolean(endDate);

  const resetFilters = () => {
    setTypeFilter("all");
    setCategoryFilter("all");
    setSearchTerm("");
    setStartDate("");
    setEndDate("");
  };

  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
              <ArrowLeftRight className="w-6 h-6 text-teal-600" />
              <span>All Transactions</span>
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Search, filter, manage, and export your complete financial history
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <ExportButton
              onExport={() => dashboardApi.downloadExcel(buildParams())}
              filename="transactions_export.xlsx"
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

        {/* Filter Bar */}
        <div className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search title, category, or notes..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by transaction type"
            className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
          >
            <option value="all">All Types</option>
            <option value="income">Income Only</option>
            <option value="expense">Expenses Only</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
          >
            <option value="all">All Categories</option>
            {ALL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="Start date"
              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="End date"
              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            />
          </div>
        </div>

        {/* Summary & Reset */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-4">
            <span>
              Showing <strong className="text-slate-900">{transactions.length}</strong>{" "}
              results
            </span>
            <span>
              Income:{" "}
              <strong className="text-teal-600">
                {formatCurrency(totalIncome)}
              </strong>
            </span>
            <span>
              Expenses:{" "}
              <strong className="text-orange-600">
                {formatCurrency(totalExpense)}
              </strong>
            </span>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-teal-600 hover:text-teal-700 font-medium"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-sm">
          {error}
        </div>
      )}

      {/* List */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-slate-100">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">
            Loading transactions...
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-12 text-center">
            <Filter className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-base font-semibold text-slate-700">
              No matching transactions
            </p>
            <p className="text-sm text-slate-500 mt-1 mb-4">
              {hasActiveFilters
                ? "Try adjusting your search or filter criteria."
                : "Add your first transaction to see it listed here."}
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-sm font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-xl"
              >
                Reset Filters
              </button>
            ) : (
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
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {transactions.map((tx) => (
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

      <TransactionModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSubmit={handleSave}
        initialData={editingTx}
      />

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Transaction"
        message={`Are you sure you want to delete "${
          deleteTarget?.title || deleteTarget?.description || "this transaction"
        }"?`}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
