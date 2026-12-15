import mongoose, { Schema, Model } from "mongoose";
import crypto from "crypto";

export interface IBlogPost {
  _id?: string;
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  image: string;
  author: string;
  category: string;
  readTime: string;
  isPublished: boolean;
  createdAt: Date;
  updatedAt?: Date;
}

const BlogPostSchema = new Schema<IBlogPost>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true, index: true },
    excerpt: { type: String, required: true },
    content: { type: String, required: true },
    image: { type: String, required: true },
    author: { type: String, default: "Venuza Team" },
    category: { type: String, required: true, index: true },
    readTime: { type: String, default: "5 min read" },
    isPublished: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

BlogPostSchema.virtual("id").get(function () {
  return this._id;
});

export const BlogPost: Model<IBlogPost> =
  (mongoose.models && mongoose.models.BlogPost) ||
  mongoose.model<IBlogPost>("BlogPost", BlogPostSchema);
