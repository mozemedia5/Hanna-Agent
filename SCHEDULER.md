# Scheduled-task execution

Hanna keeps the `/api/cron/execute-tasks` endpoint and its Firestore transaction claims as the source of truth for autonomous tasks. The repository does not declare a Vercel cron because Vercel Hobby rejects schedules more frequent than once per day.

A GitHub Actions workflow invokes the protected endpoint every five minutes. It uses the same `CRON_SECRET` value as the Vercel Production environment, sends it only as a bearer token, retries transient HTTP/network failures three times, and prevents overlapping workflow runs with GitHub concurrency. The endpoint rejects query-string secrets and unauthenticated scheduler headers.

Configure `CRON_SECRET` in both deployment environments before enabling the workflow. In GitHub, add it under **Settings → Secrets and variables → Actions → New repository secret**. In Vercel, add the same value as a Production environment variable and redeploy. The workflow also supports a manual `workflow_dispatch` run.

Task-level duplicate prevention remains in `server/taskDb.ts`: due tasks are atomically claimed with a Firestore transaction before execution, and recurring tasks advance from their stored `nextRunAt` timestamp after success.
