import { useEffect, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Bot, CheckCircle2, CircleAlert, Clock3, GitBranch, Loader2, Play, RefreshCw, Square, TerminalSquare } from "lucide-react";

type Props = { onBack?: () => void };

const statusLabel: Record<string, string> = {
  starting: "Starting",
  in_progress: "Running",
  completed: "Completed",
  failed: "Failed",
  incomplete: "Budget reached",
  cancelled: "Cancelled",
};

export default function AntigravityPage({ onBack }: Props) {
  const [repository, setRepository] = useState("");
  const [branch, setBranch] = useState("");
  const [request, setRequest] = useState("");
  const [continueText, setContinueText] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const polling = useRef(new Set<string>());
  const utils = trpc.useUtils();
  const status = trpc.codingEngine.status.useQuery();
  const tasks = trpc.codingEngine.list.useQuery();
  const start = trpc.codingEngine.start.useMutation({
    onSuccess: async () => {
      setRequest("");
      setNotice("Task started in Google's isolated Antigravity environment.");
      await utils.codingEngine.list.invalidate();
    },
    onError: error => { setNotice(error.message); void utils.codingEngine.list.invalidate(); },
  });
  const poll = trpc.codingEngine.poll.useMutation();
  const cancel = trpc.codingEngine.cancel.useMutation({
    onSuccess: async () => { setNotice("Cancellation requested."); await utils.codingEngine.list.invalidate(); },
    onError: error => setNotice(error.message),
  });
  const resume = trpc.codingEngine.continue.useMutation({
    onSuccess: async (_result, variables) => {
      setContinueText(current => ({ ...current, [variables.taskId]: "" }));
      setNotice("Task resumed in the same Antigravity environment.");
      await utils.codingEngine.list.invalidate();
    },
    onError: error => { setNotice(error.message); void utils.codingEngine.list.invalidate(); },
  });

  useEffect(() => {
    const running = tasks.data?.filter(task => task.status === "in_progress") ?? [];
    if (!running.length) return;
    const timer = window.setInterval(() => {
      for (const task of running) {
        if (polling.current.has(task.id)) continue;
        polling.current.add(task.id);
        void poll.mutateAsync({ taskId: task.id })
          .then(() => utils.codingEngine.list.invalidate())
          .catch(error => setNotice(error instanceof Error ? error.message : "Unable to refresh task status."))
          .finally(() => polling.current.delete(task.id));
      }
    }, 6_000);
    return () => window.clearInterval(timer);
  }, [tasks.data, poll, utils.codingEngine.list]);

  const handleStart = (event: React.FormEvent) => {
    event.preventDefault();
    setNotice("");
    start.mutate({ repository, branch: branch.trim() || undefined, request });
  };

  return (
    <div className="page-container">
      <div className="page-header-top">
        {onBack && <button className="back-button" onClick={onBack} aria-label="Go back"><ArrowLeft size={16} /><span>Back</span></button>}
      </div>
      <div className="page-header">
        <div className="page-header-text">
          <span className="eyebrow">Developer workspace</span>
          <h1 className="page-title">Antigravity Coding Engine</h1>
          <p className="page-description">Run a bounded coding task in Google's isolated managed agent. Hanna keeps your interaction history and can resume a completed task in its saved environment.</p>
        </div>
      </div>

      <section className="settings-card">
        <div className="settings-card-header">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span className="profile-avatar-large" style={{ width: 42, height: 42, display: "grid", placeItems: "center" }}><Bot size={22} /></span>
            <div><h3>Connection status</h3><span className="settings-card-subtitle">{status.data?.provider ?? "Checking Antigravity configuration…"}</span></div>
          </div>
          <Button variant="outline" onClick={() => void status.refetch()} disabled={status.isFetching}><RefreshCw size={15} /> Refresh</Button>
        </div>
        {status.isError ? <p role="alert">{status.error.message}</p> : (
          <div className="settings-form">
            <p><strong>Agent:</strong> {status.data?.agentId ?? "—"} · <strong>Model:</strong> {status.data?.model ?? "—"} · <strong>API:</strong> {status.data?.apiVersion ?? "—"}</p>
            <p><strong>Gemini key:</strong> {status.data?.keyConfigured ? "Available on server" : "Not configured"} · <strong>Entitlement:</strong> {status.data?.entitlementVerified ? "Verified" : "Not verified"}</p>
            <p className="settings-card-subtitle">{status.data?.note}</p>
          </div>
        )}
      </section>

      <section className="settings-card">
        <div className="settings-card-header"><div><h3>Start a coding task</h3><span className="settings-card-subtitle">Uses up to 2,000 Hanna Lite tokens for this run, reserved from the daily allowance.</span></div></div>
        <form className="settings-form" onSubmit={handleStart}>
          <label className="settings-field"><span className="settings-field-label">Public GitHub repository</span><input required type="url" value={repository} onChange={event => setRepository(event.target.value)} placeholder="https://github.com/owner/repository" maxLength={300} /><span className="settings-field-hint">For safety, this release accepts public github.com repositories only. Connected GitHub tokens are not sent to Google's agent.</span></label>
          <label className="settings-field"><span className="settings-field-label">Branch (optional)</span><input value={branch} onChange={event => setBranch(event.target.value)} placeholder="main" maxLength={100} /></label>
          <label className="settings-field"><span className="settings-field-label">Task instructions</span><textarea required value={request} onChange={event => setRequest(event.target.value)} placeholder="Inspect the tests, implement the requested change, and report test results with a unified diff." rows={5} maxLength={8_000} /><span className="settings-field-hint">The agent can modify files and run commands inside its isolated environment. It is instructed not to push, create a PR, deploy, or change secrets.</span></label>
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}><Button type="submit" disabled={start.isPending || !status.data?.keyConfigured}><Play size={16} /> {start.isPending ? "Starting…" : "Start task"}</Button><span className="settings-card-subtitle">No GitHub write-back is enabled in this version.</span></div>
          {notice && <p role="status" style={{ overflowWrap: "anywhere" }}>{notice}</p>}
        </form>
      </section>

      <section className="settings-card">
        <div className="settings-card-header"><div><h3>Task history</h3><span className="settings-card-subtitle">Recent tasks for your authenticated Hanna account</span></div></div>
        {tasks.isLoading ? <p>Loading task history…</p> : tasks.isError ? <p role="alert">{tasks.error.message}</p> : tasks.data?.length ? (
          <div style={{ display: "grid", gap: 14 }}>
            {tasks.data.map(task => (
              <article key={task.id} style={{ border: "1px solid var(--border)", borderRadius: 14, padding: 16, minWidth: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                  <div style={{ minWidth: 0 }}><h4 style={{ margin: 0, overflowWrap: "anywhere" }}>{task.title || "Coding task"}</h4><a href={task.repository} target="_blank" rel="noreferrer" style={{ overflowWrap: "anywhere" }}>{task.repository}</a></div>
                  <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>{task.status === "in_progress" ? <Loader2 size={15} className="animate-spin" /> : task.status === "completed" ? <CheckCircle2 size={15} /> : task.status === "failed" ? <CircleAlert size={15} /> : <Clock3 size={15} />}{statusLabel[task.status] ?? task.status}</span>
                </div>
                <div className="settings-card-subtitle" style={{ display: "flex", gap: 14, flexWrap: "wrap", margin: "10px 0" }}><span><GitBranch size={13} style={{ verticalAlign: "middle" }} /> {task.branch || "default branch"}</span><span><TerminalSquare size={13} style={{ verticalAlign: "middle" }} /> Budget {task.tokenBudget.toLocaleString()} tokens{task.reportedTokens !== undefined ? ` · reported ${task.reportedTokens.toLocaleString()}` : ""}</span><span>{new Date(task.updatedAt).toLocaleString()}</span></div>
                {task.outputText && <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 420, overflow: "auto", background: "var(--surface-raised)", borderRadius: 10, padding: 14, fontSize: 13 }}>{task.outputText}</pre>}
                {task.status === "in_progress" && <Button variant="outline" disabled={cancel.isPending} onClick={() => cancel.mutate({ taskId: task.id })}><Square size={14} /> Cancel</Button>}
                {(task.status === "completed" || task.status === "incomplete") && task.environmentId && <div className="settings-form" style={{ marginTop: 12 }}><label className="settings-field"><span className="settings-field-label">Continue in this task session</span><textarea rows={2} maxLength={8_000} value={continueText[task.id] ?? ""} onChange={event => setContinueText(current => ({ ...current, [task.id]: event.target.value }))} placeholder="Give the next instruction…" /></label><Button variant="outline" disabled={resume.isPending || !(continueText[task.id] ?? "").trim()} onClick={() => resume.mutate({ taskId: task.id, request: continueText[task.id] ?? "" })}><RefreshCw size={14} /> Resume task</Button></div>}
              </article>
            ))}
          </div>
        ) : <p>No Antigravity tasks yet.</p>}
      </section>
    </div>
  );
}
