import incomeModel from "../models/incomeModel.js";
import { createTransactionHandlers } from "../utils/transactionHelpers.js";

const {
  add: addIncome,
  getAll: getAllIncome,
  update: updateIncome,
  remove: deleteIncome,
  downloadExcel: downloadIncomeExcel,
  getOverview: getIncomeOverview,
} = createTransactionHandlers(incomeModel, {
  typeLabel: "income",
  sheetName: "Income",
  fileName: "income_data.xlsx",
});

export {
  addIncome,
  getAllIncome,
  updateIncome,
  deleteIncome,
  downloadIncomeExcel,
  getIncomeOverview,
};
