import React, { useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, Code2, FileSearch, Globe, LoaderCircle, Search, Sparkles, TriangleAlert } from "lucide-react";
import type { AgentTraceItem, ToolLogItem } from "@/hooks/useChatWorkflow";
import { renderBrandIcon } from "@/components/ProviderIcons";

type Props = {
  statusText: string;
  isWorking: boolean;
  steps?: string[];
  trace?: AgentTraceItem[];
  toolLogs?: ToolLogItem[];
  durationSeconds?: number;
};

function eventIcon(label: string, status: string) {
  const value = label.toLowerCase();
  if (status === "completed") return <CheckCircle2 size={15} className="execution-step-check" />;
  if (status === "failed") return <TriangleAlert size={15} className="execution-step-error" />;
  if (value.includes("search") || value.includes("web") || value.includes("browse")) return <Globe size={15} />;
  if (value.includes("read") || value.includes("file") || value.includes("inspect")) return <FileSearch size={15} />;
  if (value.includes("code") || value.includes("python") || value.includes("execute")) return <Code2 size={15} />;
  if (value.includes("plan") || value.includes("understand") || value.includes("analy")) return <Search size={15} />;
  return status === "running" ? <LoaderCircle size={15} className="execution-spin" /> : <Sparkles size={15} />;
}

function formatJson(value: unknown) {
  try { return JSON.stringify(value ?? {}, null, 2); } catch { return String(value); }
}

type ExecutionEvent = {
  id: string;
  label: string;
  status: string;
  detail: string;
  tool?: ToolLogItem;
};

export function ExecutionTimeline({ statusText, isWorking, steps = [], trace = [], toolLogs = [], durationSeconds }: Props) {
  const [expanded, setExpanded] = useState(false);
  const visibleTrace = trace.filter(item => item.stage !== "synthesize");
  const events = useMemo<ExecutionEvent[]>(() => [
    ...steps.map((label, index) => ({ id: `plan-${index}`, label, status: isWorking ? "pending" : "completed", detail: "" })),
    ...visibleTrace.map((item, index) => ({ id: `trace-${index}`, label: item.detail || item.stage.replaceAll("_", " "), status: item.status === "completed" ? "completed" : "pending", detail: "" })),
    ...toolLogs.map((item, index) => ({
      id: `tool-${index}`,
      label: `${item.action.replaceAll("_", " ")} · ${item.connector}`,
      status: item.status === "completed" ? "completed" : item.status === "error" ? "failed" : "running",
      detail: item.durationSeconds ? `Completed in ${item.durationSeconds.toFixed(1)}s` : item.status === "running" ? "In progress" : "",
      tool: item,
    })),
  ], [steps, isWorking, visibleTrace, toolLogs]);
  const currentEvent = [...events].reverse().find(event => event.status === "running") || [...events].reverse()[0];
  const latestTool = [...toolLogs].reverse()[0];
  const currentLabel = isWorking ? currentEvent?.label || statusText : currentEvent?.status === "completed" ? `${currentEvent.label} completed` : statusText;
  const hasDetails = events.length > 0 || Boolean(latestTool);

  return (
    <section className="execution-timeline" aria-label="Agent execution activity">
      <button type="button" className="execution-timeline-toggle" onClick={() => hasDetails && setExpanded(value => !value)} aria-expanded={expanded}>
        <span className={`execution-live-mark ${isWorking ? "is-working" : "is-done"}`}>
          {latestTool ? renderBrandIcon(latestTool.connector, 16) : eventIcon(currentLabel, isWorking ? "running" : "completed")}
        </span>
        <span className={`execution-current-label ${isWorking ? "is-shimmering" : ""}`}>{currentLabel}</span>
        {!isWorking && durationSeconds !== undefined && <span className="execution-duration">{durationSeconds.toFixed(1)}s</span>}
        {hasDetails && <ChevronDown size={15} className={`execution-chevron ${expanded ? "is-open" : ""}`} />}
      </button>
      {expanded && (
        <div className="execution-event-list">
          {events.map(event => (
            <div className={`execution-event ${event.status === "running" ? "is-active" : ""}`} key={event.id}>
              <span className="execution-event-icon">{event.tool ? renderBrandIcon(event.tool.connector, 15) : eventIcon(event.label, event.status)}</span>
              <span className="execution-event-label">{event.label}</span>
              {event.detail && <span className="execution-event-detail">{event.detail}</span>}
              {event.tool?.args && <details className="execution-event-details"><summary>Details</summary><pre>{formatJson({ arguments: event.tool.args, result: event.tool.result })}</pre></details>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
