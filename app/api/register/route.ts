import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

export async function POST(req: Request) {
  const { name, email, password, companyName } = await req.json();
  if (!name || !email || !password || !companyName) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return NextResponse.json({ error: "Email already in use" }, { status: 400 });

  const slug = companyName.toLowerCase().replace(/\s+/g, "-") + "-" + Date.now();
  const hashed = await bcrypt.hash(password, 10);

  const company = await prisma.company.create({ data: { name: companyName, slug } });
  const user = await prisma.user.create({
    data: { name, email, password: hashed, companyId: company.id, role: "OWNER" },
  });

  return NextResponse.json({ id: user.id });
}
