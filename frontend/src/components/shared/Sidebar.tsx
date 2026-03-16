"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, FileText, Briefcase, TrendingUp, Bell, Settings, Zap, LogOut, GraduationCap } from "lucide-react";
import { useAuthStore } from "@/lib/store";
import { useRouter } from "next/navigation";

const nav = [
  { href: "/dashboard",             icon: LayoutDashboard, label: "Dashboard" },
  { href: "/dashboard/resume",      icon: FileText,         label: "Resume" },
  { href: "/dashboard/jobs",        icon: Briefcase,        label: "Job Feed" },
  { href: "/dashboard/internships", icon: GraduationCap,    label: "Internships" },
  { href: "/dashboard/skills",      icon: TrendingUp,       label: "Skill Gaps" },
  { href: "/dashboard/alerts",      icon: Bell,             label: "Alerts" },
];

export function Sidebar() {
  const pathname = usePathname();
  const logout   = useAuthStore((s) => s.logout);
  const user     = useAuthStore((s) => s.user);
  const router   = useRouter();

  const handleLogout = () => { logout(); router.push("/"); };

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === href : pathname.startsWith(href);

  return (
    <aside style={{
      width: 220, minHeight: "100vh", flexShrink: 0,
      background: "var(--surface)", borderRight: "1px solid var(--border)",
      display: "flex", flexDirection: "column",
    }}>
      {/* Logo */}
      <div style={{ padding: "1.25rem 1rem", borderBottom: "1px solid var(--border)" }}>
        <Link href="/dashboard" style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none" }}>
          <div style={{ width: 28, height: 28, background: "var(--gold)", borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <Zap size={14} color="#0a0a0c" strokeWidth={2.5} />
          </div>
          <span style={{ fontFamily: "Syne, sans-serif", fontWeight: 700, fontSize: "0.9rem", color: "var(--text)", letterSpacing: "-0.02em" }}>
            Career Copilot
          </span>
        </Link>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: "0.75rem 0.5rem", display: "flex", flexDirection: "column", gap: 2 }}>
        {nav.map(({ href, icon: Icon, label }) => (
          <Link key={href} href={href} style={{
            display: "flex", alignItems: "center", gap: 9,
            padding: "0.5rem 0.75rem", borderRadius: 7, fontSize: "0.845rem",
            fontWeight: isActive(href) ? 500 : 400,
            color: isActive(href) ? "var(--gold)" : "var(--text-2)",
            background: isActive(href) ? "rgba(200,149,48,0.1)" : "transparent",
            border: isActive(href) ? "1px solid rgba(200,149,48,0.15)" : "1px solid transparent",
            textDecoration: "none", transition: "all 0.12s",
          }}
            onMouseEnter={e => { if (!isActive(href)) { e.currentTarget.style.color = "var(--text)"; e.currentTarget.style.background = "var(--surface-2)"; } }}
            onMouseLeave={e => { if (!isActive(href)) { e.currentTarget.style.color = "var(--text-2)"; e.currentTarget.style.background = "transparent"; } }}>
            <Icon size={15} strokeWidth={1.75} style={{ flexShrink: 0 }} />
            {label}
          </Link>
        ))}
      </nav>

      {/* User */}
      <div style={{ padding: "0.75rem 0.5rem", borderTop: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 2 }}>
        <Link href="/dashboard/settings" style={{
          display: "flex", alignItems: "center", gap: 9, padding: "0.5rem 0.75rem",
          borderRadius: 7, fontSize: "0.845rem", color: "var(--text-2)", textDecoration: "none", transition: "all 0.12s",
        }}
          onMouseEnter={e => { e.currentTarget.style.color = "var(--text)"; e.currentTarget.style.background = "var(--surface-2)"; }}
          onMouseLeave={e => { e.currentTarget.style.color = "var(--text-2)"; e.currentTarget.style.background = "transparent"; }}>
          <Settings size={15} strokeWidth={1.75} />
          Settings
        </Link>

        <button onClick={handleLogout} style={{
          display: "flex", alignItems: "center", gap: 9, padding: "0.5rem 0.75rem",
          borderRadius: 7, fontSize: "0.845rem", color: "var(--text-2)",
          background: "transparent", border: "none", cursor: "pointer", width: "100%", textAlign: "left", transition: "all 0.12s",
        }}
          onMouseEnter={e => { e.currentTarget.style.color = "var(--red)"; e.currentTarget.style.background = "rgba(224,80,80,0.07)"; }}
          onMouseLeave={e => { e.currentTarget.style.color = "var(--text-2)"; e.currentTarget.style.background = "transparent"; }}>
          <LogOut size={15} strokeWidth={1.75} />
          Sign out
        </button>

        {/* User info */}
        <div style={{ padding: "0.5rem 0.75rem", marginTop: 4 }}>
          <p style={{ fontSize: "0.75rem", color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {user?.email}
          </p>
          <span className="badge badge-gray" style={{ marginTop: 4, fontSize: "0.7rem" }}>
            {user?.plan?.toLowerCase() || "free"}
          </span>
        </div>
      </div>
    </aside>
  );
}
