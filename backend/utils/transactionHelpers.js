import mongoose from "mongoose";
import XLSX from "xlsx";
import getDateRange from "./dateFilter.js";

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseDateValue(rawDate) {
  if (!rawDate) return null;
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

export function normalizeTransactionFields(body, { partial = false } = {}) {
  const errors = [];
  const result = {};

  const hasTitle = body.title !== undefined;
  const hasDescription = body.description !== undefined;

  if (!partial || hasTitle || hasDescription) {
    const rawTitle = typeof body.title === "string" ? body.title.trim() : "";
    const rawDesc =
      typeof body.description === "string" ? body.description.trim() : "";

    const resolvedDesc = rawDesc || rawTitle;
    const resolvedTitle = rawTitle || rawDesc;

    if (!partial && !resolvedDesc) {
      errors.push("Title or description is required.");
    } else if (resolvedDesc) {
      result.description = resolvedDesc;
      result.title = resolvedTitle;
    } else if (partial && (hasTitle || hasDescription)) {
      errors.push("Title or description cannot be empty.");
    }
  }

  if (!partial || body.amount !== undefined) {
    const numericAmount = Number(body.amount);
    if (
      body.amount === undefined ||
      body.amount === null ||
      body.amount === "" ||
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0
    ) {
      errors.push("Amount must be a positive number.");
    } else {
      result.amount = Math.round(numericAmount * 100) / 100;
    }
  }

  if (!partial || body.category !== undefined) {
    const category =
      typeof body.category === "string" ? body.category.trim() : "";
    if (!category) {
      errors.push("Category is required.");
    } else {
      result.category = category;
    }
  }

  if (!partial || body.date !== undefined) {
    const parsedDate = parseDateValue(body.date);
    if (!parsedDate) {
      errors.push("A valid date is required.");
    } else {
      result.date = parsedDate;
    }
  }

  if (body.notes !== undefined) {
    result.notes = typeof body.notes === "string" ? body.notes.trim() : "";
  }

  return { errors, data: result };
}

export function buildFilterQuery(userId, query = {}) {
  const filter = { userId };

  if (query.category && query.category !== "all") {
    filter.category = new RegExp(`^${escapeRegex(query.category.trim())}$`, "i");
  }

  if (query.search && typeof query.search === "string" && query.search.trim()) {
    const pattern = new RegExp(escapeRegex(query.search.trim()), "i");
    filter.$or = [
      { title: pattern },
      { description: pattern },
      { category: pattern },
      { notes: pattern },
    ];
  }

  if (query.startDate || query.endDate) {
    filter.date = {};
    if (query.startDate) {
      const start = parseDateValue(query.startDate);
      if (start) {
        start.setUTCHours(0, 0, 0, 0);
        filter.date.$gte = start;
      }
    }
    if (query.endDate) {
      const end = parseDateValue(query.endDate);
      if (end) {
        end.setUTCHours(23, 59, 59, 999);
        filter.date.$lte = end;
      }
    }
    if (Object.keys(filter.date).length === 0) {
      delete filter.date;
    }
  } else if (query.range && query.range !== "all") {
    const { start, end } = getDateRange(query.range);
    filter.date = { $gte: start, $lte: end };
  }

  return filter;
}

export function formatTransactionForExcel(item, fallbackType) {
  const dateObj = new Date(item.date);
  const formattedDate = Number.isNaN(dateObj.getTime())
    ? ""
    : dateObj.toISOString().split("T")[0];

  return {
    Title: item.title || item.description || "",
    Type: (item.type || fallbackType).toUpperCase(),
    Category: item.category || "Other",
    Amount: Number(item.amount || 0),
    Date: formattedDate,
    Description: item.description || "",
    Notes: item.notes || "",
  };
}

export function buildExcelWorkbookBuffer(sheets) {
  const workbook = XLSX.utils.book_new();

  for (const { name, rows } of sheets) {
    const safeRows =
      rows.length > 0
        ? rows
        : [
            {
              Title: "No transactions found",
              Type: "",
              Category: "",
              Amount: 0,
              Date: "",
              Description: "",
              Notes: "",
            },
          ];

    const worksheet = XLSX.utils.json_to_sheet(safeRows);
    const keys = Object.keys(safeRows[0] || {});
    worksheet["!cols"] = keys.map((key) => {
      const maxLen = Math.max(
        key.length,
        ...safeRows.map((r) => String(r[key] ?? "").length)
      );
      return { wch: Math.min(Math.max(maxLen + 4, 12), 40) };
    });

    XLSX.utils.book_append_sheet(workbook, worksheet, name.slice(0, 31));
  }

  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
}

export function createTransactionHandlers(Model, { typeLabel, sheetName, fileName }) {
  const capitalized = typeLabel.charAt(0).toUpperCase() + typeLabel.slice(1);

  const add = async (req, res, next) => {
    try {
      const userId = req.user._id;
      const { errors, data } = normalizeTransactionFields(req.body);

      if (errors.length > 0) {
        return res.status(400).json({
          success: false,
          message: errors[0],
        });
      }

      const requestIdHeader = req.headers["x-idempotency-key"];
      const rawRequestId =
        typeof req.body.requestId === "string" && req.body.requestId.trim()
          ? req.body.requestId.trim()
          : typeof requestIdHeader === "string" && requestIdHeader.trim()
            ? requestIdHeader.trim()
            : null;

      if (rawRequestId) {
        const existingByKey = await Model.findOne({
          userId,
          requestId: rawRequestId,
        });
        if (existingByKey) {
          return res.status(200).json({
            success: true,
            duplicate: true,
            message: `${capitalized} already recorded.`,
            data: existingByKey,
          });
        }
      }

      const recentCutoff = new Date(Date.now() - 3000);
      const recentDuplicate = await Model.findOne({
        userId,
        description: data.description,
        amount: data.amount,
        category: data.category,
        date: data.date,
        createdAt: { $gte: recentCutoff },
      });

      if (recentDuplicate) {
        return res.status(409).json({
          success: false,
          message: `Duplicate ${typeLabel} submission detected. Please wait a moment.`,
        });
      }

      const created = await Model.create({
        userId,
        ...data,
        type: typeLabel,
        ...(rawRequestId ? { requestId: rawRequestId } : {}),
      });

      return res.status(201).json({
        success: true,
        message: `${capitalized} added successfully`,
        data: created,
      });
    } catch (error) {
      return next(error);
    }
  };

  const getAll = async (req, res, next) => {
    try {
      const filter = buildFilterQuery(req.user._id, req.query);
      const items = await Model.find(filter).sort({ date: -1, createdAt: -1 });
      return res.status(200).json({
        success: true,
        count: items.length,
        data: items,
      });
    } catch (error) {
      return next(error);
    }
  };

  const update = async (req, res, next) => {
    try {
      const userId = req.user._id;
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({
          success: false,
          message: `Invalid ${typeLabel} ID.`,
        });
      }

      const { errors, data } = normalizeTransactionFields(req.body, {
        partial: true,
      });

      if (errors.length > 0) {
        return res.status(400).json({
          success: false,
          message: errors[0],
        });
      }

      if (Object.keys(data).length === 0) {
        return res.status(400).json({
          success: false,
          message: "No valid fields provided for update.",
        });
      }

      const updated = await Model.findOneAndUpdate(
        { _id: id, userId },
        { $set: data },
        { new: true, runValidators: true }
      );

      if (!updated) {
        return res.status(404).json({
          success: false,
          message: `${capitalized} not found`,
        });
      }

      return res.status(200).json({
        success: true,
        message: `${capitalized} updated successfully`,
        data: updated,
      });
    } catch (error) {
      return next(error);
    }
  };

  const remove = async (req, res, next) => {
    try {
      const userId = req.user._id;
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({
          success: false,
          message: `Invalid ${typeLabel} ID.`,
        });
      }

      const deleted = await Model.findOneAndDelete({ _id: id, userId });
      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: `${capitalized} not found`,
        });
      }

      return res.status(200).json({
        success: true,
        message: `${capitalized} deleted successfully`,
      });
    } catch (error) {
      return next(error);
    }
  };

  const downloadExcel = async (req, res, next) => {
    try {
      const filter = buildFilterQuery(req.user._id, req.query);
      const items = await Model.find(filter)
        .sort({ date: -1, createdAt: -1 })
        .lean();

      const rows = items.map((item) =>
        formatTransactionForExcel(item, typeLabel)
      );

      const buffer = buildExcelWorkbookBuffer([{ name: sheetName, rows }]);

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${fileName}"`
      );
      return res.status(200).send(buffer);
    } catch (error) {
      return next(error);
    }
  };

  const getOverview = async (req, res, next) => {
    try {
      const userId = req.user._id;
      const { range = "monthly" } = req.query;
      const { start, end } = getDateRange(range);

      const query =
        range === "all"
          ? { userId }
          : { userId, date: { $gte: start, $lte: end } };

      const items = await Model.find(query)
        .sort({ date: -1, createdAt: -1 })
        .lean();

      const total = items.reduce((acc, cur) => acc + Number(cur.amount || 0), 0);
      const average = items.length > 0 ? total / items.length : 0;
      const numberOfTransactions = items.length;
      const recentTransactions = items.slice(0, 9);

      const totalKey =
        typeLabel === "income" ? "totalIncome" : "totalExpense";
      const averageKey =
        typeLabel === "income" ? "averageIncome" : "averageExpense";

      return res.status(200).json({
        success: true,
        data: {
          [totalKey]: total,
          [averageKey]: average,
          numberOfTransactions,
          recentTransactions,
          range,
        },
      });
    } catch (error) {
      return next(error);
    }
  };

  return { add, getAll, update, remove, downloadExcel, getOverview };
}
