import React from "react";

const TONE_MAP = {
  teal: {
    iconBg: "bg-teal-100 text-teal-600",
    border: "border-l-4 border-l-teal-500",
    badge: "bg-teal-50 text-teal-700",
  },
  emerald: {
    iconBg: "bg-emerald-100 text-emerald-600",
    border: "border-l-4 border-l-emerald-500",
    badge: "bg-emerald-50 text-emerald-700",
  },
  orange: {
    iconBg: "bg-orange-100 text-orange-600",
    border: "border-l-4 border-l-orange-500",
    badge: "bg-orange-50 text-orange-700",
  },
  cyan: {
    iconBg: "bg-cyan-100 text-cyan-600",
    border: "border-l-4 border-l-cyan-500",
    badge: "bg-cyan-50 text-cyan-700",
  },
};

export default function StatCard({
  title,
  value,
  subtitle,
  badge,
  icon: Icon,
  tone = "teal",
}) {
  const palette = TONE_MAP[tone] || TONE_MAP.teal;

  return (
    <div
      className={`bg-white rounded-2xl p-5 shadow-xs border border-slate-100 ${palette.border}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 truncate">
            {value}
          </p>
        </div>
        {Icon && (
          <div className={`p-2.5 rounded-xl shrink-0 ${palette.iconBg}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>

      {(subtitle || badge) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="truncate">{subtitle}</span>
          {badge && (
            <span
              className={`px-2 py-0.5 rounded-full font-medium shrink-0 ${palette.badge}`}
            >
              {badge}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
