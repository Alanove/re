---
name: Modern Industrial Nexus
colors:
  surface: '#f7f9fb'
  surface-dim: '#d8dadc'
  surface-bright: '#f7f9fb'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f4f6'
  surface-container: '#eceef0'
  surface-container-high: '#e6e8ea'
  surface-container-highest: '#e0e3e5'
  on-surface: '#191c1e'
  on-surface-variant: '#44474d'
  inverse-surface: '#2d3133'
  inverse-on-surface: '#eff1f3'
  outline: '#75777e'
  outline-variant: '#c5c6ce'
  surface-tint: '#4e5f7c'
  primary: '#00030a'
  on-primary: '#ffffff'
  primary-container: '#0a1d37'
  on-primary-container: '#7586a5'
  inverse-primary: '#b6c7e9'
  secondary: '#ab3600'
  on-secondary: '#ffffff'
  secondary-container: '#fe5e1e'
  on-secondary-container: '#551600'
  tertiary: '#000208'
  on-tertiary: '#ffffff'
  tertiary-container: '#121d2e'
  on-tertiary-container: '#7a859a'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d6e3ff'
  primary-fixed-dim: '#b6c7e9'
  on-primary-fixed: '#081c36'
  on-primary-fixed-variant: '#364763'
  secondary-fixed: '#ffdbcf'
  secondary-fixed-dim: '#ffb59c'
  on-secondary-fixed: '#390c00'
  on-secondary-fixed-variant: '#832700'
  tertiary-fixed: '#d8e3fa'
  tertiary-fixed-dim: '#bcc7dd'
  on-tertiary-fixed: '#111c2c'
  on-tertiary-fixed-variant: '#3c475a'
  background: '#f7f9fb'
  on-background: '#191c1e'
  surface-variant: '#e0e3e5'
typography:
  headline-xl:
    fontFamily: Hanken Grotesk
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Hanken Grotesk
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Hanken Grotesk
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
  headline-md:
    fontFamily: Hanken Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-md:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
    letterSpacing: 0.05em
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  container-max: 1280px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 48px
  unit-xs: 4px
  unit-sm: 8px
  unit-md: 16px
  unit-lg: 24px
  unit-xl: 48px
---

## Brand & Style

The design system is engineered to evoke a sense of **Robust Reliability** and **Digital Precision**. It targets industrial procurement officers and engineers who value efficiency, technical accuracy, and structural clarity. 

The aesthetic is a fusion of **Modern Corporate** and **Technical Minimalism**. It moves away from legacy industrial design by utilizing expansive whitespace, high-contrast typography, and a systematic grid that reflects the precision of the machinery it represents. The visual language is authoritative yet accessible, using "safety" visual cues (like high-visibility accents) to anchor the digital experience in the physical world of industry.

## Colors

The palette is anchored by **Deep Navy** (#0A1D37), providing a professional, stable foundation. **Safety Orange** (#FF5F1F) serves as the primary action color, drawing the eye to critical CTAs and status indicators, mimicking industrial safety standards. 

- **Primary (Deep Navy):** Used for headers, footers, and primary text to establish authority.
- **Accent (Safety Orange):** Reserved for buttons, active states, and urgent notifications.
- **Industrial Grays:** A range of cool-toned grays used for borders, secondary text, and background layering to maintain a clean, "machined" look.
- **Surface:** The default mode is Light, utilizing a crisp white and a very light off-white (#F8FAFC) for subtle sectional distinction.

## Typography

This design system uses a triple-font approach to balance impact, readability, and technical feel. 

- **Headlines:** **Hanken Grotesk** provides a sharp, contemporary geometric feel that looks "engineered."
- **Body:** **Inter** is used for all long-form content and UI controls to ensure maximum legibility across all browser rendering engines.
- **Technical Labels:** **JetBrains Mono** is utilized for part numbers, specifications, and metadata to reinforce the industrial/data-driven nature of the product catalog.

Maintain tight tracking on large headlines for a more "designed" feel, while increasing tracking on monospaced labels for clarity.

## Layout & Spacing

The layout utilizes a **Rigid 12-Column Grid** for desktop and a **4-Column Grid** for mobile. The philosophy is "Information First," prioritizing clear hierarchies and structured data.

- **Product Grids:** Use a fixed-aspect ratio for category tiles to maintain a clean, "catalog" alignment.
- **Vertical Rhythm:** Use increments of 8px (the spacing units) to define margins and padding, ensuring a consistent mathematical feel to the layout.
- **Sectional Padding:** Use `unit-xl` (48px) to separate major sections, allowing the design to "breathe" and avoiding the cluttered look of legacy industrial sites.

## Elevation & Depth

To maintain a digital-first and professional aesthetic, this design system avoids heavy shadows. Depth is communicated through **Tonal Layering** and **Micro-Elevations**.

- **Surface Tiers:** Backgrounds use the neutral base (#F8FAFC). Cards and containers use pure White (#FFFFFF) to stand out.
- **Low-Contrast Outlines:** Instead of shadows, use 1px solid borders in a light gray (#E2E8F0) for card components. 
- **Hover States:** On interaction, elements should transition from a light gray border to a primary navy border or receive a very soft, diffused ambient shadow (8% opacity Navy) to indicate lift without feeling dated.
- **Overlays:** Use a semi-transparent Deep Navy (80% opacity) for modals to keep the focus purely on the technical task at hand.

## Shapes

The shape language is **Technical and Precise**. We use a "Soft" roundedness (4px) to take the edge off the industrial hardness while remaining much more structured than consumer-grade "bubbly" apps.

- **Buttons & Inputs:** 4px radius (`rounded-sm`).
- **Product Cards:** 8px radius (`rounded-lg`) to provide a subtle containerized feel.
- **Icons:** Use square-capped or slightly rounded line icons (2px stroke) to match the typography's weight.

## Components

### Buttons
- **Primary:** Safety Orange background, White text, bold weight. No gradient. 
- **Secondary:** Deep Navy border, Navy text, transparent background.
- **Tertiary:** Monospaced label with a small trailing arrow icon for "View Specs" or "Details."

### Product Cards
- **Structure:** Top-aligned image (on white background), followed by a thin gray divider, then the category name in Hanken Grotesk, and metadata in JetBrains Mono.
- **State:** On hover, the border color shifts to Safety Orange.

### Input Fields
- **Style:** Rectangular with a 1px gray border. On focus, the border thickens to 2px Primary Navy. Labels must always be visible (no disappearing placeholders).

### Status Badges
- **Style:** Small, pill-shaped tags using high-contrast backgrounds (e.g., Green for "In Stock", Safety Orange for "Limited", Gray for "Discontinued") with monospaced text.

### Navigation
- **Header:** Clean white background with Deep Navy links. Use a "Safety Orange" underline for the active page state.
- **Breadcrumbs:** Essential for deep product hierarchies, styled in monospaced `label-sm`.