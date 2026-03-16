import Link from "next/link";
import { ArrowRight, Zap, Target, FileText, Briefcase, TrendingUp, Chrome } from "lucide-react";

const features = [
  { icon: FileText,    title: "ATS Analyzer",         desc: "Score your resume. Get missing keywords, rewritten bullets, a clear action plan." },
  { icon: Target,      title: "AI Job Matching",       desc: "Semantic matching finds jobs that fit your actual profile — not keyword soup." },
  { icon: Zap,         title: "Resume Generator",      desc: "Generate polished LaTeX resumes in recruiter-ready templates instantly." },
  { icon: TrendingUp,  title: "Skill Gap Report",      desc: "Know exactly what to learn next based on your target roles." },
  { icon: Briefcase,   title: "Application Assistant", desc: "Cover letters, outreach messages, and follow-ups written in seconds." },
  { icon: Chrome,      title: "Browser Extension",     desc: "Analyze any job on LinkedIn or Indeed while you browse." },
];

const scores = [
  { label: "Keywords",     value: 62, color: "#d49030" },
  { label: "Formatting",   value: 90, color: "#50c080" },
  { label: "Achievements", value: 55, color: "#e05050" },
  { label: "Clarity",      value: 81, color: "#c89530" },
  { label: "Readability",  value: 88, color: "#50c080" },
];

export default function LandingPage() {
  return (
    <main style={{ background: "var(--bg)", minHeight: "100vh" }}>

      {/* Nav */}
      <nav style={{ borderBottom: "1px solid var(--border)" }}>
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div style={{ width: 32, height: 32, background: "var(--gold)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Zap size={16} color="#0a0a0c" strokeWidth={2.5} />
            </div>
            <span style={{ fontFamily: "Syne, sans-serif", fontWeight: 700, fontSize: "1rem", color: "var(--text)", letterSpacing: "-0.03em" }}>
              Career Copilot
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login" className="btn-ghost text-sm">Sign in</Link>
            <Link href="/register" className="btn-primary text-sm">Get started</Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-4xl mx-auto px-6 pt-24 pb-20 text-center">
        <div className="inline-flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full mb-8"
          style={{ background: "rgba(200,149,48,0.1)", border: "1px solid rgba(200,149,48,0.25)", color: "var(--gold)", fontFamily: "JetBrains Mono, monospace" }}>
          <span style={{ width: 6, height: 6, background: "var(--gold)", borderRadius: "50%", display: "inline-block" }} />
          Powered by Claude AI
        </div>

        <h1 style={{ fontFamily: "Syne, sans-serif", fontSize: "clamp(2.8rem, 6vw, 4.5rem)", fontWeight: 800, color: "var(--text)", lineHeight: 1.05, letterSpacing: "-0.04em", marginBottom: "1.5rem" }}>
          Your AI<br />
          <span style={{ color: "var(--gold)" }}>Career OS</span>
        </h1>

        <p style={{ fontSize: "1.125rem", color: "var(--text-2)", maxWidth: "560px", margin: "0 auto 2.5rem", lineHeight: 1.7 }}>
          Optimize your resume, discover matched opportunities, and generate application materials — all in one place.
        </p>

        <div className="flex items-center justify-center gap-3">
          <Link href="/register" className="btn-primary" style={{ padding: "0.7rem 1.5rem", fontSize: "0.95rem" }}>
            Start for free <ArrowRight size={15} />
          </Link>
          <Link href="/login" className="btn-secondary" style={{ padding: "0.7rem 1.5rem", fontSize: "0.95rem" }}>
            Sign in
          </Link>
        </div>
        <p style={{ color: "var(--text-3)", fontSize: "0.8rem", marginTop: "1rem" }}>No credit card required</p>
      </section>

      {/* ATS Preview Card */}
      <section className="max-w-2xl mx-auto px-6 mb-24">
        <div className="card" style={{ border: "1px solid var(--border-2)" }}>
          <div className="flex items-start justify-between mb-6">
            <div>
              <p style={{ fontFamily: "Syne, sans-serif", fontWeight: 600, color: "var(--text)", fontSize: "0.95rem" }}>ATS Analysis</p>
              <p style={{ color: "var(--text-3)", fontSize: "0.8rem", fontFamily: "JetBrains Mono, monospace", marginTop: 2 }}>your-resume.pdf</p>
            </div>
            <div className="text-right">
              <div style={{ fontFamily: "Syne, sans-serif", fontSize: "2.5rem", fontWeight: 800, color: "var(--gold)", lineHeight: 1 }}>74</div>
              <div style={{ color: "var(--text-3)", fontSize: "0.75rem" }}>/ 100</div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            {scores.map((s) => (
              <div key={s.label}>
                <div className="flex justify-between mb-1.5" style={{ fontSize: "0.8rem" }}>
                  <span style={{ color: "var(--text-2)" }}>{s.label}</span>
                  <span style={{ fontFamily: "JetBrains Mono, monospace", color: "var(--text-3)" }}>{s.value}</span>
                </div>
                <div className="score-bar">
                  <div className="score-bar-fill" style={{ width: `${s.value}%`, background: s.color }} />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 p-3 rounded-lg" style={{ background: "rgba(224,80,80,0.07)", border: "1px solid rgba(224,80,80,0.15)" }}>
            <p style={{ fontSize: "0.8rem", color: "#e05050", fontWeight: 500 }}>3 issues found</p>
            <p style={{ fontSize: "0.78rem", color: "var(--text-2)", marginTop: "0.3rem" }}>Missing: Docker, Kubernetes, CI/CD · 3 weak bullets · Low achievement metrics</p>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 pb-28">
        <div className="mb-12 text-center">
          <h2 style={{ fontFamily: "Syne, sans-serif", fontSize: "1.9rem", fontWeight: 700, color: "var(--text)", letterSpacing: "-0.03em", marginBottom: "0.5rem" }}>
            Everything you need to land the role
          </h2>
          <p style={{ color: "var(--text-2)", fontSize: "0.95rem" }}>One platform. No tab switching.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((f) => (
            <div key={f.title} className="card-sm" style={{ transition: "border-color 0.15s", cursor: "default" }}
              onMouseEnter={e => (e.currentTarget.style.borderColor = "var(--border-2)")}
              onMouseLeave={e => (e.currentTarget.style.borderColor = "var(--border)")}>
              <div style={{ width: 36, height: 36, background: "rgba(200,149,48,0.1)", border: "1px solid rgba(200,149,48,0.2)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "0.9rem" }}>
                <f.icon size={16} color="var(--gold)" />
              </div>
              <p style={{ fontFamily: "Syne, sans-serif", fontWeight: 600, fontSize: "0.9rem", color: "var(--text)", marginBottom: "0.4rem" }}>{f.title}</p>
              <p style={{ fontSize: "0.82rem", color: "var(--text-2)", lineHeight: 1.65 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer style={{ borderTop: "1px solid var(--border)", padding: "2rem 1.5rem", textAlign: "center", color: "var(--text-3)", fontSize: "0.8rem" }}>
        © 2026 Career Copilot AI
      </footer>
    </main>
  );
}
