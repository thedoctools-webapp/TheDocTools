# Role and permission matrix (platform roles)

Source of truth is the database: `permissions` (catalogue) and `role_permissions`
(matrix). Nothing in application code checks a role by name | every gate asks
`has_permission(user_id, key)`, and the UI mirrors it through `usePermissions`.

## Roles

| Role | Purpose |
|---|---|
| `admin` | Full operator access |
| `content_editor` | Tool content, blog, personas, media |
| `seo_specialist` | SEO fields, slugs, redirects, sitemap, keywords |
| `support` | Ticket queue, user lookup, billing read |
| `growth_marketing` | Funnels, campaigns, experiments, email |
| `developer_partner` | API keys, listings |
| `subscriber_free` | Default for every new signup |
| `subscriber_pro` | Canvas saving, billing history |
| `subscriber_team` | Pro plus seat management |

## Enforcement rules

1. `has_permission` is `SECURITY DEFINER`, `STABLE`, and used by every policy.
2. Staff permission keys resolve `false` unless the caller's session is `aal2`,
   so a single-factor session is refused by the data layer, not just the UI.
3. `audit_logs` has an INSERT policy only. No role, including `admin`, can
   update or delete a row.
4. Role changes go through `admin_set_user_role`, which writes the audit row in
   the same transaction as the change.
5. New signups get `subscriber_free` from the signup trigger.
6. SEO editing is limited to SEO columns; content bodies stay with editors.

## Adding a permission

1. Insert the key into `permissions`.
2. Grant it to the roles that need it in `role_permissions`.
3. Reference it from the policies and from the navigation registry entry in
   `src/config/dashboardNav.ts`.

The registry test in `src/test/dashboardNav.test.ts` fails if a destination
ships without a declared permission or without step-up coverage.
