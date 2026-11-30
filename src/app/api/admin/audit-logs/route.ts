import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { AuditLog } from "@/models";
import { authenticateApi } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search");
    const entity = searchParams.get("entity");
    const limit = Number(searchParams.get("limit")) || 50;

    const query: any = {};
    if (entity && entity !== "ALL") {
      query.entity = entity;
    }
    if (search) {
      const regex = new RegExp(search, "i");
      query.$or = [{ action: regex }, { userName: regex }, { entityId: regex }];
    }

    const logs = await AuditLog.find(query).sort({ createdAt: -1 }).limit(limit).lean();

    const formattedLogs = logs.map((l: any) => ({
      ...l,
      id: l._id,
    }));

    return NextResponse.json({
      success: true,
      data: { logs: formattedLogs },
      logs: formattedLogs,
    });
  } catch (error) {
    console.error("GET /api/admin/audit-logs error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch audit logs" } }, { status: 500 });
  }
}
