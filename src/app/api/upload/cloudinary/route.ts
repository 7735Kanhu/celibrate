import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { uploadImageBuffer, isCloudinaryConfigured } from "@/lib/cloudinary";

export async function GET() {
  const currentUser = await getCurrentUser();
  if (!currentUser || (currentUser.role !== "VENUE_OWNER" && currentUser.role !== "ADMIN")) {
    return NextResponse.json(
      { success: false, error: { code: "FORBIDDEN", message: "Unauthorized" } },
      { status: 403 }
    );
  }

  return NextResponse.json({
    success: true,
    data: {
      isCloudinaryConfigured: isCloudinaryConfigured(),
      cloudName: process.env.CLOUDINARY_CLOUD_NAME || null,
    },
  });
}

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "VENUE_OWNER" && currentUser.role !== "ADMIN")) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Unauthorized. Venue Owner or Admin required." } },
        { status: 403 }
      );
    }

    const contentType = request.headers.get("content-type") || "";

    // Case 1: FormData upload with multiple files
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const files: File[] = [];

      // Collect all files from 'files' or 'file' or 'images'
      const allFiles = formData.getAll("files");
      if (allFiles.length > 0) {
        allFiles.forEach((f) => {
          if (f instanceof File) files.push(f);
        });
      } else {
        const singleFile = formData.get("file");
        if (singleFile instanceof File) files.push(singleFile);
      }

      if (files.length === 0) {
        return NextResponse.json(
          { success: false, error: { code: "VALIDATION_ERROR", message: "No image files provided in form data" } },
          { status: 400 }
        );
      }

      const uploadedImages = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];

        // Validate image type
        if (!file.type.startsWith("image/")) {
          return NextResponse.json(
            { success: false, error: { code: "INVALID_FILE_TYPE", message: `File '${file.name}' is not a valid image.` } },
            { status: 400 }
          );
        }

        // Limit size (max 10MB)
        if (file.size > 10 * 1024 * 1024) {
          return NextResponse.json(
            { success: false, error: { code: "FILE_TOO_LARGE", message: `File '${file.name}' exceeds the 10MB limit.` } },
            { status: 400 }
          );
        }

        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        const uploadRes = await uploadImageBuffer(buffer, {
          folder: "celibrate/venues",
          filename: file.name,
        });

        uploadedImages.push({
          url: uploadRes.url,
          public_id: uploadRes.public_id,
          name: file.name,
          category: (formData.get(`category_${i}`) as string) || (formData.get("category") as string) || "Main Hall",
          caption: (formData.get(`caption_${i}`) as string) || (formData.get("caption") as string) || file.name.replace(/\.[^/.]+$/, ""),
          isPrimary: formData.get("primaryIndex") !== null ? Number(formData.get("primaryIndex")) === i : i === 0,
          isFallback: uploadRes.isFallback || false,
        });
      }

      return NextResponse.json({
        success: true,
        data: {
          images: uploadedImages,
          isCloudinaryConfigured: isCloudinaryConfigured(),
        },
        message: `Successfully uploaded ${uploadedImages.length} image(s) to Cloudinary.`,
      });
    }

    // Case 2: JSON payload (e.g. base64 image or remote URL)
    if (contentType.includes("application/json")) {
      const body = await request.json();
      const { images } = body;

      if (!images || !Array.isArray(images) || images.length === 0) {
        return NextResponse.json(
          { success: false, error: { code: "VALIDATION_ERROR", message: "images array required in JSON body" } },
          { status: 400 }
        );
      }

      const uploadedImages = [];

      for (let i = 0; i < images.length; i++) {
        const item = images[i];
        if (typeof item === "string" && item.startsWith("data:image/")) {
          // Parse base64
          const base64Data = item.split(";base64,").pop();
          if (base64Data) {
            const buffer = Buffer.from(base64Data, "base64");
            const uploadRes = await uploadImageBuffer(buffer, {
              folder: "celibrate/venues",
            });
            uploadedImages.push({
              url: uploadRes.url,
              public_id: uploadRes.public_id,
              category: "Main Hall",
              caption: "Venue Image",
              isPrimary: i === 0,
              isFallback: uploadRes.isFallback || false,
            });
          }
        } else if (typeof item === "object" && item.url) {
          // Already uploaded URL
          uploadedImages.push({
            url: item.url,
            category: item.category || "Main Hall",
            caption: item.caption || "Venue Image",
            isPrimary: Boolean(item.isPrimary),
          });
        }
      }

      return NextResponse.json({
        success: true,
        data: {
          images: uploadedImages,
          isCloudinaryConfigured: isCloudinaryConfigured(),
        },
      });
    }

    return NextResponse.json(
      { success: false, error: { code: "INVALID_CONTENT_TYPE", message: "Expected multipart/form-data or application/json" } },
      { status: 400 }
    );
  } catch (error: any) {
    console.error("POST /api/upload/cloudinary error:", error);
    return NextResponse.json(
      { success: false, error: { code: "UPLOAD_FAILED", message: error.message || "Image upload failed" } },
      { status: 500 }
    );
  }
}

