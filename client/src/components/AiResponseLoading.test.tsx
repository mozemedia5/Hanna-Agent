// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import AiResponseLoading, {
  AI_SKELETON_BAR_WIDTHS,
  extractCitationsFromText,
} from "./AiResponseLoading";

afterEach(() => cleanup());

describe("AiResponseLoading", () => {
  it("renders the Gemini-style skeleton bars immediately, with no status text", () => {
    const { container } = render(<AiResponseLoading />);
    expect(screen.getByTestId("ai-response-loading")).toBeInTheDocument();
    expect(screen.queryByText(/Understanding your request/)).toBeNull();
    expect(screen.queryByText(/Searching for relevant sources/)).toBeNull();
    expect(screen.queryByText(/Putting together your answer/)).toBeNull();
    const bars = container.querySelectorAll(".ai-skeleton-bar");
    expect(bars).toHaveLength(4);
    expect(Array.from(bars).map(bar => (bar as HTMLElement).style.width)).toEqual(
      AI_SKELETON_BAR_WIDTHS.map(width => `${width}%`),
    );
  });

  it("shows shimmer placeholder citation chips before sources arrive", () => {
    const { container } = render(<AiResponseLoading />);
    expect(container.querySelectorAll(".ai-citation-chip--placeholder")).toHaveLength(3);
  });

  it("renders clickable citation chips with favicon and domain", () => {
    render(
      <AiResponseLoading
        citations={[
          { url: "https://www.theverge.com/ai/123", title: "AI news" },
          { url: "https://en.wikipedia.org/wiki/AI" },
        ]}
      />,
    );
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute("href", "https://www.theverge.com/ai/123");
    expect(links[0]).toHaveTextContent("AI news");
    expect(links[0]).toHaveTextContent("theverge.com");
    expect(links[1]).toHaveTextContent("en.wikipedia.org");
    expect(document.querySelector(".ai-citation-chip--placeholder")).toBeNull();
  });
});

describe("extractCitationsFromText", () => {
  it("extracts unique domains from answer text", () => {
    const citations = extractCitationsFromText(
      "See https://www.bbc.com/news/a and https://bbc.com/news/b plus https://example.org/x.",
    );
    expect(citations).toEqual([
      { url: "https://www.bbc.com/news/a", domain: "bbc.com" },
      { url: "https://example.org/x", domain: "example.org" },
    ]);
  });

  it("returns an empty list when the text has no links", () => {
    expect(extractCitationsFromText("No links here.")).toEqual([]);
    expect(extractCitationsFromText("")).toEqual([]);
  });
});
