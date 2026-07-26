import express from "express"
import authmiddleware from "../middleware/auth.js";
import { addExpense, deleteExpense, downloadExpenseExcel, getAllExpense,getExpenseOverview,updateExpense } from "../controllers/expenseController.js";


const expenseRouter = express.Router();

expenseRouter.post("/add", authmiddleware, addExpense);
expenseRouter.get("/get", authmiddleware, getAllExpense);

expenseRouter.put("/update/:id",authmiddleware, updateExpense);
expenseRouter.get("/downloadexcel", authmiddleware, downloadExpenseExcel);

expenseRouter.delete("/delete/:id", authmiddleware, deleteExpense);
expenseRouter.get("/overview", authmiddleware, getExpenseOverview);

export default expenseRouter;

