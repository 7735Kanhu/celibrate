import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { User, Venue, Enquiry, Notification, Quotation, Booking, PlatformSetting } from "@/models";
import { EnquirySchema } from "@/lib/validations";
import { getCurrentUser } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { sendEnquiryConfirmationEmail, sendAdminEnquiryNotificationEmail } from "@/lib/mail";
import { emitAdminInquiryNotification } from "@/lib/admin-events";
import crypto from "crypto";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validatedData = EnquirySchema.parse(body);

    await connectMongo();

    const currentUser = await getCurrentUser();

    const normalizedEmail = validatedData.customerEmail.toLowerCase().trim();
    const customerPhone = validatedData.customerPhone.trim();
    const customerName = validatedData.customerName.trim();

    // Generate unique enquiry number: ENQ-YYYYMM-RANDOM5
    const now = new Date();
    const yearMonth = now.toISOString().slice(0, 7).replace("-", "");
    const randomDigits = Math.floor(10000 + Math.random() * 90000);
    const enquiryNumber = `ENQ-${yearMonth}-${randomDigits}`;

    // Verify venue exists
    const venue = await Venue.findOne({
      $or: [{ _id: validatedData.venueId }, { id: validatedData.venueId }],
    }).lean();

    if (!venue) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Selected venue not found" } },
        { status: 404 }
      );
    }

    const hashedPassword = await bcrypt.hash(customerPhone, 10);

    let user = await User.findOne({ email: normalizedEmail });
    let assignedUserId: string;
    let isNewAccount = false;

    if (user) {
      user.password = hashedPassword;
      user.phone = customerPhone;
      await user.save();
      assignedUserId = user.prismaId || String(user._id);
      isNewAccount = false;
    } else {
      const newUserId = crypto.randomUUID();
      user = await User.create({
        _id: newUserId,
        prismaId: newUserId,
        name: customerName,
        email: normalizedEmail,
        password: hashedPassword,
        phone: customerPhone,
        role: "CUSTOMER",
        isActive: true,
        isVerified: true,
      });
      assignedUserId = newUserId;
      isNewAccount = true;
    }

    const targetUserId =
      currentUser && currentUser.role === "CUSTOMER"
        ? currentUser.id
        : assignedUserId;

    const services =
      validatedData.services && validatedData.services.length > 0
        ? validatedData.services
        : ["Venue"];

    const enquiryId = crypto.randomUUID();

    const initialHistory = [
      {
        _id: crypto.randomUUID(),
        status: "NEW",
        note: isNewAccount
          ? "Enquiry submitted by new customer (account auto-created with phone number password)"
          : "Enquiry submitted by customer (account password refreshed)",
        createdAt: new Date(),
      },
    ];

    const initialActivities = [
      {
        _id: crypto.randomUUID(),
        type: "STATUS_CHANGE",
        note: `Enquiry submitted by customer ${customerName}`,
        userId: assignedUserId,
        userName: customerName,
        createdAt: new Date(),
      },
    ];

    const enquiry = await Enquiry.create({
      _id: enquiryId,
      prismaEnquiryId: enquiryId,
      enquiryNumber,
      userId: targetUserId,
      venueId: venue._id,
      venueName: venue.name,
      customerName,
      customerPhone,
      customerEmail: normalizedEmail,
      eventType: validatedData.eventType,
      eventDate: new Date(validatedData.eventDate),
      guestCount: validatedData.guestCount,
      preferredTime: validatedData.preferredTime || "Evening",
      budget: validatedData.budget || "Not Specified",
      message: validatedData.message || null,
      status: "NEW",
      services,
      statusHistory: initialHistory,
      activities: initialActivities,
      autoCreatedAccount: isNewAccount,
    });

    // Notify Venue Owner
    if (venue.ownerId) {
      await Notification.create({
        _id: crypto.randomUUID(),
        userId: venue.ownerId,
        role: "VENUE_OWNER",
        title: "New Enquiry Received!",
        message: `New ${validatedData.eventType} enquiry (${enquiryNumber}) for ${venue.name} from ${customerName}.`,
        link: `/owner/enquiries/${enquiryId}`,
      });
    }

    // Notify Platform Admin (Persisted + Real-Time SSE Broadcast)
    const adminNotifId = crypto.randomUUID();
    const submittedAtIso = new Date().toISOString();
    const eventDateIso = new Date(validatedData.eventDate).toISOString();
    const adminNotifLink = `/admin/enquiries?highlight=${enquiryId}&search=${encodeURIComponent(enquiryNumber)}`;
    const adminNotifTitle = "🔔 New Venue Inquiry Received!";
    const adminNotifMessage = `${customerName} (${customerPhone}) inquired about ${venue.name} for ${validatedData.eventType}.`;
    const adminNotifMeta = {
      enquiryId,
      enquiryNumber,
      customerName,
      customerPhone,
      venueName: venue.name,
      eventType: validatedData.eventType,
      eventDate: eventDateIso,
      submittedAt: submittedAtIso,
    };

    const createdAdminNotif = await Notification.create({
      _id: adminNotifId,
      role: "ADMIN",
      title: adminNotifTitle,
      message: adminNotifMessage,
      link: adminNotifLink,
      meta: adminNotifMeta,
    });

    emitAdminInquiryNotification({
      id: adminNotifId,
      title: adminNotifTitle,
      message: adminNotifMessage,
      link: adminNotifLink,
      isRead: false,
      createdAt: createdAdminNotif?.createdAt
        ? new Date(createdAdminNotif.createdAt).toISOString()
        : submittedAtIso,
      meta: adminNotifMeta,
    });

    // Resolve Admin notification email from env or non-placeholder PlatformSetting
    let adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER;
    if (!adminEmail) {
      const setting = await PlatformSetting.findOne({
        key: { $in: ["admin_notification_email", "contact_email"] },
      }).lean();
      if (
        setting?.value &&
        !setting.value.includes("celibrate.in") &&
        !setting.value.includes(".demo")
      ) {
        adminEmail = setting.value;
      }
    }

    // Send confirmation email to customer AND alert email to Admin in parallel
    try {
      const emailPayload = {
        customerName,
        customerEmail: normalizedEmail,
        customerPhone,
        enquiryNumber: enquiry.enquiryNumber,
        venueName: venue.name,
        eventType: validatedData.eventType,
        eventDate: validatedData.eventDate,
        guestCount: validatedData.guestCount,
        preferredTime: validatedData.preferredTime || "Evening",
        budget: validatedData.budget || "Not Specified",
        services,
        message: validatedData.message || null,
      };

      await Promise.allSettled([
        sendEnquiryConfirmationEmail({
          ...emailPayload,
          isNewAccount,
        }),
        sendAdminEnquiryNotificationEmail({
          ...emailPayload,
          adminEmail,
        }),
      ]);
    } catch (mailErr: any) {
      console.warn("[Mail] Error sending enquiry emails:", mailErr.message);
    }

    return NextResponse.json({
      success: true,
      enquiryNumber: enquiry.enquiryNumber,
      data: {
        enquiryId,
        enquiryNumber: enquiry.enquiryNumber,
        customerEmail: normalizedEmail,
        customerPhone,
        isNewAccount,
      },
      message: isNewAccount
        ? "Enquiry submitted successfully! A customer account was created for you with your email as ID and phone number as password."
        : "Enquiry submitted successfully! Your account password has been updated to your phone number.",
    });
  } catch (error: any) {
    console.error("POST /api/enquiries error:", error);
    if (error.name === "ZodError") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Please check your input", details: error.errors } },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to submit enquiry" } },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ success: true, data: { enquiries: [] } });
    }

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const venueId = searchParams.get("venueId");
    const search = searchParams.get("search");

    const query: any = {};

    if (currentUser.role === "CUSTOMER") {
      const userConditions: any[] = [
        { userId: currentUser.id },
        { customerEmail: currentUser.email.toLowerCase().trim() },
      ];
      if (currentUser._id) userConditions.push({ userId: currentUser._id });
      if (currentUser.phone) userConditions.push({ customerPhone: currentUser.phone.trim() });
      query.$or = userConditions;
    } else if (currentUser.role === "VENUE_OWNER") {
      const ownerIds = [currentUser.id, currentUser._id].filter(Boolean);
      const ownedVenues = await Venue.find({ ownerId: { $in: ownerIds } }).select("_id").lean();
      const ownedIds = ownedVenues.map((v: any) => v._id);

      if (venueId && venueId !== "ALL") {
        query.venueId = venueId;
      } else {
        query.venueId = { $in: ownedIds };
      }
    } else if (currentUser.role === "ADMIN") {
      if (venueId && venueId !== "ALL") {
        query.venueId = venueId;
      }
    }

    if (status && status !== "ALL") {
      query.status = status;
    }

    if (search) {
      const regex = new RegExp(search, "i");
      const searchConditions = [
        { enquiryNumber: regex },
        { customerName: regex },
        { customerPhone: regex },
        { customerEmail: regex },
        { venueName: regex },
      ];
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchConditions }];
        delete query.$or;
      } else {
        query.$or = searchConditions;
      }
    }

    const enquiries = await Enquiry.find(query).sort({ createdAt: -1 }).lean();

    const venueIds = enquiries.map((e: any) => e.venueId);
    const venues = await Venue.find({ _id: { $in: venueIds } })
      .select("name slug ownerId cityId coverImage images")
      .lean();

    const venueMap: Record<string, any> = {};
    venues.forEach((v: any) => {
      venueMap[v._id] = v;
    });

    const enqIds = enquiries.map((e: any) => e.prismaEnquiryId || String(e._id));
    const [quotations, bookings] = await Promise.all([
      Quotation.find({ enquiryId: { $in: enqIds } })
        .select("quotationNumber grandTotal status enquiryId")
        .lean(),
      Booking.find({ enquiryId: { $in: enqIds } })
        .select("bookingNumber status totalAmount enquiryId")
        .lean(),
    ]);

    const quotationMap: Record<string, any[]> = {};
    quotations.forEach((q: any) => {
      if (!quotationMap[q.enquiryId]) quotationMap[q.enquiryId] = [];
      quotationMap[q.enquiryId].push({
        id: q._id,
        quotationNumber: q.quotationNumber,
        total: q.grandTotal,
        status: q.status,
      });
    });

    const bookingMap: Record<string, any> = {};
    bookings.forEach((b: any) => {
      bookingMap[b.enquiryId] = {
        id: b._id,
        bookingNumber: b.bookingNumber,
        status: b.status,
        totalAmount: b.totalAmount,
      };
    });

    const formattedEnquiries = enquiries.map((e: any) => {
      const eId = e.prismaEnquiryId || String(e._id);
      const v = venueMap[e.venueId] || { name: e.venueName || "Venue", cityId: "City" };
      const cover = (v.images || []).find((img: any) => img.isCover)?.url || v.coverImage;

      return {
        ...e,
        id: eId,
        venue: {
          id: e.venueId,
          name: v.name,
          slug: v.slug,
          ownerId: v.ownerId,
          city: { name: v.cityId },
          images: cover ? [{ url: cover, isPrimary: true }] : [],
        },
        services: (e.services || []).map((s: string) => ({ serviceName: s, name: s })),
        quotations: quotationMap[eId] || [],
        booking: bookingMap[eId] || null,
      };
    });

    return NextResponse.json({
      success: true,
      data: { enquiries: formattedEnquiries },
      enquiries: formattedEnquiries,
    });
  } catch (error: any) {
    console.error("GET /api/enquiries error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch enquiries" } },
      { status: 500 }
    );
  }
}
