import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { connectMongo } from "@/lib/mongodb";
import { BlogPost, AuditLog } from "@/models";
import { authenticateApi } from "@/lib/auth";
import crypto from "crypto";

const DEFAULT_BLOG_IMAGE =
  "https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=1200";

function slugifyTitle(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function estimateReadTime(content: string): string {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 180));
  return `${minutes} min read`;
}

export async function GET(request: Request) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();
    const category = (searchParams.get("category") || "").trim();

    const query: any = {};
    if (category && category !== "ALL") {
      query.category = category;
    }
    if (search) {
      const regex = new RegExp(search, "i");
      query.$or = [
        { title: regex },
        { excerpt: regex },
        { category: regex },
        { author: regex },
      ];
    }

    const rawPosts = await BlogPost.find(query).sort({ createdAt: -1 }).lean();
    const posts = rawPosts.map((p: any) => ({
      ...p,
      id: String(p._id),
      isPublished: p.isPublished !== false,
    }));

    return NextResponse.json({
      success: true,
      data: { posts },
    });
  } catch (error) {
    console.error("GET /api/admin/blog error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to load blog posts" } },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();

    const body = await request.json();
    const {
      title,
      slug: customSlug,
      excerpt,
      content,
      image,
      author,
      category,
      readTime,
      isPublished = true,
    } = body;

    if (!title?.trim() || !excerpt?.trim() || !content?.trim() || !category?.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Title, Category, Short Excerpt, and Article Content are required.",
          },
        },
        { status: 400 }
      );
    }

    const baseSlug = slugifyTitle(customSlug?.trim() || title) || `post-${Date.now()}`;
    let finalSlug = baseSlug;
    const existingSlug = await BlogPost.findOne({ slug: finalSlug }).lean();
    if (existingSlug) {
      finalSlug = `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    const postId = crypto.randomUUID();
    const createdPost = await BlogPost.create({
      _id: postId,
      title: title.trim(),
      slug: finalSlug,
      excerpt: excerpt.trim(),
      content: content.trim(),
      image: image?.trim() || DEFAULT_BLOG_IMAGE,
      author: author?.trim() || auth.user?.name || "Venuza Team",
      category: category.trim(),
      readTime: readTime?.trim() || estimateReadTime(content),
      isPublished: Boolean(isPublished),
    });

    await AuditLog.create({
      _id: crypto.randomUUID(),
      userId: auth.user!.id,
      userName: auth.user!.name,
      userRole: "ADMIN",
      action: "CREATED_BLOG_POST",
      entity: "BlogPost",
      entityId: postId,
      newValue: JSON.stringify({ title: createdPost.title, slug: createdPost.slug, isPublished: createdPost.isPublished }),
    });

    revalidateTag("home");
    revalidateTag("blog");
    revalidatePath("/");
    revalidatePath("/blog");

    return NextResponse.json(
      {
        success: true,
        data: { post: { ...createdPost.toJSON(), id: postId } },
        message: "Blog post created successfully!",
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/admin/blog error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: error.message || "Failed to create blog post" } },
      { status: 500 }
    );
  }
}
