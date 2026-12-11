import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Search, Hash, Calculator, X } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import { extractErrorMessage } from "../api/client";
import { COLORS, INCOME_COLORS } from "../assets/color";
import { formatCurrency } from "../utils/formatters";
import { useToast } from "../context/ToastContext";
import StatCard from "./StatCard";
import ExportButton from "./ExportButton";
import TransactionRow from "./TransactionRow";
import TransactionModal from "./TransactionModal";
import ConfirmModal from "./ConfirmModal";

export default function CategoryManagerPage({
  type,
  title,
  subtitle,
  api,
  categories,
  exportFilename,
  headerIcon: HeaderIcon,
}) {
  const isIncome = type === "income";
  const tone = isIncome ? "emerald" : "orange";
  const palette = isIncome ? INCOME_COLORS : COLORS;
  const buttonClass = isIncome
    ? "bg-teal-600 hover:bg-teal-700"
    : "bg-orange-500 hover:bg-orange-600";

  const { showToast } = useToast();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const buildParams = useCallback(() => {
    const params = {};
    if (categoryFilter !== "all") params.category = categoryFilter;
    if (searchTerm.trim()) params.search = searchTerm.trim();
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    return params;
  }, [categoryFilter, searchTerm, startDate, endDate]);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getAll(buildParams());
      setItems(res.data?.data || []);
    } catch (err) {
      setError(extractErrorMessage(err, `Failed to load ${type} records.`));
    } finally {
      setLoading(false);
    }
  }, [api, buildParams, type]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchItems();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchItems]);

  const totalAmount = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [items]
  );

  const averageAmount = items.length > 0 ? totalAmount / items.length : 0;

  const categoryChartData = useMemo(() => {
    const map = {};
    for (const item of items) {
      const cat = item.category || "Other";
      map[cat] = (map[cat] || 0) + Number(item.amount || 0);
    }
    return Object.entries(map)
      .map(([category, amount]) => ({
        category,
        amount: Math.round(amount * 100) / 100,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [items]);

  const handleSave = async (payload, requestId) => {
    const label = isIncome ? "Income" : "Expense";
    if (editingItem?._id) {
      await api.update(editingItem._id, payload);
      showToast(`${label} updated successfully.`);
    } else {
      await api.add(payload, requestId);
      showToast(`${label} added successfully.`);
    }
    setEditingItem(null);
    await fetchItems();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.remove(deleteTarget._id);
      showToast(`${isIncome ? "Income" : "Expense"} deleted successfully.`);
      setDeleteTarget(null);
      await fetchItems();
    } catch (err) {
      showToast(extractErrorMessage(err, `Failed to delete ${type}.`), "error");
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters =
    categoryFilter !== "all" ||
    Boolean(searchTerm.trim()) ||
    Boolean(startDate) ||
    Boolean(endDate);

  const resetFilters = () => {
    setCategoryFilter("all");
    setSearchTerm("");
    setStartDate("");
    setEndDate("");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
              {HeaderIcon && (
                <HeaderIcon
                  className={`w-6 h-6 ${
                    isIncome ? "text-teal-600" : "text-orange-500"
                  }`}
                />
              )}
              <span>{title}</span>
            </h1>
            <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <ExportButton
              onExport={() => api.downloadExcel(buildParams())}
              filename={exportFilename}
              label={`Export ${isIncome ? "Income" : "Expenses"}`}
            />
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setModalOpen(true);
              }}
              className={`inline-flex items-center gap-2 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-xs transition-colors ${buttonClass}`}
            >
              <Plus className="w-4 h-4" />
              <span>Add {isIncome ? "Income" : "Expense"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title={`Total ${isIncome ? "Income" : "Expenses"}`}
          value={loading ? "..." : formatCurrency(totalAmount)}
          subtitle={hasFilters ? "Filtered total" : "All recorded entries"}
          icon={HeaderIcon}
          tone={tone}
        />
        <StatCard
          title="Average Entry"
          value={loading ? "..." : formatCurrency(averageAmount)}
          subtitle="Per transaction average"
          icon={Calculator}
          tone="cyan"
        />
        <StatCard
          title="Transactions"
          value={loading ? "..." : String(items.length)}
          subtitle={hasFilters ? "Matching filters" : "Total entries"}
          icon={Hash}
          tone="teal"
        />
      </div>

      {/* Category Chart */}
      {!loading && categoryChartData.length > 0 && (
        <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-slate-100">
          <h2 className="text-lg font-bold text-slate-900 mb-4">
            {isIncome ? "Income by Source" : "Expenses by Category"}
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryChartData}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="category"
                  tick={{ fontSize: 12, fill: "#64748b" }}
                />
                <YAxis tick={{ fontSize: 12, fill: "#64748b" }} />
                <Tooltip
                  formatter={(val) => formatCurrency(val)}
                  contentStyle={{
                    borderRadius: "0.75rem",
                    border: "1px solid #e2e8f0",
                  }}
                />
                <Bar dataKey="amount" name="Amount" radius={[6, 6, 0, 0]}>
                  {categoryChartData.map((entry, idx) => (
                    <Cell
                      key={entry.category}
                      fill={palette[idx % palette.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-sm">
          {error}
        </div>
      )}

      {/* Filters & List */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-slate-100 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={`Search ${type}...`}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Start date"
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
          />

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="End date"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            />
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl shrink-0"
                title="Clear filters"
                aria-label="Clear filters"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">
            Loading {type} records...
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-base font-semibold text-slate-700">
              No {type} entries found
            </p>
            <p className="text-sm text-slate-500 mt-1 mb-4">
              {hasFilters
                ? "Try clearing or changing your filters."
                : `Add your first ${type} entry to get started.`}
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setModalOpen(true);
              }}
              className={`inline-flex items-center gap-2 text-white px-4 py-2 rounded-xl text-sm font-semibold ${buttonClass}`}
            >
              <Plus className="w-4 h-4" />
              <span>Add {isIncome ? "Income" : "Expense"}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => (
              <TransactionRow
                key={item._id}
                transaction={{ ...item, type }}
                onEdit={(row) => {
                  setEditingItem(row);
                  setModalOpen(true);
                }}
                onDelete={(row) => setDeleteTarget(row)}
              />
            ))}
          </div>
        )}
      </div>

      <TransactionModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onSubmit={handleSave}
        initialData={editingItem}
        defaultType={type}
        lockType
      />

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={`Delete ${isIncome ? "Income" : "Expense"}`}
        message={`Are you sure you want to delete "${
          deleteTarget?.title || deleteTarget?.description || "this record"
        }"?`}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
