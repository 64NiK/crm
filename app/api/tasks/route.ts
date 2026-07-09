import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const priority = searchParams.get("priority");
  const overdue = searchParams.get("overdue") === "true";

  const where: Record<string, unknown> = { companyId: session.user.companyId };
  if (status) where.status = status;
  if (priority) where.priority = priority;
  if (overdue) where.dueDate = { lt: new Date(), not: null };

  const tasks = await prisma.task.findMany({
    where,
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    include: { client: { select: { id: true, name: true } } },
  });
  return NextResponse.json(tasks);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { title, description, status, priority, dueDate, clientId } = await req.json();
  const task = await prisma.task.create({
    data: {
      title,
      description: description || null,
      status: status ?? "TODO",
      priority: priority ?? "MEDIUM",
      dueDate: dueDate ? new Date(dueDate) : null,
      clientId: clientId || null,
      companyId: session.user.companyId,
    },
  });
  await logActivity({
    action: "CREATE",
    entityType: "Task",
    entityId: task.id,
    description: `Created task "${task.title}"`,
    companyId: session.user.companyId,
    userId: session.user.id,
  });
  return NextResponse.json(task, { status: 201 });
}
