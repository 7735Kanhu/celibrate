import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { connectMongo } from "@/lib/mongodb";
import { BlogPost, AuditLog } from "@/models";
import { authenticateApi } from "@/lib/auth";
import crypto from "crypto";

function slugifyTitle(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();
    const { id } = await context.params;
    const body = await request.json();

    const post = await BlogPost.findOne({ $or: [{ _id: id }, { slug: id }] });
    if (!post) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Blog post not found" } },
        { status: 404 }
      );
    }

    const oldSlug = post.slug;

    if (typeof body.title === "string" && body.title.trim()) {
      post.title = body.title.trim();
    }
    if (typeof body.slug === "string" && body.slug.trim()) {
      const candidateSlug = slugifyTitle(body.slug);
      if (candidateSlug && candidateSlug !== post.slug) {
        const conflict = await BlogPost.findOne({
          slug: candidateSlug,
          _id: { $ne: post._id },
        }).lean();
        post.slug = conflict
          ? `${candidateSlug}-${Math.floor(1000 + Math.random() * 9000)}`
          : candidateSlug;
      }
    }
    if (typeof body.excerpt === "string" && body.excerpt.trim()) {
      post.excerpt = body.excerpt.trim();
    }
    if (typeof body.content === "string" && body.content.trim()) {
      post.content = body.content.trim();
    }
    if (typeof body.image === "string" && body.image.trim()) {
      post.image = body.image.trim();
    }
    if (typeof body.author === "string" && body.author.trim()) {
      post.author = body.author.trim();
    }
    if (typeof body.category === "string" && body.category.trim()) {
      post.category = body.category.trim();
    }
    if (typeof body.readTime === "string" && body.readTime.trim()) {
      post.readTime = body.readTime.trim();
    }
    if (typeof body.isPublished === "boolean") {
      post.isPublished = body.isPublished;
    }

    await post.save();

    await AuditLog.create({
      _id: crypto.randomUUID(),
      userId: auth.user!.id,
      userName: auth.user!.name,
      userRole: "ADMIN",
      action: "UPDATED_BLOG_POST",
      entity: "BlogPost",
      entityId: String(post._id),
      newValue: JSON.stringify({ title: post.title, slug: post.slug, isPublished: post.isPublished }),
    });

    revalidateTag("home");
    revalidateTag("blog");
    revalidatePath("/");
    revalidatePath("/blog");
    revalidatePath(`/blog/${oldSlug}`);
    revalidatePath(`/blog/${post.slug}`);

    return NextResponse.json({
      success: true,
      data: { post: { ...post.toJSON(), id: String(post._id) } },
      message: "Blog post updated successfully",
    });
  } catch (error: any) {
    console.error("PATCH /api/admin/blog/[id] error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: error.message || "Failed to update blog post" } },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();
    const { id } = await context.params;

    const deleted = await BlogPost.findOneAndDelete({ $or: [{ _id: id }, { slug: id }] }).lean();
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Blog post not found" } },
        { status: 404 }
      );
    }

    await AuditLog.create({
      _id: crypto.randomUUID(),
      userId: auth.user!.id,
      userName: auth.user!.name,
      userRole: "ADMIN",
      action: "DELETED_BLOG_POST",
      entity: "BlogPost",
      entityId: String((deleted as any)._id),
      oldValue: JSON.stringify({ title: (deleted as any).title, slug: (deleted as any).slug }),
    });

    revalidateTag("home");
    revalidateTag("blog");
    revalidatePath("/");
    revalidatePath("/blog");
    revalidatePath(`/blog/${(deleted as any).slug}`);

    return NextResponse.json({
      success: true,
      message: "Blog post deleted",
    });
  } catch (error: any) {
    console.error("DELETE /api/admin/blog/[id] error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to delete blog post" } },
      { status: 500 }
    );
  }
}
