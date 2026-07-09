import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (!q) return NextResponse.json({ clients: [], tasks: [], items: [] });

  const companyId = session.user.companyId;

  const [clients, tasks, items] = await Promise.all([
    prisma.client.findMany({
      where: {
        companyId,
        OR: [{ name: { contains: q } }, { email: { contains: q } }, { company: { contains: q } }],
      },
      take: 5,
      select: { id: true, name: true, email: true, company: true },
    }),
    prisma.task.findMany({
      where: {
        companyId,
        OR: [{ title: { contains: q } }, { description: { contains: q } }],
      },
      take: 5,
      select: { id: true, title: true, status: true, client: { select: { name: true } } },
    }),
    prisma.inventoryItem.findMany({
      where: {
        companyId,
        OR: [{ name: { contains: q } }, { sku: { contains: q } }],
      },
      take: 5,
      select: { id: true, name: true, sku: true, quantity: true, unit: true },
    }),
  ]);

  return NextResponse.json({ clients, tasks, items });
}
