# Project Conventions

Lightweight rules to keep the repo organized. Keep them short; change them when they stop helping.

## Workflow

1. Every change starts from an issue. If there isn't one, open one first (even a short one).
2. Branch from `main`, open a PR back into `main`, and link the issue with `Closes #<number>`.
3. Keep PRs small and focused: one issue, one concern. Split large work into stacked or sequential PRs.
4. Fork-first: develop on the fork, then open PRs against the parent when ready.

## Branch names

`<type>/<issue-number>-<short-slug>`

Examples: `feat/70-player-completion-state`, `fix/58-onboarding-redirect`, `chore/68-root-test-command`

## Commits and PR titles

Use [Conventional Commits](https://www.conventionalcommits.org/): `<type>(<scope>): <summary>`

- **Types:** `feat`, `fix`, `refactor`, `chore`, `docs`, `test`, `style`, `perf`, `build`, `ci`
- **Scopes:** `learner`, `author`, `admin`, `auth`, `web`, `supabase`, `tooling`, `deps`, `docs`
- Summary in lowercase imperative mood, no trailing period, ideally under 72 characters.
- Breaking changes: add `!` after the scope (`feat(auth)!: ...`) and explain in the body.

The PR title follows the same format, since it becomes the squash-merge commit message.

## Labels

- **Priority:** `P0` (blocks the demo path), `P1` (important), then unlabeled or `medium` for the rest
- **Area:** `frontend`, `backend`, `auth`, `learner`, `author`, `admin`, `supabase`, `tooling`, `quality`
- Apply at least one priority and one area label to every issue.

## Before opening a PR

- [ ] `npx biome check .` passes (formatting and lint)
- [ ] The app builds and the changed flow works locally (`npm run dev` plus `npx supabase start`)
- [ ] Tests added or updated where a real test command exists
- [ ] No unrelated changes, secrets, or generated files committed
- [ ] PR description filled in using the template

## Review

- Self-review the diff before requesting review.
- Prefer follow-up issues over scope creep inside an open PR.
- Resolve review comments in the PR; do not leave them dangling.

## Code style

- Biome is the source of truth for formatting and linting; do not hand-format against it.
- TypeScript: avoid `any`; prefer explicit types at module boundaries.
- Keep components small; extract shared UI into `packages` only when two or more places need it.
