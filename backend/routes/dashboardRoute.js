import express from "express";
import {
  downloadTransactionsExcel,
  getAllTransactions,
  getDashboardOverview,
} from "../controllers/dashboardController.js";
import authMiddleware from "../middleware/auth.js";

const dashboardRouter = express.Router();

dashboardRouter.get("/", authMiddleware, getDashboardOverview);
dashboardRouter.get("/transactions", authMiddleware, getAllTransactions);
dashboardRouter.get(
  "/downloadexcel",
  authMiddleware,
  downloadTransactionsExcel
);

export default dashboardRouter;
