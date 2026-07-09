"use client";
import { useState, useEffect } from "react";
import { TrendingUp, CheckCircle, AlertCircle, Package, Flag, BarChart2 } from "lucide-react";

type ReportData = {
  clientsByMonth: { month: string; count: number }[];
  tasksByStatus: { status: string; count: number }[];
  tasksByPriority: { priority: string; count: number }[];
  overdueTasks: number;
  totalTasks: number;
  completionRate: number;
  inventoryByCategory: { name: string; count: number; value: number; color: string }[];
  inventoryLowStock: number;
  inventoryTotal: number;
};

const STATUS_COLORS: Record<string, string> = {
  TODO: "#94a3b8",
  IN_PROGRESS: "#3b82f6",
  DONE: "#22c55e",
};
const STATUS_LABELS: Record<string, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  DONE: "Done",
};
const PRIORITY_COLORS: Record<string, string> = {
  LOW: "#94a3b8",
  MEDIUM: "#3b82f6",
  HIGH: "#f59e0b",
  URGENT: "#ef4444",
};
const PRIORITY_LABELS: Record<string, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

function BarChart({ data, maxVal, color }: { data: { label: string; value: number }[]; maxVal: number; color?: string }) {
  return (
    <div className="flex gap-2">
      {data.map(({ label, value }) => {
        const pct = maxVal > 0 ? (value / maxVal) * 100 : 0;
        return (
          <div key={label} className="flex-1 min-w-0">
            <div className="h-28 flex flex-col justify-end items-center gap-1">
              <span className="text-xs font-medium text-gray-600">{value > 0 ? value : ""}</span>
              <div className="w-full rounded-t-md transition-all" style={{ height: `${Math.max(pct, 2)}%`, background: color ?? "#3b82f6" }} />
            </div>
            <span className="block text-xs text-gray-400 truncate text-center mt-1">{label}</span>
          </div>
        );
      })}
    </div>
  );
}

function DonutChart({ segments }: { segments: { label: string; value: number; color: string }[] }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  if (total === 0) return <div className="text-sm text-gray-400 text-center py-8">No data</div>;
  let offset = 0;
  const r = 40;
  const circ = 2 * Math.PI * r;
  return (
    <div className="flex items-center gap-6">
      <svg viewBox="0 0 100 100" className="w-24 h-24 -rotate-90 shrink-0">
        {segments.map(({ label, value, color }) => {
          const pct = value / total;
          const dash = pct * circ;
          const gap = circ - dash;
          const el = (
            <circle
              key={label}
              cx="50" cy="50" r={r}
              fill="none"
              stroke={color}
              strokeWidth="18"
              strokeDasharray={`${dash} ${gap}`}
              strokeDashoffset={-offset * circ}
            />
          );
          offset += pct;
          return el;
        })}
      </svg>
      <div className="space-y-1.5 min-w-0">
        {segments.map(({ label, value, color }) => (
          <div key={label} className="flex items-center gap-2 text-sm">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color }} />
            <span className="text-gray-600 truncate">{label}</span>
            <span className="ml-auto font-medium text-gray-900">{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ReportsPage() {
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/reports").then((r) => r.json()).then((d) => { setData(d); setLoading(false); });
  }, []);

  if (loading) {
    return (
      <div className="p-8">
        <h1 className="text-xl font-semibold text-gray-900 mb-6">Reports</h1>
        <div className="grid grid-cols-3 gap-4 mb-6">
          {[...Array(3)].map((_, i) => <div key={i} className="bg-white rounded-xl border border-gray-200 h-24 animate-pulse" />)}
        </div>
        <div className="grid grid-cols-2 gap-6">
          {[...Array(4)].map((_, i) => <div key={i} className="bg-white rounded-xl border border-gray-200 h-56 animate-pulse" />)}
        </div>
      </div>
    );
  }
  if (!data) return null;

  const maxClients = Math.max(...data.clientsByMonth.map((m) => m.count), 1);
  const taskStatusSegs = data.tasksByStatus.map(({ status, count }) => ({
    label: STATUS_LABELS[status] ?? status,
    value: count,
    color: STATUS_COLORS[status] ?? "#94a3b8",
  }));
  const taskPrioritySegs = data.tasksByPriority.map(({ priority, count }) => ({
    label: PRIORITY_LABELS[priority] ?? priority,
    value: count,
    color: PRIORITY_COLORS[priority] ?? "#94a3b8",
  }));
  const totalInvValue = data.inventoryByCategory.reduce((s, c) => s + c.value, 0);
  const maxCatCount = Math.max(...data.inventoryByCategory.map((c) => c.count), 1);

  return (
    <div className="p-8 max-w-5xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Reports</h1>

      {/* KPI strip */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { icon: CheckCircle, label: "Completion rate", value: `${data.completionRate}%`, color: "border-l-green-500 bg-green-50 text-green-600" },
          { icon: AlertCircle, label: "Overdue tasks", value: data.overdueTasks, color: data.overdueTasks > 0 ? "border-l-red-500 bg-red-50 text-red-600" : "border-l-gray-300 bg-gray-50 text-gray-500" },
          { icon: Package, label: "Low stock items", value: data.inventoryLowStock, color: data.inventoryLowStock > 0 ? "border-l-amber-500 bg-amber-50 text-amber-600" : "border-l-gray-300 bg-gray-50 text-gray-500" },
          { icon: BarChart2, label: "Inventory value", value: `$${totalInvValue.toLocaleString("en", { maximumFractionDigits: 0 })}`, color: "border-l-indigo-500 bg-indigo-50 text-indigo-600" },
        ].map(({ icon: Icon, label, value, color }) => (
          <div key={label} className={`bg-white rounded-xl border border-gray-200 border-l-4 p-4 flex items-center gap-3 ${color.split(" ")[0]}`}>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${color.split(" ").slice(1).join(" ")}`}>
              <Icon size={15} />
            </div>
            <div>
              <p className="text-xs text-gray-500">{label}</p>
              <p className="text-xl font-semibold text-gray-900">{value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Client growth */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-2 mb-5">
            <TrendingUp size={15} className="text-gray-400" />
            <h2 className="text-sm font-semibold text-gray-700">New clients (last 6 months)</h2>
          </div>
          <BarChart
            data={data.clientsByMonth.map((m) => ({ label: m.month, value: m.count }))}
            maxVal={maxClients}
            color="#3b82f6"
          />
        </div>

        {/* Task status breakdown */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-2 mb-5">
            <CheckCircle size={15} className="text-gray-400" />
            <h2 className="text-sm font-semibold text-gray-700">Tasks by status</h2>
          </div>
          <DonutChart segments={taskStatusSegs} />
        </div>

        {/* Task priority breakdown */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-2 mb-5">
            <Flag size={15} className="text-gray-400" />
            <h2 className="text-sm font-semibold text-gray-700">Tasks by priority</h2>
          </div>
          <DonutChart segments={taskPrioritySegs} />
        </div>

        {/* Inventory by category */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-2 mb-5">
            <Package size={15} className="text-gray-400" />
            <h2 className="text-sm font-semibold text-gray-700">Inventory by category</h2>
          </div>
          {data.inventoryByCategory.length === 0 ? (
            <p className="text-sm text-gray-400">No inventory items yet</p>
          ) : (
            <div className="space-y-3">
              {data.inventoryByCategory.map((cat) => (
                <div key={cat.name}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: cat.color }} />
                      <span className="text-sm text-gray-700">{cat.name}</span>
                    </div>
                    <span className="text-xs text-gray-400">{cat.count} items · ${cat.value.toLocaleString("en", { maximumFractionDigits: 0 })}</span>
                  </div>
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${(cat.count / maxCatCount) * 100}%`, background: cat.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
