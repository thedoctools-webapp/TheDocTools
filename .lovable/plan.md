

# Plan: Fix Build Errors + Add 30 New Utility Tools

## Phase 1: Fix Build Errors (Immediate)

### Missing Dependencies
1. **Add `@dnd-kit/core`** — Required by SortableFileList.tsx and OrganizePages.tsx (currently only @dnd-kit/sortable is installed, but it peer-depends on @dnd-kit/core)
2. **Add `mammoth`** — Required by WordToPdf.tsx for DOCX parsing

The `resizeObserverConfig` error stems from @dnd-kit v10 requiring this config. Fix: use useSortable with `resizeObserverConfig: { disabled: true }` or downgrade to @dnd-kit v9.

---

## Phase 2: New Utility Tools Architecture

### New Directory Structure
```text
src/pages/tools/
├── beginner/
│   ├── CounterApp.tsx
│   ├── TodoList.tsx
│   ├── Calculator.tsx
│   ├── Stopwatch.tsx
│   ├── DigitalClock.tsx
│   ├── QuoteGenerator.tsx
│   ├── BmiCalculator.tsx
│   ├── ExpenseTracker.tsx
│   ├── ImageGallery.tsx
│   ├── FormValidator.tsx
│   ├── NotesApp.tsx
│   ├── QuizTool.tsx
│   ├── UnitConverter.tsx
│   ├── PasswordGenerator.tsx
│   └── HabitTracker.tsx
└── intermediate/
    ├── EcommerceCart.tsx
    ├── BlogCms.tsx
    ├── RecipeManager.tsx
    ├── MusicPlayer.tsx
    ├── KanbanBoard.tsx
    ├── PortfolioBuilder.tsx
    ├── FitnessTracker.tsx
    ├── JobTracker.tsx
    ├── PhotoEditor.tsx
    ├── SurveyCreator.tsx
    ├── ElearningDashboard.tsx
    ├── FileOrganizer.tsx
    ├── KnowledgeBase.tsx
    ├── BudgetPlanner.tsx
    └── PollVoting.tsx
```

### Tool Categories Update
Add two new categories to `toolCategories.ts`:
- **Beginner Tools** (15 tools)
- **Intermediate Tools** (15 tools)

### Routes
Add 30 new routes to App.tsx for `/counter`, `/todo-list`, etc.

---

## Phase 3: Tool Implementations

### Beginner Tools (localStorage-based, no backend)

| Tool | Key Features | Storage |
|------|-------------|---------|
| Counter | +/- buttons, reset, persist count | localStorage |
| Todo List | CRUD tasks, mark complete, filter | localStorage |
| Calculator | +,-,*,/, history panel | state only |
| Stopwatch | Start/pause/reset, lap times | state only |
| Digital Clock | 12/24hr toggle, date display | state only |
| Quote Generator | Random from JSON array, copy to clipboard | JSON array |
| BMI Calculator | Height/weight input, category result | state only |
| Expense Tracker | Add/delete transactions, pie chart | localStorage |
| Image Gallery | Grid layout, search filter, lightbox | JSON array |
| Form Validator | Email/password validation, real-time errors | state only |
| Notes App | CRUD notes, rich text, search | localStorage |
| Quiz Tool | 10 questions, score tracking, timer | JSON questions |
| Unit Converter | Length/weight/temp tabs | state only |
| Password Generator | Length slider, symbols toggle, copy | state only |
| Habit Tracker | Weekly grid, streak count | localStorage |

### Intermediate Tools (localStorage + Context)

| Tool | Key Features |
|------|-------------|
| E-commerce Cart | Product list, cart context, checkout flow |
| Blog CMS | Create/edit/delete posts, categories |
| Recipe Manager | Add recipes, ingredients, categories, search |
| Music Player | Audio element, playlist, progress bar |
| Kanban Board | Drag-drop columns (To Do/In Progress/Done) |
| Portfolio Builder | Add sections, reorder, preview |
| Fitness Tracker | Log workouts, sets/reps, weekly stats |
| Job Tracker | Track applications, status, notes |
| Photo Editor | Crop, brightness, contrast, filters |
| Survey Creator | Build surveys, collect responses locally |
| E-learning Dashboard | Course cards, progress bars |
| File Organizer | Virtual folders, tags, drag-to-organize |
| Knowledge Base | Nested notes, markdown support |
| Budget Planner | Categories, monthly limits, alerts |
| Poll/Voting | Create polls, vote, live results |

---

## Implementation Notes

### Shared Components to Create
- `UtilityToolLayout.tsx` — Similar to ToolPageLayout but for utility apps
- `useLocalStorage.ts` — Custom hook for persistent state

### UI Components Already Available
- All Radix UI components (Dialog, Tabs, Slider, etc.)
- Recharts for charts
- Framer Motion for animations
- DnD Kit for drag-and-drop (after fix)

### Total Changes
- 2 package.json dependencies added
- 2 files fixed (SortableFileList, OrganizePages)
- 1 new layout component
- 1 new hook
- 30 new tool pages
- Updated App.tsx with 30 routes
- Updated toolCategories.ts with 2 new categories

