import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

const SAFE_FILENAME_RE = /^[a-f0-9-]{36}\.(png|jpg|webp)$/;

const CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  if (!SAFE_FILENAME_RE.test(filename)) {
    return NextResponse.json({ error: "Arquivo inválido." }, { status: 400 });
  }

  const ext = filename.split(".").pop() ?? "png";
  const filePath = path.join(
    process.cwd(),
    "data",
    "uploads",
    "wishlists",
    filename
  );

  try {
    const data = await readFile(filePath);
    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": CONTENT_TYPES[ext] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Imagem não encontrada." },
      { status: 404 }
    );
  }
}
