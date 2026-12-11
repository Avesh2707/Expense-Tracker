import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  toDateInputValue,
} from "../utils/formatters";

function createRequestId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function TransactionModal({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  defaultType = "expense",
  lockType = false,
}) {
  const isEdit = Boolean(initialData?._id);
  const [type, setType] = useState(defaultType);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState(toDateInputValue());
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const requestIdRef = useRef(createRequestId());

  useEffect(() => {
    if (!isOpen) return;
    requestIdRef.current = createRequestId();
    const resolvedType = initialData?.type || defaultType;
    const defaultCats =
      resolvedType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

    setType(resolvedType);
    setTitle(initialData?.title || initialData?.description || "");
    setAmount(
      initialData?.amount !== undefined && initialData?.amount !== null
        ? String(initialData.amount)
        : ""
    );
    setCategory(initialData?.category || defaultCats[0]);
    setDate(toDateInputValue(initialData?.date));
    setNotes(initialData?.notes || "");
    setErrors({});
    setSubmitting(false);
  }, [isOpen, initialData, defaultType]);

  if (!isOpen) return null;

  const categories =
    type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTypeChange = (nextType) => {
    if (isEdit || lockType) return;
    setType(nextType);
    const nextCats =
      nextType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!nextCats.includes(category)) {
      setCategory(nextCats[0]);
    }
  };

  const validate = () => {
    const nextErrors = {};
    if (!title.trim()) {
      nextErrors.title = "Title is required.";
    }
    const parsedAmount = Number(amount);
    if (!amount || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = "Enter a valid amount greater than 0.";
    }
    if (!category.trim()) {
      nextErrors.category = "Category is required.";
    }
    if (!date) {
      nextErrors.date = "Date is required.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !validate()) return;

    setSubmitting(true);
    try {
      await onSubmit(
        {
          type,
          title: title.trim(),
          description: title.trim(),
          amount: Math.round(Number(amount) * 100) / 100,
          category: category.trim(),
          date,
          notes: notes.trim(),
        },
        requestIdRef.current
      );
      onClose();
    } catch (err) {
      setErrors({
        submit:
          err?.response?.data?.message ||
          err?.message ||
          "Failed to save transaction.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const isIncome = type === "income";
  const accentBtn = isIncome
    ? "bg-teal-600 hover:bg-teal-700"
    : "bg-orange-500 hover:bg-orange-600";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold text-slate-900">
            {isEdit
              ? `Edit ${isIncome ? "Income" : "Expense"}`
              : `Add ${isIncome ? "Income" : "Expense"}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errors.submit && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {errors.submit}
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="space-y-4">
          {!isEdit && !lockType && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Transaction Type
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleTypeChange("expense")}
                  className={`py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    type === "expense"
                      ? "bg-orange-500 text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  Expense
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange("income")}
                  className={`py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    type === "income"
                      ? "bg-teal-600 text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  Income
                </button>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="tx-title"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Title / Description
            </label>
            <input
              id="tx-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isIncome ? "e.g., Monthly Salary" : "e.g., Grocery Shopping"
              }
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            />
            {errors.title && (
              <p className="text-xs text-red-600 mt-1">{errors.title}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="tx-amount"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Amount ($)
              </label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
              />
              {errors.amount && (
                <p className="text-xs text-red-600 mt-1">{errors.amount}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
              />
              {errors.date && (
                <p className="text-xs text-red-600 mt-1">{errors.date}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-category"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Category
            </label>
            <select
              id="tx-category"
              value={categories.includes(category) ? category : "Other"}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            {errors.category && (
              <p className="text-xs text-red-600 mt-1">{errors.category}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="tx-notes"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Notes <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add additional details..."
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white resize-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-5 py-2.5 text-sm font-semibold text-white rounded-xl shadow-xs transition-colors disabled:opacity-60 ${accentBtn}`}
            >
              {submitting
                ? "Saving..."
                : isEdit
                  ? "Save Changes"
                  : `Add ${isIncome ? "Income" : "Expense"}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
