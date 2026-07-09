import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const categories = await prisma.inventoryCategory.findMany({
    where: { companyId: session.user.companyId },
    orderBy: { name: "asc" },
    include: { _count: { select: { items: true } } },
  });

  return NextResponse.json(categories);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { name, color } = await req.json();
  if (!name) return NextResponse.json({ error: "Name required" }, { status: 400 });

  const category = await prisma.inventoryCategory.create({
    data: { name, color: color ?? "#6366f1", companyId: session.user.companyId },
  });

  return NextResponse.json(category, { status: 201 });
}

export async function DELETE(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

  const cat = await prisma.inventoryCategory.findFirst({
    where: { id, companyId: session.user.companyId },
  });
  if (!cat) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.inventoryItem.updateMany({ where: { categoryId: id }, data: { categoryId: null } });
  await prisma.inventoryCategory.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
