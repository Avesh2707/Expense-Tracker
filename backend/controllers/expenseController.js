import expenseModel from "../models/expenseModel.js";
import { createTransactionHandlers } from "../utils/transactionHelpers.js";

const {
  add: addExpense,
  getAll: getAllExpense,
  update: updateExpense,
  remove: deleteExpense,
  downloadExcel: downloadExpenseExcel,
  getOverview: getExpenseOverview,
} = createTransactionHandlers(expenseModel, {
  typeLabel: "expense",
  sheetName: "Expenses",
  fileName: "expense_data.xlsx",
});

export {
  addExpense,
  getAllExpense,
  updateExpense,
  deleteExpense,
  downloadExpenseExcel,
  getExpenseOverview,
};
