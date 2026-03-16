"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import toast from "react-hot-toast";
import { Zap, Loader2, ArrowRight } from "lucide-react";
import { authApi } from "@/lib/api";
import { useAuthStore } from "@/lib/store";

const schema = z.object({
  name: z.string().min(1, "Name required"),
  email: z.string().email("Invalid email"),
  password: z.string().min(8, "Min 8 characters"),
});
type FormData = z.infer<typeof schema>;

export default function RegisterPage() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const res = await authApi.register(data);
      setAuth(res.access_token, { id: res.user_id, email: res.email, name: res.name, plan: res.plan });
      toast.success("Account created!");
      router.push("/dashboard");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex" }}>
      {/* Left panel */}
      <div className="hidden lg:flex flex-col justify-between p-12"
        style={{ width: 420, background: "var(--surface)", borderRight: "1px solid var(--border)", flexShrink: 0 }}>
        <Link href="/" className="flex items-center gap-2">
          <div style={{ width: 32, height: 32, background: "var(--gold)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Zap size={16} color="#0a0a0c" strokeWidth={2.5} />
          </div>
          <span style={{ fontFamily: "Syne, sans-serif", fontWeight: 700, fontSize: "1rem", color: "var(--text)", letterSpacing: "-0.03em" }}>Career Copilot</span>
        </Link>

        <div>
          <p style={{ fontFamily: "Syne, sans-serif", fontSize: "1.5rem", fontWeight: 700, color: "var(--text)", letterSpacing: "-0.03em", lineHeight: 1.3, marginBottom: "0.75rem" }}>
            Land your next role<br />faster with AI.
          </p>
          <p style={{ fontSize: "0.875rem", color: "var(--text-2)", lineHeight: 1.7 }}>
            Upload your resume and get an instant ATS score, matched jobs, and a full skill gap report — in under 2 minutes.
          </p>
        </div>

        <p style={{ fontSize: "0.75rem", color: "var(--text-3)" }}>© 2026 Career Copilot AI</p>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center px-6">
        <div style={{ width: "100%", maxWidth: 380 }}>
          <Link href="/" className="flex items-center gap-2 mb-10 lg:hidden">
            <div style={{ width: 30, height: 30, background: "var(--gold)", borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Zap size={14} color="#0a0a0c" strokeWidth={2.5} />
            </div>
            <span style={{ fontFamily: "Syne, sans-serif", fontWeight: 700, color: "var(--text)" }}>Career Copilot</span>
          </Link>

          <h1 style={{ fontFamily: "Syne, sans-serif", fontSize: "1.6rem", fontWeight: 700, color: "var(--text)", letterSpacing: "-0.03em", marginBottom: "0.4rem" }}>
            Create account
          </h1>
          <p style={{ color: "var(--text-2)", fontSize: "0.875rem", marginBottom: "2rem" }}>Free forever. No credit card needed.</p>

          <form onSubmit={handleSubmit(onSubmit)} style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
            <div>
              <label className="label">Full name</label>
              <input {...register("name")} className="input" placeholder="Alex Johnson" />
              {errors.name && <p style={{ color: "var(--red)", fontSize: "0.75rem", marginTop: "0.3rem" }}>{errors.name.message}</p>}
            </div>
            <div>
              <label className="label">Email</label>
              <input {...register("email")} type="email" className="input" placeholder="you@example.com" />
              {errors.email && <p style={{ color: "var(--red)", fontSize: "0.75rem", marginTop: "0.3rem" }}>{errors.email.message}</p>}
            </div>
            <div>
              <label className="label">Password</label>
              <input {...register("password")} type="password" className="input" placeholder="Min. 8 characters" />
              {errors.password && <p style={{ color: "var(--red)", fontSize: "0.75rem", marginTop: "0.3rem" }}>{errors.password.message}</p>}
            </div>
            <button type="submit" disabled={loading} className="btn-primary" style={{ width: "100%", padding: "0.7rem", marginTop: "0.4rem", fontSize: "0.9rem" }}>
              {loading ? <Loader2 size={15} className="animate-spin" /> : null}
              {loading ? "Creating account…" : "Create account"}
              {!loading && <ArrowRight size={14} />}
            </button>
          </form>

          <p style={{ textAlign: "center", color: "var(--text-2)", fontSize: "0.85rem", marginTop: "1.5rem" }}>
            Already have an account?{" "}
            <Link href="/login" style={{ color: "var(--gold)" }}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
