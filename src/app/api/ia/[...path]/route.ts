import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { proxyRequestToIa } from "../../../../lib/server-ia-proxy";

async function proxy(req: NextRequest, pathParts: string[]) {
  const parts = Array.isArray(pathParts) ? pathParts : [];
  if (parts.length === 0) {
    return NextResponse.json({ message: "Chemin IA manquant." }, { status: 404 });
  }
  return proxyRequestToIa(req, parts);
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> },
) {
  const { path } = await ctx.params;
  return proxy(req, path ?? []);
}

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> },
) {
  const { path } = await ctx.params;
  return proxy(req, path ?? []);
}
