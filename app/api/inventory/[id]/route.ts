import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";

async function getItem(id: string, companyId: string) {
  return prisma.inventoryItem.findFirst({ where: { id, companyId } });
}

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const item = await prisma.inventoryItem.findFirst({
    where: { id: params.id, companyId: session.user.companyId },
    include: {
      category: true,
      customValues: { include: { field: true } },
      history: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { user: { select: { name: true } } },
      },
    },
  });

  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(item);
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const existing = await getItem(params.id, session.user.companyId);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { customValues, ...data } = await req.json();

  const item = await prisma.inventoryItem.update({
    where: { id: params.id },
    data,
  });

  if (customValues?.length) {
    for (const v of customValues as { fieldId: string; value: string }[]) {
      await prisma.inventoryCustomValue.upsert({
        where: {
          id: (await prisma.inventoryCustomValue.findFirst({ where: { fieldId: v.fieldId, itemId: params.id } }))?.id ?? "new",
        },
        create: { fieldId: v.fieldId, itemId: params.id, value: String(v.value) },
        update: { value: String(v.value) },
      });
    }
  }

  await logActivity({
    action: "UPDATE",
    entityType: "InventoryItem",
    entityId: item.id,
    description: `Updated inventory item "${item.name}"`,
    companyId: session.user.companyId,
    userId: session.user.id,
  });

  return NextResponse.json(item);
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const existing = await getItem(params.id, session.user.companyId);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.inventoryItem.delete({ where: { id: params.id } });

  await logActivity({
    action: "DELETE",
    entityType: "InventoryItem",
    entityId: params.id,
    description: `Deleted inventory item "${existing.name}"`,
    companyId: session.user.companyId,
    userId: session.user.id,
  });

  return NextResponse.json({ ok: true });
}
