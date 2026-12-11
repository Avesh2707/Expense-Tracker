import React from "react";
import { TrendingUp } from "lucide-react";
import { incomeApi } from "../api/client";
import { INCOME_CATEGORIES } from "../utils/formatters";
import CategoryManagerPage from "../components/CategoryManagerPage";

export default function IncomePage() {
  return (
    <CategoryManagerPage
      type="income"
      title="Income Management"
      subtitle="Track salary, freelance earnings, investments, and other income sources"
      api={incomeApi}
      categories={INCOME_CATEGORIES}
      exportFilename="income_data.xlsx"
      headerIcon={TrendingUp}
    />
  );
}
