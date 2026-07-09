import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const items = await prisma.inventoryItem.findMany({
    where: { companyId: session.user.companyId },
    include: { category: true },
    orderBy: { name: "asc" },
  });

  const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

  const header = ["Name", "SKU", "Category", "Quantity", "Unit", "Min Quantity", "Price", "Status"].join(",");
  const rows = items.map((i) =>
    [
      escape(i.name),
      escape(i.sku),
      escape(i.category?.name ?? ""),
      i.quantity,
      escape(i.unit),
      i.minQuantity,
      i.price ?? "",
      i.quantity <= i.minQuantity ? "LOW STOCK" : "OK",
    ].join(",")
  );

  const csv = [header, ...rows].join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="inventory.csv"',
    },
  });
}
