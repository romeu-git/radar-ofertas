import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/guards";

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

function detectSafeImageExt(buf: Buffer): "png" | "jpg" | "webp" | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return "png";
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpg";
  }
  // WEBP: RIFF....WEBP
  if (
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const list = await prisma.wishlist.findUnique({ where: { id } });
  if (!list || (list.userId !== user.userId && user.role !== "ADMIN")) {
    return NextResponse.json(
      { error: "Vitrine não encontrada." },
      { status: 404 }
    );
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Envie uma imagem PNG, JPG ou WEBP." },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "A imagem deve ter no máximo 2 MB." },
      { status: 400 }
    );
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const ext = detectSafeImageExt(buf);
  if (!ext) {
    return NextResponse.json(
      { error: "Formato inválido. Use apenas PNG, JPG ou WEBP reais." },
      { status: 400 }
    );
  }

  const filename = `${randomUUID()}.${ext}`;
  const uploadDir = path.join(process.cwd(), "data", "uploads", "wishlists");
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path.join(uploadDir, filename), buf);

  return NextResponse.json(
    { url: `/api/uploads/wishlists/${filename}` },
    { status: 201 }
  );
}
