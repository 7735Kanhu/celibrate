import { signToken } from "../src/lib/auth";
import { connectMongo } from "../src/lib/mongodb";
import { User } from "../src/models";

class CDP {
  private ws!: WebSocket;
  private id = 0;
  private callbacks = new Map<number, (res: any) => void>();

  async connect(wsUrl: string) {
    return new Promise<void>((resolve, reject) => {
      this.ws = new (globalThis as any).WebSocket(wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = (e) => reject(e);
      this.ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && this.callbacks.has(msg.id)) {
          const cb = this.callbacks.get(msg.id)!;
          this.callbacks.delete(msg.id);
          cb(msg.result);
        }
      };
    });
  }

  send(method: string, params: any = {}): Promise<any> {
    return new Promise((resolve) => {
      const id = ++this.id;
      this.callbacks.set(id, resolve);
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.ws.close();
  }
}

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function runLiveDemo() {
  console.log("Connecting to live visible Google Chrome on port 9222...");

  const res = await fetch("http://127.0.0.1:9222/json/list");
  const tabs = await res.json();
  const pageTab = tabs.find((t: any) => t.type === "page" && t.url.includes("localhost:3000")) || tabs.find((t: any) => t.type === "page");

  if (!pageTab) {
    throw new Error("No open browser tab found!");
  }

  console.log(`Attached to tab: ${pageTab.title} (${pageTab.url})`);
  const cdp = new CDP();
  await cdp.connect(pageTab.webSocketDebuggerUrl);

  await cdp.send("Page.enable");
  await cdp.send("Network.enable");

  await connectMongo();
  // Get Owner and Customer tokens
  const ownerUser: any = await User.findOne({ email: "owner@celibrate.demo" }).lean();
  if (!ownerUser) throw new Error("Owner user not found!");

  const customerUser: any = await User.findOne({ role: "CUSTOMER" }).lean();

  const ownerToken = signToken({
    userId: ownerUser.prismaId || String(ownerUser._id),
    email: ownerUser.email,
    role: "VENUE_OWNER",
  });

  const customerToken = customerUser
    ? signToken({
        userId: customerUser.id,
        email: customerUser.email,
        role: "CUSTOMER",
      })
    : "";

  async function injectHUD(step: number, title: string, desc: string) {
    const expr = `
      (function() {
        let hud = document.getElementById("celibrate-live-hud");
        if (!hud) {
          hud = document.createElement("div");
          hud.id = "celibrate-live-hud";
          hud.style.cssText = "position: fixed; top: 20px; left: 50%; transform: translateX(-50%); background: #0f172a; color: white; padding: 12px 28px; border-radius: 9999px; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.5), 0 0 0 2px #e11d48; z-index: 999999; display: flex; align-items: center; gap: 14px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 14px; pointer-events: none; transition: all 0.4s ease;";
          document.body.appendChild(hud);
        }
        hud.innerHTML = "<span style='background:#e11d48; color:white; font-weight:800; padding:3px 10px; border-radius:12px; font-size:11px; letter-spacing:0.5px;'>STEP ${step}</span> <span style='font-weight:700; color:#f8fafc; font-size:15px;'>${title}</span> <span style='color:#cbd5e1; font-size:13px;'>• ${desc}</span>";
        hud.style.opacity = "1";
      })()
    `;
    await cdp.send("Runtime.evaluate", { expression: expr });
  }

  async function smoothScroll(y: number, duration = 800) {
    const expr = `
      window.scrollTo({ top: ${y}, behavior: 'smooth' });
    `;
    await cdp.send("Runtime.evaluate", { expression: expr });
    await sleep(duration);
  }

  async function goTo(url: string, cookieToken?: string, waitMs = 2000) {
    if (cookieToken) {
      await cdp.send("Network.setCookie", {
        name: "celibrate_token",
        value: cookieToken,
        domain: "localhost",
        path: "/",
        httpOnly: true,
      });
    } else {
      await cdp.send("Network.clearBrowserCookies");
    }
    await cdp.send("Page.navigate", { url });
    await sleep(waitMs);
  }

  console.log("\n=======================================================");
  console.log("🎬 STARTING LIVE WEB DEMONSTRATION IN GOOGLE CHROME");
  console.log("=======================================================\n");

  // -------------------------------------------------------------
  // PART 1: CUSTOMER JOURNEY
  // -------------------------------------------------------------

  // Step 1: Home Page
  console.log("Step 1: Home Landing Page");
  await goTo("http://localhost:3000", undefined, 1800);
  await injectHUD(1, "Customer Discovery", "Explore Search Bar & Featured Celebration Venues");
  await sleep(1500);
  await smoothScroll(600, 1500);
  await smoothScroll(1200, 1500);
  await smoothScroll(0, 1000);

  // Step 2: Search & Filter
  console.log("Step 2: Venues Search & Filter");
  await goTo("http://localhost:3000/venues?city=bhubaneswar&category=banquet-hall", undefined, 2000);
  await injectHUD(2, "Dynamic Filters", "Filtered by City: Bhubaneswar & Category: Banquet Hall");
  await sleep(1500);
  await smoothScroll(400, 1500);
  await smoothScroll(0, 800);

  // Step 3: Venue Details Page
  console.log("Step 3: Royal Celebration Mandap Detail");
  await goTo("http://localhost:3000/venues/royal-celebration-mandap-bhubaneswar", undefined, 2000);
  await injectHUD(3, "Venue Showcase", "500 Capacity, Categorized Galleries & Tiered Packages");
  await sleep(1500);
  await smoothScroll(500, 1500); // Specs
  await smoothScroll(1100, 1500); // Packages
  await smoothScroll(1600, 1500); // Reviews & Amenities
  await smoothScroll(0, 800);

  // Step 4: Enquiry Submission Form
  console.log("Step 4: Enquiry Submission Form");
  await goTo("http://localhost:3000/enquiry", undefined, 1800);
  await injectHUD(4, "Zero-Friction Enquiry", "Auto-provisions Customer Account (Email + Phone Password)");
  await sleep(2500);

  // Step 5: Customer My Enquiries (Authenticated)
  if (customerToken) {
    console.log("Step 5: Customer Enquiry Tracking");
    await goTo("http://localhost:3000/my-enquiries", customerToken, 1800);
    await injectHUD(5, "Customer Enquiry Tracker", "Live status updates & review formal quotation proposals");
    await sleep(2500);
  }

  // -------------------------------------------------------------
  // PART 2: VENUE OWNER PORTAL
  // -------------------------------------------------------------

  // Step 6: Owner Login
  console.log("Step 6: Venue Owner Sign In");
  await goTo("http://localhost:3000/login", undefined, 1500);
  await injectHUD(6, "Venue Owner Authentication", "Signing in as Rajesh Kumar (owner@celibrate.demo)");
  await sleep(2000);

  // Step 7: Owner Dashboard
  console.log("Step 7: Venue Owner Dashboard");
  await goTo("http://localhost:3000/owner/dashboard", ownerToken, 2200);
  await injectHUD(7, "Operational Dashboard", "Real-Time KPIs, Revenue Stats & Multi-Venue Switcher");
  await sleep(1500);
  await smoothScroll(400, 1500);
  await smoothScroll(0, 800);

  // Step 8: Enquiries CRM Pipeline
  console.log("Step 8: Enquiries CRM");
  await goTo("http://localhost:3000/owner/enquiries", ownerToken, 2000);
  await injectHUD(8, "Lead CRM Pipeline", "1-Click WhatsApp & Direct Phone Call buttons");
  await sleep(1500);
  await smoothScroll(300, 1200);

  // Step 9: Formal Quotations Builder
  console.log("Step 9: Quotations Builder");
  await goTo("http://localhost:3000/owner/quotations", ownerToken, 2000);
  await injectHUD(9, "Quotation Builder", "Itemized proposals with Catering, Decor & Milestone terms");
  await sleep(2000);

  // Step 10: Event Availability Calendar
  console.log("Step 10: Event Availability Calendar");
  await goTo("http://localhost:3000/owner/calendar", ownerToken, 2000);
  await injectHUD(10, "Event Calendar", "Morning, Evening & Full-Day slot management");
  await sleep(2000);

  // Step 11: Confirmed Bookings
  console.log("Step 11: Confirmed Bookings");
  await goTo("http://localhost:3000/owner/bookings", ownerToken, 2000);
  await injectHUD(11, "Confirmed Bookings", "Conflict protection prevents double-booking errors");
  await sleep(2000);

  // Step 12: Payments Ledger & Receipts
  console.log("Step 12: Payments Ledger");
  await goTo("http://localhost:3000/owner/payments", ownerToken, 2000);
  await injectHUD(12, "Payments Ledger", "Record Cash, UPI & Bank payments; auto-issue receipts (RCP-...)");
  await sleep(2000);

  // Step 13: Tiered Packages & Gallery
  console.log("Step 13: Packages Management");
  await goTo("http://localhost:3000/owner/packages", ownerToken, 2000);
  await injectHUD(13, "Packages Management", "Configure Silver, Gold & Luxury celebration tiers");
  await sleep(2000);

  // Return to Dashboard with Success Banner
  console.log("Returning to Dashboard...");
  await goTo("http://localhost:3000/owner/dashboard", ownerToken, 1800);
  await injectHUD(14, "🎉 Live Demonstration Complete", "Platform is fully operational. Feel free to explore!");

  cdp.close();
  console.log("\n✅ Live demonstration completed successfully in Google Chrome!");
}

runLiveDemo().catch((err) => {
  console.error("Live Demo Error:", err);
  process.exit(1);
});
