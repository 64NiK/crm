import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const item = await prisma.inventoryItem.findFirst({
    where: { id: params.id, companyId: session.user.companyId },
  });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { change, reason } = await req.json();
  const delta = parseInt(change);

  if (!delta || isNaN(delta)) {
    return NextResponse.json({ error: "Change must be a non-zero integer" }, { status: 400 });
  }
  if (item.quantity + delta < 0) {
    return NextResponse.json({ error: "Quantity cannot go below zero" }, { status: 400 });
  }

  const updated = await prisma.inventoryItem.update({
    where: { id: params.id },
    data: { quantity: item.quantity + delta },
  });

  await prisma.inventoryHistory.create({
    data: {
      itemId: params.id,
      change: delta,
      reason: reason || null,
      userId: session.user.id,
    },
  });

  await logActivity({
    action: "UPDATE",
    entityType: "InventoryItem",
    entityId: params.id,
    description: `${delta > 0 ? "Added" : "Removed"} ${Math.abs(delta)} ${item.unit} ${delta > 0 ? "to" : "from"} "${item.name}"`,
    companyId: session.user.companyId,
    userId: session.user.id,
  });

  return NextResponse.json(updated);
}
