import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { User, City, Venue, Notification, AuditLog } from "@/models";
import bcrypt from "bcryptjs";
import { z } from "zod";
import crypto from "crypto";
import { sendVenueOwnerWelcomeEmail } from "@/lib/mail";

const OwnerRegisterSchema = z.object({
  ownerName: z.string().min(2, "Owner name must be at least 2 characters"),
  businessName: z.string().min(2, "Business name must be at least 2 characters"),
  phone: z.string().min(10, "Please provide a valid 10-digit phone number"),
  email: z.string().email("Please provide a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  city: z.string().min(2, "Please enter your city"),
  address: z.string().min(5, "Please enter the physical address"),
  venueName: z.string().min(2, "Please enter the primary venue name"),
  venueType: z.string().min(2, "Please select or enter the venue type"),
  images: z.array(z.any()).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const data = OwnerRegisterSchema.parse(body);

    await connectMongo();
    const normalizedEmail = data.email.toLowerCase().trim();

    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "EMAIL_EXISTS", message: "An account with this email already exists" },
        },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);
    const userId = crypto.randomUUID();
    const profileId = crypto.randomUUID();
    const venueId = crypto.randomUUID();

    const ownerProfile = {
      _id: profileId,
      id: profileId,
      businessName: data.businessName,
      ownerName: data.ownerName,
      phone: data.phone,
      email: normalizedEmail,
      city: data.city,
      address: data.address,
      status: "PENDING_APPROVAL",
      verifiedAt: null,
    };

    await User.create({
      _id: userId,
      prismaId: userId,
      name: data.ownerName,
      email: normalizedEmail,
      phone: data.phone,
      password: hashedPassword,
      city: data.city,
      role: "VENUE_OWNER",
      isActive: true,
      isVerified: false,
      ownerProfile,
    });

    // Find city
    let cityRecord = await City.findOne({
      name: { $regex: new RegExp(`^${data.city}$`, "i") },
    }).lean();

    if (!cityRecord) {
      cityRecord = await City.findOne().lean();
    }

    const cityId = cityRecord ? cityRecord.id || String(cityRecord._id) : "default-city";

    const slugBase = data.venueName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const venueSlug = `${slugBase}-${Math.floor(1000 + Math.random() * 9000)}`;

    const images =
      Array.isArray(data.images) && data.images.length > 0
        ? data.images.map((img: any, idx: number) => ({
            _id: crypto.randomUUID(),
            url: img.url,
            caption: img.caption || `${data.venueName} ${img.category || "Main Hall"}`,
            isCover: img.isPrimary !== undefined ? Boolean(img.isPrimary) : idx === 0,
            displayOrder: idx,
          }))
        : [
            {
              _id: crypto.randomUUID(),
              url: "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200",
              caption: `${data.venueName} Main Hall`,
              isCover: true,
              displayOrder: 0,
            },
          ];

    const packages = [
      {
        _id: crypto.randomUUID(),
        name: "Standard Package",
        price: 75000,
        description: "Full day venue rental with basic stage setup",
        inclusions: ["Hall Rental", "Stage Platform", "Generator Backup"],
        isPopular: true,
      },
    ];

    await Venue.create({
      _id: venueId,
      name: data.venueName,
      slug: venueSlug,
      ownerId: userId,
      type: data.venueType || "Banquet Hall",
      venueType: data.venueType,
      description: `${data.venueName} is managed by ${data.businessName} in ${data.city}.`,
      address: data.address,
      cityId,
      capacity: 400,
      minCapacity: 100,
      maxCapacity: 400,
      startingPrice: 75000,
      rentPerDay: 75000,
      status: "PENDING",
      isVerified: false,
      isFeatured: false,
      coverImage: images[0].url,
      images,
      packages,
    });

    await Notification.create({
      _id: crypto.randomUUID(),
      role: "ADMIN",
      title: "New Venue Owner Application",
      message: `${data.ownerName} submitted '${data.businessName}' (${data.venueName}) for verification.`,
      link: "/admin/owners",
    });

    await AuditLog.create({
      _id: crypto.randomUUID(),
      userId,
      userName: data.ownerName,
      userRole: "VENUE_OWNER",
      action: "OWNER_REGISTERED",
      entity: "VenueOwnerProfile",
      entityId: profileId,
      newValue: JSON.stringify({ business: data.businessName, venue: data.venueName, status: "PENDING_APPROVAL" }),
    });

    // Send branded welcome email to the newly registered Venue Owner
    try {
      await sendVenueOwnerWelcomeEmail({
        ownerName: data.ownerName,
        businessName: data.businessName,
        ownerEmail: normalizedEmail,
        phone: data.phone,
        city: data.city,
        address: data.address,
        venueName: data.venueName,
        venueType: data.venueType,
      });
    } catch (mailErr: any) {
      console.warn("[Mail] Failed to send owner welcome email:", mailErr.message);
    }

    return NextResponse.json({
      success: true,
      data: {
        message: "Your venue owner account has been submitted for verification.",
        ownerId: profileId,
      },
    });
  } catch (error: any) {
    console.error("POST /api/auth/owner-register error:", error);
    if (error.name === "ZodError") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: error.errors[0]?.message || "Validation failed" } },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to register venue owner. Please try again." } },
      { status: 500 }
    );
  }
}
