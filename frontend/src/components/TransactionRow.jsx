import React from "react";
import { Pencil, Trash2, ArrowUpRight, ArrowDownRight } from "lucide-react";
import {
  EXPENSE_CATEGORY_ICONS,
  INCOME_CATEGORY_ICONS,
} from "../assets/color";
import { formatCurrency, formatDate } from "../utils/formatters";

export default function TransactionRow({
  transaction,
  onEdit,
  onDelete,
  showActions = true,
}) {
  const isIncome = transaction.type === "income";
  const iconMap = isIncome ? INCOME_CATEGORY_ICONS : EXPENSE_CATEGORY_ICONS;
  const fallbackIcon = isIncome ? (
    <ArrowUpRight className="w-5 h-5 text-teal-600" />
  ) : (
    <ArrowDownRight className="w-5 h-5 text-orange-600" />
  );
  const icon = iconMap[transaction.category] || fallbackIcon;

  const badgeClasses = isIncome
    ? "bg-teal-50 text-teal-700 border-teal-200"
    : "bg-orange-50 text-orange-700 border-orange-200";

  const iconBg = isIncome ? "bg-teal-50" : "bg-orange-50";

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl border border-slate-100 bg-white hover:bg-slate-50/70 transition-colors">
      <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}
        >
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-slate-900 truncate">
              {transaction.title || transaction.description}
            </p>
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${badgeClasses}`}
            >
              {transaction.category}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
            <span>{formatDate(transaction.date)}</span>
            {transaction.notes && (
              <>
                <span>•</span>
                <span className="truncate max-w-xs">{transaction.notes}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-13 sm:pl-0">
        <span
          className={`text-base font-bold ${
            isIncome ? "text-teal-600" : "text-orange-600"
          }`}
        >
          {isIncome ? "+" : "-"}
          {formatCurrency(transaction.amount)}
        </span>

        {showActions && (
          <div className="flex items-center gap-1">
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(transaction)}
                className="p-2 text-slate-500 hover:text-teal-600 hover:bg-teal-50 rounded-lg transition-colors"
                title="Edit transaction"
                aria-label="Edit transaction"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(transaction)}
                className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                title="Delete transaction"
                aria-label="Delete transaction"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
