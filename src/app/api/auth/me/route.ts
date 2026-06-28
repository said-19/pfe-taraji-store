import type { NextRequest } from "next/server";
import { proxyRequestToBackend } from "../../../../lib/server-backend-proxy";

export function GET(req: NextRequest) {
  return proxyRequestToBackend(req, ["auth", "me"]);
}

export function PATCH(req: NextRequest) {
  return proxyRequestToBackend(req, ["auth", "me"]);
}
