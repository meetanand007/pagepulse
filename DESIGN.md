---
name: PagePulse
description: Monochrome-first editorial library management and analytics platform with Light and Dark modes.
colors:
  light-bg: "#F4F1EC"
  light-surface: "#FBFAF8"
  light-surface-elevated: "#FFFFFF"
  light-text-primary: "#111111"
  light-text-secondary: "#626262"
  light-border: "#D9D5CF"
  light-accent: "#171717"
  light-accent-contrast: "#FFFFFF"
  light-success: "#3D765B"
  light-warning: "#A87532"
  light-danger: "#A64C4C"
  light-chart-grid: "#DEDAD4"
  dark-bg: "#101010"
  dark-surface: "#171717"
  dark-surface-elevated: "#202020"
  dark-text-primary: "#F5F4F1"
  dark-text-secondary: "#B0AEA9"
  dark-border: "#343434"
  dark-accent: "#F2F0EC"
  dark-accent-contrast: "#111111"
  dark-success: "#86B69A"
  dark-warning: "#D7A968"
  dark-danger: "#D58A8A"
  dark-chart-grid: "#303030"
  sidebar-obsidian: "#0A0A0A"
typography:
  display:
    fontFamily: "\"Plus Jakarta Sans\", Inter, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.03em"
  heading:
    fontFamily: "\"Plus Jakarta Sans\", Inter, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: "0.04em"
rounded:
  control: "8px"
  card: "12px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary-light:
    backgroundColor: "{colors.light-accent}"
    textColor: "{colors.light-accent-contrast}"
    rounded: "{rounded.pill}"
    padding: "10px 18px"
  button-primary-dark:
    backgroundColor: "{colors.dark-accent}"
    textColor: "{colors.dark-accent-contrast}"
    rounded: "{rounded.pill}"
    padding: "10px 18px"
  card-light:
    backgroundColor: "{colors.light-surface}"
    textColor: "{colors.light-text-primary}"
    rounded: "{rounded.card}"
    padding: "20px"
  card-dark:
    backgroundColor: "{colors.dark-surface}"
    textColor: "{colors.dark-text-primary}"
    rounded: "{rounded.card}"
    padding: "20px"
---

# Design System: PagePulse

## Overview

**Creative North Star: "The Editorial Ledger"**

PagePulse pairs the restraint of an archival print index with the clarity of a modern operational console. Warm ivory paper in Light Mode and deep matte charcoal in Dark Mode keep the eye focused on bold typographic hierarchy, crisp tabular numbers, and unobstructed circulation workflows.

Restrained geometric circles, arcs, and cropped framing appear on hero headers and authentication surfaces without cluttering dense data tables or operational desks. Both Light and Dark modes are complete, semantic, and persisted across sessions while respecting system preference on first load.

**Key Characteristics:**
- Monochrome-first surface hierarchy anchored by a persistent `#0A0A0A` obsidian sidebar.
- Editorial display headings paired with neutral sans-serif UI copy and tabular numerals.
- Muted semantic status colors (`success`, `warning`, `danger`) accompanied by clear text/icon labels.
- Purposeful, interruptible, `<300ms` UI transitions that honor `prefers-reduced-motion`.

## Colors

A monochrome architectural foundation with muted semantic accents reserved strictly for status, validation, and data series differentiation.

### Light Mode
- **Warm Ivory Canvas** (`#F4F1EC`): Primary application viewport background.
- **Alabaster Surface** (`#FBFAF8`): Default card, table panel, and toolbar background.
- **Pure Paper Elevated** (`#FFFFFF`): Modals, popovers, dropdown menus, and active chart tooltips.
- **Ink Black** (`#111111`): Primary headings, KPI values, and high-contrast body text.
- **Graphite Muted** (`#626262`): Secondary labels, metadata, and axis ticks.
- **Stone Hairline** (`#D9D5CF`): 1px structural borders and table dividers.
- **Obsidian Accent** (`#171717` / `#FFFFFF` contrast): Primary buttons and active segmented controls.
- **Semantic Statuses**: Success `#3D765B`, Warning `#A87532`, Danger `#A64C4C`.

### Dark Mode
- **Matte Charcoal Canvas** (`#101010`): Primary viewport background.
- **Carbon Surface** (`#171717`): Card, panel, and table containers.
- **Elevated Slate** (`#202020`): Modals, popovers, and elevated hover states.
- **Ivory Ink** (`#F5F4F1`): Primary headings, KPI figures, and body text.
- **Ash Muted** (`#B0AEA9`): Secondary descriptions and axis labels.
- **Charcoal Border** (`#343434`): 1px structural dividers and card outlines.
- **Ivory Accent** (`#F2F0EC` / `#111111` contrast): Primary CTA pills and active dark-mode controls.
- **Semantic Statuses**: Success `#86B69A`, Warning `#D7A968`, Danger `#D58A8A`.

## Typography

**Display / Heading Font:** `"Plus Jakarta Sans", Inter, system-ui, sans-serif`  
**Body / UI / Numeric Font:** `Inter, system-ui, sans-serif` (with `font-variant-numeric: tabular-nums` on all KPIs, dates, counts, durations, and table numbers).

### Hierarchy
- **Display Hero** (36–44px, weight 800, line-height 1.08, tracking `-0.03em`): Dashboard greeting and editorial header moments.
- **Page Title** (24–30px, weight 700, line-height 1.15, tracking `-0.02em`): Operational route headings.
- **Section Heading** (16–18px, weight 700, line-height 1.3): Card, chart, and table section headers.
- **Body** (14px, weight 400–500, line-height 1.5): Table cells, descriptions, form labels.
- **Label / Micro** (11–12px, weight 600, tracking `+0.04em` uppercase where appropriate): Table column headers, badges, metadata.

## Layout

- **Persistent Desktop Sidebar (`256px` / `w-64`):** Fixed `#0A0A0A` obsidian rail housing the PagePulse mark, 7 primary navigation groups (`Dashboard`, `Catalogue`, `Members`, `Loans`, `Analytics`, `Visits`, `Settings`) plus role-appropriate secondary links, and active pill indicator.
- **Sticky Top Bar:** Current module context, supported scoped search affordance where applicable, user identity badge, Light/Dark theme toggle, and Logout control.
- **Responsive Mobile Navigation:** Collapses desktop sidebar into an accessible slide-over drawer at `<1024px` (`lg:hidden`) with `Escape` key dismissal and `100dvh` sizing.
- **Content Grid:** 12-column responsive editorial grid with 20–24px section gaps and generous breathing room above headings.

## Elevation & Depth

- Primarily flat with crisp `1px` semantic borders and tonal surface stepping (`canvas` -> `surface` -> `surfaceElevated`).
- Soft ambient shadows reserved only for modals, dialogs, and chart tooltips.

## Shapes

- **Cards & Containers:** `12px` radius with `1px` border.
- **Primary CTAs, Pills & Active Sidebar Indicator:** `999px` pill radius.
- **Inputs, Selects & Compact Table Controls:** `8px` radius.
- **Geometric Motifs:** Subtle circles and arcs used sparingly on the Dashboard hero and Auth branding panel.

## Components

- **Buttons:** Clear hover (`@media (hover: hover) and (pointer: fine)`), pressed (`scale(0.97)` at `140ms`), focus-visible ring, disabled (`opacity-50`), and pending states.
- **Tables & Cards:** Comfortable row padding, horizontal scroll wrapper for wide operational tables, and optional editorial card grid for Catalogue browsing.
- **Charts (Recharts):** Theme-aware gridlines, readable axes, Chart/Table accessible view toggle, and precise non-overlapping tooltips.
- **Badges & Statuses:** Semantic tint + border + icon/text label (never color alone).

## Do's and Don'ts

- **Do** bind every metric, chart, and list to verified API endpoints.
- **Do** respect `prefers-reduced-motion` across route transitions, count-ups, and reveals.
- **Don't** invent notification bells, global cross-entity search endpoints, or fabricated `%` trend badges.
- **Don't** use `transition: all`, `ease-in` on UI entrances, or `scale(0)` animations.
- **Don't** hardcode light-only Tailwind classes (`bg-slate-50`, `bg-white`, `text-red-800`) that break Dark Mode contrast.
