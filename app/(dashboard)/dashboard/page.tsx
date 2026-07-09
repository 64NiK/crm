import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Users, CheckSquare, CheckCheck, Clock, Package, AlertTriangle, Calendar } from "lucide-react";
import Link from "next/link";
import AreaChart from "@/components/AreaChart";

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Working late";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

const ACTION_COLORS: Record<string, string> = {
  CREATE: "bg-green-100 text-green-700",
  UPDATE: "bg-blue-100 text-blue-700",
  DELETE: "bg-red-100 text-red-700",
};

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const companyId = session!.user.companyId;

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
  thirtyDaysAgo.setHours(0, 0, 0, 0);

  const [totalClients, totalTasks, recentActivity, tasksByStatus, recentClients, inventoryItems, overdueTasks, activityWindow] = await Promise.all([
    prisma.client.count({ where: { companyId } }),
    prisma.task.count({ where: { companyId } }),
    prisma.activityLog.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { user: { select: { name: true } } },
    }),
    prisma.task.groupBy({ by: ["status"], where: { companyId }, _count: true }),
    prisma.client.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { _count: { select: { tasks: true } } },
    }),
    prisma.inventoryItem.findMany({
      where: { companyId },
      include: { category: true },
    }),
    prisma.task.findMany({
      where: { companyId, dueDate: { lt: new Date() }, status: { not: "DONE" } },
      orderBy: { dueDate: "asc" },
      take: 5,
      include: { client: { select: { name: true } } },
    }),
    prisma.activityLog.findMany({
      where: { companyId, createdAt: { gte: thirtyDaysAgo } },
      select: { createdAt: true },
    }),
  ]);

  // Bucket activity into 30 daily counts for the area chart
  const dayCounts = new Map<string, number>();
  for (let i = 0; i < 30; i++) {
    const d = new Date(thirtyDaysAgo);
    d.setDate(d.getDate() + i);
    dayCounts.set(d.toDateString(), 0);
  }
  for (const log of activityWindow) {
    const key = new Date(log.createdAt).toDateString();
    if (dayCounts.has(key)) dayCounts.set(key, dayCounts.get(key)! + 1);
  }
  const chartData = Array.from(dayCounts.entries()).map(([key, value]) => ({
    label: new Date(key).toLocaleDateString("en", { month: "short", day: "numeric" }),
    value,
  }));

  const statusMap = Object.fromEntries(tasksByStatus.map((s) => [s.status, s._count]));
  const inProgress = statusMap["IN_PROGRESS"] ?? 0;
  const done = statusMap["DONE"] ?? 0;
  const completionPct = totalTasks > 0 ? Math.round((done / totalTasks) * 100) : 0;

  const lowStockItems = inventoryItems.filter((i) => i.quantity <= i.minQuantity);
  const inventoryValue = inventoryItems.reduce((sum, i) => sum + (i.price ?? 0) * i.quantity, 0);

  const stats = [
    { label: "Total Clients", value: totalClients, icon: Users, border: "border-l-blue-500", iconBg: "bg-blue-50 text-blue-600" },
    { label: "Total Tasks", value: totalTasks, icon: CheckSquare, border: "border-l-violet-500", iconBg: "bg-violet-50 text-violet-600" },
    { label: "Completed", value: done, icon: CheckCheck, border: "border-l-green-500", iconBg: "bg-green-50 text-green-600" },
    { label: "In Progress", value: inProgress, icon: Clock, border: "border-l-amber-500", iconBg: "bg-amber-50 text-amber-600" },
    { label: "Inventory Items", value: inventoryItems.length, icon: Package, border: "border-l-indigo-500", iconBg: "bg-indigo-50 text-indigo-600" },
    {
      label: "Inventory Value",
      value: `$${inventoryValue.toLocaleString("en", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
      icon: Package,
      border: "border-l-emerald-500",
      iconBg: "bg-emerald-50 text-emerald-600",
    },
  ];

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-gray-900">
          {greeting()}, {session!.user.name?.split(" ")[0]}
        </h1>
        <p className="text-sm text-gray-400 mt-0.5">
          {new Date().toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" })} · here&apos;s what&apos;s happening at {session!.user.companyName}
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
        {stats.map(({ label, value, icon: Icon, border, iconBg }) => (
          <div key={label} className={`bg-white rounded-xl border border-gray-200 border-l-4 ${border} p-4 flex flex-col gap-3`}>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${iconBg}`}>
              <Icon size={15} />
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-0.5">{label}</p>
              <p className="text-xl font-semibold text-gray-900">{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Workspace activity chart */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold text-gray-700">Workspace activity</h2>
          <span className="text-xs text-gray-400">last 30 days · {activityWindow.length} actions</span>
        </div>
        <AreaChart data={chartData} id="dash-activity" />
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Left column */}
        <div className="space-y-6">
          {/* Recent clients */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-700">Recent clients</h2>
              <Link href="/clients" className="text-xs text-blue-600 hover:underline">View all</Link>
            </div>
            {recentClients.length === 0 && <p className="text-sm text-gray-400">No clients yet</p>}
            <div className="divide-y divide-gray-100">
              {recentClients.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-2.5">
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                      <span className="text-xs font-medium text-gray-600">{c.name[0].toUpperCase()}</span>
                    </div>
                    <div>
                      <Link href={`/clients/${c.id}`} className="text-sm font-medium text-gray-800 hover:text-blue-600">{c.name}</Link>
                      {c.email && <p className="text-xs text-gray-400">{c.email}</p>}
                    </div>
                  </div>
                  <span className="text-xs text-gray-400">{c._count.tasks} task{c._count.tasks !== 1 ? "s" : ""}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Task progress */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Task progress</h2>
            <div className="mb-3">
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>Completion</span>
                <span>{completionPct}%</span>
              </div>
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${completionPct}%` }} />
              </div>
            </div>
            <div className="space-y-2 mt-4">
              {[
                { label: "To do", key: "TODO", color: "bg-gray-300" },
                { label: "In progress", key: "IN_PROGRESS", color: "bg-blue-400" },
                { label: "Done", key: "DONE", color: "bg-green-400" },
              ].map(({ label, key, color }) => (
                <div key={key} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${color}`} />
                    <span className="text-gray-600">{label}</span>
                  </div>
                  <span className="font-medium text-gray-900">{statusMap[key] ?? 0}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Low stock alerts */}
          <div className={`bg-white rounded-xl border p-5 ${lowStockItems.length > 0 ? "border-amber-200" : "border-gray-200"}`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                {lowStockItems.length > 0 && <AlertTriangle size={14} className="text-amber-500" />}
                Inventory alerts
              </h2>
              <Link href="/inventory" className="text-xs text-blue-600 hover:underline">View all</Link>
            </div>
            {lowStockItems.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-green-600 bg-green-50 px-3 py-2 rounded-lg">
                <span className="w-2 h-2 rounded-full bg-green-500" />
                All stock levels OK
              </div>
            ) : (
              <div className="space-y-2">
                {lowStockItems.slice(0, 5).map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-1.5">
                    <div className="flex items-center gap-2">
                      {item.category && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: item.category.color }} />}
                      <Link href={`/inventory/${item.id}`} className="text-sm text-gray-700 hover:text-blue-600">{item.name}</Link>
                    </div>
                    <span className="text-xs bg-amber-50 text-amber-600 px-2 py-0.5 rounded-full font-medium">
                      {item.quantity} / {item.minQuantity} {item.unit}
                    </span>
                  </div>
                ))}
                {lowStockItems.length > 5 && (
                  <p className="text-xs text-gray-400 pt-1">+{lowStockItems.length - 5} more items low</p>
                )}
              </div>
            )}
          </div>

          {/* Overdue tasks */}
          {overdueTasks.length > 0 && (
            <div className="bg-white rounded-xl border border-red-200 p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <Calendar size={14} className="text-red-500" />
                  Overdue tasks
                </h2>
                <Link href="/tasks" className="text-xs text-blue-600 hover:underline">View all</Link>
              </div>
              <div className="space-y-2">
                {overdueTasks.map((t) => (
                  <div key={t.id} className="flex items-center justify-between py-1.5">
                    <div>
                      <p className="text-sm text-gray-700">{t.title}</p>
                      {t.client && <p className="text-xs text-gray-400">{t.client.name}</p>}
                    </div>
                    <span className="text-xs text-red-600 font-medium bg-red-50 px-2 py-0.5 rounded-full whitespace-nowrap">
                      {t.dueDate ? new Date(t.dueDate).toLocaleDateString("en", { month: "short", day: "numeric" }) : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Activity feed */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 h-fit">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-700">Recent activity</h2>
            <Link href="/activity" className="text-xs text-blue-600 hover:underline">View all</Link>
          </div>
          {recentActivity.length === 0 && <p className="text-sm text-gray-400">No activity yet</p>}
          <div className="space-y-3">
            {recentActivity.map((log) => (
              <div key={log.id} className="flex items-start gap-3">
                <span className={`text-xs font-semibold px-1.5 py-0.5 rounded shrink-0 mt-0.5 ${ACTION_COLORS[log.action] ?? "bg-gray-100 text-gray-600"}`}>
                  {log.action}
                </span>
                <div>
                  <p className="text-sm text-gray-700">{log.description}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{log.user.name} · {new Date(log.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
