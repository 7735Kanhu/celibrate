import mongoose from "mongoose";

const DEFAULT_MONGODB_URI =
  "mongodb+srv://kanhu2551996_db_user:LthxR8gtqRyudVOq@cluster0.vrnc4eo.mongodb.net/celibrate?retryWrites=true&w=majority";

const MONGODB_URI = process.env.MONGODB_URI || DEFAULT_MONGODB_URI;

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose | null> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var mongooseCache: MongooseCache | undefined;
}

let cached: MongooseCache = global.mongooseCache || { conn: null, promise: null };

if (!global.mongooseCache) {
  global.mongooseCache = cached;
}

/**
 * Connect to MongoDB with connection reuse, automatic reconnect after idle drops,
 * and retry protection across serverless and long-lived server invocations.
 */
export async function connectMongo(): Promise<typeof mongoose | null> {
  const existingConn = cached.conn;
  if (
    existingConn &&
    existingConn.connection.readyState === 1 &&
    existingConn.connection.name === "celibrate"
  ) {
    return existingConn;
  }

  // Disconnect if attached to a different database (e.g. 'test')
  if (existingConn && existingConn.connection.name !== "celibrate") {
    try {
      await existingConn.disconnect();
    } catch {}
    cached.conn = null;
    cached.promise = null;
  } else if (existingConn && existingConn.connection.readyState !== 2) {
    // readyState is 0 (disconnected) or 3 (disconnecting): clear the stale resolved promise
    // so we open a fresh connection instead of reusing a dead one.
    cached.conn = null;
    cached.promise = null;
  }

  const openFreshConnection = async (): Promise<typeof mongoose | null> => {
    if (!cached.promise) {
      const opts: mongoose.ConnectOptions = {
        bufferCommands: true,
        serverSelectionTimeoutMS: 15000,
        connectTimeoutMS: 15000,
        socketTimeoutMS: 45000,
        heartbeatFrequencyMS: 10000,
        maxPoolSize: 10,
        minPoolSize: 0,
        maxIdleTimeMS: 180000,
        autoIndex: process.env.NODE_ENV !== "production",
        dbName: "celibrate",
      };

      const connEvents = mongoose.connection as any;
      if (!connEvents.__venuzaListenersAttached) {
        connEvents.__venuzaListenersAttached = true;
        mongoose.connection.on("disconnected", () => {
          cached.conn = null;
          cached.promise = null;
        });
        mongoose.connection.on("error", () => {
          cached.conn = null;
          cached.promise = null;
        });
      }

      cached.promise = mongoose
        .connect(MONGODB_URI, opts)
        .then((m) => {
          if (m.connection.readyState !== 1) {
            cached.promise = null;
            return null;
          }
          const maskedUri = MONGODB_URI.includes("@")
            ? MONGODB_URI.replace(/:([^:@]+)@/, ":****@")
            : MONGODB_URI;
          console.log(`[MongoDB] Connected successfully to ${maskedUri} (Database: ${m.connection.name})`);
          return m;
        })
        .catch((err) => {
          console.warn(`[MongoDB] Connection failed: ${err.message}`);
          cached.promise = null;
          return null;
        });
    }

    try {
      const resolved = await cached.promise;
      if (resolved && resolved.connection.readyState === 1 && resolved.connection.name === "celibrate") {
        cached.conn = resolved;
        return resolved;
      }
      cached.conn = null;
      cached.promise = null;
      return null;
    } catch (err: any) {
      console.warn(`[MongoDB] Failed to resolve connection: ${err.message}`);
      cached.conn = null;
      cached.promise = null;
      return null;
    }
  };

  let conn = await openFreshConnection();
  if (!conn) {
    // Retry once automatically in case MongoDB Atlas woke from idle or dropped a socket
    conn = await openFreshConnection();
  }
  return conn;
}

/**
 * Helper to safely sync or upsert a user into MongoDB.
 */
export async function syncUserToMongo(userData: {
  name: string;
  email: string;
  password?: string;
  phone?: string | null;
  role?: string;
  city?: string | null;
  prismaId?: string;
  isActive?: boolean;
  isVerified?: boolean;
}) {
  try {
    await connectMongo();
    const { MongoUser } = await import("@/models/MongoUser");
    const email = userData.email.toLowerCase().trim();

    const updateFields: any = {
      name: userData.name,
      email,
    };
    if (userData.password) updateFields.password = userData.password;
    if (userData.phone !== undefined) updateFields.phone = userData.phone;
    if (userData.city !== undefined) updateFields.city = userData.city;
    if (userData.role) updateFields.role = userData.role;
    if (userData.prismaId) updateFields.prismaId = userData.prismaId;
    if (userData.isActive !== undefined) updateFields.isActive = userData.isActive;
    if (userData.isVerified !== undefined) updateFields.isVerified = userData.isVerified;

    const saved = await MongoUser.findOneAndUpdate(
      { email },
      { $set: updateFields },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    return saved;
  } catch (err: any) {
    console.warn("[MongoDB] syncUserToMongo warning:", err.message);
    return null;
  }
}

/**
 * Helper to safely sync or upsert an enquiry into MongoDB.
 */
export async function syncEnquiryToMongo(enquiryData: {
  enquiryNumber: string;
  userId?: string | null;
  prismaEnquiryId?: string;
  venueId: string;
  venueName?: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  eventType: string;
  eventDate: Date | string;
  guestCount: number;
  preferredTime?: string | null;
  budget?: string | null;
  services?: string[];
  message?: string | null;
  status?: string;
  autoCreatedAccount?: boolean;
}) {
  try {
    await connectMongo();
    const { MongoEnquiry } = await import("@/models/MongoEnquiry");

    const updateFields: any = {
      enquiryNumber: enquiryData.enquiryNumber,
      venueId: enquiryData.venueId,
      customerName: enquiryData.customerName,
      customerPhone: enquiryData.customerPhone,
      customerEmail: enquiryData.customerEmail.toLowerCase().trim(),
      eventType: enquiryData.eventType,
      eventDate: new Date(enquiryData.eventDate),
      guestCount: enquiryData.guestCount,
      preferredTime: enquiryData.preferredTime || "Evening",
      budget: enquiryData.budget || "Not Specified",
      services: enquiryData.services || ["Venue"],
      message: enquiryData.message || "",
      status: enquiryData.status || "NEW",
    };

    if (enquiryData.userId) updateFields.userId = enquiryData.userId;
    if (enquiryData.prismaEnquiryId) updateFields.prismaEnquiryId = enquiryData.prismaEnquiryId;
    if (enquiryData.venueName) updateFields.venueName = enquiryData.venueName;
    if (enquiryData.autoCreatedAccount !== undefined) {
      updateFields.autoCreatedAccount = enquiryData.autoCreatedAccount;
    }

    const saved = await MongoEnquiry.findOneAndUpdate(
      { enquiryNumber: enquiryData.enquiryNumber },
      { $set: updateFields },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    return saved;
  } catch (err: any) {
    console.warn("[MongoDB] syncEnquiryToMongo warning:", err.message);
    return null;
  }
}

/**
 * Check MongoDB connection status.
 */
export async function getMongoStatus() {
  try {
    const conn = await connectMongo();
    if (!conn) {
      return { connected: false, state: "DISCONNECTED", uri: MONGODB_URI };
    }
    const stateMap = ["DISCONNECTED", "CONNECTED", "CONNECTING", "DISCONNECTING"];
    return {
      connected: conn.connection.readyState === 1,
      state: stateMap[conn.connection.readyState] || "UNKNOWN",
      database: conn.connection.name,
      host: conn.connection.host,
      port: conn.connection.port,
    };
  } catch (error: any) {
    return { connected: false, error: error.message };
  }
}
