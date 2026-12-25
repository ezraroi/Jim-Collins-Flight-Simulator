# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues. Use the `gh` CLI for all operations.

## Account and repository

This repository's `gh` commands run as the **`ezraroi`** account; another account may be the active one on the same machine. Before the first `gh` command of a session, check that `gh api user --jq .login` prints `ezraroi`. If it does not — the first read then fails with *Could not resolve to a Repository* — run each command as `GH_TOKEN=$(gh auth token --user ezraroi) gh …`, which leaves the active account alone; never switch the account itself, since the switch applies to every repository on the machine. Before the first `gh issue create`, also check that `gh repo view --json nameWithOwner --jq .nameWithOwner` prints `ezraroi/Jim-Collins-Flight-Simulator`; if it does not, ask Roi before creating anything.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for multi-line bodies.
- **Read an issue**: `gh issue view <number> --json number,title,body,labels,comments`.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` with appropriate `--label` and `--state` filters.
- **Make an issue a sub-issue of a parent**: `gh issue create --parent <parent> ...`, or `gh issue edit <parent> --add-sub-issue <child>` afterwards (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>` (database id, as in **Blocking** below). Without sub-issues, put `Part of #<parent>` at the top of the child body.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: see **Closing** below.

Infer the repo from `git remote -v`; `gh` does this automatically when run inside a clone.

**A closed issue is a record.** Never take its text as current work: a later decision may have replaced it.

## In a cloud session

In a Claude Code cloud session the GitHub proxy refuses GraphQL, so **`gh issue`, `gh pr` and `gh repo view` fail with a 403**. Use the session's built-in GitHub tools, or `gh api` on the REST API as below. The proxy signs the requests in: skip the account check above, and set no `GH_TOKEN`. Name the repository in full, since the clone's remote may not be a `github.com` address. A cloud session is one where `CLAUDE_CODE_REMOTE` is `true`.

With `R=repos/ezraroi/Jim-Collins-Flight-Simulator`, and Markdown bodies written to a file first:

- **Read an issue**: `gh api $R/issues/<n> --jq '{number, title, state, body, labels: [.labels[].name]}'`, and its comments: `gh api --paginate $R/issues/<n>/comments --jq '.[].body'`.
- **List open issues**: `gh api --paginate "$R/issues?state=open&per_page=100" --jq '.[] | select(.pull_request | not) | {number, title, labels: [.labels[].name]}'`; add `&labels=<name>` to filter.
- **Create an issue**: `gh api $R/issues -f title="..." -F body=@body.md -f 'labels[]=<name>'`.
- **Comment**: `gh api $R/issues/<n>/comments -F body=@body.md`.
- **Edit a body**: `gh api -X PATCH $R/issues/<n> -F body=@body.md`.
- **Labels**: add with `gh api $R/issues/<n>/labels -f 'labels[]=<name>'`; remove with `gh api -X DELETE $R/issues/<n>/labels/<name>`.
- **Assign**: `gh api $R/issues/<n>/assignees -f 'assignees[]=ezraroi'` (`@me` is not a REST login).
- **Close**: `gh api -X PATCH $R/issues/<n> -f state=closed -f state_reason=completed` (`not_planned` for a `wontfix`), after the comment.
- **Database id** of an issue, which the next two need: `gh api $R/issues/<n> --jq .id`.
- **Sub-issues**: list with `gh api --paginate $R/issues/<parent>/sub_issues --jq '.[].number'`; add with `gh api $R/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>`.
- **Blocking**: list with `gh api $R/issues/<n>/dependencies/blocked_by --jq '.[] | {number, state}'`; add with `gh api $R/issues/<n>/dependencies/blocked_by -F issue_id=<blocker-db-id>`.
- **Read a pull request**: `gh api $R/pulls/<n>`, and its diff: `gh api $R/pulls/<n> -H 'Accept: application/vnd.github.diff'`.
- **Open a pull request**, only when Roi asks: `gh api $R/pulls -f title="..." -f head=<branch> -f base=main -F body=@body.md`.
- **CI on a commit**: `gh api $R/commits/<sha>/check-runs --jq '.check_runs[] | {name, status, conclusion}'`.

## Specs and tickets

- **A spec is one parent issue.** It holds at least one Mermaid diagram: the parts the work touches and how they depend on each other, or the flow it adds.
- **A ticket is one sub-issue of its spec's parent issue.** Create tickets blockers first, so that each blocking edge can name a real issue number.

## Closing

- **A ticket a pull request does:** the PR body has `Closes #<n>`, one line per ticket.
- **A ticket no pull request does** (a decision, or a `wontfix`): post what was decided with `gh issue comment <n>`, then `gh issue close <n>` (add `--reason "not planned"` for a `wontfix`). Never use `gh issue close --comment` for this: on an issue that is already closed it drops the comment and still exits 0.
- **A parent issue:** the PR that does a spec's last open ticket also has `Closes #<parent>`. Before writing that PR's body, read the parent's sub-issue counts: `gh api repos/<owner>/<repo>/issues/<parent> --jq .sub_issues_summary` (open = `total` − `completed`).

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues, using the `gh pr` equivalents:

- **Read a PR**: `gh pr view <number> --json title,body,comments` and `gh pr diff <number>` for the diff. Off a terminal, `gh pr view --comments` prints only the comments, not the body.
- **List external PRs for triage**: `gh api --paginate 'repos/{owner}/{repo}/pulls?state=open' --jq '.[] | select(.author_association | IN("OWNER","MEMBER","COLLABORATOR") | not) | {number, title, author: .user.login, author_association, labels: [.labels[].name]}'`.
- **Comment / label / close**: `gh pr comment`, `gh pr edit --add-label`/`--remove-label`, `gh pr close`.

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: resolve with `gh pr view 42` and fall back to `gh issue view 42`.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body. `gh issue create --label wayfinder:map`.
- **Child ticket**: an issue linked to the map as a GitHub sub-issue (see **Make an issue a sub-issue of a parent**). Where sub-issues aren't enabled, add the child to a task list in the map body and put `Part of #<map>` at the top of the child body. Labels: `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: GitHub's **native issue dependencies**, the canonical, UI-visible representation. Add an edge with `gh issue create --blocked-by <n>,<n> ...` or `gh issue edit <child> --add-blocked-by <blocker>` (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`, where `<blocker-db-id>` is the blocker's numeric **database id** (`gh api repos/<owner>/<repo>/issues/<n> --jq .id`, _not_ the `#number` or `node_id`). Where dependencies aren't available, fall back to a `Blocked by: #<n>, #<n>` line at the top of the child body. A ticket is unblocked when every blocker is closed.
- **Count open blockers**: `gh api repos/<owner>/<repo>/issues/<n> --jq .issue_dependencies_summary.blocked_by` (open blockers only; 0 means startable). `gh issue view <n> --json blockedBy` also lists closed blockers, so filter it: `--jq '[.blockedBy.nodes[] | select(.state == "OPEN")] | length'`.
- **Frontier query**: list the map's open children (`gh issue list --state open`, scoped to the map's sub-issues / task list), drop any with an open blocker (see **Count open blockers**, or an open issue in the `Blocked by` line) or an assignee; first in map order wins.
- **Claim**: `gh issue edit <n> --add-assignee @me`, the session's first write.
- **Resolve**: `gh issue comment <n> --body "<answer>"`, then `gh issue close <n>`, then append a context pointer (gist + link) to the map's Decisions-so-far.
