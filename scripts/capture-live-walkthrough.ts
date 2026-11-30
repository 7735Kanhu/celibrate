import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { signToken } from "../src/lib/auth";
import { connectMongo } from "../src/lib/mongodb";
import { User } from "../src/models";

const SCREENSHOT_DIR = path.join(process.cwd(), "public", "walkthrough");
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

// Simple CDP client over WebSocket
class CDPClient {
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

async function run() {
  console.log("Starting Chrome Headless with Remote Debugging...");
  const chromeProcess = spawn(
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    [
      "--headless=new",
      "--disable-gpu",
      "--remote-debugging-port=9222",
      "--user-data-dir=/tmp/chrome_cdp_profile_walkthrough",
      "--window-size=1366,850",
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  // Wait for Chrome to bind
  await new Promise((r) => setTimeout(r, 2000));

  // Get WebSocket URL from /json
  const versionRes = await fetch("http://127.0.0.1:9222/json/list");
  const targets = await versionRes.json();
  const pageTarget = targets.find((t: any) => t.type === "page") || targets[0];
  console.log("Connecting to target:", pageTarget.webSocketDebuggerUrl);

  const client = new CDPClient();
  await client.connect(pageTarget.webSocketDebuggerUrl);

  await client.send("Page.enable");
  await client.send("Network.enable");
  await client.send("Emulation.setDeviceMetricsOverride", {
    width: 1366,
    height: 850,
    deviceScaleFactor: 1,
    mobile: false,
  });

  await connectMongo();
  // Get Owner and Customer users for token generation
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
        userId: customerUser.prismaId || String(customerUser._id),
        email: customerUser.email,
        role: "CUSTOMER",
      })
    : "";

  async function takeShot(name: string, url: string, cookieToken?: string, waitMs = 1500) {
    console.log(`\n📸 Capturing: ${name} -> ${url}`);

    if (cookieToken) {
      await client.send("Network.setCookie", {
        name: "celibrate_token",
        value: cookieToken,
        domain: "localhost",
        path: "/",
        httpOnly: true,
      });
    } else {
      await client.send("Network.clearBrowserCookies");
    }

    await client.send("Page.navigate", { url });
    await new Promise((r) => setTimeout(r, waitMs));

    const shotRes = await client.send("Page.captureScreenshot", {
      format: "png",
    });

    const filePath = path.join(SCREENSHOT_DIR, name);
    fs.writeFileSync(filePath, Buffer.from(shotRes.data, "base64"));
    console.log(`   Saved: ${filePath} (${(fs.statSync(filePath).size / 1024).toFixed(1)} KB)`);
  }

  // 1. Home Page
  await takeShot("01_customer_home.png", "http://localhost:3000", undefined, 1800);

  // 2. Venues Listing with Filters
  await takeShot(
    "02_venues_filtered.png",
    "http://localhost:3000/venues?city=bhubaneswar&category=banquet-hall",
    undefined,
    1800
  );

  // 3. Royal Celebration Mandap Detail Page
  await takeShot(
    "03_venue_details.png",
    "http://localhost:3000/venues/royal-celebration-mandap-bhubaneswar",
    undefined,
    2000
  );

  // 4. Enquiry Form Page
  await takeShot("04_enquiry_form.png", "http://localhost:3000/enquiry", undefined, 1500);

  // 5. Login Page
  await takeShot("05_login_screen.png", "http://localhost:3000/login", undefined, 1200);

  // 6. Venue Owner Dashboard
  await takeShot("06_owner_dashboard.png", "http://localhost:3000/owner/dashboard", ownerToken, 2200);

  // 7. Venue Owner Enquiries Pipeline
  await takeShot("07_owner_enquiries.png", "http://localhost:3000/owner/enquiries", ownerToken, 1800);

  // 8. Venue Owner Quotations Builder
  await takeShot("08_owner_quotations.png", "http://localhost:3000/owner/quotations", ownerToken, 1800);

  // 9. Venue Owner Availability Calendar
  await takeShot("09_owner_calendar.png", "http://localhost:3000/owner/calendar", ownerToken, 1800);

  // 10. Venue Owner Confirmed Bookings
  await takeShot("10_owner_bookings.png", "http://localhost:3000/owner/bookings", ownerToken, 1800);

  // 11. Venue Owner Payments Ledger
  await takeShot("11_owner_payments.png", "http://localhost:3000/owner/payments", ownerToken, 1800);

  // 12. Venue Owner Packages Manager
  await takeShot("12_owner_packages.png", "http://localhost:3000/owner/packages", ownerToken, 1800);

  // 13. Customer My Enquiries
  if (customerToken) {
    await takeShot("13_customer_my_enquiries.png", "http://localhost:3000/my-enquiries", customerToken, 1800);
  }

  client.close();
  chromeProcess.kill();
  console.log("\n🎉 All live screenshots captured successfully!");
}

run().catch((err) => {
  console.error("Capture failed:", err);
  process.exit(1);
});
