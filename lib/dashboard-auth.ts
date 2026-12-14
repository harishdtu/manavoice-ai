import type { NextRequest } from "next/server";

export function dashboardAccessError(request: NextRequest) {
  const expected = process.env.DASHBOARD_PASSWORD;
  if (!expected) return Response.json({ error: "Dashboard access is not configured" }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${expected}`) {
    return Response.json({ error: "Dashboard authentication required" }, { status: 401 });
  }
  return null;
}
