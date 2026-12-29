import { Sparkles } from "lucide-react";
import React from "react";

export type CitationSource = {
  url: string;
  title?: string;
  domain?: string;
};

export type AiResponseLoadingProps = {
  /** Citations found so far. Placeholder chips render while this is empty. */
  citations?: CitationSource[];
  /**
   * How many placeholder citation chips to show before real sources arrive.
   * Set to 0 to hide the placeholder row entirely.
   */
  placeholderCitations?: number;
};

/** Skeleton bar widths (percent) mimicking a short paragraph. */
export const AI_SKELETON_BAR_WIDTHS = [100, 92, 78, 45] as const;

function domainOf(citation: CitationSource): string {
  if (citation.domain) return citation.domain;
  try {
    return new URL(citation.url).hostname.replace(/^www\./, "");
  } catch {
    return citation.url;
  }
}

/**
 * Extract unique http(s) sources from streamed/final answer text so the
 * citations row can populate even before the backend sends citation events.
 */
export function extractCitationsFromText(text: string, limit = 6): CitationSource[] {
  if (!text) return [];
  const matches = text.match(/https?:\/\/[^\s<>"')\]]+/g) ?? [];
  const seen = new Set<string>();
  const citations: CitationSource[] = [];
  for (const raw of matches) {
    const url = raw.replace(/[.,;:]+$/, "");
    let domain = "";
    try {
      domain = new URL(url).hostname.replace(/^www\./, "");
    } catch {
      continue;
    }
    if (!domain || seen.has(domain)) continue;
    seen.add(domain);
    citations.push({ url, domain });
    if (citations.length >= limit) break;
  }
  return citations;
}

/**
 * Gemini-in-Chrome style AI response loading state — skeleton only, no
 * status text and no spinner.
 *
 * Order (top → bottom):
 *  1. A small, gently pulsing sparkle mark
 *  2. Horizontal, scrollable citation chips (shimmer placeholders, then
 *     favicon + domain + title) — shown only while sources are expected
 *  3. Shimmer skeleton paragraph (100% / 92% / 78% / 45% bars)
 *
 * The parent swaps this for the streamed text the moment the first token
 * arrives (`token` SSE event), so there is no layout shift. All animation
 * is CSS keyframes for a smooth 60fps, with light/dark themes via CSS
 * variables and a soft fade so the swap never flashes.
 */
export default function AiResponseLoading({
  citations = [],
  placeholderCitations = 3,
}: AiResponseLoadingProps) {
  const showCitations = citations.length > 0 || placeholderCitations > 0;

  return (
    <div
      className="ai-response-loading"
      role="status"
      aria-label="Hanna is preparing your answer"
      data-testid="ai-response-loading"
    >
      <Sparkles size={16} className="ai-loading-sparkle" aria-hidden="true" />

      {showCitations && (
        <div className="ai-loading-citations" aria-hidden={citations.length === 0}>
          {citations.length > 0
            ? citations.map((citation, index) => {
                const domain = domainOf(citation);
                const label = citation.title?.trim() || domain;
                return (
                  <a
                    key={citation.url}
                    className="ai-citation-chip"
                    href={citation.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={label}
                    style={{ animationDelay: `${index * 70}ms` }}
                  >
                    <img
                      className="ai-citation-favicon"
                      src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=32`}
                      alt=""
                      width={14}
                      height={14}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={event => {
                        event.currentTarget.style.visibility = "hidden";
                      }}
                    />
                    <span className="ai-citation-label">{label}</span>
                    {citation.title && domain !== label ? (
                      <span className="ai-citation-domain">{domain}</span>
                    ) : null}
                  </a>
                );
              })
            : Array.from({ length: placeholderCitations }).map((_, index) => (
                <span
                  key={index}
                  className="ai-citation-chip ai-citation-chip--placeholder"
                  aria-hidden="true"
                >
                  <span className="ai-citation-favicon ai-citation-favicon--placeholder" />
                  <span className="ai-citation-bar" style={{ width: `${64 + index * 14}px` }} />
                </span>
              ))}
        </div>
      )}

      <div className="ai-loading-skeleton" aria-hidden="true">
        {AI_SKELETON_BAR_WIDTHS.map((width, index) => (
          <span
            key={width}
            className="ai-skeleton-bar"
            style={{ width: `${width}%`, animationDelay: `${index * 120}ms` }}
          />
        ))}
      </div>
    </div>
  );
}
