# Release channels & preview environments

Wave 5 introduces three shipping surfaces on top of the existing Lovable
production deploy:

| Channel     | Trigger                          | URL shape                          | Audience              |
| ----------- | -------------------------------- | ---------------------------------- | --------------------- |
| `preview`   | Every PR (`.github/workflows/preview.yml`) | Artifact + optional per-PR host URL | Reviewers, designers  |
| `canary`    | Push to `canary` branch          | `canary.thedoctools.lovable.app`   | Internal + early users |
| `stable`    | Push to `main`                   | `thedoctools.lovable.app`          | Everyone              |

## Runtime channel signal

Every build is stamped with `VITE_APP_CHANNEL` (`preview` | `canary` |
`stable`) and `VITE_APP_COMMIT` (short SHA). Read them at runtime:

```ts
const channel = import.meta.env.VITE_APP_CHANNEL ?? "stable";
const commit  = import.meta.env.VITE_APP_COMMIT ?? "dev";
```

Use the channel value to:

- Gate experimental features (`if (channel !== "stable") show(...)`)
- Tag telemetry so analytics can filter by channel
- Render a small "canary" badge in the footer for internal builds

## Preview per PR

`preview.yml` runs on every PR, builds with `VITE_APP_CHANNEL=preview`,
uploads the `dist/` artifact, and posts a sticky comment with bundle
sizes and a link to the artifact. Reviewers can download and serve it
locally with `bun run preview`.

When we wire a hosting provider (Vercel/Netlify/Cloudflare Pages), swap
the "Upload preview artifact" step for the provider's deploy action;
the rest of the workflow (channel stamp, sticky comment) stays.

## Canary channel

Any push to the `canary` branch cuts a pre-release via semantic-release
(`1.4.0-canary.3` style tags) and publishes a canary build. The canary
branch tracks `main` + one to three days of change; hotfixes land on
`main` and cherry-pick to `canary`.

Promote canary to stable by opening a PR from `canary` -> `main`. The
`release.yml` job on merge produces the next stable tag automatically.

## semantic-release

Version + changelog are computed from Conventional Commits (see
`.releaserc.json`). Commit messages drive the release type:

- `fix:` -> patch
- `feat:` -> minor
- `feat!:` or `BREAKING CHANGE:` -> major

`chore:`, `test:`, and `ci:` do not cut a release. `refactor:` and
`perf:` cut a patch so infra improvements still ship.

## Rollback

- **Stable regression**: `git revert` the offending commit on `main`;
  semantic-release cuts a new patch and Lovable redeploys.
- **Canary regression**: reset `canary` to the last good commit
  (`git reset --hard <sha> && git push --force-with-lease`); the next
  push cuts a new pre-release.
- **Preview regression**: no action needed; the PR artifact is
  ephemeral (14 days retention).
