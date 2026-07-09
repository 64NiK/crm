import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") ?? "";
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1"));
  const limit = Math.min(100, parseInt(searchParams.get("limit") ?? "20"));

  const where = {
    companyId: session.user.companyId,
    ...(search && { name: { contains: search } }),
  };

  const [clients, total] = await Promise.all([
    prisma.client.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: { _count: { select: { tasks: true } } },
    }),
    prisma.client.count({ where }),
  ]);

  return NextResponse.json({ data: clients, total, page, totalPages: Math.ceil(total / limit) });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await req.json();
  const client = await prisma.client.create({
    data: { ...data, companyId: session.user.companyId },
  });
  await logActivity({
    action: "CREATE",
    entityType: "Client",
    entityId: client.id,
    description: `Created client "${client.name}"`,
    companyId: session.user.companyId,
    userId: session.user.id,
  });
  return NextResponse.json(client, { status: 201 });
}
