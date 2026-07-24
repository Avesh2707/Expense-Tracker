import express from "express"
import authmiddleware from "../middleware/auth.js";
import { addIncome, deleteIncome, downloadIncomeExcel, getAllIncome,getIncomeOverview,updateIncome } from "../controllers/incomeController.js";


const incomeRouter = express.Router();

incomeRouter.post("/add", authmiddleware, addIncome);
incomeRouter.get("/get", authmiddleware, getAllIncome);

incomeRouter.put("/update/:id",authmiddleware, updateIncome);
incomeRouter.get("/downloadexcel", authmiddleware, downloadIncomeExcel);

incomeRouter.delete("/delete/:id", authmiddleware, deleteIncome);
incomeRouter.get("/overview", authmiddleware, getIncomeOverview);

export default incomeRouter;

