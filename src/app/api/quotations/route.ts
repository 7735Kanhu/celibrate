import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Quotation, Venue, Enquiry, Booking, AuditLog } from "@/models";
import { getCurrentUser } from "@/lib/auth";
import crypto from "crypto";

export async function GET(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const venueId = searchParams.get("venueId");
    const status = searchParams.get("status");

    const query: any = {};

    if (currentUser.role === "VENUE_OWNER") {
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
    } else if (currentUser.role === "CUSTOMER") {
      query.$or = [
        { customerId: currentUser.id },
        { customerEmail: currentUser.email.toLowerCase().trim() },
      ];
      if (currentUser._id) query.$or.push({ customerId: currentUser._id });
    }

    if (status && status !== "ALL") {
      query.status = status;
    }

    const quotations = await Quotation.find(query).sort({ createdAt: -1 }).lean();

    const venueIds = quotations.map((q: any) => q.venueId);
    const quotationIds = quotations.map((q: any) => q._id);
    const enqIds = quotations.map((q: any) => q.enquiryId).filter(Boolean);

    const [venues, enquiries, bookings] = await Promise.all([
      Venue.find({ _id: { $in: venueIds } }).select("name address cityId rentPerDay").lean(),
      Enquiry.find({ $or: [{ _id: { $in: enqIds } }, { prismaEnquiryId: { $in: enqIds } }] })
        .select("enquiryNumber eventType eventDate")
        .lean(),
      Booking.find({ quotationId: { $in: quotationIds } }).select("bookingNumber status quotationId").lean(),
    ]);

    const venueMap: Record<string, any> = {};
    venues.forEach((v: any) => {
      venueMap[v._id] = v;
    });

    const enqMap: Record<string, any> = {};
    enquiries.forEach((e: any) => {
      enqMap[e.prismaEnquiryId || String(e._id)] = e;
      enqMap[String(e._id)] = e;
    });

    const bookingMap: Record<string, any[]> = {};
    bookings.forEach((b: any) => {
      if (!bookingMap[b.quotationId]) bookingMap[b.quotationId] = [];
      bookingMap[b.quotationId].push({ id: b._id, bookingNumber: b.bookingNumber, status: b.status });
    });

    const formattedQuotations = quotations.map((q: any) => {
      const v = venueMap[q.venueId] || { name: "Venue", address: "", cityId: "", rentPerDay: 50000 };
      const e = q.enquiryId ? enqMap[q.enquiryId] : null;

      return {
        ...q,
        id: q._id,
        total: q.grandTotal,
        discount: q.discountAmount,
        tax: q.taxAmount,
        terms: q.termsAndConditions,
        venue: {
          id: q.venueId,
          name: v.name,
          address: v.address,
          startingPrice: v.rentPerDay,
          city: { name: v.cityId },
        },
        items: (q.items || []).map((item: any) => ({
          ...item,
          id: item._id || item.id,
          name: item.description,
          total: item.totalPrice,
        })),
        enquiry: e ? { id: e.prismaEnquiryId || String(e._id), enquiryNumber: e.enquiryNumber, eventType: e.eventType, eventDate: e.eventDate } : null,
        bookings: bookingMap[q._id] || [],
      };
    });

    return NextResponse.json({
      success: true,
      data: { quotations: formattedQuotations },
      quotations: formattedQuotations,
    });
  } catch (error) {
    console.error("GET /api/quotations error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch quotations" } },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "ADMIN" && currentUser.role !== "VENUE_OWNER")) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Only Admin and Venue Owners can create quotations" } },
        { status: 403 }
      );
    }

    await connectMongo();

    const body = await request.json();
    const {
      enquiryId,
      venueId,
      customerId,
      customerName,
      customerPhone,
      customerEmail,
      eventType,
      eventDate,
      guestCount,
      items,
      discount = 0,
      tax = 0,
      validUntil,
      terms,
      notes,
    } = body;

    if (!venueId || !customerName || !eventType || !eventDate || !items || items.length === 0) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Required quotation fields missing" } },
        { status: 400 }
      );
    }

    const venue = await Venue.findOne({ $or: [{ _id: venueId }, { id: venueId }] }).lean();
    if (!venue) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Venue not found" } },
        { status: 404 }
      );
    }

    if (
      currentUser.role === "VENUE_OWNER" &&
      venue.ownerId !== currentUser.id &&
      venue.ownerId !== currentUser._id
    ) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "You can only generate quotations for your own venue" } },
        { status: 403 }
      );
    }

    let subtotal = 0;
    const processedItems = items.map((item: any) => {
      const qty = Number(item.quantity) || 1;
      const price = Number(item.unitPrice) || 0;
      const itemDisc = Number(item.discount) || 0;
      const itemTax = Number(item.tax) || 0;
      const itemTotal = qty * price - itemDisc + itemTax;
      subtotal += itemTotal;

      return {
        _id: crypto.randomUUID(),
        category: item.category || "General",
        name: item.name || item.description || "Package Item",
        description: item.description || item.name || "",
        quantity: qty,
        unitPrice: price,
        discount: itemDisc,
        tax: itemTax,
        total: itemTotal,
        totalPrice: itemTotal,
      };
    });

    const finalTotal = Math.max(0, subtotal - Number(discount) + Number(tax));

    const datePrefix = new Date().toISOString().slice(0, 7).replace("-", "");
    const count = await Quotation.countDocuments();
    const quotationNumber = `QT-${datePrefix}-${10000 + count + 1}`;
    const quotationId = crypto.randomUUID();

    const quotation = await Quotation.create({
      _id: quotationId,
      quotationNumber,
      enquiryId: enquiryId || null,
      customerId: customerId || null,
      venueId: venue._id,
      customerName,
      customerPhone: customerPhone || null,
      customerEmail: customerEmail || null,
      eventType,
      eventDate: new Date(eventDate),
      guestCount: Number(guestCount) || 200,
      subtotal,
      discountAmount: Number(discount),
      taxAmount: Number(tax),
      total: finalTotal,
      grandTotal: finalTotal,
      advanceRequired: Math.round(finalTotal * 0.25),
      status: "SENT",
      validUntil: validUntil ? new Date(validUntil) : new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
      termsAndConditions: terms || "1. 25% Advance payment upon booking.\n2. Outside music allowed until 10 PM.\n3. Cancellation allowed up to 30 days prior.",
      notes: notes || "Thank you for considering our venue for your celebration!",
      items: processedItems,
    });

    if (enquiryId) {
      const enq = await Enquiry.findByIdOrPrismaId(enquiryId);
      if (enq) {
        enq.status = "QUOTATION_SENT";
        enq.activities.unshift({
          _id: crypto.randomUUID(),
          id: crypto.randomUUID(),
          type: "QUOTATION",
          note: `Generated quotation ${quotationNumber} for ₹${finalTotal.toLocaleString("en-IN")}`,
          userId: currentUser.id,
          userName: currentUser.name,
          createdAt: new Date(),
        });
        await enq.save();
      }
    }

    await AuditLog.create({
      _id: crypto.randomUUID(),
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: currentUser.role,
      action: "CREATED_QUOTATION",
      entity: "Quotation",
      entityId: quotationId,
      newValue: JSON.stringify({ quotationNumber, total: finalTotal }),
    });

    const qObj = (quotation as any).toJSON ? (quotation as any).toJSON() : quotation;
    return NextResponse.json({
      success: true,
      data: { quotation: { ...qObj, id: quotationId, total: finalTotal } },
      message: `Quotation ${quotationNumber} created successfully!`,
    });
  } catch (error) {
    console.error("POST /api/quotations error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to create quotation" } },
      { status: 500 }
    );
  }
}
