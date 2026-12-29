import { Sparkles } from "lucide-react";
import React from "react";
import { useEffect, useRef, useState } from "react";

export type CitationSource = {
  url: string;
  title?: string;
  domain?: string;
};

export type AiResponseLoadingProps = {
  /**
   * Backend-driven status (derived from SSE events in useChatWorkflow).
   * When omitted, the component cycles through the default phrases on a
   * smooth timer instead.
   */
  statusText?: string;
  /** Citations found so far. Placeholder chips render while this is empty. */
  citations?: CitationSource[];
  /**
   * How many placeholder citation chips to show before real sources arrive.
   * Set to 0 to hide the placeholder row entirely.
   */
  placeholderCitations?: number;
};

/** Default status phrases cycled on a timer when no backend status is given. */
export const AI_RESPONSE_STATUS_PHRASES = [
  "Understanding your request...",
  "Searching for relevant sources...",
  "Reading and analyzing information...",
  "Putting together your answer...",
] as const;

/** Skeleton bar widths (percent) mimicking a short paragraph. */
export const AI_SKELETON_BAR_WIDTHS = [100, 92, 78, 45] as const;

const STATUS_CYCLE_MS = 1800;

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
 * Gemini-in-Chrome style AI response loading state.
 *
 * Order (top → bottom):
 *  1. Animated sparkle + dynamic status text ("what it's doing")
 *  2. Horizontal, scrollable citation chips (shimmer placeholders, then
 *     favicon + domain + title)
 *  3. Shimmer skeleton paragraph (100% / 92% / 78% / 45% bars)
 *
 * The parent swaps this for the streamed text the moment the first token
 * arrives (`onChunk` / `token` SSE event), so there is no layout shift:
 * the skeleton reserves the same width and its 4 bars match a short
 * opening paragraph. All animation is CSS keyframes (transform/opacity
 * only) for a smooth 60fps, with light/dark themes via CSS variables.
 */
export default function AiResponseLoading({
  statusText,
  citations = [],
  placeholderCitations = 3,
}: AiResponseLoadingProps) {
  const [timerIndex, setTimerIndex] = useState(0);
  const [visibleStatus, setVisibleStatus] = useState(statusText ?? AI_RESPONSE_STATUS_PHRASES[0]);
  const fadeRef = useRef<number | null>(null);

  // Timer fallback: cycle phrases when the backend hasn't told us the state.
  useEffect(() => {
    if (statusText) return;
    const id = window.setInterval(() => {
      setTimerIndex(index => (index + 1) % AI_RESPONSE_STATUS_PHRASES.length);
    }, STATUS_CYCLE_MS);
    return () => window.clearInterval(id);
  }, [statusText]);

  const activeStatus = statusText ?? AI_RESPONSE_STATUS_PHRASES[timerIndex];

  // Subtle fade-out → swap → fade-in whenever the status phrase changes.
  useEffect(() => {
    if (activeStatus === visibleStatus) return;
    if (fadeRef.current) window.clearTimeout(fadeRef.current);
    const el = document.querySelector<HTMLElement>("[data-ai-loading-status]");
    el?.classList.add("is-fading");
    fadeRef.current = window.setTimeout(() => {
      setVisibleStatus(activeStatus);
      el?.classList.remove("is-fading");
    }, 160);
    return () => {
      if (fadeRef.current) window.clearTimeout(fadeRef.current);
    };
    // visibleStatus intentionally excluded: we compare against the last shown phrase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStatus]);

  useEffect(() => () => {
    if (fadeRef.current) window.clearTimeout(fadeRef.current);
  }, []);

  const showCitations = citations.length > 0 || placeholderCitations > 0;

  return (
    <div
      className="ai-response-loading"
      role="status"
      aria-live="polite"
      aria-label={visibleStatus}
      data-testid="ai-response-loading"
    >
      <div className="ai-loading-status">
        <Sparkles size={15} className="ai-loading-sparkle" aria-hidden="true" />
        <span className="ai-loading-status-text" data-ai-loading-status>
          {visibleStatus}
        </span>
      </div>

      {showCitations && (
        <div className="ai-loading-citations" aria-hidden={citations.length === 0}>
          {citations.length > 0
            ? citations.map(citation => {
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
        {AI_SKELETON_BAR_WIDTHS.map(width => (
          <span
            key={width}
            className="ai-skeleton-bar"
            style={{ width: `${width}%` }}
          />
        ))}
      </div>
    </div>
  );
}
