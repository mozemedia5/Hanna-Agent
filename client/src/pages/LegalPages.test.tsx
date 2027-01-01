// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { render, screen, cleanup } from "@testing-library/react";
import { describe, it, expect, afterEach } from "vitest";
import { PrivacyPolicyPage, TermsPage } from "./LegalPages";

afterEach(() => cleanup());

describe("PrivacyPolicyPage", () => {
  it("shows the Jan 1 2027 effective date and the MCP/connector token commitments", () => {
    render(<PrivacyPolicyPage />);
    expect(screen.getByRole("heading", { name: "Privacy Policy" })).toBeInTheDocument();
    expect(screen.getAllByText(/January 1, 2027/).length).toBeGreaterThan(0);
    expect(screen.getByText(/stay private/i)).toBeInTheDocument();
    expect(screen.getAllByText(/AES-256-GCM/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/MCP/).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: /Terms & Conditions/i })[0]).toHaveAttribute("href", "/terms");
  });
});

describe("TermsPage", () => {
  it("shows the Jan 1 2027 effective date and the token rules", () => {
    render(<TermsPage />);
    expect(screen.getByRole("heading", { name: "Terms and Conditions" })).toBeInTheDocument();
    expect(screen.getAllByText(/January 1, 2027/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/token/i).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: /Privacy Policy/i })[0]).toHaveAttribute("href", "/privacy-policy");
  });
});
