import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Notification } from "@/models";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ success: true, data: { notifications: [], unreadCount: 0 } });
    }

    await connectMongo();

    const userIds = [currentUser.id, currentUser._id].filter(Boolean);
    const query: any = {
      $or: [{ role: currentUser.role }, { userId: { $in: userIds } }],
    };

    const notifications = await Notification.find(query).sort({ createdAt: -1 }).limit(20).lean();

    const unreadCount = await Notification.countDocuments({
      ...query,
      isRead: false,
    });

    const unreadEnquiryCount = await Notification.countDocuments({
      ...query,
      isRead: false,
      $or: [
        { "meta.enquiryId": { $exists: true } },
        { link: { $regex: "^/admin/enquiries" } },
      ],
    });

    const formattedNotifications = notifications.map((n: any) => ({
      ...n,
      id: n._id,
    }));

    return NextResponse.json({
      success: true,
      data: { notifications: formattedNotifications, unreadCount, unreadEnquiryCount },
    });
  } catch (error) {
    console.error("GET /api/notifications error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch notifications" } }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED", message: "Not authenticated" } }, { status: 401 });
    }

    await connectMongo();

    const body = await request.json();
    const { id, markAllAsRead } = body;

    const userIds = [currentUser.id, currentUser._id].filter(Boolean);

    if (markAllAsRead) {
      await Notification.updateMany(
        {
          $or: [{ role: currentUser.role }, { userId: { $in: userIds } }],
        },
        { $set: { isRead: true } }
      );
    } else if (id) {
      await Notification.updateOne(
        {
          $and: [
            { $or: [{ _id: id }, { id }] },
            { $or: [{ role: currentUser.role }, { userId: { $in: userIds } }] },
          ],
        },
        { $set: { isRead: true } }
      );
    }

    return NextResponse.json({ success: true, message: "Notifications updated" });
  } catch (error) {
    console.error("PATCH /api/notifications error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to update notifications" } }, { status: 500 });
  }
}
