import { useState, useCallback, useRef } from "react";
import { getFirebaseIdToken } from "@/_core/hooks/useAuth";

export type WorkflowStatus =
  | "idle"
  | "intent_routing"
  | "streaming_route_a"
  | "executing_route_b"
  | "pivoted_to_route_b"
  | "completed"
  | "error";

export type IntentAnalysisResult = {
  route: "route_a" | "route_b";
  confidence: number;
  reason: string;
  detectedTools: string[];
  capabilities: string[];
};

export type AgentStage =
  | "understand"
  | "plan"
  | "analyze"
  | "decide"
  | "tool_selection"
  | "execute"
  | "verify"
  | "reflect"
  | "synthesize";

export type AgentTraceItem = {
  stage: AgentStage;
  status: "completed" | "waiting" | "skipped";
  detail: string;
};

export type AgentPlanDetails = {
  intent: string;
  steps: string[];
  approvalRequired?: boolean;
};

export type ToolLogItem = {
  connector: string;
  action: string;
  args?: Record<string, unknown>;
  result?: unknown;
  timestamp: string;
  startTime?: number;
  endTime?: number;
  durationSeconds?: number;
  status?: "running" | "completed" | "error";
};

export type ApprovalRequest = {
  approvalId: string;
  connector: string;
  action: string;
  scope: string;
  parameters: Record<string, unknown>;
  expiresAt: string;
};

export type CitationSource = {
  url: string;
  title?: string;
  domain?: string;
};

/**
 * What the AI is doing right now, shown above the response skeleton.
 * Driven by backend SSE events (see the event map in submitPrompt):
 *   submit            -> "Understanding your request..."
 *   intent (route_b)  -> "Searching for relevant sources..."
 *   tool_start        -> "Searching for relevant sources..."
 *   trace (analyze…)  -> "Reading and analyzing information..."
 *   token (onChunk)   -> skeleton hides, streamed text takes over
 */
export type ResponseLoadingStatus =
  | "understanding"
  | "searching"
  | "reading"
  | "answering";

export const RESPONSE_LOADING_LABELS: Record<ResponseLoadingStatus, string> = {
  understanding: "Understanding your request...",
  searching: "Searching for relevant sources...",
  reading: "Reading and analyzing information...",
  answering: "Putting together your answer...",
};

export type ChatWorkflowState = {
  status: WorkflowStatus;
  intent: IntentAnalysisResult | null;
  plan: AgentPlanDetails | null;
  trace: AgentTraceItem[];
  toolLogs: ToolLogItem[];
  streamingText: string;
  error: string | null;
  model: string | null;
  approvalRequest: ApprovalRequest | null;
  citations: CitationSource[];
  loadingStatus: ResponseLoadingStatus;
};

const INITIAL_WORKFLOW_STATE: ChatWorkflowState = {
  status: "idle",
  intent: null,
  plan: null,
  trace: [],
  toolLogs: [],
  streamingText: "",
  error: null,
  model: null,
  approvalRequest: null,
  citations: [],
  loadingStatus: "understanding",
};

function normalizeCitations(raw: unknown): CitationSource[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const citations: CitationSource[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const url = typeof record.url === "string" ? record.url : "";
    if (!url || seen.has(url)) continue;
    seen.add(url);
    citations.push({
      url,
      title: typeof record.title === "string" ? record.title : undefined,
      domain: typeof record.domain === "string" ? record.domain : undefined,
    });
  }
  return citations;
}

export function useChatWorkflow() {
  const [state, setState] = useState<ChatWorkflowState>(INITIAL_WORKFLOW_STATE);

  const abortControllerRef = useRef<AbortController | null>(null);

  const resetWorkflow = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setState(INITIAL_WORKFLOW_STATE);
  }, []);

  const submitPrompt = useCallback(
    async (
      prompt: string,
      options: {
        context?: string;
        model?: string;
        agenticMode?: boolean;
        studyMode?: boolean;
        userId?: number;
      } = {}
    ): Promise<string> => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;

      // Backend event -> loading-status map (drives AiResponseLoading):
      //   (submit)          -> "understanding"  skeleton appears immediately
      //   "intent" route_b  -> "searching"      sources are being found
      //   "tool_start"      -> "searching"      a tool/search is running
      //   "trace" analyze…  -> "reading"        results are being read
      //   "citations"       -> citations row fills in (skeleton stays)
      //   "token" (onChunk) -> "answering"; first chunk hides the skeleton
      //                        and streamed text takes its place (no CLS)
      //   "final"           -> completed; citations carried onto the message
      setState({ ...INITIAL_WORKFLOW_STATE, status: "intent_routing" });

      let accumulatedText = "";
      let providerFailed = false;
      let failureErrorMsg = "";

      try {
        const idToken = await getFirebaseIdToken();
        const headers: Record<string, string> = {
          "content-type": "application/json",
        };
        if (idToken) {
          headers["authorization"] = `Bearer ${idToken}`;
        }

        const studyPromptCtx = options.studyMode ? `[STUDY MODE: ACTIVE]\n${prompt}` : prompt;

        const response = await fetch("/api/chat", {
          method: "POST",
          headers,
          signal: controller.signal,
          body: JSON.stringify({
            prompt: studyPromptCtx,
            context: options.context,
            model: options.model,
            agenticMode: options.agenticMode,
            studyMode: options.studyMode,
            userId: options.userId,
          }),
        });

        if (!response.ok || !response.body) {
          const errJson = await response.json().catch(() => ({}));
          const msg = errJson.error || errJson.message || `Hanna couldn't reach Gemini right now (${response.status}).`;
          throw new Error(msg);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() || "";

          for (const block of lines) {
            if (!block.trim()) continue;

            const eventMatch = block.match(/^event:\s*(.+)$/m);
            const dataMatch = block.match(/^data:\s*(.+)$/m);

            if (!eventMatch || !dataMatch) continue;

            const event = eventMatch[1].trim();
            let data: any = {};
            try {
              data = JSON.parse(dataMatch[1].trim());
            } catch {
              data = { raw: dataMatch[1].trim() };
            }

            switch (event) {
              case "intent":
                setState(prev => ({
                  ...prev,
                  intent: data,
                  status: data.route === "route_a" ? "streaming_route_a" : "executing_route_b",
                  loadingStatus: data.route === "route_a" ? "answering" : "searching",
                }));
                break;

              case "pivot":
                setState(prev => ({
                  ...prev,
                  status: "pivoted_to_route_b",
                  error: null,
                  loadingStatus: "searching",
                }));
                break;

              case "plan":
                setState(prev => ({ ...prev, plan: data.plan }));
                break;

              case "trace":
                setState(prev => {
                  const existing = prev.trace.filter(t => t.stage !== data.stage);
                  const readingStages = ["analyze", "execute", "verify", "reflect"];
                  return {
                    ...prev,
                    trace: [...existing, { stage: data.stage, status: "completed", detail: data.detail }],
                    loadingStatus: readingStages.includes(data.stage) ? "reading" : prev.loadingStatus,
                  };
                });
                break;

              case "citations": {
                const incoming = normalizeCitations(data.citations ?? data.sources ?? data);
                if (incoming.length > 0) {
                  setState(prev => {
                    const seen = new Set(prev.citations.map(c => c.url));
                    const merged = [...prev.citations];
                    for (const citation of incoming) {
                      if (!seen.has(citation.url)) merged.push(citation);
                    }
                    return { ...prev, citations: merged, loadingStatus: "reading" };
                  });
                }
                break;
              }

              case "tool_start":
                setState(prev => ({
                  ...prev,
                  loadingStatus: "searching",
                  toolLogs: [
                    ...prev.toolLogs,
                    {
                      connector: data.connector,
                      action: data.action,
                      args: data.args,
                      timestamp: new Date().toLocaleTimeString(),
                      startTime: data.startTime || Date.now(),
                      status: "running",
                    },
                  ],
                }));
                break;

              case "tool_result":
                setState(prev => ({
                  ...prev,
                  loadingStatus: "reading",
                  toolLogs: prev.toolLogs.map(log => {
                    if (log.connector === data.connector && log.action === data.action && log.status === "running") {
                      const endTime = data.endTime || Date.now();
                      const start = log.startTime || endTime - 800;
                      const duration = Math.max(0.1, Number(((endTime - start) / 1000).toFixed(1)));
                      return {
                        ...log,
                        result: data.status === "error" ? { error: data.error || "Tool execution failed." } : data.result,
                        endTime,
                        durationSeconds: duration,
                        status: data.status === "error" ? "error" : "completed",
                      };
                    }
                    return log;
                  }),
                }));
                break;

              case "approval_required":
                setState(prev => ({
                  ...prev,
                  approvalRequest: data as ApprovalRequest,
                }));
                break;

              case "token":
                // onChunk: first chunk hides the skeleton; text streams in place.
                accumulatedText += data.chunk || "";
                setState(prev => ({
                  ...prev,
                  loadingStatus: "answering",
                  streamingText: accumulatedText,
                }));
                break;

              case "final": {
                accumulatedText = data.text || accumulatedText;
                const finalCitations = normalizeCitations(data.citations ?? data.sources);
                setState(prev => ({
                  ...prev,
                  status: "completed",
                  streamingText: accumulatedText,
                  model: data.model || prev.model,
                  plan: data.plan || prev.plan,
                  trace: data.trace || prev.trace,
                  citations: finalCitations.length > 0 ? finalCitations : prev.citations,
                }));
                break;
              }

              case "error":
                providerFailed = true;
                failureErrorMsg = data.message || "Hanna couldn't reach Gemini right now. Please try again.";
                setState(prev => ({
                  ...prev,
                  status: "error",
                  error: failureErrorMsg,
                }));
                break;
            }
          }
        }

        if (providerFailed) {
          return "";
        }

        if (!accumulatedText.trim()) {
          const emptyErrMsg = "Hanna couldn't reach Gemini right now. Please try again.";
          setState(prev => ({
            ...prev,
            status: "error",
            error: emptyErrMsg,
          }));
          return "";
        }

        setState(prev => ({
          ...prev,
          status: "completed",
          streamingText: accumulatedText,
        }));

        return accumulatedText;
      } catch (err) {
        if (controller.signal.aborted) return accumulatedText;
        const errMsg = err instanceof Error ? err.message : "Hanna couldn't reach Gemini right now. Please try again.";
        setState(prev => ({
          ...prev,
          status: "error",
          error: errMsg,
        }));
        return "";
      }
    },
    []
  );

  return {
    ...state,
    submitPrompt,
    resetWorkflow,
    clearApprovalRequest: () => setState(prev => ({ ...prev, approvalRequest: null })),
    isProcessing: state.status === "intent_routing" || state.status === "streaming_route_a" || state.status === "executing_route_b" || state.status === "pivoted_to_route_b",
  };
}
