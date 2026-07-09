import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";

async function getTask(id: string, companyId: string) {
  return prisma.task.findFirst({ where: { id, companyId } });
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const existing = await getTask(params.id, session.user.companyId);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { title, description, status, priority, dueDate, clientId } = await req.json();
  const task = await prisma.task.update({
    where: { id: params.id },
    data: {
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description: description || null }),
      ...(status !== undefined && { status }),
      ...(priority !== undefined && { priority }),
      ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
      ...(clientId !== undefined && { clientId: clientId || null }),
    },
  });
  await logActivity({
    action: "UPDATE",
    entityType: "Task",
    entityId: task.id,
    description: `Updated task "${task.title}"`,
    companyId: session.user.companyId,
    userId: session.user.id,
  });
  return NextResponse.json(task);
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const existing = await getTask(params.id, session.user.companyId);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.task.delete({ where: { id: params.id } });
  await logActivity({
    action: "DELETE",
    entityType: "Task",
    entityId: params.id,
    description: `Deleted task "${existing.title}"`,
    companyId: session.user.companyId,
    userId: session.user.id,
  });
  return NextResponse.json({ ok: true });
}
