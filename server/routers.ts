import { z } from "zod";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import {
  deleteProviderCredential,
  getProviderCredentialById,
  getProviderCredentialForRequest,
  listProviderCredentials,
  providerCatalog,
  upsertProviderCredential,
} from "./providerDb";
import {
  invokeGeminiAgentTurn,
  invokeUserProvider,
  type ProviderToolDefinition,
} from "./providerAdapters";
import { GeminiProviderError, sanitizeErrorText } from "./geminiService";
import { getWorkspaceSettings, updateWorkspaceSettings } from "./settingsDb";
import {
  buildAgentPlan,
  buildAgentTrace,
  createDefaultToolRegistry,
  DynamicToolRegistry,
  runAgentLoop,
  taskScheduler,
  type AgentTool,
} from "./agentCore";
import { integrations } from "../shared/integrations";
import { executeConnectorAction } from "./connectorAdapters";
import {
  approveRequest,
  completeRequest,
  createApprovalRequest,
  denyRequest,
  deleteConnectorCredential,
  getApprovalRequest,
  getConnectorCredential,
  listConnectorCredentials,
  saveApprovalGrant,
  saveConnectorCredential,
  type ConnectorAction,
  type ConnectorCredential,
  type ConnectorId,
} from "./connectorDb";
import { resolveCanonicalUserId } from "./userResolver";
import {
  deleteConversation,
  getAnalytics,
  getProfile,
  listConversations,
  saveConversation,
  saveProfile,
} from "./firestore";
import { consumeDailyTokens, getDailyQuota, settleDailyTokenReservation, type HannaTier } from "./usage";
import { performAiHealthCheck } from "./aiHealth";
import { analyzePromptIntent } from "../api/chat/route";
import {
  getWorkspaceContributors,
  inviteContributor,
  removeContributor,
  shareChatWithContributors,
  updateContributorCredits,
} from "./contributorsDb";

import { TRPCError } from "@trpc/server";
import {
  ANTIGRAVITY_AGENT_ID,
  ANTIGRAVITY_MODEL_ID,
  cancelAntigravityTask,
  continueAntigravityTask,
  getAntigravityTask,
  normalizePublicGitHubRepository,
  redactAntigravityText,
  startAntigravityTask,
} from "./antigravity";
import {
  getCodingTask,
  listCodingTasks,
  saveCodingTask,
  type CodingTaskRecord,
} from "./antigravityStore";
import { assertVerifiedAntigravityUser } from "./antigravityAuth";
import { randomUUID } from "node:crypto";

type AgentConnectorTool = {
  connector: ConnectorId;
  action: string;
  description: string;
  parameters: Record<string, unknown>;
  requiresApproval: boolean;
};

const REAL_CONNECTOR_TOOLS: AgentConnectorTool[] = [
  { connector: "shopify", action: "list_products", description: "List products from the connected Shopify Admin API.", parameters: { type: "object", properties: { first: { type: "number", description: "Maximum number of products." }, query: { type: "string", description: "Optional Shopify search query." } } }, requiresApproval: false },
  { connector: "shopify", action: "search_products", description: "Search products in the connected Shopify Admin API.", parameters: { type: "object", properties: { first: { type: "number" }, query: { type: "string" } } }, requiresApproval: false },
  { connector: "shopify", action: "get_product", description: "Retrieve a Shopify product by its GraphQL ID.", parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"] }, requiresApproval: false },
  { connector: "shopify", action: "best_sellers", description: "Retrieve Shopify products for best-seller analysis.", parameters: { type: "object", properties: { first: { type: "number" }, query: { type: "string" } } }, requiresApproval: false },
  { connector: "shopify", action: "low_inventory", description: "Find Shopify products below an inventory threshold.", parameters: { type: "object", properties: { first: { type: "number" }, inventoryThreshold: { type: "number" } } }, requiresApproval: false },
  { connector: "shopify", action: "update_product_title", description: "Update a Shopify product title after explicit user confirmation.", parameters: { type: "object", properties: { productId: { type: "string" }, title: { type: "string" } }, required: ["productId", "title"] }, requiresApproval: true },
  { connector: "slack", action: "list_channels", description: "List channels from the connected Slack workspace.", parameters: { type: "object", properties: { limit: { type: "number" } } }, requiresApproval: false },
  { connector: "slack", action: "send_message", description: "Send a Slack message after explicit user confirmation.", parameters: { type: "object", properties: { channel: { type: "string" }, text: { type: "string" }, threadTs: { type: "string" } }, required: ["channel", "text"] }, requiresApproval: true },
  { connector: "github", action: "github_overview", description: "Review the most recently updated repositories, open issues, and pull requests available to the connected GitHub account.", parameters: { type: "object", properties: { repositoryCount: { type: "number", description: "Number of recently updated repositories to review (maximum 5)." } } }, requiresApproval: false },
  { connector: "google-workspace", action: "workspace_search", description: "Search live Google Drive file metadata for relevant Workspace documents and spreadsheets.", parameters: { type: "object", properties: { query: { type: "string", description: "Search query or item title" } } }, requiresApproval: false },
  { connector: "google-drive", action: "drive_search", description: "Search live Google Drive file metadata and return available file links.", parameters: { type: "object", properties: { query: { type: "string", description: "Search query or file name" } } }, requiresApproval: false },
  { connector: "google-docs", action: "docs_read", description: "Find and read the text content of a Google Doc.", parameters: { type: "object", properties: { title: { type: "string", description: "Document title or ID" } } }, requiresApproval: false },
  { connector: "google-sheets", action: "sheets_analyze", description: "Query and analyze tabular data rows in Google Sheets.", parameters: { type: "object", properties: { query: { type: "string", description: "Spreadsheet query or tab name" } } }, requiresApproval: false },
  { connector: "google-slides", action: "slides_read", description: "Find a Google Slides presentation and retrieve its visible text content.", parameters: { type: "object", properties: { title: { type: "string", description: "Presentation title" } } }, requiresApproval: false },
  { connector: "google-ads", action: "ads_campaigns", description: "Fetch campaign metrics and performance reporting from Google Ads.", parameters: { type: "object", properties: { query: { type: "string", description: "Campaign name or date range" } } }, requiresApproval: false },
  { connector: "gmail", action: "mail_search", description: "Find relevant emails and threads in Gmail.", parameters: { type: "object", properties: { query: { type: "string", description: "Search query or sender filter" } } }, requiresApproval: false },
  { connector: "gmail", action: "mail_send", description: "Draft and send an email response via Gmail.", parameters: { type: "object", properties: { to: { type: "string", description: "Recipient email address" }, subject: { type: "string", description: "Email subject line" }, body: { type: "string", description: "Email body text" } }, required: ["to", "subject", "body"] }, requiresApproval: true },
  { connector: "google-calendar", action: "calendar_read", description: "Check availability and upcoming events on Google Calendar.", parameters: { type: "object", properties: { query: { type: "string", description: "Filter query or date range" } } }, requiresApproval: false },
  { connector: "google-calendar", action: "calendar_write", description: "Schedule a new meeting or event on Google Calendar.", parameters: { type: "object", properties: { summary: { type: "string", description: "Event title" }, startTime: { type: "string", description: "ISO start datetime string" }, endTime: { type: "string", description: "ISO end datetime string" } }, required: ["summary"] }, requiresApproval: true },
];

function buildConnectedAgentRegistry(credentials: ConnectorCredential[]): DynamicToolRegistry {
  const registry = createDefaultToolRegistry();
  for (const definition of REAL_CONNECTOR_TOOLS) {
    if (!credentials.some(credential => credential.connector === definition.connector)) continue;
    const toolId = `connector_${definition.connector}_${definition.action}`;
    registry.register({
      id: toolId,
      label: `${definition.connector} ${definition.action.replaceAll("_", " ")}`,
      description: definition.description,
      category: "connector",
      provider: definition.connector,
      capabilities: [definition.action],
      inputSchema: definition.parameters,
      requiresApproval: definition.requiresApproval,
      scopes: [`${definition.connector}:${definition.action}`],
      riskLevel: definition.requiresApproval ? "high" : "low",
      availability: "available",
      readOnly: !definition.requiresApproval,
      mutatesData: definition.requiresApproval,
      execute: async (arguments_) => {
        const credential = credentials.find(item => item.connector === definition.connector);
        if (!credential) throw new Error(`${definition.connector} is not connected.`);
        return executeConnectorAction(credential, {
          connector: definition.connector,
          action: definition.action,
          parameters: arguments_,
        } as ConnectorAction);
      },
    });
  }
  return registry;
}

function providerToolDefinitions(registry: DynamicToolRegistry): ProviderToolDefinition[] {
  return registry.list()
    .filter(tool => Boolean(tool.execute))
    .map(tool => ({
      name: tool.id,
      description: tool.description,
      parameters: (tool.inputSchema ?? { type: "object", properties: {} }) as Record<string, unknown>,
    }));
}

export async function executeHannaRequest(
  prompt: string,
  context?: string,
  userId?: number,
  requestedModel?: string,
  clientIp?: string,
  agenticModeInput: boolean = false
) {
  const canonicalUserId = userId !== undefined ? await resolveCanonicalUserId(userId) : undefined;
  const connectedSummariesForIntent = canonicalUserId ? await listConnectorCredentials(canonicalUserId) : [];
  const intent = analyzePromptIntent(prompt, connectedSummariesForIntent.length > 0, agenticModeInput);
  const agenticMode = intent.route === "route_b";

  if (agenticMode) {
    const approvalPlan = buildAgentPlan(prompt);
    if (approvalPlan.approvalRequired) {
      return {
        text: "I prepared the requested external action, but I need your approval before changing an external system.",
        model: approvalPlan.route.model,
        capability: approvalPlan.route.capability,
        plan: approvalPlan,
        trace: buildAgentTrace(approvalPlan),
        responseType: "MODEL_RESPONSE" as const,
      };
    }
    try {
      const provider = await getProviderCredentialForRequest(
        canonicalUserId,
        prompt,
        requestedModel
      );
      const tier: HannaTier = requestedModel === "Hanna Pro" ? "pro" : "lite";
      const quotaKey = canonicalUserId ? String(canonicalUserId) : `anon_${clientIp || "guest"}`;
      const quota = consumeDailyTokens(quotaKey, Math.ceil(prompt.length / 4), tier);
      if (!quota.allowed) {
        throw new Error(
          canonicalUserId
            ? `Daily ${tier === "pro" ? "Hanna Pro" : "Hanna Lite"} token limit reached. Connect your own model to continue. Your allowance refreshes at ${quota.resetAt}.`
            : `Daily token limit reached for unauthenticated requests. Sign in or connect your own provider key to continue. Allowance refreshes at ${quota.resetAt}.`
        );
      }
      if (!provider.apiKey) {
        throw new Error(
          "Hanna’s default Gemini API key is not configured. Check its API key in Settings or environment variables."
        );
      }

      const connectedSummaries = canonicalUserId ? await listConnectorCredentials(canonicalUserId) : [];
      const connectedCredentials = canonicalUserId
        ? (await Promise.all(
            connectedSummaries.map(summary => getConnectorCredential(canonicalUserId, summary.connector))
          )).filter((credential): credential is ConnectorCredential => Boolean(credential))
        : [];
      const registry = buildConnectedAgentRegistry(connectedCredentials);
      const basePlan = buildAgentPlan(prompt);
      const enrichedContext = [
        context?.trim(),
        connectedSummaries.length
          ? `[Connected plugins: ${connectedSummaries.map(item => item.connector).join(", ")}]`
          : "[Connected plugins: none]",
        "[Execution policy: only tools exposed by a connected, implemented adapter may run. Unimplemented catalog entries are never reported as executed.]",
      ].filter(Boolean).join("\\n\\n");

      const execution = await runAgentLoop(
        {
          userMessage: prompt,
          history: context ? [context] : [],
          requestId: `hanna_${Date.now()}`,
          userId,
        },
        async state => {
          const toolResults = state.toolResults.length
            ? `\\n\\nVerified tool results:\\n${state.toolResults.map(result => JSON.stringify({ status: result.status, tool: result.metadata.tool, data: result.data, error: result.error })).join("\\n")}`
            : "";
          const turn = await invokeGeminiAgentTurn({
            ...provider,
            prompt: `${prompt}

Agent step ${state.step + 1}. Choose one available tool only when it is required. After verified results are available, synthesize the final answer. Do not claim an external action succeeded unless a verified tool result says it succeeded.${toolResults}`,
            context: enrichedContext,
            tools: providerToolDefinitions(registry),
          });
          if (turn.functionCall) {
            return {
              type: "tool_call" as const,
              toolId: turn.functionCall.name,
              arguments: turn.functionCall.args,
            };
          }
          return {
            type: "final" as const,
            response: turn.text || "I’m ready to help. Could you clarify the outcome you want?",
          };
        },
        registry,
        { maxSteps: 8, maxToolCalls: 6, timeoutMs: 50_000 }
      );

      const waitingForConfirmation = execution.status === "waiting_for_confirmation";
      if (execution.status === "failed" || !execution.response) {
        throw new GeminiProviderError({
          model: provider.model || "gemini-3.6-flash",
          errorCode: "AGENT_EXECUTION_FAILED",
          message: "Hanna agentic workflow could not complete.",
        });
      }

      const responseText = waitingForConfirmation
        ? "I prepared the requested external action, but I need your explicit confirmation before making a change."
        : execution.response;
      const plan = {
        ...basePlan,
        tools: registry.list(),
        approvalRequired: waitingForConfirmation,
      };
      return {
        text: responseText,
        model: `${provider.provider} · ${provider.model}`,
        capability: basePlan.route.capability,
        plan,
        trace: buildAgentTrace(plan, false),
        providerError: false,
        responseType: "MODEL_RESPONSE" as const,
      };
    } catch (error) {
      if (error instanceof GeminiProviderError) {
        throw error;
      }
      const msg = error instanceof Error ? sanitizeErrorText(error.message) : "Hanna agentic execution failed.";
      throw new GeminiProviderError({
        model: requestedModel || "gemini-3.6-flash",
        errorCode: "AI_ERROR",
        message: msg,
      });
    }
  }

  // Normal Direct Chat Mode
  try {
    const provider = await getProviderCredentialForRequest(
      canonicalUserId,
      prompt,
      requestedModel
    );

    // Auto-select connected connector tools for user if connected, even if not explicitly invoked in prompt
    if (canonicalUserId) {
      const connectedConnectors = await listConnectorCredentials(canonicalUserId);
      if (connectedConnectors.length > 0) {
        const autoConnectorList = connectedConnectors
          .map(c => {
            const def = integrations.find(i => i.id === c.connector);
            return `${c.connector} (${def?.name || c.connector}): ${def?.capabilities.join(", ") || "Active"}`;
          })
          .join("; ");
        context = context
          ? `${context}\n\n[Auto-Selected Active Connectors & Tools: ${autoConnectorList}]`
          : `[Auto-Selected Active Connectors & Tools: ${autoConnectorList}]`;
      }
    }

    const tier: HannaTier = requestedModel === "Hanna Pro" ? "pro" : "lite";
    const quotaKey = canonicalUserId ? String(canonicalUserId) : `anon_${clientIp || "guest"}`;
    const quota = consumeDailyTokens(
      quotaKey,
      Math.ceil(prompt.length / 4),
      tier
    );

    if (!quota.allowed) {
      throw new Error(
        canonicalUserId
          ? `Daily ${tier === "pro" ? "Hanna Pro" : "Hanna Lite"} token limit reached. Connect your own model to continue. Your allowance refreshes at ${quota.resetAt}.`
          : `Daily token limit reached for unauthenticated requests. Sign in or connect your own provider key to continue. Allowance refreshes at ${quota.resetAt}.`
      );
    }
    if (!provider.apiKey)
      throw new Error(
        "Hanna’s default Gemini API key is not configured. Check its API key in Settings or environment variables."
      );

    let enrichedContext = context || "";
    if (canonicalUserId) {
      const connectedProviders = await listProviderCredentials(canonicalUserId);
      const connectedConnectors = await listConnectorCredentials(canonicalUserId);
      const userProfile = await getProfile(String(canonicalUserId)).catch(() => null);

      const providerNames = connectedProviders.map(
        p => p.displayName || p.provider
      );
      const connectorSummaries = connectedConnectors.map(c => {
        const def = integrations.find(i => i.id === c.connector);
        return `${c.connector}${def ? ` [Capabilities: ${def.capabilities.join(", ")}]` : ""}`;
      });
      const extraLines: string[] = [];

      const userName = userProfile?.displayName?.trim() || "User";
      extraLines.push(`[User Display Name: ${userName}]`);

      if (userProfile?.customInstructions?.trim()) {
        extraLines.push(`[User Personalization Instructions: ${userProfile.customInstructions.trim()}]`);
      }

      if (providerNames.length > 0 || connectorSummaries.length > 0) {
        extraLines.push(
          `[Active Capabilities & Connected Plugin Tools:\n- Connected AI Provider Keys: ${providerNames.length > 0 ? providerNames.join(", ") : "None"}\n- Active Connected Plugins & Tools: ${connectorSummaries.length > 0 ? connectorSummaries.join("; ") : "None"}]`
        );
      }

      if (extraLines.length > 0) {
        const extraSummary = extraLines.join("\n\n");
        enrichedContext = enrichedContext
          ? `${enrichedContext}\n\n${extraSummary}`
          : extraSummary;
      }
    }

    const text = await invokeUserProvider({
      ...provider,
      prompt,
      context: enrichedContext,
    });
    return {
      text,
      model: `${provider.provider} · ${provider.model}`,
      providerError: false,
    };
  } catch (error) {
    if (error instanceof GeminiProviderError) {
      throw error;
    }
    const msg = error instanceof Error ? sanitizeErrorText(error.message) : "Hanna request failed.";
    throw new GeminiProviderError({
      model: requestedModel || "gemini-3.6-flash",
      errorCode: "AI_ERROR",
      message: msg,
    });
  }
}

export const appRouter = router({
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
  }),
  providers: router({
    catalog: publicProcedure.query(() => providerCatalog),
    list: protectedProcedure.query(({ ctx }) =>
      listProviderCredentials(ctx.user.id)
    ),
    save: protectedProcedure
      .input(
        z.object({
          provider: z.string().min(1),
          displayName: z.string().min(1).max(120),
          apiKey: z.string().min(1).max(4000),
          endpoint: z.string().url().max(255).optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        upsertProviderCredential(
          ctx.user.id,
          input.provider,
          input.displayName,
          input.apiKey,
          input.endpoint
        )
      ),
    remove: protectedProcedure
      .input(z.object({ provider: z.string().min(1) }))
      .mutation(({ ctx, input }) =>
        deleteProviderCredential(ctx.user.id, input.provider)
      ),
    testConnection: protectedProcedure
      .input(z.object({ provider: z.string().min(1) }))
      .mutation(async ({ ctx, input }) => {
        const credential = await getProviderCredentialById(
          ctx.user.id,
          input.provider
        );
        if (!credential)
          return { success: false, message: "Connect this provider first." };
        try {
          await invokeUserProvider({
            ...credential,
            prompt: "Reply with the single word OK.",
          });
          return { success: true, message: "Provider responded successfully." };
        } catch {
          return {
            success: false,
            message: "The provider rejected the key or endpoint.",
          };
        }
      }),
  }),
  codingEngine: router({
    status: protectedProcedure.query(async ({ ctx }) => {
      await assertVerifiedAntigravityUser(ctx.req, ctx.user.openId);
      const savedGemini = await getProviderCredentialById(ctx.user.id, "gemini");
      const configured = Boolean(savedGemini?.apiKey || process.env.GEMINI_API_KEY?.trim());
      return {
        provider: "Google Antigravity managed agent",
        agentId: ANTIGRAVITY_AGENT_ID,
        model: ANTIGRAVITY_MODEL_ID,
        apiVersion: "v1beta",
        keyConfigured: configured,
        entitlementVerified: false,
        repositoryAccess: "public-github-only",
        note: configured
          ? "A server-side Gemini key is available. Managed-agent entitlement and billing are not verified until Google accepts an interaction."
          : "Connect a Gemini API key in Hanna Settings or configure GEMINI_API_KEY on the server.",
      };
    }),
    list: protectedProcedure.query(async ({ ctx }) => {
      await assertVerifiedAntigravityUser(ctx.req, ctx.user.openId);
      const ownerId = await resolveCanonicalUserId(ctx.user.openId);
      return listCodingTasks(ownerId);
    }),
    start: protectedProcedure
      .input(z.object({
        repository: z.string().min(1).max(300),
        branch: z.string().max(100).optional(),
        request: z.string().min(1).max(8_000),
      }))
      .mutation(async ({ ctx, input }) => {
        await assertVerifiedAntigravityUser(ctx.req, ctx.user.openId);
        const ownerId = await resolveCanonicalUserId(ctx.user.openId);
        await listCodingTasks(ownerId);
        const repository = normalizePublicGitHubRepository(input.repository);
        const credential = await getProviderCredentialById(ctx.user.id, "gemini");
        const apiKey = credential?.apiKey || process.env.GEMINI_API_KEY?.trim() || "";
        if (!apiKey) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Connect a Gemini API key before starting an Antigravity task." });
        const quota = getDailyQuota(ownerId, "lite");
        const tokenBudget = Math.min(2_000, quota.remaining);
        if (tokenBudget < 256) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Daily Hanna Lite allowance is too low to reserve an Antigravity run. Remaining: ${quota.remaining}; reset: ${quota.resetAt}.` });
        const reservation = consumeDailyTokens(ownerId, tokenBudget, "lite");
        if (!reservation.allowed) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Daily Hanna Lite token allowance is exhausted." });
        const taskId = randomUUID();
        const timestamp = new Date().toISOString();
        let record: CodingTaskRecord = {
          id: taskId,
          ownerId,
          repository,
          branch: input.branch?.trim(),
          title: redactAntigravityText(input.request).slice(0, 160),
          status: "starting",
          interactionId: `pending:${taskId}`,
          agentId: ANTIGRAVITY_AGENT_ID,
          model: ANTIGRAVITY_MODEL_ID,
          outputText: "",
          tokenBudget,
          reservationTokens: tokenBudget,
          reservationId: taskId,
          creditSettled: false,
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        try {
          await saveCodingTask(record);
        } catch {
          settleDailyTokenReservation(ownerId, taskId, tokenBudget, 0, "lite");
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Durable task storage is unavailable; no Antigravity task was started." });
        }
        let started;
        try {
          started = await startAntigravityTask({
            apiKey,
            repository,
            branch: input.branch,
            request: input.request,
            maxTotalTokens: tokenBudget,
          });
        } catch (error) {
          settleDailyTokenReservation(ownerId, taskId, tokenBudget, 0, "lite");
          const message = error instanceof Error ? error.message : "Antigravity could not start this task.";
          record = { ...record, status: "failed", outputText: redactAntigravityText(message), creditSettled: true, updatedAt: new Date().toISOString() };
          await saveCodingTask(record).catch(() => undefined);
          throw new TRPCError({ code: "BAD_GATEWAY", message: redactAntigravityText(message).slice(0, 500) });
        }
        const creditSettled = started.status !== "in_progress";
        if (creditSettled) settleDailyTokenReservation(ownerId, taskId, tokenBudget, started.totalTokens, "lite");
        const updated: CodingTaskRecord = {
          ...record,
          status: started.status,
          interactionId: started.interactionId,
          environmentId: started.environmentId,
          agentId: started.agentId,
          model: started.model,
          outputText: started.outputText,
          reportedTokens: started.totalTokens,
          creditSettled,
          updatedAt: new Date().toISOString(),
        };
        try {
          await saveCodingTask(updated);
        } catch {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Antigravity may have started, but Hanna could not save its interaction ID. Do not retry this task until its status is recovered." });
        }
        return updated;
      }),
    poll: protectedProcedure
      .input(z.object({ taskId: z.string().uuid() }))
      .mutation(async ({ ctx, input }) => {
        await assertVerifiedAntigravityUser(ctx.req, ctx.user.openId);
        const ownerId = await resolveCanonicalUserId(ctx.user.openId);
        const record = await getCodingTask(ownerId, input.taskId);
        if (!record) throw new TRPCError({ code: "NOT_FOUND", message: "Coding task not found." });
        if (record.status !== "in_progress") return record;
        const credential = await getProviderCredentialById(ctx.user.id, "gemini");
        const apiKey = credential?.apiKey || process.env.GEMINI_API_KEY?.trim() || "";
        if (!apiKey) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The Gemini API key is no longer available." });
        const result = await getAntigravityTask(apiKey, record.interactionId);
        const creditSettled = result.status !== "in_progress";
        if (creditSettled && !record.creditSettled) {
          settleDailyTokenReservation(ownerId, record.reservationId || `${record.id}:${record.interactionId}`, record.reservationTokens ?? record.tokenBudget, result.totalTokens ?? record.reportedTokens, "lite");
        }
        const updated = { ...record, status: result.status, environmentId: result.environmentId || record.environmentId, outputText: result.outputText || record.outputText, reportedTokens: result.totalTokens ?? record.reportedTokens, creditSettled: record.creditSettled || creditSettled, updatedAt: new Date().toISOString() };
        await saveCodingTask(updated);
        return updated;
      }),
    continue: protectedProcedure
      .input(z.object({ taskId: z.string().uuid(), request: z.string().min(1).max(8_000) }))
      .mutation(async ({ ctx, input }) => {
        await assertVerifiedAntigravityUser(ctx.req, ctx.user.openId);
        const ownerId = await resolveCanonicalUserId(ctx.user.openId);
        const record = await getCodingTask(ownerId, input.taskId);
        if (!record) throw new TRPCError({ code: "NOT_FOUND", message: "Coding task not found." });
        if (!record.environmentId || !["completed", "incomplete"].includes(record.status)) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "This task has no resumable completed Antigravity environment." });
        const credential = await getProviderCredentialById(ctx.user.id, "gemini");
        const apiKey = credential?.apiKey || process.env.GEMINI_API_KEY?.trim() || "";
        if (!apiKey) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Connect a Gemini API key before resuming." });
        const quota = getDailyQuota(ownerId, "lite");
        const tokenBudget = Math.min(2_000, quota.remaining);
        if (tokenBudget < 256 || !consumeDailyTokens(ownerId, tokenBudget, "lite").allowed) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Daily Hanna Lite allowance cannot cover another Antigravity run." });
        const reservationId = `${record.id}:${randomUUID()}`;
        const startingRecord: CodingTaskRecord = { ...record, status: "starting", tokenBudget: record.tokenBudget + tokenBudget, reservationTokens: tokenBudget, reservationId, creditSettled: false, updatedAt: new Date().toISOString() };
        try {
          await saveCodingTask(startingRecord);
        } catch {
          settleDailyTokenReservation(ownerId, reservationId, tokenBudget, 0, "lite");
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Durable task storage is unavailable; the Antigravity session was not resumed." });
        }
        let result;
        try {
          result = await continueAntigravityTask({ apiKey, previousInteractionId: record.interactionId, environmentId: record.environmentId, request: input.request, repository: record.repository, maxTotalTokens: tokenBudget });
        } catch (error) {
          settleDailyTokenReservation(ownerId, reservationId, tokenBudget, 0, "lite");
          const message = error instanceof Error ? error.message : "Antigravity could not resume this task.";
          await saveCodingTask({ ...record, outputText: `${record.outputText}\n\nResume failed: ${redactAntigravityText(message)}`, updatedAt: new Date().toISOString() }).catch(() => undefined);
          throw new TRPCError({ code: "BAD_GATEWAY", message: redactAntigravityText(message).slice(0, 500) });
        }
        const creditSettled = result.status !== "in_progress";
        if (creditSettled) settleDailyTokenReservation(ownerId, reservationId, tokenBudget, result.totalTokens, "lite");
        const updated: CodingTaskRecord = { ...startingRecord, interactionId: result.interactionId, environmentId: result.environmentId || record.environmentId, status: result.status, outputText: result.outputText, reportedTokens: result.totalTokens ?? record.reportedTokens, creditSettled, updatedAt: new Date().toISOString() };
        await saveCodingTask(updated);
        return updated;
      }),
    cancel: protectedProcedure
      .input(z.object({ taskId: z.string().uuid() }))
      .mutation(async ({ ctx, input }) => {
        await assertVerifiedAntigravityUser(ctx.req, ctx.user.openId);
        const ownerId = await resolveCanonicalUserId(ctx.user.openId);
        const record = await getCodingTask(ownerId, input.taskId);
        if (!record) throw new TRPCError({ code: "NOT_FOUND", message: "Coding task not found." });
        if (record.status !== "in_progress") return record;
        const credential = await getProviderCredentialById(ctx.user.id, "gemini");
        const apiKey = credential?.apiKey || process.env.GEMINI_API_KEY?.trim() || "";
        if (!apiKey) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The Gemini API key is no longer available." });
        const result = await cancelAntigravityTask(apiKey, record.interactionId);
        const creditSettled = result.status !== "in_progress";
        if (creditSettled && !record.creditSettled) {
          settleDailyTokenReservation(ownerId, record.reservationId || `${record.id}:${record.interactionId}`, record.reservationTokens ?? record.tokenBudget, result.totalTokens ?? record.reportedTokens, "lite");
        }
        const updated = { ...record, status: result.status, outputText: result.outputText || record.outputText, reportedTokens: result.totalTokens ?? record.reportedTokens, creditSettled: record.creditSettled || creditSettled, updatedAt: new Date().toISOString() };
        await saveCodingTask(updated);
        return updated;
      }),
  }),
  integrations: router({
    catalog: publicProcedure.query(() => integrations),
    listCredentials: protectedProcedure.query(({ ctx }) =>
      listConnectorCredentials(ctx.user.id)
    ),
    saveCredential: protectedProcedure
      .input(
        z.object({
          connector: z.string().min(1),
          values: z.record(z.string(), z.string().min(1).max(4000)),
        })
      )
      .mutation(({ ctx, input }) =>
        saveConnectorCredential(
          ctx.user.id,
          input.connector as ConnectorId,
          input.values
        )
      ),
    removeCredential: protectedProcedure
      .input(z.object({ connector: z.string().min(1) }))
      .mutation(({ ctx, input }) =>
        deleteConnectorCredential(ctx.user.id, input.connector as ConnectorId)
      ),
    previewAction: protectedProcedure
      .input(
        z.object({
          connector: z.string().min(1),
          action: z.string().min(1),
          parameters: z.record(z.string(), z.unknown()),
        })
      )
      .mutation(({ ctx, input }) =>
        createApprovalRequest(ctx.user.id, input as unknown as ConnectorAction)
      ),
    approveAction: protectedProcedure
      .input(z.object({ approvalId: z.string().min(1) }))
      .mutation(async ({ ctx, input }) => {
        const request = await approveRequest(ctx.user.id, input.approvalId);
        if (!request)
          throw new Error(
            "Approval request is missing, expired, or belongs to another user."
          );
        return {
          approvalId: request.id,
          status: request.status,
          connector: request.action.connector,
          action: request.action.action,
        };
      }),
    resolveApproval: protectedProcedure
      .input(
        z.object({
          approvalId: z.string().min(1),
          decision: z.enum(["once", "always", "deny"]),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const request = await getApprovalRequest(ctx.user.id, input.approvalId);
        if (!request || request.status !== "pending")
          throw new Error("This approval request is missing, expired, or already resolved.");

        if (input.decision === "deny") {
          const denied = await denyRequest(ctx.user.id, input.approvalId);
          if (!denied) throw new Error("This approval request could not be denied.");
          return { status: "denied" as const, scope: `${request.action.connector}:${request.action.action}` };
        }

        const credential = await getConnectorCredential(ctx.user.id, request.action.connector);
        if (!credential)
          throw new Error(`Connect ${request.action.connector} in Settings before allowing this action.`);

        if (input.decision === "always") {
          await saveApprovalGrant(ctx.user.id, request.action.connector, request.action.action);
        }
        const approved = await approveRequest(ctx.user.id, input.approvalId);
        if (!approved) throw new Error("This approval request could not be approved.");
        let result;
        try {
          result = await executeConnectorAction(credential, request.action);
        } catch {
          await completeRequest(ctx.user.id, request.id);
          return {
            approvalId: request.id,
            scope: `${request.action.connector}:${request.action.action}`,
            decision: input.decision,
            status: "failed" as const,
            error: "The connector could not confirm the action result. Check its activity before retrying.",
          };
        }
        await completeRequest(ctx.user.id, request.id);
        return {
          ...result,
          approvalId: request.id,
          scope: `${request.action.connector}:${request.action.action}`,
          decision: input.decision,
          status: "completed" as const,
        };
      }),
    executeApproved: protectedProcedure
      .input(z.object({ approvalId: z.string().min(1) }))
      .mutation(async ({ ctx, input }) => {
        const request = await getApprovalRequest(ctx.user.id, input.approvalId);
        if (!request || request.status !== "approved")
          throw new Error(
            "This action must be explicitly approved before execution."
          );
        const credential = await getConnectorCredential(
          ctx.user.id,
          request.action.connector
        );
        if (!credential)
          throw new Error(
            `Connect ${request.action.connector} in Settings before executing this action.`
          );
        const result = await executeConnectorAction(credential, request.action);
        await completeRequest(ctx.user.id, request.id);
        return {
          ...result,
          approvalId: request.id,
          status: "completed" as const,
        };
      }),
  }),
  conversations: router({
    list: protectedProcedure.query(({ ctx }) =>
      listConversations(ctx.user.openId)
    ),
    save: protectedProcedure
      .input(
        z.object({
          id: z.string().min(1).max(100),
          title: z.string().min(1).max(200),
          period: z.string().max(64),
          messages: z
            .array(
              z.object({
                id: z.string(),
                role: z.enum(["user", "assistant"]),
                content: z.string().max(20000),
                time: z.string().optional(),
                tokenCount: z.number().int().nonnegative().optional(),
              })
            )
            .max(200),
        })
      )
      .mutation(({ ctx, input }) => saveConversation(ctx.user.openId, input)),
    remove: protectedProcedure
      .input(z.object({ id: z.string().min(1).max(100) }))
      .mutation(({ ctx, input }) =>
        deleteConversation(ctx.user.openId, input.id)
      ),
  }),
  analytics: router({
    summary: protectedProcedure.query(({ ctx }) =>
      getAnalytics(ctx.user.openId)
    ),
    quota: publicProcedure
      .input(z.object({ model: z.string().optional() }).optional())
      .query(({ ctx, input }) => {
        const tier: HannaTier = input?.model === "Hanna Pro" ? "pro" : "lite";
        const uid = ctx.user?.id ? String(ctx.user.id) : "guest";
        return getDailyQuota(uid, tier);
      }),
  }),
  profile: router({
    get: protectedProcedure.query(({ ctx }) => getProfile(ctx.user.openId)),
    save: protectedProcedure
      .input(
        z.object({
          displayName: z.string().trim().min(1).max(120),
          photoURL: z.string().url().or(z.literal("")),
          bio: z.string().max(500),
          customInstructions: z.string().max(1000).optional(),
        })
      )
      .mutation(({ ctx, input }) => saveProfile(ctx.user.openId, input)),
  }),
  settings: router({
    get: protectedProcedure.query(({ ctx }) =>
      getWorkspaceSettings(ctx.user.id)
    ),
    update: protectedProcedure
      .input(
        z.object({
          theme: z.enum(["light", "dark"]).optional(),
          defaultProvider: z.string().max(64).optional(),
          autoRouting: z.boolean().optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        updateWorkspaceSettings(ctx.user.id, input)
      ),
  }),
  contributors: router({
    list: protectedProcedure.query(({ ctx }) =>
      getWorkspaceContributors(String(ctx.user.id))
    ),
    invite: protectedProcedure
      .input(
        z.object({
          email: z.string().email(),
          role: z.enum(["head", "admin", "editor", "viewer"]).optional(),
          monthlyCreditLimit: z.number().int().positive().optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        inviteContributor(
          String(ctx.user.id),
          input.email,
          input.role,
          input.monthlyCreditLimit
        )
      ),
    remove: protectedProcedure
      .input(z.object({ contributorId: z.string() }))
      .mutation(({ ctx, input }) =>
        removeContributor(String(ctx.user.id), input.contributorId)
      ),
    updateCredits: protectedProcedure
      .input(z.object({ contributorId: z.string(), credits: z.number() }))
      .mutation(({ ctx, input }) =>
        updateContributorCredits(
          String(ctx.user.id),
          input.contributorId,
          input.credits
        )
      ),
    shareChat: protectedProcedure
      .input(
        z.object({
          chatId: z.string(),
          emails: z.array(z.string().email()),
          permission: z.enum(["read", "write"]).optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        shareChatWithContributors(
          String(ctx.user.id),
          input.chatId,
          input.emails,
          ctx.user.email || ctx.user.name || "Owner",
          input.permission
        )
      ),
  }),
  hanna: router({
    ask: publicProcedure
      .input(
        z.object({
          prompt: z.string().min(1).max(6000),
          context: z.string().optional(),
          model: z.string().max(120).optional(),
          agenticMode: z.boolean().optional(),
        })
      )
      .mutation(({ ctx, input }) => {
        if (!ctx.user && input.prompt.length > 2000) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Unauthenticated prompts are limited to 2,000 characters. Sign in to send longer prompts.",
          });
        }
        const clientIp = (
          (ctx.req?.headers?.["x-forwarded-for"] as string) ||
          ctx.req?.socket?.remoteAddress ||
          "guest"
        )
          .split(",")[0]
          .trim();

        return executeHannaRequest(
          input.prompt,
          input.context,
          ctx.user?.id,
          input.model,
          clientIp,
          input.agenticMode
        );
      }),
    healthCheck: publicProcedure
      .input(
        z
          .object({
            model: z.string().optional(),
            provider: z.string().optional(),
          })
          .optional()
      )
      .query(({ ctx, input }) =>
        performAiHealthCheck({
          userId: ctx.user?.id,
          model: input?.model,
          provider: input?.provider,
        })
      ),
    scheduleTask: protectedProcedure
      .input(
        z.object({
          title: z.string().min(1).max(300),
          prompt: z.string().min(1).max(20000),
          executionTime: z.string().min(1),
          repeat: z.enum(["once", "daily", "weekly", "monthly"]).default("once"),
          tools: z.array(z.string()).default([]),
          imageUrl: z.string().max(5000000).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const canonicalUid = await resolveCanonicalUserId(ctx.user.openId || ctx.user.id);
        const scheduled = await taskScheduler.scheduleTask(canonicalUid, {
          userId: ctx.user.id,
          title: input.title,
          prompt: input.prompt,
          executionTime: input.executionTime,
          repeat: input.repeat,
          tools: input.tools,
          imageUrl: input.imageUrl,
          action: "scheduled_agent_run",
          parameters: {
            prompt: input.prompt,
            executionTime: input.executionTime,
            repeat: input.repeat,
            tools: input.tools,
            imageUrl: input.imageUrl,
          },
        });
        return { success: true, task: scheduled };
      }),
    executeScheduledTasks: publicProcedure
      .input(z.object({ cronSecret: z.string().optional() }).optional())
      .mutation(async ({ ctx, input }) => {
        const cronSecret = process.env.CRON_SECRET;
        const authHeader = (ctx.req?.headers?.["authorization"] as string) || "";
        const cronHeader = (ctx.req?.headers?.["x-vercel-cron"] as string) || "";

        const isAuthorizedCron =
          Boolean(cronHeader) ||
          (cronSecret && authHeader === `Bearer ${cronSecret}`) ||
          (cronSecret && input?.cronSecret === cronSecret) ||
          Boolean(ctx.user?.role === "admin");

        if (!isAuthorizedCron) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Unauthorized cron execution request.",
          });
        }

        const result = await taskScheduler.runDueTasks(async (task) => {
          const prompt = String(task.parameters?.prompt || task.description || task.title);
          const numericUserId = typeof task.userId === "number" ? task.userId : undefined;
          const res = await executeHannaRequest(prompt, "Scheduled Task Execution", numericUserId);
          return res.text || "Scheduled task executed successfully.";
        });
        return { success: true, executedCount: result.executedCount };
      }),
    listScheduledTasks: protectedProcedure.query(async ({ ctx }) => {
      const canonicalUid = await resolveCanonicalUserId(ctx.user.openId || ctx.user.id);
      const tasks = await taskScheduler.listTasks(canonicalUid);
      return { tasks };
    }),
    executeScheduledTaskNow: protectedProcedure
      .input(z.object({ taskId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const canonicalUid = await resolveCanonicalUserId(ctx.user.openId || ctx.user.id);
        const task = await taskScheduler.getTask(canonicalUid, input.taskId);
        if (!task) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Scheduled task not found or access denied.",
          });
        }
        const executionResult = await taskScheduler.executeTaskNow(
          canonicalUid,
          input.taskId,
          async (t) => {
            const prompt = String(t.parameters?.prompt || t.description || t.title);
            const res = await executeHannaRequest(prompt, "Scheduled Task Execution", ctx.user.id);
            return res.text || "Scheduled task executed successfully by AI.";
          }
        );
        return { success: executionResult.success, result: executionResult.result, task: executionResult.task };
      }),
    cancelScheduledTask: protectedProcedure
      .input(z.object({ taskId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const canonicalUid = await resolveCanonicalUserId(ctx.user.openId || ctx.user.id);
        const cancelled = await taskScheduler.cancelTask(canonicalUid, input.taskId);
        if (!cancelled) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Scheduled task not found or access denied.",
          });
        }
        return { success: true, taskId: input.taskId };
      }),
  }),
});

export type AppRouter = typeof appRouter;
