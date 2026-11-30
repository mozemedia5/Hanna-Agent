import type { ConnectorCredential } from "./connectorDb";

export type GitHubAction =
  | "list_repos"
  | "get_repo"
  | "list_branches"
  | "get_tree"
  | "read_file"
  | "search_code"
  | "list_commits"
  | "write_file";

type GitHubActionInput = {
  action: GitHubAction;
  parameters: Record<string, unknown>;
};

type GitHubFetch = (url: string, init?: RequestInit) => Promise<Response>;

function tokenFrom(credential: ConnectorCredential): string {
  const token = credential.values.access_token || credential.values.oauthToken;
  if (!token) throw new Error("GitHub is not connected. Reconnect GitHub and authorize repository access.");
  return token;
}

function repoName(parameters: Record<string, unknown>): { owner: string; repo: string } {
  const fullName = String(parameters.fullName ?? parameters.repository ?? "").trim();
  const [owner, repo, ...extra] = fullName.split("/");
  if (!owner || !repo || extra.length) throw new Error("GitHub repository must be supplied as owner/repository.");
  return { owner: encodeURIComponent(owner), repo: encodeURIComponent(repo) };
}

function safePath(path: unknown): string {
  const value = String(path ?? "").trim().replace(/^\/+/, "");
  if (!value || value.split("/").some(part => part === ".." || part === ".")) throw new Error("A safe repository path is required.");
  return value.split("/").map(encodeURIComponent).join("/");
}

function nextPage(link: string | null): string | undefined {
  const match = link?.match(/<([^>]+)>;\s*rel="next"/);
  return match?.[1];
}

export async function executeGitHubAction(
  credential: ConnectorCredential,
  input: GitHubActionInput,
  fetcher: GitHubFetch = fetch,
): Promise<{ action: GitHubAction; summary: string; verification: { status: "verified", detail: string }; data: unknown }> {
  const token = tokenFrom(credential);
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "Hanna-Agent",
  };
  const apiGet = async (url: string) => {
    const response = await fetcher(url, { headers });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new Error("GitHub rejected the credential or required repository scope.");
      if (response.status === 404) throw new Error("GitHub repository or resource was not found, or is not accessible to this account.");
      throw new Error(`GitHub returned an unsuccessful response (${response.status}).`);
    }
    return { body: await response.json() as any, response };
  };
  const apiWrite = async (url: string, body: Record<string, unknown>) => {
    const response = await fetcher(url, { method: "PUT", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new Error("GitHub rejected the credential or write permission.");
      throw new Error(`GitHub returned an unsuccessful response (${response.status}).`);
    }
    return response.json() as Promise<any>;
  };

  if (input.action === "list_repos") {
    const requested = Math.min(Math.max(Number(input.parameters.limit ?? 10000), 1), 10000);
    const visibility = input.parameters.visibility === "public" || input.parameters.visibility === "private" ? String(input.parameters.visibility) : "all";
    const results: any[] = [];
    let url = `https://api.github.com/user/repos?affiliation=owner%2Ccollaborator%2Corganization_member&visibility=${visibility}&sort=updated&direction=desc&per_page=100&page=1`;
    while (url && results.length < requested) {
      const page = await apiGet(url);
      if (!Array.isArray(page.body) || page.body.length === 0) break;
      results.push(...page.body);
      url = nextPage(page.response.headers.get("link")) ?? "";
    }
    const repositories = results.slice(0, requested).map(repo => ({
      id: repo.id, fullName: repo.full_name, name: repo.name, owner: repo.owner?.login,
      private: repo.private, defaultBranch: repo.default_branch, description: repo.description,
      htmlUrl: repo.html_url, permissions: repo.permissions ? { admin: repo.permissions.admin, push: repo.permissions.push, pull: repo.permissions.pull } : undefined,
      updatedAt: repo.updated_at,
    }));
    return { action: input.action, summary: `Retrieved ${repositories.length} accessible GitHub repositories across owned, collaborator, and organization memberships.`, verification: { status: "verified", detail: "GitHub returned paginated repository data for the authenticated user." }, data: { repositories, total: repositories.length } };
  }

  const { owner, repo } = repoName(input.parameters);
  const base = `https://api.github.com/repos/${owner}/${repo}`;
  if (input.action === "get_repo") {
    const result = await apiGet(base);
    return { action: input.action, summary: `Retrieved metadata for ${result.body.full_name}.`, verification: { status: "verified", detail: "GitHub returned repository metadata." }, data: result.body };
  }
  if (input.action === "list_branches") {
    const result = await apiGet(`${base}/branches?per_page=${Math.min(Math.max(Number(input.parameters.limit ?? 100), 1), 100)}`);
    return { action: input.action, summary: `Retrieved ${result.body.length} branch(es) from ${owner}/${repo}.`, verification: { status: "verified", detail: "GitHub returned repository branches." }, data: result.body };
  }
  if (input.action === "get_tree") {
    const ref = String(input.parameters.ref ?? "HEAD");
    const result = await apiGet(`${base}/git/trees/${encodeURIComponent(ref)}?recursive=1`);
    return { action: input.action, summary: `Retrieved the source tree for ${owner}/${repo}.`, verification: { status: "verified", detail: "GitHub returned the repository git tree." }, data: result.body };
  }
  if (input.action === "read_file") {
    const result = await apiGet(`${base}/contents/${safePath(input.parameters.path)}${input.parameters.ref ? `?ref=${encodeURIComponent(String(input.parameters.ref))}` : ""}`);
    const content = typeof result.body.content === "string" ? Buffer.from(result.body.content.replace(/\n/g, ""), "base64").toString("utf8") : undefined;
    return { action: input.action, summary: `Read ${String(input.parameters.path)} from ${owner}/${repo}.`, verification: { status: "verified", detail: "GitHub returned the requested repository file." }, data: { ...result.body, content } };
  }
  if (input.action === "search_code") {
    const query = String(input.parameters.query ?? "").trim();
    if (!query) throw new Error("A code search query is required.");
    const q = `${query} repo:${decodeURIComponent(owner)}/${decodeURIComponent(repo)}`;
    const result = await apiGet(`https://api.github.com/search/code?q=${encodeURIComponent(q)}&per_page=${Math.min(Math.max(Number(input.parameters.limit ?? 30), 1), 100)}`);
    return { action: input.action, summary: `Found ${result.body.total_count ?? result.body.items?.length ?? 0} code search result(s) in ${owner}/${repo}.`, verification: { status: "verified", detail: "GitHub returned authenticated code-search results." }, data: result.body };
  }
  if (input.action === "list_commits") {
    const result = await apiGet(`${base}/commits?per_page=${Math.min(Math.max(Number(input.parameters.limit ?? 30), 1), 100)}${input.parameters.ref ? `&sha=${encodeURIComponent(String(input.parameters.ref))}` : ""}`);
    return { action: input.action, summary: `Retrieved ${result.body.length} commit(s) from ${owner}/${repo}.`, verification: { status: "verified", detail: "GitHub returned repository commit history." }, data: result.body };
  }
  const path = safePath(input.parameters.path);
  const content = String(input.parameters.content ?? "");
  if (!content) throw new Error("File content is required for a GitHub write.");
  const current = await apiGet(`${base}/contents/${path}${input.parameters.branch ? `?ref=${encodeURIComponent(String(input.parameters.branch))}` : ""}`).catch(() => ({ body: undefined, response: undefined }));
  const payload: Record<string, unknown> = { message: String(input.parameters.message ?? `Update ${input.parameters.path}`), content: Buffer.from(content, "utf8").toString("base64"), branch: input.parameters.branch ? String(input.parameters.branch) : undefined };
  if (current.body?.sha) payload.sha = current.body.sha;
  const result = await apiWrite(`${base}/contents/${path}`, payload);
  return { action: input.action, summary: `Committed the approved update to ${owner}/${repo}:${input.parameters.path}.`, verification: { status: "verified", detail: "GitHub returned the created commit and file content metadata." }, data: result };
}
