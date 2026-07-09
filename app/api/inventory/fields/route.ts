import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const fields = await prisma.inventoryCustomField.findMany({
    where: { companyId: session.user.companyId },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(fields);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { label, fieldType, options, required } = await req.json();
  if (!label) return NextResponse.json({ error: "Label required" }, { status: 400 });

  const field = await prisma.inventoryCustomField.create({
    data: {
      label,
      fieldType: fieldType ?? "text",
      options: options ?? null,
      required: required ?? false,
      companyId: session.user.companyId,
    },
  });

  return NextResponse.json(field, { status: 201 });
}

export async function DELETE(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

  const field = await prisma.inventoryCustomField.findFirst({
    where: { id, companyId: session.user.companyId },
  });
  if (!field) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.inventoryCustomField.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
