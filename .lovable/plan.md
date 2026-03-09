

# Plan: Add Admin User and Build Admin Dashboard

## What needs to happen

1. **Register the user account** — Sign up `asifvy1@gmail.com` with password `@Disaster9090` through the app's existing registration flow (you can do this in the preview right now by navigating to `/register`).

2. **Assign admin role** — After signup, insert a row into the `user_roles` table mapping the new user's ID to the `admin` role. This requires a database INSERT using the user's UUID.

3. **Build admin access control** — Currently the admin pages (Analytics, Team Management, Workspace Settings) are behind `ProtectedRoute` but have NO admin role check. We need to:
   - Create an `AdminRoute` component that checks `has_role(auth.uid(), 'admin')` via a query to `user_roles`
   - Wrap admin routes with this component
   - Add an admin section to the Dashboard that's only visible to admins

4. **Create an Admin Panel** — Build a proper admin overview page at `/admin` with links to:
   - Analytics (existing)
   - Team Management (existing)  
   - Workspace Settings (existing)
   - User management (new — list all users, assign roles)

## Steps

### Step 1: Register via the app
You should register at `/register` in the preview with the provided credentials. Then I'll assign the admin role.

### Step 2: Database insert
After registration, insert the admin role:
```sql
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE email = 'asifvy1@gmail.com';
```

### Step 3: Create `useUserRole` hook
Query `user_roles` table to check if current user is admin. Cache result.

### Step 4: Create `AdminRoute` component
Wraps children, checks admin role, redirects non-admins.

### Step 5: Add admin panel page
A `/admin` dashboard showing backend stats, user count, tool usage, with navigation to sub-pages.

### Step 6: Update routing
- Wrap `/admin/*` routes with `AdminRoute`
- Add admin nav link in Header (visible only to admins)

### Files changed
- New: `src/hooks/useUserRole.ts`
- New: `src/components/AdminRoute.tsx`  
- New: `src/pages/admin/AdminPanel.tsx`
- Modified: `src/App.tsx` (admin route wrapping)
- Modified: `src/components/Header.tsx` (admin link)
- Modified: `src/pages/Dashboard.tsx` (admin section)
- Database: INSERT into `user_roles`

