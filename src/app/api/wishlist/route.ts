import type { NextRequest } from "next/server";
import { proxyRequestToBackend } from "../../../lib/server-backend-proxy";

export function GET(req: NextRequest) {
  return proxyRequestToBackend(req, ["wishlist"]);
}

export function POST(req: NextRequest) {
  return proxyRequestToBackend(req, ["wishlist"]);
}
