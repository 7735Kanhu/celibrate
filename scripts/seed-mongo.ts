import mongoose from "mongoose";
import fs from "fs";
import { execSync } from "child_process";
import path from "path";
import {
  User,
  City,
  VenueCategory,
  EventCategory,
  Venue,
  Enquiry,
  Quotation,
  Booking,
  BookingPayment,
  Review,
  Favorite,
  Notification,
  AuditLog,
  PlatformSetting,
  Vendor,
  BlogPost,
  Commission,
  Event,
  EventExpense,
} from "../src/models";

const MONGODB_URI =
  process.env.MONGODB_URI ||
  "mongodb+srv://kanhu2551996_db_user:LthxR8gtqRyudVOq@cluster0.vrnc4eo.mongodb.net/celibrate?retryWrites=true&w=majority";

function readTableData(table: string): any[] {
  try {
    const jsonPath = path.join(process.cwd(), "scripts", "seed-data.json");
    if (fs.existsSync(jsonPath)) {
      const data = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
      if (Array.isArray(data[table])) return data[table];
    }
    const dbPath = path.join(process.cwd(), "prisma", "dev.db");
    if (fs.existsSync(dbPath)) {
      const jsonStr = execSync(`sqlite3 -json "${dbPath}" "SELECT * FROM ${table};"`).toString("utf-8");
      if (jsonStr.trim()) return JSON.parse(jsonStr);
    }
    return [];
  } catch (err: any) {
    console.warn(`[Seed] Warning reading ${table}:`, err.message);
    return [];
  }
}

async function main() {
  console.log("=================================================");
  console.log("  Celibrate SQLite -> MongoDB Atlas Seeder/Sync  ");
  console.log("=================================================");

  await mongoose.connect(MONGODB_URI, { dbName: "celibrate" });
  console.log("Connected to MongoDB Atlas: database 'celibrate'");

  // 1. Platform Settings
  const sqliteSettings = readTableData("PlatformSetting");
  console.log(`\n1. Syncing ${sqliteSettings.length} Platform Settings...`);
  for (const s of sqliteSettings) {
    await PlatformSetting.findOneAndUpdate(
      { key: s.key },
      { $set: { _id: s.id, key: s.key, value: s.value, description: s.description } },
      { upsert: true }
    );
  }
  console.log(`Platform Settings synced.`);

  // 2. Categories
  const sqliteEventCats = readTableData("EventCategory");
  console.log(`\n2. Syncing ${sqliteEventCats.length} Event Categories...`);
  for (const c of sqliteEventCats) {
    await EventCategory.findOneAndUpdate(
      { slug: c.slug },
      { $set: { _id: c.id, name: c.name, slug: c.slug, icon: c.icon, description: c.description, image: c.image } },
      { upsert: true }
    );
  }

  const sqliteVenueCats = readTableData("VenueCategory");
  console.log(`Syncing ${sqliteVenueCats.length} Venue Categories...`);
  for (const c of sqliteVenueCats) {
    await VenueCategory.findOneAndUpdate(
      { slug: c.slug },
      { $set: { _id: c.id, name: c.name, slug: c.slug, icon: c.icon, description: c.description } },
      { upsert: true }
    );
  }

  // 3. Cities & Areas
  const sqliteCities = readTableData("City");
  const sqliteAreas = readTableData("Area");
  console.log(`\n3. Syncing ${sqliteCities.length} Cities and ${sqliteAreas.length} Areas...`);
  for (const c of sqliteCities) {
    const areasForCity = sqliteAreas
      .filter((a) => a.cityId === c.id)
      .map((a) => ({ _id: a.id, name: a.name, slug: a.slug }));
    await City.findOneAndUpdate(
      { slug: c.slug },
      {
        $set: {
          _id: c.id,
          name: c.name,
          slug: c.slug,
          state: c.state,
          image: c.image,
          isPopular: Boolean(c.isPopular),
          areas: areasForCity,
        },
      },
      { upsert: true }
    );
  }
  console.log(`Cities & Areas synced.`);

  // 4. Vendors & Services
  const sqliteVendors = readTableData("Vendor");
  const sqliteVendorServices = readTableData("VendorService");
  console.log(`\n4. Syncing ${sqliteVendors.length} Vendors...`);
  for (const v of sqliteVendors) {
    const services = sqliteVendorServices
      .filter((s) => s.vendorId === v.id)
      .map((s) => ({ _id: s.id, name: s.name, description: s.description, price: s.price }));
    await Vendor.findOneAndUpdate(
      { _id: v.id },
      {
        $set: {
          _id: v.id,
          name: v.name,
          category: v.category,
          city: v.city,
          rating: v.rating,
          reviewCount: v.reviewCount,
          startingPrice: v.startingPrice,
          image: v.image,
          description: v.description,
          phone: v.phone,
          isVerified: Boolean(v.isVerified),
          services,
        },
      },
      { upsert: true }
    );
  }
  console.log(`Vendors synced.`);

  // 5. Blog Posts
  const sqliteBlogs = readTableData("BlogPost");
  console.log(`\n5. Syncing ${sqliteBlogs.length} Blog Posts...`);
  for (const b of sqliteBlogs) {
    await BlogPost.findOneAndUpdate(
      { slug: b.slug },
      {
        $set: {
          _id: b.id,
          title: b.title,
          slug: b.slug,
          excerpt: b.excerpt,
          content: b.content,
          image: b.image,
          author: b.author,
          category: b.category,
          readTime: b.readTime,
        },
      },
      { upsert: true }
    );
  }

  // 6. Users & Owner Profiles
  const sqliteUsers = readTableData("User");
  const sqliteProfiles = readTableData("VenueOwnerProfile");
  console.log(`\n6. Syncing ${sqliteUsers.length} Users from SQLite with MongoDB Atlas...`);
  for (const u of sqliteUsers) {
    const email = u.email.toLowerCase().trim();
    const prof = sqliteProfiles.find((p) => p.userId === u.id);
    const ownerProfile = prof
      ? {
          _id: prof.id,
          businessName: prof.businessName,
          ownerName: prof.ownerName,
          phone: prof.phone,
          email: prof.email,
          city: prof.city,
          address: prof.address,
          status: prof.status,
          verifiedAt: prof.verifiedAt ? new Date(prof.verifiedAt) : null,
        }
      : null;

    // Check if user exists in MongoDB Atlas by email
    const existing = await User.findOne({ email });
    if (existing) {
      existing.name = u.name;
      existing.role = u.role;
      existing.phone = u.phone || existing.phone;
      existing.city = u.city || existing.city;
      existing.password = u.password;
      existing.isActive = Boolean(u.isActive);
      existing.isVerified = Boolean(u.isVerified);
      existing.prismaId = u.id;
      if (ownerProfile) existing.ownerProfile = ownerProfile as any;
      await existing.save();
    } else {
      await User.create({
        _id: u.id,
        prismaId: u.id,
        email,
        name: u.name,
        password: u.password,
        phone: u.phone,
        role: u.role,
        city: u.city,
        isActive: Boolean(u.isActive),
        isVerified: Boolean(u.isVerified),
        ownerProfile,
      });
    }
  }
  console.log(`Users & Owner Profiles synced.`);

  // 7. Venues (with embedded images, amenities, packages, categories)
  const sqliteVenues = readTableData("Venue");
  const sqliteImages = readTableData("VenueImage");
  const sqliteAmenities = readTableData("VenueAmenity");
  const sqlitePackages = readTableData("VenuePackage");
  const sqliteCatMappings = readTableData("VenueCategoryMapping");
  console.log(`\n7. Syncing ${sqliteVenues.length} Venues...`);
  for (const v of sqliteVenues) {
    const images = sqliteImages
      .filter((img) => img.venueId === v.id)
      .map((img) => ({
        _id: img.id,
        url: img.url,
        caption: img.caption,
        isCover: Boolean(img.isCover),
        displayOrder: img.displayOrder,
      }));
    const amenities = sqliteAmenities
      .filter((a) => a.venueId === v.id)
      .map((a) => ({
        _id: a.id,
        name: a.name,
        category: a.category,
        icon: a.icon,
      }));
    const packages = sqlitePackages
      .filter((p) => p.venueId === v.id)
      .map((p) => ({
        _id: p.id,
        name: p.name,
        price: p.price,
        description: p.description,
        inclusions: p.inclusions ? JSON.parse(p.inclusions) : [],
        isPopular: Boolean(p.isPopular),
      }));
    const categories = sqliteCatMappings
      .filter((m) => m.venueId === v.id)
      .map((m) => m.categoryId);

    await Venue.findOneAndUpdate(
      { _id: v.id },
      {
        $set: {
          _id: v.id,
          name: v.name,
          slug: v.slug,
          ownerId: v.ownerId,
          cityId: v.cityId,
          areaId: v.areaId,
          address: v.address,
          description: v.description,
          shortDescription: v.shortDescription,
          venueType: v.venueType,
          minCapacity: v.minCapacity,
          maxCapacity: v.maxCapacity,
          pricePerPlateVeg: v.pricePerPlateVeg,
          pricePerPlateNonVeg: v.pricePerPlateNonVeg,
          rentPerDay: v.rentPerDay,
          advanceBookingDays: v.advanceBookingDays,
          cancellationPolicy: v.cancellationPolicy,
          rulesAndPolicies: v.rulesAndPolicies,
          status: v.status,
          isFeatured: Boolean(v.isFeatured),
          isVerified: Boolean(v.isVerified),
          coverImage: v.coverImage,
          rating: v.rating,
          reviewCount: v.reviewCount,
          images,
          amenities,
          packages,
          categories,
        },
      },
      { upsert: true }
    );
  }
  console.log(`Venues synced.`);

  // 8. Quotations & Items
  const sqliteQuotations = readTableData("Quotation");
  const sqliteQuotationItems = readTableData("QuotationItem");
  console.log(`\n8. Syncing ${sqliteQuotations.length} Quotations...`);
  for (const q of sqliteQuotations) {
    const items = sqliteQuotationItems
      .filter((item) => item.quotationId === q.id)
      .map((item) => ({
        _id: item.id,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: item.totalPrice,
      }));
    await Quotation.findOneAndUpdate(
      { _id: q.id },
      {
        $set: {
          _id: q.id,
          quotationNumber: q.quotationNumber,
          enquiryId: q.enquiryId,
          customerId: q.customerId,
          venueId: q.venueId,
          customerName: q.customerName,
          customerEmail: q.customerEmail,
          customerPhone: q.customerPhone,
          eventType: q.eventType,
          eventDate: new Date(q.eventDate),
          guestCount: q.guestCount,
          subtotal: q.subtotal,
          discountAmount: q.discountAmount,
          taxAmount: q.taxAmount,
          grandTotal: q.grandTotal,
          advanceRequired: q.advanceRequired,
          validUntil: q.validUntil ? new Date(q.validUntil) : null,
          status: q.status,
          notes: q.notes,
          termsAndConditions: q.termsAndConditions,
          items,
        },
      },
      { upsert: true }
    );
  }
  console.log(`Quotations synced.`);

  // 9. Bookings, Schedules & Events
  const sqliteBookings = readTableData("Booking");
  const sqliteSchedules = readTableData("PaymentSchedule");
  const sqliteEvents = readTableData("Event");
  const sqliteExpenses = readTableData("EventExpense");
  console.log(`\n9. Syncing ${sqliteBookings.length} Bookings...`);
  for (const b of sqliteBookings) {
    const schedules = sqliteSchedules
      .filter((s) => s.bookingId === b.id)
      .map((s) => ({
        _id: s.id,
        milestone: s.milestone,
        amount: s.amount,
        dueDate: s.dueDate ? new Date(s.dueDate) : null,
        status: s.status,
      }));
    const ev = sqliteEvents.find((e) => e.bookingId === b.id);
    const eventDetails = ev
      ? {
          decorationInstructions: ev.decorationInstructions,
          cateringInstructions: ev.cateringInstructions,
          djInstructions: ev.djInstructions,
          photographyInstructions: ev.photographyInstructions,
          guestRequirements: ev.guestRequirements,
          specialRequests: ev.specialRequests,
        }
      : undefined;

    await Booking.findOneAndUpdate(
      { _id: b.id },
      {
        $set: {
          _id: b.id,
          bookingNumber: b.bookingNumber,
          enquiryId: b.enquiryId,
          customerId: b.customerId,
          venueId: b.venueId,
          quotationId: b.quotationId,
          customerName: b.customerName,
          customerPhone: b.customerPhone,
          customerEmail: b.customerEmail,
          eventType: b.eventType,
          eventDate: new Date(b.eventDate),
          timeSlot: b.timeSlot,
          guestCount: b.guestCount,
          totalAmount: b.totalAmount,
          advanceAmount: b.advanceAmount,
          paidAmount: b.paidAmount,
          balanceAmount: b.balanceAmount,
          paymentStatus: b.paymentStatus,
          status: b.status,
          specialNotes: b.specialNotes,
          schedules,
          eventDetails,
        },
      },
      { upsert: true }
    );
  }

  // Sync separate Event & EventExpense documents
  for (const e of sqliteEvents) {
    await Event.findOneAndUpdate(
      { _id: e.id },
      {
        $set: {
          _id: e.id,
          bookingId: e.bookingId,
          venueId: e.venueId,
          eventType: e.eventType,
          eventDate: new Date(e.eventDate),
          timeSlot: e.timeSlot,
          guestCount: e.guestCount,
          notes: e.notes,
          decorationInstructions: e.decorationInstructions,
          cateringInstructions: e.cateringInstructions,
          djInstructions: e.djInstructions,
          photographyInstructions: e.photographyInstructions,
          guestRequirements: e.guestRequirements,
          specialRequests: e.specialRequests,
        },
      },
      { upsert: true }
    );
  }
  for (const exp of sqliteExpenses) {
    await EventExpense.findOneAndUpdate(
      { _id: exp.id },
      {
        $set: {
          _id: exp.id,
          eventId: exp.eventId,
          bookingId: exp.bookingId,
          venueId: exp.venueId,
          category: exp.category,
          description: exp.description,
          amount: exp.amount,
          date: new Date(exp.date),
          recordedByName: exp.recordedByName,
        },
      },
      { upsert: true }
    );
  }
  console.log(`Bookings & Events synced.`);

  // 10. Booking Payments
  const sqlitePayments = readTableData("BookingPayment");
  console.log(`\n10. Syncing ${sqlitePayments.length} Payments...`);
  for (const p of sqlitePayments) {
    await BookingPayment.findOneAndUpdate(
      { receiptNumber: p.receiptNumber },
      {
        $set: {
          _id: p.id,
          receiptNumber: p.receiptNumber,
          bookingId: p.bookingId,
          customerId: p.customerId,
          venueId: p.venueId,
          amount: p.amount,
          paymentMethod: p.paymentMethod,
          paymentType: p.paymentType,
          paymentDate: new Date(p.paymentDate),
          referenceNumber: p.referenceNumber,
          notes: p.notes,
          recordedById: p.recordedById,
          recordedByName: p.recordedByName,
        },
      },
      { upsert: true }
    );
  }

  // 11. Commissions
  const sqliteCommissions = readTableData("Commission");
  console.log(`\n11. Syncing ${sqliteCommissions.length} Commissions...`);
  for (const c of sqliteCommissions) {
    await Commission.findOneAndUpdate(
      { bookingId: c.bookingId },
      {
        $set: {
          _id: c.id,
          bookingId: c.bookingId,
          venueId: c.venueId,
          bookingAmount: c.bookingAmount,
          commissionType: c.commissionType,
          commissionRate: c.commissionRate,
          commissionAmount: c.commissionAmount,
          ownerAmount: c.ownerAmount,
          status: c.status,
        },
      },
      { upsert: true }
    );
  }

  // 12. Reviews & Favorites
  const sqliteReviews = readTableData("Review");
  console.log(`\n12. Syncing ${sqliteReviews.length} Reviews...`);
  for (const r of sqliteReviews) {
    await Review.findOneAndUpdate(
      { _id: r.id },
      {
        $set: {
          _id: r.id,
          venueId: r.venueId,
          userId: r.userId,
          bookingId: r.bookingId,
          userName: r.userName,
          rating: r.rating,
          comment: r.comment,
          reply: r.reply,
          replyDate: r.replyDate ? new Date(r.replyDate) : null,
          status: r.status,
          isVerified: Boolean(r.isVerified),
        },
      },
      { upsert: true }
    );
  }

  const sqliteFavorites = readTableData("Favorite");
  console.log(`Syncing ${sqliteFavorites.length} Favorites...`);
  for (const f of sqliteFavorites) {
    await Favorite.findOneAndUpdate(
      { userId: f.userId, venueId: f.venueId },
      { $set: { _id: f.id, userId: f.userId, venueId: f.venueId } },
      { upsert: true }
    );
  }

  // 13. Notifications & AuditLogs
  const sqliteNotifs = readTableData("Notification");
  console.log(`\n13. Syncing ${sqliteNotifs.length} Notifications...`);
  for (const n of sqliteNotifs) {
    await Notification.findOneAndUpdate(
      { _id: n.id },
      {
        $set: {
          _id: n.id,
          userId: n.userId,
          role: n.role,
          title: n.title,
          message: n.message,
          link: n.link,
          isRead: Boolean(n.isRead),
        },
      },
      { upsert: true }
    );
  }

  const sqliteAudit = readTableData("AuditLog");
  console.log(`Syncing ${sqliteAudit.length} Audit Logs...`);
  for (const a of sqliteAudit) {
    await AuditLog.findOneAndUpdate(
      { _id: a.id },
      {
        $set: {
          _id: a.id,
          userId: a.userId,
          userName: a.userName,
          userRole: a.userRole,
          action: a.action,
          entity: a.entity,
          entityId: a.entityId,
          oldValue: a.oldValue,
          newValue: a.newValue,
          ipAddress: a.ipAddress,
        },
      },
      { upsert: true }
    );
  }

  // 14. Enquiries (with activities, followUps, siteVisits, statusHistory)
  const sqliteEnquiries = readTableData("Enquiry");
  const sqliteServices = readTableData("EnquiryService");
  const sqliteStatusHist = readTableData("EnquiryStatusHistory");
  const sqliteActs = readTableData("EnquiryActivity");
  const sqliteFollowUps = readTableData("EnquiryFollowUp");
  const sqliteVisits = readTableData("SiteVisit");

  console.log(`\n14. Syncing ${sqliteEnquiries.length} Enquiries from SQLite...`);
  for (const eq of sqliteEnquiries) {
    const services = sqliteServices.filter((s) => s.enquiryId === eq.id).map((s) => s.name);
    const statusHistory = sqliteStatusHist
      .filter((h) => h.enquiryId === eq.id)
      .map((h) => ({ _id: h.id, status: h.status, note: h.note }));
    const activities = sqliteActs
      .filter((a) => a.enquiryId === eq.id)
      .map((a) => ({ _id: a.id, type: a.type, note: a.note, userId: a.userId, userName: a.userName }));
    const followUps = sqliteFollowUps
      .filter((f) => f.enquiryId === eq.id)
      .map((f) => ({
        _id: f.id,
        venueId: f.venueId,
        customerName: f.customerName,
        date: new Date(f.date),
        time: f.time,
        assignedToName: f.assignedToName,
        note: f.note,
        status: f.status,
      }));
    const siteVisits = sqliteVisits
      .filter((v) => v.enquiryId === eq.id)
      .map((v) => ({
        _id: v.id,
        venueId: v.venueId,
        customerName: v.customerName,
        date: new Date(v.date),
        time: v.time,
        assignedToName: v.assignedToName,
        notes: v.notes,
        status: v.status,
      }));

    const existingEnq = await Enquiry.findOne({ enquiryNumber: eq.enquiryNumber });
    if (existingEnq) {
      existingEnq.prismaEnquiryId = eq.id;
      existingEnq.status = eq.status;
      if (services.length > 0) existingEnq.services = services;
      if (statusHistory.length > 0) existingEnq.statusHistory = statusHistory as any;
      if (activities.length > 0) existingEnq.activities = activities as any;
      if (followUps.length > 0) existingEnq.followUps = followUps as any;
      if (siteVisits.length > 0) existingEnq.siteVisits = siteVisits as any;
      await existingEnq.save();
    } else {
      await Enquiry.create({
        _id: eq.id,
        prismaEnquiryId: eq.id,
        enquiryNumber: eq.enquiryNumber,
        userId: eq.userId,
        venueId: eq.venueId,
        venueName: eq.venueName,
        eventCategoryId: eq.eventCategoryId,
        customerName: eq.customerName,
        customerPhone: eq.customerPhone,
        customerEmail: eq.customerEmail,
        eventType: eq.eventType,
        eventDate: new Date(eq.eventDate),
        guestCount: eq.guestCount,
        preferredTime: eq.preferredTime,
        budget: eq.budget,
        message: eq.message,
        status: eq.status,
        services,
        statusHistory,
        activities,
        followUps,
        siteVisits,
      });
    }
  }

  console.log("\n=================================================");
  console.log("  MongoDB Atlas Seeding & Sync Complete!         ");
  console.log("=================================================");

  const stats = {
    users: await User.countDocuments(),
    venues: await Venue.countDocuments(),
    enquiries: await Enquiry.countDocuments(),
    quotations: await Quotation.countDocuments(),
    bookings: await Booking.countDocuments(),
    payments: await BookingPayment.countDocuments(),
    cities: await City.countDocuments(),
    categories: await VenueCategory.countDocuments(),
    vendors: await Vendor.countDocuments(),
    blogs: await BlogPost.countDocuments(),
  };

  console.log("Current MongoDB Atlas Collections Count:");
  console.table(stats);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
