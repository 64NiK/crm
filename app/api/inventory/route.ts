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
  const categoryId = searchParams.get("categoryId") ?? "";
  const lowStock = searchParams.get("lowStock") === "true";
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1"));
  const limit = Math.min(100, parseInt(searchParams.get("limit") ?? "20"));

  const where: Record<string, unknown> = { companyId: session.user.companyId };
  if (search) where.name = { contains: search };
  if (categoryId) where.categoryId = categoryId;

  let items = await prisma.inventoryItem.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      category: true,
      _count: { select: { history: true } },
      customValues: { include: { field: true } },
    },
  });

  if (lowStock) {
    items = items.filter((i) => i.quantity <= i.minQuantity);
  }

  const total = items.length;
  const paginated = items.slice((page - 1) * limit, page * limit);

  return NextResponse.json({ data: paginated, total, page, totalPages: Math.ceil(total / limit) });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { customValues, ...data } = await req.json();

  const item = await prisma.inventoryItem.create({
    data: {
      ...data,
      companyId: session.user.companyId,
      ...(customValues?.length && {
        customValues: {
          create: customValues.map((v: { fieldId: string; value: string }) => ({
            fieldId: v.fieldId,
            value: String(v.value),
          })),
        },
      }),
    },
  });

  await logActivity({
    action: "CREATE",
    entityType: "InventoryItem",
    entityId: item.id,
    description: `Created inventory item "${item.name}"`,
    companyId: session.user.companyId,
    userId: session.user.id,
  });

  return NextResponse.json(item, { status: 201 });
}
