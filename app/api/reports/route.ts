import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const companyId = session.user.companyId;

  const now = new Date();
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [clients, tasks, inventoryItems] = await Promise.all([
    prisma.client.findMany({
      where: { companyId, createdAt: { gte: sixMonthsAgo } },
      select: { createdAt: true },
    }),
    prisma.task.findMany({
      where: { companyId },
      select: { status: true, priority: true, dueDate: true, createdAt: true, updatedAt: true },
    }),
    prisma.inventoryItem.findMany({
      where: { companyId },
      select: { quantity: true, minQuantity: true, price: true, category: { select: { name: true, color: true } } },
    }),
  ]);

  // Clients by month (last 6 months)
  const clientsByMonth: Record<string, number> = {};
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = d.toLocaleDateString("en", { month: "short", year: "2-digit" });
    clientsByMonth[key] = 0;
  }
  for (const c of clients) {
    const d = new Date(c.createdAt);
    const key = d.toLocaleDateString("en", { month: "short", year: "2-digit" });
    if (key in clientsByMonth) clientsByMonth[key]++;
  }

  // Task breakdown
  const tasksByStatus = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
  const tasksByPriority = { LOW: 0, MEDIUM: 0, HIGH: 0, URGENT: 0 };
  let overdueTasks = 0;
  for (const t of tasks) {
    tasksByStatus[t.status as keyof typeof tasksByStatus] = (tasksByStatus[t.status as keyof typeof tasksByStatus] ?? 0) + 1;
    tasksByPriority[t.priority as keyof typeof tasksByPriority] = (tasksByPriority[t.priority as keyof typeof tasksByPriority] ?? 0) + 1;
    if (t.dueDate && new Date(t.dueDate) < now && t.status !== "DONE") overdueTasks++;
  }

  // Inventory by category
  const invByCategory: Record<string, { count: number; value: number; color: string }> = {};
  let lowStock = 0;
  for (const item of inventoryItems) {
    const key = item.category?.name ?? "Uncategorized";
    const color = item.category?.color ?? "#94a3b8";
    if (!invByCategory[key]) invByCategory[key] = { count: 0, value: 0, color };
    invByCategory[key].count++;
    invByCategory[key].value += (item.price ?? 0) * item.quantity;
    if (item.quantity <= item.minQuantity) lowStock++;
  }

  return NextResponse.json({
    clientsByMonth: Object.entries(clientsByMonth).map(([month, count]) => ({ month, count })),
    tasksByStatus: Object.entries(tasksByStatus).map(([status, count]) => ({ status, count })),
    tasksByPriority: Object.entries(tasksByPriority).map(([priority, count]) => ({ priority, count })),
    overdueTasks,
    totalTasks: tasks.length,
    completionRate: tasks.length > 0 ? Math.round((tasksByStatus.DONE / tasks.length) * 100) : 0,
    inventoryByCategory: Object.entries(invByCategory).map(([name, data]) => ({ name, ...data })),
    inventoryLowStock: lowStock,
    inventoryTotal: inventoryItems.length,
  });
}
