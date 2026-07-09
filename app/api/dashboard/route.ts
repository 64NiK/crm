import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const companyId = session.user.companyId;

  const [totalClients, totalTasks, recentActivity] = await Promise.all([
    prisma.client.count({ where: { companyId } }),
    prisma.task.count({ where: { companyId } }),
    prisma.activityLog.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { user: { select: { name: true } } },
    }),
  ]);

  const tasksByStatus = await prisma.task.groupBy({
    by: ["status"],
    where: { companyId },
    _count: true,
  });

  return NextResponse.json({ totalClients, totalTasks, recentActivity, tasksByStatus });
}
