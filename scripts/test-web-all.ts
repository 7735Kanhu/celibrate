/**
 * Celibrate Comprehensive End-to-End Web Test Suite
 * Tests all options for Customer & Venue Owner roles.
 */
import { connectMongo } from "../src/lib/mongodb";
import { Venue } from "../src/models";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

interface TestResult {
  category: "Customer" | "Venue Owner" | "Public Web";
  feature: string;
  endpoint: string;
  method: string;
  status: "PASSED" | "FAILED";
  httpCode?: number;
  details?: string;
  durationMs?: number;
}

const results: TestResult[] = [];

async function request(
  path: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: any;
    cookie?: string;
  } = {}
) {
  const { method = "GET", headers = {}, body, cookie } = options;
  const start = Date.now();

  const reqHeaders: Record<string, string> = {
    ...headers,
  };
  if (cookie) {
    reqHeaders["Cookie"] = cookie;
    const match = cookie.match(/celibrate_token=([^;]+)/);
    if (match) {
      reqHeaders["Authorization"] = `Bearer ${match[1]}`;
    }
  }
  if (body && typeof body === "object") {
    reqHeaders["Content-Type"] = "application/json";
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: reqHeaders,
    body: body ? JSON.stringify(body) : undefined,
  });

  const durationMs = Date.now() - start;
  let data: any = null;
  const contentType = res.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  } else {
    data = await res.text();
  }

  // Extract set-cookie if any
  const setCookie = res.headers.get("set-cookie");
  let tokenCookie = "";
  if (setCookie) {
    const match = setCookie.match(/celibrate_token=([^;]+)/);
    if (match) {
      tokenCookie = `celibrate_token=${match[1]}`;
    }
  }
  if (!tokenCookie && data?.token) {
    tokenCookie = `celibrate_token=${data.token}`;
  }
  if (!tokenCookie && data?.data?.token) {
    tokenCookie = `celibrate_token=${data.data.token}`;
  }

  return {
    status: res.status,
    ok: res.ok,
    data,
    cookie: tokenCookie,
    durationMs,
  };
}

function logTest(result: TestResult) {
  results.push(result);
  const badge = result.status === "PASSED" ? "✅ [PASS]" : "❌ [FAIL]";
  console.log(
    `${badge} [${result.category}] ${result.feature} (${result.method} ${result.endpoint}) -> ${result.httpCode} in ${result.durationMs}ms: ${result.details || ""}`
  );
}

async function runAllTests() {
  console.log("================================================================================");
  console.log("🚀 STARTING CELIBRATE FULL WEB OPTION VERIFICATION SUITE");
  console.log(`Target Base URL: ${BASE_URL}`);
  console.log(`Execution Time: ${new Date().toISOString()}`);
  console.log("================================================================================\n");

  // ---------------------------------------------------------------------------
  // 1. PUBLIC WEB PAGES & DISCOVERY TESTS
  // ---------------------------------------------------------------------------
  console.log("--- 1. TESTING PUBLIC WEB & CUSTOMER DISCOVERY ---");

  const publicPages = [
    { name: "Home Landing Page", path: "/" },
    { name: "Venues Listing Page", path: "/venues" },
    { name: "Venues Filtered by City & Category", path: "/venues?city=bhubaneswar&category=banquet-hall" },
    { name: "Venues Search Query", path: "/venues?search=Royal" },
    { name: "Venue Detail (Royal Celebration Mandap)", path: "/venues/royal-celebration-mandap-bhubaneswar" },
    { name: "Categories Directory", path: "/categories" },
    { name: "Cities Directory", path: "/cities" },
    { name: "Vendors Directory", path: "/vendors" },
    { name: "About Us Page", path: "/about" },
    { name: "Contact Page", path: "/contact" },
    { name: "Terms Page", path: "/terms" },
    { name: "Privacy Policy Page", path: "/privacy" },
  ];

  for (const page of publicPages) {
    try {
      const res = await request(page.path);
      const isOk = res.status >= 200 && res.status < 400;
      logTest({
        category: "Public Web",
        feature: page.name,
        endpoint: page.path,
        method: "GET",
        status: isOk ? "PASSED" : "FAILED",
        httpCode: res.status,
        durationMs: res.durationMs,
        details: isOk ? "Page rendered successfully" : "HTTP error",
      });
    } catch (err: any) {
      logTest({
        category: "Public Web",
        feature: page.name,
        endpoint: page.path,
        method: "GET",
        status: "FAILED",
        details: err.message,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 2. CUSTOMER AUTHENTICATION & INTERACTIVE FLOWS
  // ---------------------------------------------------------------------------
  console.log("\n--- 2. TESTING CUSTOMER FLOWS & OPTIONS ---");

  const testCustomerEmail = `customer.test.${Date.now()}@example.com`;
  const testCustomerPhone = "9876543219";
  const testCustomerName = "Deepak Mohanty";
  const testCustomerPass = "Customer@123";
  let customerCookie = "";
  let customerId = "";

  // 2.1 Customer Direct Registration
  try {
    const regRes = await request("/api/auth/register", {
      method: "POST",
      body: {
        name: testCustomerName,
        email: testCustomerEmail,
        phone: testCustomerPhone,
        password: testCustomerPass,
        confirmPassword: testCustomerPass,
        agreeTerms: true,
        city: "Bhubaneswar",
      },
    });

    const isSuccess = regRes.status === 201 || regRes.status === 200;
    logTest({
      category: "Customer",
      feature: "Customer Account Registration",
      endpoint: "/api/auth/register",
      method: "POST",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: regRes.status,
      durationMs: regRes.durationMs,
      details: isSuccess ? `Customer created (${testCustomerEmail})` : JSON.stringify(regRes.data),
    });
  } catch (err: any) {
    logTest({
      category: "Customer",
      feature: "Customer Account Registration",
      endpoint: "/api/auth/register",
      method: "POST",
      status: "FAILED",
      details: err.message,
    });
  }

  // 2.2 Customer Login
  try {
    const loginRes = await request("/api/auth/login", {
      method: "POST",
      body: {
        email: testCustomerEmail,
        password: testCustomerPass,
      },
    });

    const isSuccess = loginRes.status === 200 && loginRes.data?.success;
    if (isSuccess && loginRes.cookie) {
      customerCookie = loginRes.cookie;
      customerId = loginRes.data.data?.user?.id;
    }

    logTest({
      category: "Customer",
      feature: "Customer Authentication Login",
      endpoint: "/api/auth/login",
      method: "POST",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: loginRes.status,
      durationMs: loginRes.durationMs,
      details: isSuccess ? `Logged in as Customer (ID: ${customerId})` : JSON.stringify(loginRes.data),
    });
  } catch (err: any) {
    logTest({
      category: "Customer",
      feature: "Customer Authentication Login",
      endpoint: "/api/auth/login",
      method: "POST",
      status: "FAILED",
      details: err.message,
    });
  }

  // 2.3 Verify Current Session (/api/auth/me)
  try {
    const meRes = await request("/api/auth/me", {
      method: "GET",
      cookie: customerCookie,
    });

    const isSuccess = meRes.status === 200 && (meRes.data?.data?.user?.role === "CUSTOMER" || meRes.data?.user?.role === "CUSTOMER");
    const userName = meRes.data?.data?.user?.name || meRes.data?.user?.name;
    logTest({
      category: "Customer",
      feature: "Session Verification (/api/auth/me)",
      endpoint: "/api/auth/me",
      method: "GET",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: meRes.status,
      durationMs: meRes.durationMs,
      details: isSuccess ? `Session active for ${userName}` : "Session mismatch",
    });
  } catch (err: any) {
    logTest({
      category: "Customer",
      feature: "Session Verification",
      endpoint: "/api/auth/me",
      method: "GET",
      status: "FAILED",
      details: err.message,
    });
  }

  await connectMongo();
  // Find target venue for enquiries & favorites (Royal Celebration Mandap)
  const targetVenueDoc: any = await Venue.findOne({
    slug: "royal-celebration-mandap-bhubaneswar",
  }).lean();
  const targetVenue = targetVenueDoc ? { ...targetVenueDoc, id: String(targetVenueDoc._id) } : null;

  if (!targetVenue) {
    throw new Error("Target venue 'Royal Celebration Mandap' not found in database!");
  }

  // 2.4 Toggle Favorite
  try {
    const favAdd = await request("/api/favorites", {
      method: "POST",
      cookie: customerCookie,
      body: { venueId: targetVenue.id },
    });

    const favList = await request("/api/favorites", {
      method: "GET",
      cookie: customerCookie,
    });

    const isSuccess =
      favAdd.status === 200 &&
      favList.status === 200 &&
      Array.isArray(favList.data?.data?.favorites || favList.data?.favorites);

    logTest({
      category: "Customer",
      feature: "Save & Retrieve Favorite Venues",
      endpoint: "/api/favorites",
      method: "POST / GET",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: favAdd.status,
      durationMs: favAdd.durationMs + favList.durationMs,
      details: isSuccess ? `Saved ${targetVenue.name} to favorites` : "Favorite toggle failed",
    });
  } catch (err: any) {
    logTest({
      category: "Customer",
      feature: "Save & Retrieve Favorite Venues",
      endpoint: "/api/favorites",
      method: "POST",
      status: "FAILED",
      details: err.message,
    });
  }

  // 2.5 Submit Booking Enquiry
  let createdEnquiryId = "";
  let createdEnquiryNumber = "";

  try {
    const eventDate = new Date();
    eventDate.setDate(eventDate.getDate() + 45); // 45 days in future

    const enqPayload = {
      venueId: targetVenue.id,
      customerName: testCustomerName,
      customerPhone: testCustomerPhone,
      customerEmail: testCustomerEmail,
      eventType: "Wedding",
      eventDate: eventDate.toISOString().slice(0, 10),
      guestCount: 450,
      preferredTime: "Evening",
      budget: "₹1,50,000 - ₹2,50,000",
      services: ["Venue", "Catering", "Decoration"],
      message: "Looking for grand wedding setup with AC hall and parking for 100 cars.",
    };

    const enqRes = await request("/api/enquiries", {
      method: "POST",
      cookie: customerCookie,
      body: enqPayload,
    });

    const isSuccess = enqRes.status === 201 || enqRes.status === 200;
    if (isSuccess) {
      createdEnquiryId = enqRes.data?.data?.enquiryId || enqRes.data?.enquiryId || enqRes.data?.data?.enquiry?.id;
      createdEnquiryNumber = enqRes.data?.data?.enquiryNumber || enqRes.data?.enquiryNumber || enqRes.data?.data?.enquiry?.enquiryNumber;
    }

    logTest({
      category: "Customer",
      feature: "Submit Booking Enquiry Form",
      endpoint: "/api/enquiries",
      method: "POST",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: enqRes.status,
      durationMs: enqRes.durationMs,
      details: isSuccess
        ? `Created Enquiry #${createdEnquiryNumber} (ID: ${createdEnquiryId})`
        : JSON.stringify(enqRes.data),
    });
  } catch (err: any) {
    logTest({
      category: "Customer",
      feature: "Submit Booking Enquiry Form",
      endpoint: "/api/enquiries",
      method: "POST",
      status: "FAILED",
      details: err.message,
    });
  }

  // 2.6 Fetch Customer's Enquiries List
  try {
    const listRes = await request("/api/enquiries", {
      method: "GET",
      cookie: customerCookie,
    });

    const isSuccess = listRes.status === 200 && Array.isArray(listRes.data?.data?.enquiries || listRes.data?.enquiries);
    const count = (listRes.data?.data?.enquiries || listRes.data?.enquiries)?.length || 0;

    logTest({
      category: "Customer",
      feature: "Customer Enquiries History (My Enquiries)",
      endpoint: "/api/enquiries",
      method: "GET",
      status: isSuccess && count > 0 ? "PASSED" : "FAILED",
      httpCode: listRes.status,
      durationMs: listRes.durationMs,
      details: `Retrieved ${count} enquiries for customer`,
    });
  } catch (err: any) {
    logTest({
      category: "Customer",
      feature: "Customer Enquiries History",
      endpoint: "/api/enquiries",
      method: "GET",
      status: "FAILED",
      details: err.message,
    });
  }

  // 2.7 Fetch Specific Enquiry Tracking Details
  if (createdEnquiryId) {
    try {
      const detailRes = await request(`/api/enquiries/${createdEnquiryId}`, {
        method: "GET",
        cookie: customerCookie,
      });

      const isSuccess = detailRes.status === 200 && detailRes.data?.data?.enquiry?.id === createdEnquiryId;
      logTest({
        category: "Customer",
        feature: "Customer Enquiry Real-time Tracker",
        endpoint: `/api/enquiries/${createdEnquiryId}`,
        method: "GET",
        status: isSuccess ? "PASSED" : "FAILED",
        httpCode: detailRes.status,
        durationMs: detailRes.durationMs,
        details: isSuccess
          ? `Status: ${detailRes.data.data.enquiry.status}, Venue: ${detailRes.data.data.enquiry.venue.name}`
          : "Tracking fetch failed",
      });
    } catch (err: any) {
      logTest({
        category: "Customer",
        feature: "Customer Enquiry Real-time Tracker",
        endpoint: `/api/enquiries/${createdEnquiryId}`,
        method: "GET",
        status: "FAILED",
        details: err.message,
      });
    }
  }

  // 2.8 Customer Notifications
  try {
    const notifRes = await request("/api/notifications", {
      method: "GET",
      cookie: customerCookie,
    });

    const isSuccess = notifRes.status === 200;
    logTest({
      category: "Customer",
      feature: "Customer Alerts & Notifications",
      endpoint: "/api/notifications",
      method: "GET",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: notifRes.status,
      durationMs: notifRes.durationMs,
      details: isSuccess ? "Notification inbox verified" : "Failed",
    });
  } catch (err: any) {
    logTest({
      category: "Customer",
      feature: "Customer Alerts & Notifications",
      endpoint: "/api/notifications",
      method: "GET",
      status: "FAILED",
      details: err.message,
    });
  }

  // 2.9 Customer Profile Update
  try {
    const profRes = await request("/api/profile", {
      method: "PATCH",
      cookie: customerCookie,
      body: {
        name: "Deepak Mohanty (Updated)",
        email: testCustomerEmail,
        phone: testCustomerPhone,
        city: "Cuttack",
      },
    });

    const isSuccess = profRes.status === 200 && (profRes.data?.user || profRes.data?.success);
    logTest({
      category: "Customer",
      feature: "Customer Profile Edit & Update",
      endpoint: "/api/profile",
      method: "PATCH",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: profRes.status,
      durationMs: profRes.durationMs,
      details: isSuccess ? "Updated customer city & name" : JSON.stringify(profRes.data),
    });
  } catch (err: any) {
    logTest({
      category: "Customer",
      feature: "Customer Profile Edit & Update",
      endpoint: "/api/profile",
      method: "PUT",
      status: "FAILED",
      details: err.message,
    });
  }

  // 2.10 Customer Web Pages Rendering
  const customerWebPages = [
    { name: "My Enquiries Page", path: "/my-enquiries" },
    { name: "Customer Favorites Page", path: "/favorites" },
    { name: "Customer Profile Page", path: "/profile" },
    { name: "Customer Notifications Page", path: "/notifications" },
    { name: "Enquiry Success Page", path: `/enquiry/success?enquiryNumber=${createdEnquiryNumber}` },
  ];

  for (const page of customerWebPages) {
    try {
      const pageRes = await request(page.path, { cookie: customerCookie });
      const isOk = pageRes.status >= 200 && pageRes.status < 400;
      logTest({
        category: "Customer",
        feature: `Render ${page.name}`,
        endpoint: page.path,
        method: "GET",
        status: isOk ? "PASSED" : "FAILED",
        httpCode: pageRes.status,
        durationMs: pageRes.durationMs,
        details: isOk ? "Rendered with authenticated session" : "Render failed",
      });
    } catch (err: any) {
      logTest({
        category: "Customer",
        feature: `Render ${page.name}`,
        endpoint: page.path,
        method: "GET",
        status: "FAILED",
        details: err.message,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 3. VENUE OWNER AUTHENTICATION & PORTAL MANAGEMENT
  // ---------------------------------------------------------------------------
  console.log("\n--- 3. TESTING VENUE OWNER PORTAL & MANAGEMENT OPTIONS ---");

  let ownerCookie = "";
  let ownerUserId = "";

  // 3.1 Venue Owner Login
  try {
    const ownerLogin = await request("/api/auth/login", {
      method: "POST",
      body: {
        email: "owner@celibrate.demo",
        password: "Owner@123",
      },
    });

    const isSuccess = ownerLogin.status === 200 && ownerLogin.data?.success;
    if (isSuccess && ownerLogin.cookie) {
      ownerCookie = ownerLogin.cookie;
      ownerUserId = ownerLogin.data?.data?.user?.id;
    }

    logTest({
      category: "Venue Owner",
      feature: "Venue Owner Authentication Login",
      endpoint: "/api/auth/login",
      method: "POST",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: ownerLogin.status,
      durationMs: ownerLogin.durationMs,
      details: isSuccess ? `Authenticated as Rajesh Kumar (Role: VENUE_OWNER)` : "Login failed",
    });
  } catch (err: any) {
    logTest({
      category: "Venue Owner",
      feature: "Venue Owner Authentication Login",
      endpoint: "/api/auth/login",
      method: "POST",
      status: "FAILED",
      details: err.message,
    });
  }

  // 3.2 Owner Dashboard Analytics
  try {
    const dashRes = await request("/api/owner/dashboard", {
      method: "GET",
      cookie: ownerCookie,
    });

    const isSuccess = dashRes.status === 200 && dashRes.data?.success;
    const stats = dashRes.data?.data?.stats;
    const venuesList = dashRes.data?.data?.venues || [];

    logTest({
      category: "Venue Owner",
      feature: "Owner Dashboard Analytics & KPIs",
      endpoint: "/api/owner/dashboard",
      method: "GET",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: dashRes.status,
      durationMs: dashRes.durationMs,
      details: isSuccess
        ? `Owned Venues: ${venuesList.length}, Enquiries: ${stats?.newEnquiries}, Confirmed: ${stats?.confirmedBookings}`
        : "Failed to load dashboard metrics",
    });
  } catch (err: any) {
    logTest({
      category: "Venue Owner",
      feature: "Owner Dashboard Analytics & KPIs",
      endpoint: "/api/owner/dashboard",
      method: "GET",
      status: "FAILED",
      details: err.message,
    });
  }

  // 3.3 Venue Details Retrieval & Multi-venue switcher
  try {
    const venueRes = await request(`/api/owner/venue?venueId=${targetVenue.id}`, {
      method: "GET",
      cookie: ownerCookie,
    });

    const isSuccess = venueRes.status === 200 && venueRes.data?.success;
    logTest({
      category: "Venue Owner",
      feature: "Venue Profile Management (/api/owner/venue)",
      endpoint: `/api/owner/venue?venueId=${targetVenue.id}`,
      method: "GET",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: venueRes.status,
      durationMs: venueRes.durationMs,
      details: isSuccess ? `Active Venue: ${venueRes.data?.data?.venue?.name}` : "Fetch failed",
    });
  } catch (err: any) {
    logTest({
      category: "Venue Owner",
      feature: "Venue Profile Management",
      endpoint: `/api/owner/venue`,
      method: "GET",
      status: "FAILED",
      details: err.message,
    });
  }

  // 3.4 Amenities Management (GET and Update)
  try {
    const amenGet = await request(`/api/owner/amenities?venueId=${targetVenue.id}`, {
      method: "GET",
      cookie: ownerCookie,
    });

    const updateAmenities = ["AC", "Parking", "Generator", "Kitchen", "Bridal Room", "Stage", "Wi-Fi", "Lift"];
    const amenPost = await request("/api/owner/amenities", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        venueId: targetVenue.id,
        selectedAmenities: updateAmenities,
      },
    });

    const isSuccess = amenGet.status === 200 && (amenPost.status === 200 || amenPost.status === 201);
    logTest({
      category: "Venue Owner",
      feature: "Venue Amenities Configuration",
      endpoint: "/api/owner/amenities",
      method: "GET / POST",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: amenPost.status,
      durationMs: amenGet.durationMs + amenPost.durationMs,
      details: isSuccess ? `Synchronized ${updateAmenities.length} standard amenities` : "Amenities update failed",
    });
  } catch (err: any) {
    logTest({
      category: "Venue Owner",
      feature: "Venue Amenities Configuration",
      endpoint: "/api/owner/amenities",
      method: "POST",
      status: "FAILED",
      details: err.message,
    });
  }

  // 3.5 Packages Management (Create, Fetch, Delete)
  let testPackageId = "";
  try {
    const pkgCreate = await request("/api/owner/packages", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        venueId: targetVenue.id,
        name: "Test VIP Winter Wedding Special",
        price: 225000,
        guestLimit: 500,
        description: "Special seasonal wedding package with full hall and complimentary lighting",
        includes: ["Full AC Hall", "Bridal Suite", "Stage LED Backdrop", "Valet Parking"],
      },
    });

    const isCreateOk = pkgCreate.status === 200 || pkgCreate.status === 201;
    if (isCreateOk) {
      testPackageId = pkgCreate.data?.data?.package?.id;
    }

    const pkgList = await request(`/api/owner/packages?venueId=${targetVenue.id}`, {
      method: "GET",
      cookie: ownerCookie,
    });

    logTest({
      category: "Venue Owner",
      feature: "Venue Packages CRUD (Create & List)",
      endpoint: "/api/owner/packages",
      method: "POST / GET",
      status: isCreateOk && pkgList.status === 200 ? "PASSED" : "FAILED",
      httpCode: pkgCreate.status,
      durationMs: pkgCreate.durationMs + pkgList.durationMs,
      details: isCreateOk ? `Created package #${testPackageId} (Price: ₹2,25,000)` : "Package create failed",
    });

    // Clean up test package
    if (testPackageId) {
      await request(`/api/owner/packages?id=${testPackageId}`, {
        method: "DELETE",
        cookie: ownerCookie,
      });
    }
  } catch (err: any) {
    logTest({
      category: "Venue Owner",
      feature: "Venue Packages CRUD",
      endpoint: "/api/owner/packages",
      method: "POST",
      status: "FAILED",
      details: err.message,
    });
  }

  // 3.6 Photo Gallery Management
  try {
    const galleryGet = await request(`/api/owner/gallery?venueId=${targetVenue.id}`, {
      method: "GET",
      cookie: ownerCookie,
    });

    const galleryAdd = await request("/api/owner/gallery", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        venueId: targetVenue.id,
        url: "https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=1200",
        category: "Decoration",
        caption: "Royal Wedding Grand Stage Setup",
        isPrimary: false,
      },
    });

    const isSuccess = galleryGet.status === 200 && (galleryAdd.status === 200 || galleryAdd.status === 201);
    const addedImageId = galleryAdd.data?.data?.image?.id;

    logTest({
      category: "Venue Owner",
      feature: "Gallery Management (Upload & Organize)",
      endpoint: "/api/owner/gallery",
      method: "GET / POST",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: galleryAdd.status,
      durationMs: galleryGet.durationMs + galleryAdd.durationMs,
      details: isSuccess ? `Added image ID #${addedImageId} to category 'Decoration'` : "Gallery error",
    });

    // Delete the test image to keep clean
    if (addedImageId) {
      await request(`/api/owner/gallery?id=${addedImageId}`, {
        method: "DELETE",
        cookie: ownerCookie,
      });
    }
  } catch (err: any) {
    logTest({
      category: "Venue Owner",
      feature: "Gallery Management",
      endpoint: "/api/owner/gallery",
      method: "POST",
      status: "FAILED",
      details: err.message,
    });
  }

  // 3.7 Enquiries Management (Owner Pipeline & Lead Status Update)
  try {
    const ownerEnqList = await request("/api/enquiries", {
      method: "GET",
      cookie: ownerCookie,
    });

    const isSuccess = ownerEnqList.status === 200;
    const allOwnerEnquiries = ownerEnqList.data?.data?.enquiries || ownerEnqList.data?.enquiries || [];
    const foundTargetEnq = allOwnerEnquiries.find(
      (e: any) => e.id === createdEnquiryId || e.enquiryNumber === createdEnquiryNumber
    );

    logTest({
      category: "Venue Owner",
      feature: "Enquiry Leads Pipeline (Owner View)",
      endpoint: "/api/enquiries",
      method: "GET",
      status: isSuccess && !!foundTargetEnq ? "PASSED" : "FAILED",
      httpCode: ownerEnqList.status,
      durationMs: ownerEnqList.durationMs,
      details: foundTargetEnq
        ? `Found incoming enquiry #${createdEnquiryNumber} from ${foundTargetEnq.customerName}`
        : "Target enquiry not found in pipeline",
    });

    // Owner View Enquiry Detail
    if (createdEnquiryId) {
      const viewDetail = await request(`/api/enquiries/${createdEnquiryId}`, {
        method: "GET",
        cookie: ownerCookie,
      });

      logTest({
        category: "Venue Owner",
        feature: "Owner Lead Inspection & Contact Details",
        endpoint: `/api/enquiries/${createdEnquiryId}`,
        method: "GET",
        status: viewDetail.status === 200 ? "PASSED" : "FAILED",
        httpCode: viewDetail.status,
        durationMs: viewDetail.durationMs,
        details: viewDetail.status === 200 ? `Lead inspected (Status: ${viewDetail.data?.data?.enquiry?.status})` : "Inspection failed",
      });
    }
  } catch (err: any) {
    logTest({
      category: "Venue Owner",
      feature: "Enquiry Leads Pipeline",
      endpoint: "/api/enquiries",
      method: "GET / PUT",
      status: "FAILED",
      details: err.message,
    });
  }

  // 3.8 Formal Quotation Generation
  let quotationId = "";
  let quotationNumber = "";
  const uniqueDaysAhead = 120 + Math.floor(Math.random() * 200);
  const bookingEventDate = new Date(Date.now() + uniqueDaysAhead * 86400000);
  const eventDateStr = bookingEventDate.toISOString().slice(0, 10);

  try {
    const quotePayload = {
      enquiryId: createdEnquiryId || undefined,
      venueId: targetVenue.id,
      customerName: testCustomerName,
      customerPhone: testCustomerPhone,
      customerEmail: testCustomerEmail,
      eventType: "Wedding",
      eventDate: eventDateStr,
      guestCount: 450,
      validUntil: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
      items: [
        {
          category: "Venue",
          name: "Main AC Banquet Hall + Royal Mandap",
          quantity: 1,
          unitPrice: 150000,
          discount: 10000,
          tax: 0,
          total: 140000,
        },
        {
          category: "Catering",
          name: "Premium Buffet (Veg & Non-Veg)",
          quantity: 450,
          unitPrice: 600,
          discount: 0,
          tax: 0,
          total: 270000,
        },
        {
          category: "Decoration",
          name: "Fresh Floral Stage & Entrance Theme",
          quantity: 1,
          unitPrice: 40000,
          discount: 0,
          tax: 0,
          total: 40000,
        },
      ],
      subtotal: 450000,
      discount: 10000,
      tax: 0,
      total: 450000,
      notes: "Includes complimentary bridal suite and generator fuel backup.",
      terms: "25% advance required to block the date. Balance payable 48 hours prior to event.",
    };

    const quoteRes = await request("/api/quotations", {
      method: "POST",
      cookie: ownerCookie,
      body: quotePayload,
    });

    const isSuccess = quoteRes.status === 201 || quoteRes.status === 200;
    if (isSuccess) {
      quotationId = quoteRes.data?.data?.quotation?.id || quoteRes.data?.quotation?.id;
      quotationNumber = quoteRes.data?.data?.quotation?.quotationNumber || quoteRes.data?.quotation?.quotationNumber;
    }

    logTest({
      category: "Venue Owner",
      feature: "Formal Quotation Builder & Dispatch",
      endpoint: "/api/quotations",
      method: "POST",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: quoteRes.status,
      durationMs: quoteRes.durationMs,
      details: isSuccess
        ? `Generated Quotation #${quotationNumber} (Total: ₹4,50,000)`
        : JSON.stringify(quoteRes.data),
    });
  } catch (err: any) {
    logTest({
      category: "Venue Owner",
      feature: "Formal Quotation Builder & Dispatch",
      endpoint: "/api/quotations",
      method: "POST",
      status: "FAILED",
      details: err.message,
    });
  }

  // 3.9 Booking Conversion & Confirmation
  let bookingId = "";
  let bookingNumber = "";
  try {
    const bookingPayload = {
      enquiryId: createdEnquiryId || undefined,
      quotationId: quotationId || undefined,
      venueId: targetVenue.id,
      customerName: testCustomerName,
      customerPhone: testCustomerPhone,
      customerEmail: testCustomerEmail,
      eventType: "Wedding",
      eventDate: eventDateStr,
      timeSlot: "Evening",
      guestCount: 450,
      totalAmount: 450000,
      advanceAmount: 100000,
      paymentMethod: "UPI",
      referenceNumber: "UPI-TXN-98765432",
      specialNotes: "Customer booked via owner quotation. Advance received.",
    };

    const bookingRes = await request("/api/bookings", {
      method: "POST",
      cookie: ownerCookie,
      body: bookingPayload,
    });

    const isSuccess = bookingRes.status === 201 || bookingRes.status === 200;
    if (isSuccess) {
      bookingId = bookingRes.data?.data?.booking?.id || bookingRes.data?.booking?.id;
      bookingNumber = bookingRes.data?.data?.booking?.bookingNumber || bookingRes.data?.booking?.bookingNumber;
    }

    logTest({
      category: "Venue Owner",
      feature: "Enquiry-to-Booking Conversion & Lock",
      endpoint: "/api/bookings",
      method: "POST",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: bookingRes.status,
      durationMs: bookingRes.durationMs,
      details: isSuccess
        ? `Confirmed Booking #${bookingNumber} (Advance: ₹1,00,000, Balance: ₹3,50,000)`
        : JSON.stringify(bookingRes.data),
    });
  } catch (err: any) {
    logTest({
      category: "Venue Owner",
      feature: "Enquiry-to-Booking Conversion",
      endpoint: "/api/bookings",
      method: "POST",
      status: "FAILED",
      details: err.message,
    });
  }

  // 3.10 Payments & Financial Transactions (Record 2nd Payment)
  try {
    if (bookingId) {
      const payRes = await request("/api/payments", {
        method: "POST",
        cookie: ownerCookie,
        body: {
          bookingId,
          amount: 50000,
          paymentMethod: "BANK_TRANSFER",
          paymentType: "SECOND_PAYMENT",
          referenceNumber: "IMPS202611270098",
          notes: "Second milestone installment paid via NetBanking",
        },
      });

      const isSuccess = payRes.status === 200 || payRes.status === 201;
      const receiptNo = payRes.data?.data?.payment?.receiptNumber || payRes.data?.payment?.receiptNumber;

      logTest({
        category: "Venue Owner",
        feature: "Payment Recording & Receipt Generation",
        endpoint: "/api/payments",
        method: "POST",
        status: isSuccess ? "PASSED" : "FAILED",
        httpCode: payRes.status,
        durationMs: payRes.durationMs,
        details: isSuccess
          ? `Generated Receipt #${receiptNo} for ₹50,000 (New Total Paid: ₹1,50,000)`
          : JSON.stringify(payRes.data),
      });

      // Fetch payments list
      const payList = await request(`/api/payments?venueId=${targetVenue.id}`, {
        method: "GET",
        cookie: ownerCookie,
      });

      logTest({
        category: "Venue Owner",
        feature: "Payments Ledger & History",
        endpoint: `/api/payments?venueId=${targetVenue.id}`,
        method: "GET",
        status: payList.status === 200 ? "PASSED" : "FAILED",
        httpCode: payList.status,
        durationMs: payList.durationMs,
        details: payList.status === 200 ? "Retrieved ledger transactions" : "Ledger error",
      });
    }
  } catch (err: any) {
    logTest({
      category: "Venue Owner",
      feature: "Payment Recording",
      endpoint: "/api/payments",
      method: "POST",
      status: "FAILED",
      details: err.message,
    });
  }

  // 3.11 Customer Directory Management
  try {
    const custRes = await request(`/api/owner/customers?venueId=${targetVenue.id}`, {
      method: "GET",
      cookie: ownerCookie,
    });

    const isSuccess = custRes.status === 200 && custRes.data?.success;
    const custCount = custRes.data?.data?.customers?.length || 0;

    logTest({
      category: "Venue Owner",
      feature: "Customer CRM Directory",
      endpoint: `/api/owner/customers?venueId=${targetVenue.id}`,
      method: "GET",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: custRes.status,
      durationMs: custRes.durationMs,
      details: isSuccess ? `Directory listed ${custCount} past and active customers` : "Failed",
    });
  } catch (err: any) {
    logTest({
      category: "Venue Owner",
      feature: "Customer CRM Directory",
      endpoint: "/api/owner/customers",
      method: "GET",
      status: "FAILED",
      details: err.message,
    });
  }

  // 3.12 Reviews Management & Owner Reply
  try {
    const reviewRes = await request(`/api/owner/reviews?venueId=${targetVenue.id}`, {
      method: "GET",
      cookie: ownerCookie,
    });

    const isSuccess = reviewRes.status === 200;
    const reviews = reviewRes.data?.data?.reviews || [];

    if (reviews.length > 0) {
      const firstReview = reviews[0];
      const replyRes = await request("/api/owner/reviews", {
        method: "PATCH",
        cookie: ownerCookie,
        body: {
          reviewId: firstReview.id,
          reply: "Thank you for celebrating with us! We look forward to hosting your future events.",
        },
      });

      logTest({
        category: "Venue Owner",
        feature: "Customer Reviews & Owner Feedback Response",
        endpoint: "/api/owner/reviews",
        method: "GET / PATCH",
        status: isSuccess && replyRes.status === 200 ? "PASSED" : "FAILED",
        httpCode: replyRes.status,
        durationMs: reviewRes.durationMs + replyRes.durationMs,
        details: "Fetched reviews and submitted owner response",
      });
    } else {
      logTest({
        category: "Venue Owner",
        feature: "Customer Reviews Management",
        endpoint: "/api/owner/reviews",
        method: "GET",
        status: isSuccess ? "PASSED" : "FAILED",
        httpCode: reviewRes.status,
        durationMs: reviewRes.durationMs,
        details: "Reviews list retrieved (0 reviews for venue)",
      });
    }
  } catch (err: any) {
    logTest({
      category: "Venue Owner",
      feature: "Customer Reviews Management",
      endpoint: "/api/owner/reviews",
      method: "GET",
      status: "FAILED",
      details: err.message,
    });
  }

  // 3.13 Owner Business Reports & Analytics
  try {
    const reportRes = await request(`/api/owner/reports?venueId=${targetVenue.id}`, {
      method: "GET",
      cookie: ownerCookie,
    });

    const isSuccess = reportRes.status === 200 && reportRes.data?.success;
    logTest({
      category: "Venue Owner",
      feature: "Business Reports & Financial Analytics",
      endpoint: `/api/owner/reports?venueId=${targetVenue.id}`,
      method: "GET",
      status: isSuccess ? "PASSED" : "FAILED",
      httpCode: reportRes.status,
      durationMs: reportRes.durationMs,
      details: isSuccess ? "Aggregated revenue, conversions, and expense figures" : "Report error",
    });
  } catch (err: any) {
    logTest({
      category: "Venue Owner",
      feature: "Business Reports & Financial Analytics",
      endpoint: "/api/owner/reports",
      method: "GET",
      status: "FAILED",
      details: err.message,
    });
  }

  // 3.14 Venue Owner Web Interface Pages Rendering
  const ownerWebPages = [
    { name: "Owner Dashboard Page", path: "/owner/dashboard" },
    { name: "Owner Venue Profile Page", path: "/owner/venue" },
    { name: "Owner Packages Page", path: "/owner/packages" },
    { name: "Owner Gallery Page", path: "/owner/gallery" },
    { name: "Owner Amenities Page", path: "/owner/amenities" },
    { name: "Owner Calendar Page", path: "/owner/calendar" },
    { name: "Owner Bookings Page", path: "/owner/bookings" },
    { name: "Owner Enquiries Page", path: "/owner/enquiries" },
    { name: "Owner Quotations Page", path: "/owner/quotations" },
    { name: "Owner Payments Page", path: "/owner/payments" },
    { name: "Owner Customers Page", path: "/owner/customers" },
    { name: "Owner Reviews Page", path: "/owner/reviews" },
    { name: "Owner Reports Page", path: "/owner/reports" },
    { name: "Owner Settings Page", path: "/owner/settings" },
  ];

  for (const page of ownerWebPages) {
    try {
      const pageRes = await request(page.path, { cookie: ownerCookie });
      const isOk = pageRes.status >= 200 && pageRes.status < 400;
      logTest({
        category: "Venue Owner",
        feature: `Render ${page.name}`,
        endpoint: page.path,
        method: "GET",
        status: isOk ? "PASSED" : "FAILED",
        httpCode: pageRes.status,
        durationMs: pageRes.durationMs,
        details: isOk ? "Rendered with Venue Owner authenticated session" : "Render failed",
      });
    } catch (err: any) {
      logTest({
        category: "Venue Owner",
        feature: `Render ${page.name}`,
        endpoint: page.path,
        method: "GET",
        status: "FAILED",
        details: err.message,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // SUMMARY REPORT
  // ---------------------------------------------------------------------------
  console.log("\n================================================================================");
  console.log("📊 TEST EXECUTION SUMMARY REPORT");
  console.log("================================================================================");

  const passed = results.filter((r) => r.status === "PASSED").length;
  const failed = results.filter((r) => r.status === "FAILED").length;
  const total = results.length;
  const passRate = ((passed / total) * 100).toFixed(1);

  console.log(`Total Scenarios Tested : ${total}`);
  console.log(`Passed Scenarios       : ${passed} ✅`);
  console.log(`Failed Scenarios       : ${failed} ${failed > 0 ? "❌" : ""}`);
  console.log(`Success Rate           : ${passRate}%\n`);

  const categoryStats = ["Public Web", "Customer", "Venue Owner"] as const;
  for (const cat of categoryStats) {
    const catResults = results.filter((r) => r.category === cat);
    const catPassed = catResults.filter((r) => r.status === "PASSED").length;
    console.log(`- ${cat.padEnd(14)}: ${catPassed}/${catResults.length} passed (${((catPassed / catResults.length) * 100).toFixed(0)}%)`);
  }

  console.log("================================================================================\n");

  return { total, passed, failed, passRate, results };
}

runAllTests()
  .then((summary) => {
    if (summary.failed > 0) {
      console.warn(`Completed with ${summary.failed} failed tests.`);
      process.exit(1);
    } else {
      console.log("🎉 ALL TESTS EXECUTED AND PASSED SUCCESSFULLY!");
      process.exit(0);
    }
  })
  .catch((err) => {
    console.error("Fatal Test Suite Error:", err);
    process.exit(1);
  });
