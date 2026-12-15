"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  BookOpen,
  ExternalLink,
  Plus,
  Search,
  Edit,
  Trash2,
  X,
  Clock,
  Eye,
  EyeOff,
  Calendar,
  User,
  Sparkles,
} from "lucide-react";
import MultiImageUpload, { VenueImageItem } from "@/components/ui/MultiImageUpload";

const BLOG_CATEGORIES = [
  "Destination Guides",
  "Wedding Planning",
  "Budget & Pricing",
  "Checklists",
  "Venue Tips",
  "Decor & Catering",
  "Corporate Events",
  "Celebration Ideas",
];

const DEFAULT_BLOG_FORM = {
  title: "",
  slug: "",
  category: "Wedding Planning",
  author: "Venuza Editorial Team",
  readTime: "",
  image: "",
  excerpt: "",
  content: "",
  isPublished: true,
};

function toSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export default function AdminBlogPage() {
  const [blogs, setBlogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadedCover, setUploadedCover] = useState<VenueImageItem[]>([]);
  const [formData, setFormData] = useState(DEFAULT_BLOG_FORM);

  const fetchBlogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (categoryFilter !== "ALL") params.set("category", categoryFilter);

      const res = await fetch(`/api/admin/blog?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (json.success && json.data?.posts) {
        setBlogs(json.data.posts);
      }
    } catch (err) {
      console.error("Failed to fetch blogs:", err);
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter]);

  useEffect(() => {
    fetchBlogs();
  }, [fetchBlogs]);

  const openCreateModal = () => {
    setEditingId(null);
    setSlugTouched(false);
    setUploadedCover([]);
    setFormData(DEFAULT_BLOG_FORM);
    setShowModal(true);
  };

  const openEditModal = (post: any) => {
    setEditingId(post.id);
    setSlugTouched(true);
    setUploadedCover(
      post.image
        ? [{ url: post.image, category: "Blog Cover", caption: post.title, isPrimary: true }]
        : []
    );
    setFormData({
      title: post.title || "",
      slug: post.slug || "",
      category: post.category || "Wedding Planning",
      author: post.author || "Venuza Editorial Team",
      readTime: post.readTime || "",
      image: post.image || "",
      excerpt: post.excerpt || "",
      content: post.content || "",
      isPublished: post.isPublished !== false,
    });
    setShowModal(true);
  };

  const handleCoverUploadChange = (imgs: VenueImageItem[]) => {
    setUploadedCover(imgs);
    if (imgs.length > 0 && imgs[0].url) {
      setFormData((prev) => ({ ...prev, image: imgs[0].url }));
    } else {
      setFormData((prev) => ({ ...prev, image: "" }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.excerpt.trim() || !formData.content.trim()) {
      alert("Please fill in Title, Excerpt, and Content.");
      return;
    }

    try {
      setSubmitting(true);
      const endpoint = editingId ? `/api/admin/blog/${editingId}` : "/api/admin/blog";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          image: uploadedCover[0]?.url || formData.image,
        }),
      });
      const json = await res.json();

      if (res.ok && json.success) {
        setShowModal(false);
        setEditingId(null);
        fetchBlogs();
      } else {
        alert(json.error?.message || "Failed to save blog post");
      }
    } catch (err: any) {
      alert(err.message || "Error saving blog post");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePublish = async (post: any) => {
    try {
      const res = await fetch(`/api/admin/blog/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !post.isPublished }),
      });
      if (res.ok) {
        fetchBlogs();
      }
    } catch {
      alert("Failed to update publish status");
    }
  };

  const handleDelete = async (post: any) => {
    if (!confirm(`Delete blog post "${post.title}"? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/admin/blog/${post.id}`, { method: "DELETE" });
      const json = await res.json();
      if (res.ok && json.success) {
        fetchBlogs();
      } else {
        alert(json.error?.message || "Failed to delete blog post");
      }
    } catch {
      alert("Failed to delete blog post");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">
            Blog &amp; Content Management
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Create and manage editorial guides, cost breakdowns, and checklists shown on the public Venuza blog.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="px-4 py-2.5 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Blog</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search articles by title, category, or author..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:border-brand-500"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-xs font-semibold text-gray-700 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-brand-500"
        >
          <option value="ALL">All Categories</option>
          {BLOG_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Blog List */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-card overflow-hidden">
        {loading ? (
          <div className="p-14 text-center text-xs text-gray-400">
            <BookOpen className="w-8 h-8 mx-auto text-gray-300 animate-pulse mb-2" />
            Loading blog posts...
          </div>
        ) : blogs.length === 0 ? (
          <div className="p-14 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-500 flex items-center justify-center mx-auto">
              <BookOpen className="w-7 h-7" />
            </div>
            <h3 className="text-sm font-bold text-gray-900">No Blog Posts Found</h3>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              Publish your first guide or planning checklist so visitors can read it on the public blog page.
            </p>
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>Write First Blog Post</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {blogs.map((b) => (
              <div
                key={b.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-gray-50/60 transition-colors"
              >
                <div className="flex items-start gap-4 flex-1 min-w-0">
                  <div className="w-24 h-18 rounded-xl bg-gray-100 border border-gray-200 overflow-hidden shrink-0">
                    <img
                      src={
                        b.image ||
                        "https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=600"
                      }
                      alt={b.title}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase text-brand-600 bg-brand-50 px-2 py-0.5 rounded-md tracking-wider">
                        {b.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(b)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors ${
                          b.isPublished
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                            : "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
                        }`}
                        title="Click to toggle Published / Draft status"
                      >
                        {b.isPublished ? (
                          <>
                            <Eye className="w-3 h-3" /> Published
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3 h-3" /> Draft
                          </>
                        )}
                      </button>
                    </div>

                    <h3 className="text-sm font-bold text-gray-900 truncate">{b.title}</h3>
                    <p className="text-xs text-gray-500 line-clamp-1">{b.excerpt}</p>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-400 pt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3 h-3" />
                        {b.author || "Venuza Team"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {b.readTime || "5 min read"}
                      </span>
                      {b.createdAt && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {new Date(b.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {b.isPublished && (
                    <Link
                      href={`/blog/${b.slug}`}
                      target="_blank"
                      className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-brand-50 hover:text-brand-600 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      <span>View Live</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditModal(b)}
                    className="p-2 rounded-xl border border-gray-200 hover:bg-gray-100 text-gray-600 transition-colors"
                    title="Edit Blog Post"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(b)}
                    className="p-2 rounded-xl border border-rose-100 hover:bg-rose-50 text-rose-500 transition-colors"
                    title="Delete Blog Post"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Blog Post Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-brand-500" />
                  <span>{editingId ? "Edit Blog Post" : "Add New Blog Post"}</span>
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Published articles appear immediately on the public Venuza Blog page.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-gray-700 mb-1">Blog Title *</label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        title: val,
                        slug: !slugTouched ? toSlug(val) : prev.slug,
                      }));
                    }}
                    placeholder="e.g. Top 10 Wedding Mandaps in Bhubaneswar for 2026"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500 font-bold text-gray-900"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">URL Slug</label>
                  <input
                    type="text"
                    value={formData.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setFormData({ ...formData, slug: toSlug(e.target.value) });
                    }}
                    placeholder="auto-generated-from-title"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500 font-mono text-[11px] text-gray-700"
                  />
                  <span className="text-[10px] text-gray-400 mt-1 block">
                    Public URL: /blog/{formData.slug || "your-post-slug"}
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Category *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500 bg-white font-semibold"
                  >
                    {BLOG_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Author Name</label>
                  <input
                    type="text"
                    value={formData.author}
                    onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                    placeholder="Venuza Editorial Team"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Read Time</label>
                  <input
                    type="text"
                    value={formData.readTime}
                    onChange={(e) => setFormData({ ...formData, readTime: e.target.value })}
                    placeholder="Auto-calculated (e.g. 5 min read)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              {/* Cover Image Upload + URL Fallback */}
              <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200 space-y-3">
                <MultiImageUpload
                  value={uploadedCover}
                  onChange={handleCoverUploadChange}
                  maxFiles={1}
                  label="Blog Cover Photo"
                  description="Upload a cover image or paste an image URL below."
                />
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">
                    Or Paste Cover Image URL
                  </label>
                  <input
                    type="url"
                    value={formData.image}
                    onChange={(e) => {
                      const url = e.target.value;
                      setFormData({ ...formData, image: url });
                      if (url.trim()) {
                        setUploadedCover([
                          { url: url.trim(), category: "Blog Cover", caption: formData.title, isPrimary: true },
                        ]);
                      } else {
                        setUploadedCover([]);
                      }
                    }}
                    placeholder="https://images.unsplash.com/photo-..."
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Short Excerpt / Summary *</label>
                <textarea
                  rows={2}
                  required
                  value={formData.excerpt}
                  onChange={(e) => setFormData({ ...formData, excerpt: e.target.value })}
                  placeholder="Write a 1-2 sentence summary shown on blog cards and search previews..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500 leading-relaxed"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-gray-700">Full Article Content *</label>
                  <span className="text-[10px] text-gray-400">
                    Supports ## Heading, ### Subheading, **bold**, and - bullet lists
                  </span>
                </div>
                <textarea
                  rows={9}
                  required
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder={`## Choosing Your Celebration Venue\n\nWrite detailed paragraphs separated by a blank line.\n\n### Top Tips\n\n- Check guest capacity and parking availability\n- Confirm generator backup and AC halls`}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500 leading-relaxed font-sans"
                />
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isPublished}
                  onChange={(e) => setFormData({ ...formData, isPublished: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <div>
                  <span className="font-bold text-emerald-900 block">
                    Publish immediately on Public Website
                  </span>
                  <span className="text-[11px] text-emerald-700">
                    When checked, this article is visible on /blog and the homepage.
                  </span>
                </div>
              </label>

              <div className="flex justify-end gap-2 pt-4 border-t border-gray-100 sticky bottom-0 bg-white py-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-brand-500 hover:bg-brand-600 text-white rounded-xl font-bold shadow-sm disabled:opacity-50"
                >
                  {submitting
                    ? "Saving..."
                    : editingId
                    ? "Save Blog Changes"
                    : "Publish Blog Post"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
