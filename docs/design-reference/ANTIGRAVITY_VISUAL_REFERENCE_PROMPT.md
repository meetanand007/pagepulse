# Prompt: Use the PagePulse Visual Reference Pack

Inspect every PNG in the `images/` folder as visual inspiration for the existing PagePulse application.

Translate the references into a polished, implementable frontend design with:
- A distinctive editorial / Obys- and FORMAT-inspired visual language: oversized typography, strong grid composition, monochrome neutrals, geometric arcs/shapes, restrained accents and purposeful whitespace.
- A coherent Light Mode and Dark Mode, with a visible theme toggle near the top-right and a preference persisted across sessions.
- A persistent sidebar with Dashboard, Catalogue, Members, Loans, Analytics, Visits and Settings navigation.
- Real route/page navigation with working browser history and URLs, plus restrained fade/slide transitions and active navigation indicators.
- Scroll-triggered reveals, count-up metrics and chart entrance animations; keep motion tasteful, performant, accessible and respect `prefers-reduced-motion`.
- A catalogue that presents books attractively while retaining useful search, filters, pagination, and operational controls.
- Clear, responsive charts/tables and good empty/loading/error states.

Treat the PNGs as mood/layout references only. Do not reproduce inaccurate generated labels, sample numbers, fake records, or book-cover text. Bind all real metrics and records to existing PagePulse API/database sources. Keep the UI usable for a librarian/admin and do not sacrifice clarity or speed for animation.

CRITICAL PROJECT SAFETY:
- First inspect the existing repository, architecture, current frontend pages, routes, dependencies, API contracts and tests.
- Keep changes limited to necessary frontend implementation and the separately approved, safe dataset expansion work.
- Do not rewrite, replace, refactor or modify backend/API/auth/database schema/migrations/original seed SQL/environment files unless the user explicitly approves a specific required change.
- Do not reset, drop, truncate or overwrite the existing database. Preserve all current records and accounts.
- Make data generation additive, repeatable/idempotent, constraint-aware, and verify counts/relationships. Back up first and explain any data mutation before executing it.
- Reuse the existing tech stack and dependencies wherever possible. Avoid unnecessary package additions or upgrades.
- Implement and test the actual app; do not stop at static mockups. Report changed files, commands/tests run, remaining issues and any manual steps.
