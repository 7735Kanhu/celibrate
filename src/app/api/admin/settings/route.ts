import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { PlatformSetting, AuditLog } from "@/models";
import { authenticateApi } from "@/lib/auth";
import crypto from "crypto";

export async function GET() {
  try {
    await connectMongo();

    const settings = await PlatformSetting.find().sort({ key: 1 }).lean();

    const settingsMap: Record<string, string> = {};
    settings.forEach((s: any) => {
      settingsMap[s.key] = s.value;
    });

    const formattedSettings = settings.map((s: any) => ({
      ...s,
      id: s._id,
    }));

    return NextResponse.json({
      success: true,
      data: { settings: formattedSettings, map: settingsMap },
      settings: formattedSettings,
      map: settingsMap,
    });
  } catch (error) {
    console.error("GET /api/admin/settings error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch settings" } }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();

    const body = await request.json();
    const { settings } = body;

    if (Array.isArray(settings)) {
      for (const s of settings) {
        await PlatformSetting.findOneAndUpdate(
          { key: s.key },
          { $set: { value: String(s.value), description: s.description } },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
      }
    } else if (typeof settings === "object" && settings !== null) {
      for (const [key, val] of Object.entries(settings)) {
        await PlatformSetting.findOneAndUpdate(
          { key },
          { $set: { value: String(val) } },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
      }
    }

    await AuditLog.create({
      _id: crypto.randomUUID(),
      userId: auth.user!.id,
      userName: auth.user!.name,
      userRole: "ADMIN",
      action: "UPDATED_PLATFORM_SETTINGS",
      entity: "PlatformSetting",
      newValue: JSON.stringify(settings),
    });

    return NextResponse.json({
      success: true,
      message: "Platform settings updated successfully",
    });
  } catch (error) {
    console.error("POST /api/admin/settings error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to update settings" } }, { status: 500 });
  }
}
