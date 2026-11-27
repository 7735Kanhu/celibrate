import { v2 as cloudinary } from "cloudinary";
import fs from "fs";
import path from "path";

// Initialize Cloudinary with environment variables
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || "",
  api_key: process.env.CLOUDINARY_API_KEY || "",
  api_secret: process.env.CLOUDINARY_API_SECRET || "",
  secure: true,
});

export const isCloudinaryConfigured = (): boolean => {
  const name = process.env.CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;

  return Boolean(
    name &&
      key &&
      secret &&
      name !== "your-cloud-name" &&
      key !== "your-api-key" &&
      secret !== "your-api-secret" &&
      name.trim().length > 0
  );
};

export interface CloudinaryUploadResult {
  url: string;
  public_id: string;
  format?: string;
  width?: number;
  height?: number;
  isFallback?: boolean;
}

/**
 * Uploads an image Buffer to Cloudinary (or local fallback if credentials are not configured yet).
 */
export async function uploadImageBuffer(
  buffer: Buffer,
  options: {
    folder?: string;
    filename?: string;
    category?: string;
  } = {}
): Promise<CloudinaryUploadResult> {
  const folder = options.folder || "celibrate/venues";

  if (isCloudinaryConfigured()) {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: "image",
          transformation: [
            { quality: "auto:good" },
            { fetch_format: "auto" },
          ],
        },
        (error, result) => {
          if (error || !result) {
            console.error("Cloudinary upload error:", error);
            reject(error || new Error("Failed to upload image to Cloudinary"));
          } else {
            resolve({
              url: result.secure_url,
              public_id: result.public_id,
              format: result.format,
              width: result.width,
              height: result.height,
              isFallback: false,
            });
          }
        }
      );
      uploadStream.end(buffer);
    });
  }

  // Graceful local fallback if Cloudinary credentials are not provided yet
  console.warn(
    "[Cloudinary Notice] Cloudinary credentials not configured in .env.local. Saving image to local /uploads/venues directory."
  );

  const uploadsDir = path.join(process.cwd(), "public", "uploads", "venues");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const ext = options.filename ? path.extname(options.filename) || ".jpg" : ".jpg";
  const uniqueName = `venue_${Date.now()}_${Math.random().toString(36).substring(2, 8)}${ext}`;
  const filePath = path.join(uploadsDir, uniqueName);

  await fs.promises.writeFile(filePath, buffer);

  return {
    url: `/uploads/venues/${uniqueName}`,
    public_id: uniqueName,
    isFallback: true,
  };
}

/**
 * Delete image from Cloudinary or local fallback
 */
export async function deleteImage(publicId: string): Promise<boolean> {
  if (!publicId) return false;

  if (isCloudinaryConfigured()) {
    try {
      const result = await cloudinary.uploader.destroy(publicId);
      return result.result === "ok";
    } catch (err) {
      console.error("Cloudinary destroy error:", err);
      return false;
    }
  }

  // Local fallback file deletion
  try {
    const filePath = path.join(process.cwd(), "public", "uploads", "venues", publicId);
    if (fs.existsSync(filePath)) {
      await fs.promises.unlink(filePath);
      return true;
    }
  } catch (err) {
    console.error("Local file delete error:", err);
  }

  return false;
}

export default cloudinary;

