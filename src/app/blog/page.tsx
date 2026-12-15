import { Metadata } from "next";
import { connectMongo } from "@/lib/mongodb";
import { BlogPost } from "@/models";
import Link from "next/link";
import { Clock, ChevronRight, BookOpen } from "lucide-react";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Blog & Event Planning Tips | Venuza",
};

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=1200";

export default async function BlogPage({
  searchParams,
}: {
  searchParams?: Promise<{ category?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const selectedCategory = resolvedParams?.category || "ALL";

  let allPublishedPosts: any[] = [];
  try {
    await connectMongo();
    const rawPosts = await BlogPost.find({
      $or: [{ isPublished: true }, { isPublished: { $exists: false } }],
    })
      .sort({ createdAt: -1 })
      .lean();

    allPublishedPosts = rawPosts.map((post: any) => ({
      ...post,
      id: String(post._id),
    }));
  } catch (err) {
    console.warn("BlogPage fetch fallback:", err);
  }

  const categories = Array.from(
    new Set(allPublishedPosts.map((p) => p.category).filter(Boolean))
  ) as string[];

  const posts =
    selectedCategory && selectedCategory !== "ALL"
      ? allPublishedPosts.filter((p) => p.category === selectedCategory)
      : allPublishedPosts;

  if (allPublishedPosts.length === 0) {
    return (
      <div className="bg-gray-50 min-h-screen py-24 px-4">
        <div className="max-w-xl mx-auto bg-white rounded-3xl border border-gray-100 shadow-card p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-brand-50 text-brand-500 flex items-center justify-center mx-auto">
            <BookOpen className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Venuza Event Guide</h1>
          <p className="text-gray-500 text-sm">
            No blog posts published yet. Check back soon for venue guides, wedding checklists, and celebration tips!
          </p>
          <Link
            href="/venues"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-sm font-semibold transition-colors"
          >
            Explore Venues <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const featuredPost = posts[0];
  const regularPosts = posts.slice(1);

  return (
    <div className="bg-gray-50 min-h-screen pt-12 pb-24">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="text-center max-w-3xl mx-auto mb-10">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-5">
            Venuza Event Guide
          </h1>
          <p className="text-lg text-gray-600">
            Expert advice, planning checklists, and inspiration for your weddings, birthdays, and celebrations.
          </p>
        </div>

        {/* Category Filter Pills */}
        {categories.length > 1 && (
          <div className="flex flex-wrap items-center justify-center gap-2 mb-12">
            <Link
              href="/blog"
              className={`px-4 py-2 rounded-full text-xs font-bold transition-colors ${
                selectedCategory === "ALL"
                  ? "bg-brand-500 text-white shadow-sm"
                  : "bg-white text-gray-600 border border-gray-200 hover:border-brand-300"
              }`}
            >
              All Guides ({allPublishedPosts.length})
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat}
                href={`/blog?category=${encodeURIComponent(cat)}`}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-colors ${
                  selectedCategory === cat
                    ? "bg-brand-500 text-white shadow-sm"
                    : "bg-white text-gray-600 border border-gray-200 hover:border-brand-300"
                }`}
              >
                {cat}
              </Link>
            ))}
          </div>
        )}

        {/* Featured Post */}
        {featuredPost && (
          <Link
            href={`/blog/${featuredPost.slug}`}
            className="group block mb-14 bg-white rounded-3xl overflow-hidden shadow-card hover:shadow-card-hover transition-all border border-gray-100"
          >
            <div className="flex flex-col md:flex-row">
              <div className="w-full md:w-1/2 relative aspect-[4/3] md:min-h-[340px] bg-gray-100 overflow-hidden">
                <img
                  src={featuredPost.image || DEFAULT_IMAGE}
                  alt={featuredPost.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
              </div>
              <div className="w-full md:w-1/2 p-8 md:p-12 flex flex-col justify-center">
                <span className="inline-block px-3 py-1 bg-brand-50 text-brand-600 text-xs font-bold uppercase tracking-wider rounded-md mb-4 self-start">
                  {featuredPost.category}
                </span>
                <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-4 group-hover:text-brand-600 transition-colors leading-tight">
                  {featuredPost.title}
                </h2>
                <p className="text-gray-600 text-base md:text-lg mb-6 line-clamp-3">
                  {featuredPost.excerpt}
                </p>
                <div className="flex items-center justify-between mt-auto pt-6 border-t border-gray-100">
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <span className="font-medium text-gray-900">{featuredPost.author}</span>
                    <span>•</span>
                    <span>{formatDate(featuredPost.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-sm font-medium text-brand-500">
                    <Clock className="w-4 h-4" /> {featuredPost.readTime}
                  </div>
                </div>
              </div>
            </div>
          </Link>
        )}

        {/* Recent Posts Grid */}
        {regularPosts.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {regularPosts.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="group bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-card transition-all border border-gray-100 flex flex-col"
              >
                <div className="relative aspect-[16/9] bg-gray-100 overflow-hidden">
                  <img
                    src={post.image || DEFAULT_IMAGE}
                    alt={post.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-4 left-4">
                    <span className="px-2.5 py-1 bg-white/90 backdrop-blur-sm text-gray-900 text-[10px] font-bold uppercase tracking-wider rounded shadow-sm">
                      {post.category}
                    </span>
                  </div>
                </div>
                <div className="p-6 flex flex-col flex-1">
                  <h3 className="font-bold text-xl text-gray-900 mb-3 group-hover:text-brand-600 transition-colors line-clamp-2 leading-snug">
                    {post.title}
                  </h3>
                  <p className="text-gray-600 text-sm mb-6 line-clamp-3 flex-1">
                    {post.excerpt}
                  </p>
                  <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                    <span className="text-xs text-gray-500">{formatDate(post.createdAt)}</span>
                    <span className="flex items-center text-xs font-semibold text-brand-500 group-hover:text-brand-600">
                      Read Article <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
