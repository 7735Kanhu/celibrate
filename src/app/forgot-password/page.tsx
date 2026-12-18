"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Mail, ArrowRight, CheckCircle2, AlertCircle, RotateCcw } from "lucide-react";
import VenuzaLogo from "@/components/ui/VenuzaLogo";

function ForgotPasswordContent() {
  const searchParams = useSearchParams();
  const fromAdmin = searchParams.get("from") === "admin";
  const backLoginHref = fromAdmin ? "/admin/login" : "/login";

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        setSent(true);
      } else {
        setError(json.error?.message || "Failed to send password reset instructions");
      }
    } catch {
      setError("Network error while requesting password reset. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link href="/" className="inline-block">
          <VenuzaLogo variant="auth" showTagline />
        </Link>
        <h2 className="mt-4 text-2xl font-bold tracking-tight text-gray-900">
          Reset your password
        </h2>
        <p className="mt-2 text-sm text-gray-600">
          Enter your registered email address to receive a secure password reset link.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white py-8 px-6 shadow-card sm:rounded-3xl sm:px-10 border border-gray-100">
          {sent ? (
            <div className="text-center space-y-4">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Check Your Email</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                If an active Venuza account exists for{" "}
                <span className="font-semibold text-gray-900">{email}</span>, we have sent a password reset link that expires in{" "}
                <strong>30 minutes</strong>.
              </p>
              <p className="text-xs text-gray-400">
                Didn&apos;t see the email? Check your spam or promotions folder.
              </p>

              <div className="pt-4 space-y-2.5">
                <Link
                  href={backLoginHref}
                  className="block w-full py-2.5 px-4 bg-brand-500 hover:bg-brand-600 text-white rounded-xl font-bold text-sm transition-colors text-center shadow-sm"
                >
                  Back to Sign In
                </Link>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="inline-flex items-center justify-center gap-1.5 w-full py-2 text-xs text-gray-500 hover:text-gray-800 font-semibold"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Try another email address
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 shrink-0 text-red-500 mt-0.5" />
                  <p>{error}</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 text-sm outline-none transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-brand-500 hover:bg-brand-600 text-white rounded-xl font-bold text-sm transition-all shadow-md hover:shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? "Sending reset email..." : "Send Reset Link"}
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="text-center pt-2">
                <Link href={backLoginHref} className="text-xs text-brand-600 hover:underline">
                  Remember password? Sign In
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center text-xs text-gray-400">
          Loading password reset...
        </div>
      }
    >
      <ForgotPasswordContent />
    </Suspense>
  );
}
