import { Metadata } from "next";
import { notFound } from "next/navigation";
import { connectMongo } from "@/lib/mongodb";
import { BlogPost } from "@/models";
import Link from "next/link";
import { Clock, ChevronLeft, Calendar } from "lucide-react";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=1200";

function formatInlineBold(text: string) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={i} className="font-bold text-gray-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

export async function generateMetadata(
  props: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const params = await props.params;
  try {
    await connectMongo();
    const post: any = await BlogPost.findOne({ slug: params.slug }).lean();

    if (!post || post.isPublished === false) return { title: "Post Not Found" };

    return {
      title: `${post.title} | Venuza Blog`,
      description: post.excerpt,
    };
  } catch {
    return { title: "Blog Post | Venuza" };
  }
}

export default async function BlogPostPage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  let post: any = null;
  try {
    await connectMongo();
    post = await BlogPost.findOne({ slug: params.slug }).lean();
  } catch (err) {
    console.warn("BlogPostPage fetch fallback:", err);
  }

  if (!post || post.isPublished === false) notFound();

  const formatContent = (content: string) => {
    const blocks = content.split(/\n\s*\n/);
    return blocks.map((rawBlock, idx) => {
      const block = rawBlock.trim();
      if (!block) return null;

      if (block.startsWith("### ")) {
        return (
          <h3 key={idx} className="text-2xl font-bold text-gray-900 mt-8 mb-4">
            {formatInlineBold(block.replace(/^###\s+/, ""))}
          </h3>
        );
      }
      if (block.startsWith("## ")) {
        return (
          <h2 key={idx} className="text-3xl font-bold text-gray-900 mt-10 mb-5">
            {formatInlineBold(block.replace(/^##\s+/, ""))}
          </h2>
        );
      }

      const lines = block.split("\n").map((l) => l.trim());
      if (lines.every((l) => l.startsWith("- ") || l.startsWith("* "))) {
        return (
          <ul key={idx} className="list-disc pl-6 space-y-2 text-gray-700 text-lg leading-relaxed mb-6">
            {lines.map((line, liIdx) => (
              <li key={liIdx}>{formatInlineBold(line.replace(/^[-*]\s+/, ""))}</li>
            ))}
          </ul>
        );
      }

      return (
        <p key={idx} className="text-gray-700 text-lg leading-relaxed mb-6 whitespace-pre-line">
          {formatInlineBold(block)}
        </p>
      );
    });
  };

  return (
    <div className="bg-white min-h-screen pb-24">
      {/* Header Image & Title */}
      <div className="relative pt-32 pb-40 flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img
            src={post.image || DEFAULT_IMAGE}
            alt={post.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-black/60"></div>
        </div>

        <div className="container mx-auto px-4 relative z-10 text-center max-w-4xl">
          <div className="mb-6 flex flex-wrap items-center justify-center gap-4 text-sm text-gray-200">
            <span className="font-semibold px-3 py-1 bg-brand-500 rounded-md text-white">
              {post.category}
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4" /> {formatDate(post.createdAt)}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="w-4 h-4" /> {post.readTime}
            </span>
          </div>
          <h1 className="text-3xl md:text-5xl lg:text-6xl font-bold text-white leading-tight mb-6">
            {post.title}
          </h1>
          <p className="text-xl text-gray-200 max-w-2xl mx-auto font-light">
            By {post.author || "Venuza Team"}
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-4 -mt-16 relative z-20">
        <div className="max-w-3xl mx-auto bg-white rounded-3xl shadow-card p-8 md:p-12 border border-gray-100">
          <Link
            href="/blog"
            className="inline-flex items-center text-sm font-medium text-brand-500 hover:text-brand-600 mb-8 transition-colors"
          >
            <ChevronLeft className="w-4 h-4 mr-1" /> Back to all articles
          </Link>

          <div className="prose prose-lg max-w-none">{formatContent(post.content)}</div>

          <div className="mt-12 pt-8 border-t border-gray-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center font-bold text-xl">
                  {(post.author || "V").charAt(0)}
                </div>
                <div>
                  <p className="font-bold text-gray-900">{post.author || "Venuza Team"}</p>
                  <p className="text-sm text-gray-500">Event Expert at Venuza</p>
                </div>
              </div>
              <Link
                href="/venues"
                className="btn-secondary py-2.5 px-5 text-sm text-center"
              >
                Explore Event Venues
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
