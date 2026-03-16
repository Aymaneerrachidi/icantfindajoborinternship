"use client";
import { useQuery } from "@tanstack/react-query";
import { jobsApi } from "@/lib/api";
import { useAuthStore, useResumeStore } from "@/lib/store";
import { FileText, Briefcase, TrendingUp, Upload, ArrowRight, Zap, Bell } from "lucide-react";
import Link from "next/link";

function ScoreRing({ score }: { score: number }) {
  const color = score >= 80 ? "var(--green)" : score >= 60 ? "var(--amber)" : "var(--red)";
  const r = 28, circ = 2 * Math.PI * r;
  const fill = (score / 100) * circ;
  return (
    <div style={{ position: "relative", width: 72, height: 72, flexShrink: 0 }}>
      <svg width={72} height={72} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={36} cy={36} r={r} fill="none" stroke="var(--border-2)" strokeWidth={4} />
        <circle cx={36} cy={36} r={r} fill="none" stroke={color} strokeWidth={4}
          strokeDasharray={`${fill} ${circ}`} strokeLinecap="round" />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={{ fontFamily: "JetBrains Mono, monospace", fontWeight: 600, fontSize: "1rem", color: "var(--text)" }}>{score}</span>
      </div>
    </div>
  );
}

const quickLinks = [
  { href: "/dashboard/resume",      icon: FileText,   label: "Resume",     sub: "Upload & analyze" },
  { href: "/dashboard/jobs",        icon: Briefcase,  label: "Jobs",       sub: "Find matches" },
  { href: "/dashboard/skills",      icon: TrendingUp, label: "Skills",     sub: "Gap analysis" },
  { href: "/dashboard/alerts",      icon: Bell,       label: "Alerts",     sub: "Job notifications" },
];

export default function DashboardPage() {
  const user      = useAuthStore((s) => s.user);
  const resumeId  = useResumeStore((s) => s.resumeId);
  const atsScore  = useResumeStore((s) => s.atsScore);
  const hasResume = !!resumeId;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const { data: feed } = useQuery({
    queryKey: ["job-feed"],
    queryFn: () => jobsApi.getFeed({ limit: 5 }),
    retry: false,
    enabled: hasResume,
  });

  const { data: skillGap } = useQuery({
    queryKey: ["skill-gap"],
    queryFn: jobsApi.getSkillGap,
    retry: false,
    enabled: hasResume,
  });

  const topJobs      = feed?.slice(0, 4) || [];
  const missingSkills = skillGap?.missing_skills?.slice(0, 5) || [];

  return (
    <div style={{ padding: "2.5rem 2rem", maxWidth: 900 }}>

      {/* Header */}
      <div style={{ marginBottom: "2rem" }}>
        <h1 style={{ fontFamily: "Syne, sans-serif", fontSize: "1.5rem", fontWeight: 700, color: "var(--text)", letterSpacing: "-0.03em" }}>
          {greeting}, {user?.name?.split(" ")[0] || "there"}
        </h1>
        <p style={{ color: "var(--text-2)", fontSize: "0.875rem", marginTop: 4 }}>
          {hasResume ? "Here's your career snapshot." : "Upload your resume to get started."}
        </p>
      </div>

      {/* Resume CTA */}
      {!hasResume && (
        <div className="card" style={{ marginBottom: "1.5rem", borderColor: "rgba(200,149,48,0.2)", background: "rgba(200,149,48,0.04)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "1.25rem" }}>
            <div style={{ width: 44, height: 44, background: "rgba(200,149,48,0.12)", border: "1px solid rgba(200,149,48,0.2)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <Upload size={18} color="var(--gold)" />
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ fontFamily: "Syne, sans-serif", fontWeight: 600, color: "var(--text)", fontSize: "0.95rem", marginBottom: 2 }}>Upload your resume</p>
              <p style={{ color: "var(--text-2)", fontSize: "0.83rem" }}>Get an ATS score, matched jobs, and skill gap report automatically.</p>
            </div>
            <Link href="/dashboard/resume" className="btn-primary" style={{ flexShrink: 0, fontSize: "0.85rem", padding: "0.5rem 1rem" }}>
              Upload <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      )}

      {/* Scores */}
      {hasResume && (
        <div className="card" style={{ marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem" }}>
            <p className="section-title" style={{ marginBottom: 0 }}>Your scores</p>
            <Link href="/dashboard/resume" style={{ fontSize: "0.8rem", color: "var(--gold)", textDecoration: "none" }}>View details →</Link>
          </div>
          <div style={{ display: "flex", gap: "2rem", flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.875rem" }}>
              <ScoreRing score={atsScore || 0} />
              <div>
                <p style={{ fontFamily: "Syne, sans-serif", fontWeight: 600, fontSize: "0.85rem", color: "var(--text)" }}>ATS Score</p>
                <p style={{ color: "var(--text-2)", fontSize: "0.78rem" }}>Resume quality</p>
              </div>
            </div>
            {skillGap && (
              <div style={{ display: "flex", alignItems: "center", gap: "0.875rem" }}>
                <ScoreRing score={Math.round(skillGap.coverage_rate * 100)} />
                <div>
                  <p style={{ fontFamily: "Syne, sans-serif", fontWeight: 600, fontSize: "0.85rem", color: "var(--text)" }}>Skill Coverage</p>
                  <p style={{ color: "var(--text-2)", fontSize: "0.78rem" }}>Vs target roles</p>
                </div>
              </div>
            )}
            {topJobs[0] && (
              <div style={{ display: "flex", alignItems: "center", gap: "0.875rem" }}>
                <ScoreRing score={Math.round(topJobs[0].overall_score)} />
                <div>
                  <p style={{ fontFamily: "Syne, sans-serif", fontWeight: 600, fontSize: "0.85rem", color: "var(--text)" }}>Top Match</p>
                  <p style={{ color: "var(--text-2)", fontSize: "0.78rem" }}>Best job fit</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quick Links */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "0.75rem", marginBottom: "1.5rem" }}>
        {quickLinks.map(({ href, icon: Icon, label, sub }) => (
          <Link key={href} href={href} style={{ textDecoration: "none" }}>
            <div className="card-sm" style={{ transition: "border-color 0.12s, background 0.12s", cursor: "pointer" }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = "rgba(200,149,48,0.25)"; e.currentTarget.style.background = "var(--surface-2)"; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.background = "var(--surface)"; }}>
              <Icon size={16} color="var(--gold)" strokeWidth={1.75} style={{ marginBottom: "0.6rem" }} />
              <p style={{ fontFamily: "Syne, sans-serif", fontWeight: 600, fontSize: "0.85rem", color: "var(--text)" }}>{label}</p>
              <p style={{ fontSize: "0.75rem", color: "var(--text-2)", marginTop: 2 }}>{sub}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Jobs + Skills */}
      {hasResume && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
          {/* Top Matches */}
          <div className="card">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem" }}>
              <p className="section-title" style={{ marginBottom: 0 }}>Top matches</p>
              <Link href="/dashboard/jobs" style={{ fontSize: "0.78rem", color: "var(--gold)", textDecoration: "none" }}>See all →</Link>
            </div>
            {topJobs.length === 0 ? (
              <div style={{ textAlign: "center", padding: "2rem 0", color: "var(--text-3)", fontSize: "0.83rem" }}>
                <Briefcase size={24} style={{ margin: "0 auto 0.5rem", opacity: 0.3 }} />
                <p>No matches yet</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {topJobs.map((m: any) => (
                  <div key={m.job.id} style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.6rem 0.75rem", borderRadius: 7, background: "var(--surface-2)" }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: "0.83rem", fontWeight: 500, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.job.title}</p>
                      <p style={{ fontSize: "0.75rem", color: "var(--text-2)" }}>{m.job.company_name}</p>
                    </div>
                    <span style={{
                      fontFamily: "JetBrains Mono, monospace", fontSize: "0.8rem", fontWeight: 600, flexShrink: 0,
                      color: m.overall_score >= 80 ? "var(--green)" : m.overall_score >= 60 ? "var(--amber)" : "var(--red)"
                    }}>{Math.round(m.overall_score)}%</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Skills to learn */}
          <div className="card">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem" }}>
              <p className="section-title" style={{ marginBottom: 0 }}>Skills to learn</p>
              <Link href="/dashboard/skills" style={{ fontSize: "0.78rem", color: "var(--gold)", textDecoration: "none" }}>Full report →</Link>
            </div>
            {missingSkills.length === 0 ? (
              <div style={{ textAlign: "center", padding: "2rem 0", color: "var(--text-3)", fontSize: "0.83rem" }}>
                <TrendingUp size={24} style={{ margin: "0 auto 0.5rem", opacity: 0.3 }} />
                <p>Appears after job matches</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {missingSkills.map((item: any, i: number) => (
                  <div key={item.skill} style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                    <span style={{ fontFamily: "JetBrains Mono, monospace", fontSize: "0.7rem", color: "var(--text-3)", width: 16 }}>{i + 1}</span>
                    <span style={{ fontSize: "0.83rem", color: "var(--text)", flex: 1 }}>{item.skill}</span>
                    <span style={{ fontSize: "0.72rem", color: "var(--text-3)" }}>{item.frequency} roles</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
