import React from "react";
import { TrendingDown } from "lucide-react";
import { expenseApi } from "../api/client";
import { EXPENSE_CATEGORIES } from "../utils/formatters";
import CategoryManagerPage from "../components/CategoryManagerPage";

export default function ExpensesPage() {
  return (
    <CategoryManagerPage
      type="expense"
      title="Expense Management"
      subtitle="Monitor, categorize, edit, and export your spending records"
      api={expenseApi}
      categories={EXPENSE_CATEGORIES}
      exportFilename="expense_data.xlsx"
      headerIcon={TrendingDown}
    />
  );
}
