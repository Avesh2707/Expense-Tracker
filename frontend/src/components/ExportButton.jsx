import React, { useState } from "react";
import { Download } from "lucide-react";
import { triggerBlobDownload } from "../utils/formatters";
import { extractErrorMessage } from "../api/client";
import { useToast } from "../context/ToastContext";

export default function ExportButton({
  onExport,
  filename = "transactions.xlsx",
  label = "Export Excel",
  className = "",
}) {
  const [downloading, setDownloading] = useState(false);
  const { showToast } = useToast();

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const response = await onExport();
      triggerBlobDownload(response, filename);
      showToast("Excel file exported successfully.");
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to export Excel file."), "error");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={downloading}
      className={`inline-flex items-center justify-center gap-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors disabled:opacity-60 ${className}`}
    >
      <Download className="w-4 h-4" />
      <span>{downloading ? "Exporting..." : label}</span>
    </button>
  );
}
