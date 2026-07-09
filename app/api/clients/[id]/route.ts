import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";

async function getClient(id: string, companyId: string) {
  return prisma.client.findFirst({ where: { id, companyId } });
}

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const client = await getClient(params.id, session.user.companyId);
  if (!client) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const tasks = await prisma.task.findMany({
    where: { clientId: params.id, companyId: session.user.companyId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ ...client, tasks });
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const existing = await getClient(params.id, session.user.companyId);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const data = await req.json();
  const client = await prisma.client.update({ where: { id: params.id }, data });
  await logActivity({
    action: "UPDATE",
    entityType: "Client",
    entityId: client.id,
    description: `Updated client "${client.name}"`,
    companyId: session.user.companyId,
    userId: session.user.id,
  });
  return NextResponse.json(client);
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const existing = await getClient(params.id, session.user.companyId);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.task.deleteMany({ where: { clientId: params.id } });
  await prisma.client.delete({ where: { id: params.id } });
  await logActivity({
    action: "DELETE",
    entityType: "Client",
    entityId: params.id,
    description: `Deleted client "${existing.name}"`,
    companyId: session.user.companyId,
    userId: session.user.id,
  });
  return NextResponse.json({ ok: true });
}
