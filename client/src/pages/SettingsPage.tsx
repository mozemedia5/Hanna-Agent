/*
 * Settings Page — Unified Settings & Workspace Personalization
 * Unifies profile identity, customize instructions, tokens, usage, affiliate rewards, what's new & help.
 */
import React from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  getUserProfile,
  saveUserProfile,
} from "@/lib/firestore";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Moon,
  Sun,
  Monitor,
  Check,
  CreditCard,
  Copy,
  Zap,
  Clock,
  Users,
  DollarSign,
  TrendingUp,
} from "lucide-react";
import { useEffect, useState } from "react";
import { getUserCredits } from "@/lib/credits";
import { getAffiliateLink, getReferralRecords, type ReferralRecord } from "@/lib/affiliate";

type SettingsPageProps = {
  theme: "light" | "dark" | "system";
  onThemeChange: (theme: "light" | "dark" | "system") => void;
  onBack?: () => void;
};

export default function SettingsPage({
  theme,
  onThemeChange,
  onBack,
}: SettingsPageProps) {
  const { user } = useAuth();
  const [userCredits, setUserCredits] = useState<number>(getUserCredits);
  const [referrals, setReferrals] = useState<ReferralRecord[]>(getReferralRecords);
  const [profile, setProfile] = useState({
    displayName: "",
    photoURL: "",
    bio: "",
    customInstructions: "",
  });

  useEffect(() => {
    const syncCredits = () => setUserCredits(getUserCredits());
    window.addEventListener("hanna_credits_updated", syncCredits);
    window.addEventListener("storage", syncCredits);
    return () => {
      window.removeEventListener("hanna_credits_updated", syncCredits);
      window.removeEventListener("storage", syncCredits);
    };
  }, []);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copiedAffiliate, setCopiedAffiliate] = useState(false);

  useEffect(() => {
    void getUserProfile()
      .then(res =>
        setProfile({
          displayName: res.displayName,
          photoURL: res.photoURL,
          bio: res.bio,
          customInstructions: res.customInstructions || "",
        })
      )
      .catch(() => undefined);
  }, []);

  const updateField = (field: keyof typeof profile, value: string) =>
    setProfile(current => ({ ...current, [field]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveUserProfile({
        displayName: profile.displayName,
        photoURL: profile.photoURL,
        bio: profile.bio,
        customInstructions: profile.customInstructions,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };


  const themeOptions = [
    { value: "light" as const, label: "Light", icon: Sun, desc: "Paper white and graphite" },
    { value: "dark" as const, label: "Dark", icon: Moon, desc: "Charcoal and soft white" },
    { value: "system" as const, label: "System", icon: Monitor, desc: "Follow your device" },
  ];

  const [accentColor, setAccentColor] = useState<string>(() => {
    return localStorage.getItem("hanna_user_bubble_color") || "cream";
  });

  const accentOptions = [
    { id: "ffc1c1", label: "#FFC1C1 Coral", bg: "#FFC1C1", border: "#e59c9c", textColor: "#0f0f0f" },
    { id: "e2cef3", label: "#E2CEF3 Lavender", bg: "#E2CEF3", border: "#c8ade1", textColor: "#0f0f0f" },
    { id: "f0fff0", label: "#F0FFF0 Honeydew", bg: "#F0FFF0", border: "#b9e2b9", textColor: "#0f0f0f" },
    { id: "f4a0a0", label: "#F4A0A0 Salmon", bg: "#F4A0A0", border: "#d67c7c", textColor: "#0f0f0f" },
    { id: "ccaae6", label: "#CCAAE6 Lilac", bg: "#CCAAE6", border: "#a981c9", textColor: "#0f0f0f" },
    { id: "ceff00", label: "#CEFF00 Lime", bg: "#CEFF00", border: "#afd800", textColor: "#0f0f0f" },
    { id: "fef8e0", label: "#FEF8E0 Cream", bg: "#FEF8E0", border: "#e2d6a5", textColor: "#0f0f0f" },
    { id: "a0438e", label: "#A0438E Plum", bg: "#A0438E", border: "#be5ea9", textColor: "#ffffff" },
    { id: "default", label: "Graphite", bg: "var(--surface-raised)", border: "var(--border)", textColor: "var(--text-primary)" },
  ];

  const handleAccentSelect = (id: string) => {
    setAccentColor(id);
    localStorage.setItem("hanna_user_bubble_color", id);
  };

  const affiliateLink = getAffiliateLink(user?.email || user?.displayName || "user");

  return (
    <div className="page-container">
      {/* Back Navigation */}
      <div className="page-header-top">
        {onBack && (
          <button className="back-button" onClick={onBack} aria-label="Go back">
            <ArrowLeft size={16} />
            <span>Back</span>
          </button>
        )}
      </div>

      <div className="page-header">
        <div className="page-header-text">
          <span className="eyebrow">Workspace & Account</span>
          <h1 className="page-title">Settings</h1>
          <p className="page-description">
            Personalize how Hanna works for you. Manage profile identity, custom persona instructions, tokens, usage, affiliate rewards, and system options.
          </p>
        </div>
      </div>

      {/* User Account Overview */}
      <section className="settings-card">
        <div className="settings-card-header">
          <div>
            <h3>Profile & Account</h3>
            <span className="settings-card-subtitle">
              Your account details and personal workspace identity
            </span>
          </div>
        </div>
        <div className="profile-card-top" style={{ padding: "16px 0 0" }}>
          <div className="profile-avatar-large">
            {user?.photoURL ? (
              <img src={user.photoURL} alt="" />
            ) : (
              (user?.displayName || user?.email || "U")
                .slice(0, 1)
                .toUpperCase()
            )}
          </div>
          <div className="profile-info">
            <h2>{profile.displayName || user?.displayName || "User"}</h2>
            <span>{user?.email || "No email"}</span>
          </div>
        </div>
      </section>

      {/* Workspace Identity */}
      <section className="settings-card">
        <div className="settings-card-header">
          <div>
            <h3>Workspace Identity</h3>
            <span className="settings-card-subtitle">
              How Hanna addresses you and your workspace
            </span>
          </div>
        </div>
        <div className="settings-form">
          <label className="settings-field">
            <span className="settings-field-label">Display name</span>
            <input
              value={profile.displayName}
              onChange={e => updateField("displayName", e.target.value)}
              placeholder="Your name or workspace name"
            />
          </label>
          <label className="settings-field">
            <span className="settings-field-label">About you</span>
            <textarea
              value={profile.bio}
              onChange={e => updateField("bio", e.target.value)}
              placeholder="A background context for Hanna: your role, business, or interests"
              maxLength={500}
              rows={3}
            />
            <span className="settings-field-hint">
              {profile.bio.length}/500 characters
            </span>
          </label>
        </div>
      </section>

      {/* Hanna Persona & Custom Instructions */}
      <section className="settings-card">
        <div className="settings-card-header">
          <div>
            <h3>Hanna Persona & Custom Instructions</h3>
            <span className="settings-card-subtitle">
              Define instructions for how Hanna should answer all your prompts
            </span>
          </div>
        </div>
        <div className="settings-form">
          <label className="settings-field">
            <span className="settings-field-label">
              Custom instructions for Hanna
            </span>
            <textarea
              value={profile.customInstructions}
              onChange={e =>
                updateField("customInstructions", e.target.value)
              }
              placeholder="E.g. Be concise, focus on E-Commerce strategies, write code in TypeScript, always include actionable steps..."
              maxLength={1000}
              rows={5}
            />
            <span className="settings-field-hint">
              Hanna will follow these instructions across all conversations.{" "}
              {profile.customInstructions.length}/1000 characters.
            </span>
          </label>

          <div className="persona-presets">
            <span className="settings-field-label">Quick personas</span>
            <div className="persona-grid">
              {[
                {
                  label: "E-Commerce Expert",
                  desc: "Focus on Shopify, products, and conversions",
                  instructions:
                    "Focus on e-commerce strategies. Help me with Shopify store optimization, product descriptions, marketing campaigns, and conversion rate improvements.",
                },
                {
                  label: "Code Assistant",
                  desc: "TypeScript, React, debugging help",
                  instructions:
                    "Be a technical code assistant. Write clean TypeScript and React code. Help me debug issues, review code, and suggest architectural improvements.",
                },
                {
                  label: "Research Analyst",
                  desc: "Deep research and analysis",
                  instructions:
                    "Act as a research analyst. Provide thorough, well-sourced analysis. Break down complex topics, compare options with pros/cons, and deliver actionable insights.",
                },
                {
                  label: "Creative Writer",
                  desc: "Content, copy, and storytelling",
                  instructions:
                    "Be a creative writing assistant. Help me craft engaging content, social media copy, blog posts, and marketing materials with a compelling voice.",
                },
              ].map(preset => (
                <button
                  key={preset.label}
                  className="persona-preset-card"
                  onClick={() =>
                    updateField("customInstructions", preset.instructions)
                  }
                >
                  <strong>{preset.label}</strong>
                  <span>{preset.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>


      {/* Usage, Tokens & Credit Quota */}
      <section className="settings-card">
        <div className="settings-card-header">
          <div>
            <h3>Usage, Tokens & Credits</h3>
            <span className="settings-card-subtitle">
              Track your weekly credit allowance, token quota, and task accountability
            </span>
          </div>
        </div>
        <div style={{ display: "grid", gap: "16px", marginTop: "16px" }}>
          <div className="profile-credits-card" style={{ margin: 0 }}>
            <div className="credits-header">
              <CreditCard size={18} />
              <span>Weekly Credit Allowance</span>
              <span className="credits-amount">{userCredits} credits left</span>
            </div>
            <div className="credits-bar">
              <div className="credits-bar-fill" style={{ width: `${Math.min(100, Math.max(5, (userCredits / 1000) * 100))}%` }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-secondary)", marginTop: "8px" }}>
              <span>Weekly Token Quota: 2,500 tokens/week (Hanna Lite)</span>
              <span>Refreshes weekly at 00:00 UTC</span>
            </div>
          </div>

          <div style={{ background: "var(--surface)", border: "1px solid var(--border)", padding: "14px", borderRadius: "12px" }}>
            <strong style={{ fontSize: "12px", color: "var(--text-primary)", display: "block", marginBottom: "8px" }}>
              Task Consumption Accountability
            </strong>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "8px", fontSize: "12px" }}>
              <div style={{ background: "var(--surface-raised)", padding: "8px 10px", borderRadius: "8px" }}>
                <span style={{ color: "var(--text-tertiary)", display: "block", fontSize: "11px" }}>Huge / Complex Tasks</span>
                <strong style={{ color: "#ea4335" }}>20 credits</strong>
              </div>
              <div style={{ background: "var(--surface-raised)", padding: "8px 10px", borderRadius: "8px" }}>
                <span style={{ color: "var(--text-tertiary)", display: "block", fontSize: "11px" }}>Standard Tasks</span>
                <strong style={{ color: "var(--gemini-accent)" }}>5 credits</strong>
              </div>
              <div style={{ background: "var(--surface-raised)", padding: "8px 10px", borderRadius: "8px" }}>
                <span style={{ color: "var(--text-tertiary)", display: "block", fontSize: "11px" }}>Simple Tasks</span>
                <strong style={{ color: "#34a853" }}>2 credits</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Affiliate Program & Referrals Accountability */}
      <section className="settings-card">
        <div className="settings-card-header">
          <div>
            <h3>Affiliate Program &amp; Referral Accountability</h3>
            <span className="settings-card-subtitle">
              App domain: hanna-agent.vercel.app • Share link and earn 100% commission on finalized user registrations
            </span>
          </div>
        </div>
        <div style={{ display: "grid", gap: "16px", marginTop: "16px" }}>
          {/* Functional Referral Link Banner */}
          <div style={{ background: "var(--surface)", border: "1px solid var(--border)", padding: "14px 16px", borderRadius: "12px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
            <div>
              <strong style={{ fontSize: "13px", color: "var(--text-primary)", display: "block" }}>Your Functional Referral Link</strong>
              <span style={{ fontSize: "12px", color: "var(--gemini-accent)", wordBreak: "break-all" }}>{affiliateLink}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                navigator.clipboard.writeText(affiliateLink);
                setCopiedAffiliate(true);
                setTimeout(() => setCopiedAffiliate(false), 2000);
              }}
              style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              {copiedAffiliate ? <Check size={14} /> : <Copy size={14} />}
              {copiedAffiliate ? "Copied" : "Copy Link"}
            </Button>
          </div>

          {/* Referral Summary Metrics */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "10px" }}>
            <div style={{ background: "var(--surface-raised)", border: "1px solid var(--border)", padding: "12px", borderRadius: "10px" }}>
              <span style={{ fontSize: "11px", color: "var(--text-tertiary)", display: "block" }}>Link Clicks &amp; Uses</span>
              <strong style={{ fontSize: "18px", color: "var(--text-primary)" }}>{referrals.length}</strong>
            </div>
            <div style={{ background: "var(--surface-raised)", border: "1px solid var(--border)", padding: "12px", borderRadius: "10px" }}>
              <span style={{ fontSize: "11px", color: "var(--text-tertiary)", display: "block" }}>Finalized Registrations</span>
              <strong style={{ fontSize: "18px", color: "#34a853" }}>{referrals.filter(r => r.status === "Finalized Registration").length}</strong>
            </div>
            <div style={{ background: "var(--surface-raised)", border: "1px solid var(--border)", padding: "12px", borderRadius: "10px" }}>
              <span style={{ fontSize: "11px", color: "var(--text-tertiary)", display: "block" }}>Estimated Commissions</span>
              <strong style={{ fontSize: "18px", color: "var(--gemini-accent)" }}>${(referrals.length * 5.99).toFixed(2)} USD</strong>
            </div>
          </div>

          {/* Referred Users Accountability Log Table */}
          <div style={{ overflowX: "auto" }}>
            <strong style={{ fontSize: "12px", color: "var(--text-primary)", display: "block", marginBottom: "8px" }}>
              Referred Users Accountability Log
            </strong>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px", color: "var(--text-primary)" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border)", textTransform: "uppercase", fontSize: "11px", color: "var(--text-tertiary)", letterSpacing: ".05em" }}>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>Referred User</th>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>Registration Time</th>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>Status</th>
                  <th style={{ textAlign: "right", padding: "8px 10px" }}>Est. Commission</th>
                </tr>
              </thead>
              <tbody>
                {referrals.map(ref => (
                  <tr key={ref.id} style={{ borderBottom: "1px solid var(--border)" }}>
                    <td style={{ padding: "8px 10px" }}>
                      <strong style={{ display: "block", fontSize: "12px" }}>@{ref.referredUser}</strong>
                      <span style={{ fontSize: "11px", color: "var(--text-tertiary)" }}>{ref.emailSnippet}</span>
                    </td>
                    <td style={{ padding: "8px 10px", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                      {ref.registeredAt}
                    </td>
                    <td style={{ padding: "8px 10px" }}>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          padding: "2px 8px",
                          borderRadius: "9999px",
                          background: "rgba(52, 168, 83, 0.15)",
                          color: "#34a853",
                          border: "1px solid rgba(52, 168, 83, 0.3)",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        <Check size={11} /> {ref.status}
                      </span>
                    </td>
                    <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700, color: "var(--gemini-accent)" }}>
                      {ref.estimatedCommission}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>



      {/* Appearance & Prompt Accent Style */}
      <section className="settings-card">
        <div className="settings-card-header">
          <div>
            <h3>Appearance & User Prompt Accent</h3>
            <span className="settings-card-subtitle">
              Choose theme and user message bubble accent color
            </span>
          </div>
        </div>

        <div style={{ marginBottom: "20px" }}>
          <span className="settings-field-label" style={{ display: "block", marginBottom: "8px" }}>
            Workspace Theme
          </span>
          <div className="theme-options-grid">
            {themeOptions.map(opt => (
              <button
                key={opt.value}
                className={`theme-option-card ${theme === opt.value ? "is-selected" : ""}`}
                onClick={() => onThemeChange(opt.value)}
              >
                <opt.icon size={20} />
                <span className="theme-option-label">{opt.label}</span>
                <span className="theme-option-desc">{opt.desc}</span>
                {theme === opt.value && (
                  <span className="theme-check">
                    <Check size={14} />
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="settings-field-label" style={{ display: "block", marginBottom: "8px" }}>
            User Message Accent Color
          </span>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: "10px" }}>
            {accentOptions.map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleAccentSelect(opt.id)}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  padding: "12px 8px",
                  borderRadius: "12px",
                  background: opt.bg,
                  border: `2px solid ${accentColor === opt.id ? (opt.textColor === "#ffffff" ? "#ffffff" : "#0f0f0f") : opt.border}`,
                  cursor: "pointer",
                  color: opt.textColor,
                  fontSize: "12px",
                  fontWeight: "600",
                }}
              >
                <span>{opt.label}</span>
                {accentColor === opt.id && <Check size={14} style={{ color: opt.textColor === "#ffffff" ? "#ffffff" : "#0f0f0f" }} />}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Legal */}
      <section className="settings-card">
        <div className="settings-card-header">
          <div>
            <h3>Legal</h3>
            <span className="settings-card-subtitle">
              Privacy Policy and Terms &amp; Conditions · Effective January 1, 2027
            </span>
          </div>
        </div>
        <div style={{ display: "grid", gap: "10px" }}>
          <a href="/privacy-policy" target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", padding: "14px 16px", borderRadius: "12px", border: "1px solid var(--border)", background: "var(--surface-raised)", color: "var(--text-primary)", textDecoration: "none" }}>
            <span>
              <strong style={{ display: "block", fontSize: "13px" }}>Privacy Policy</strong>
              <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>How your data — and your connector &amp; MCP tokens — are kept private and encrypted.</span>
            </span>
            <span aria-hidden="true" style={{ color: "var(--text-tertiary)" }}>→</span>
          </a>
          <a href="/terms" target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", padding: "14px 16px", borderRadius: "12px", border: "1px solid var(--border)", background: "var(--surface-raised)", color: "var(--text-primary)", textDecoration: "none" }}>
            <span>
              <strong style={{ display: "block", fontSize: "13px" }}>Terms &amp; Conditions</strong>
              <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>The rules for using Hanna, plans, trials, credits, and connected services.</span>
            </span>
            <span aria-hidden="true" style={{ color: "var(--text-tertiary)" }}>→</span>
          </a>
        </div>
      </section>

      {/* Save */}
      <div className="settings-save-bar">
        <Button
          onClick={handleSave}
          disabled={saving || !profile.displayName.trim()}
          style={{
            background: "var(--text-primary)",
            color: "var(--surface)",
            border: "1px solid var(--text-primary)",
            borderRadius: "10px",
            padding: "10px 24px",
            fontWeight: "600",
            fontSize: "14px",
            cursor: "pointer",
            transition: "all 0.15s ease",
          }}
        >
          {saved ? "Saved" : saving ? "Saving..." : "Save settings"}
        </Button>
      </div>
    </div>
  );
}
