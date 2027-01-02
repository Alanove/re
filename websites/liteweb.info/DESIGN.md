---
name: LiteWeb
description: Corporate Precision marketing system for the LiteWeb studio site.
colors:
  primary: "#0080c7"
  primary-deep: "#0075b6"
  primary-on-dark: "#64b2dd"
  primary-fixed: "#cce5ff"
  primary-fixed-dim: "#92ccff"
  secondary: "#2c3e50"
  secondary-muted: "#4e6073"
  tertiary: "#6db23f"
  tertiary-dark: "#4e7f2d"
  tertiary-on-dark: "#76b74b"
  tertiary-container: "#58a305"
  neutral: "#f8f9fa"
  surface: "#f8f9fa"
  surface-low: "#f3f4f5"
  surface-container: "#edeeef"
  surface-high: "#e7e8e9"
  surface-highest: "#e1e3e4"
  white: "#ffffff"
  on-surface: "#191c1d"
  on-surface-variant: "#3f4850"
  outline: "#707881"
  outline-variant: "#bfc7d2"
  error: "#ba1a1a"
  navy-dark: "#0f172a"
typography:
  display:
    fontFamily: "Manrope, sans-serif"
    fontSize: "clamp(1.75rem, 4vw, 2.75rem)"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Manrope, sans-serif"
    fontSize: "clamp(1.75rem, 4vw, 2.5rem)"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Manrope, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Inter, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  body-lg:
    fontFamily: "Inter, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Inter, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "0.01em"
  eyebrow:
    fontFamily: "Inter, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    letterSpacing: "0.08em"
rounded:
  none: "0"
  button: "0"
  input: "8px"
  panel: "12px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  3xl: "64px"
  4xl: "80px"
  gutter: "24px"
  margin-mobile: "16px"
  margin-desktop: "48px"
components:
  button-primary:
    backgroundColor: "{colors.primary-deep}"
    textColor: "{colors.white}"
    rounded: "{rounded.none}"
    padding: "0.75rem 1.5rem"
    typography: "{typography.label}"
  button-primary-hover:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.white}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.secondary}"
    rounded: "{rounded.none}"
    padding: "0.75rem 1.5rem"
  button-lg:
    padding: "1rem 2rem"
  card:
    backgroundColor: "{colors.white}"
    textColor: "{colors.secondary}"
    rounded: "{rounded.none}"
    padding: "{spacing.lg}"
  input:
    backgroundColor: "{colors.surface-low}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.input}"
    padding: "14px 16px"
---

# Design System: LiteWeb

## Overview

**Creative North Star: "Corporate Precision"**

LiteWeb’s incumbent public site is a light corporate marketing system: cool grey grounds, navy headlines, a bright blue action color, and a green accent used for proof numbers and highlighted words. Type is Manrope for headlines and Inter for body. Cards, most media, and buttons sit on square corners. The header is a short glass bar. The homepage footer inverts to navy.

This file records the current implementation so a review can judge drift and fitness. It is evidence, not a lock on a later redesign.

**Key Characteristics:**
- Cool grey page ground (`#f8f9fa`) with white sections and navy dark bands
- Manrope headlines, Inter body, IBM Plex Sans Arabic named for RTL
- Square cards with a slow blue-to-green border trace
- Logo blue `#0080c7` and logo green `#6db23f` sampled from `html/favicon.ico`; light-ground actions and proof use the deepened companions `#0075b6` and `#4e7f2d`
- Bilingual EN/AR with logical spacing and a typeset LiteWeb wordmark

## Colors

A cool corporate palette: one action blue, one navy structure color, one green accent, and a short grey surface ladder.

### Primary
- **Action Blue** (`#0080c7`): Sampled logo blue. Wordmark “Lite” on light grounds, brand-box trace, and non-text accents.
- **Deep Action** (`#0075b6`): Light-ground buttons, eyebrows, active nav, small blue text, and focus rings. White text is 4.98:1.
- **Action on Dark** (`#64b2dd`): Blue text and the wordmark “Lite” on Studio Navy.
- **Pale Action** (`#cce5ff`): Selection background.

### Secondary
- **Studio Navy** (`#2c3e50`): Headlines, wordmark “Web”, dark sections, homepage footer.
- **Muted Navy** (`#4e6073`): Secondary supporting text in the token set.

### Tertiary
- **Proof Green** (`#6db23f`): Sampled logo green. Non-text accents and check icons on navy-dark bands.
- **Deep Proof** (`#4e7f2d`): Light-ground stats, highlighted words, eyebrows, and check icons.
- **Proof on Dark** (`#76b74b`): Green highlight text on Studio Navy bands.

### Neutral
- **Page Ground** (`#f8f9fa`): Body background.
- **Surface Low** (`#f3f4f5`): Alternate sections and input fills.
- **Ink** (`#191c1d`): Body text.
- **Muted Ink** (`#3f4850`): Supporting copy.
- **Line** (`#bfc7d2`): Hairline borders.
- **White** (`#ffffff`): Cards, inputs on focus, inverted button text.

### Named Rules
**The Two-Accent Rule.** Blue carries action and wayfinding. Green carries proof and emphasis. Do not swap those roles.

**The Navy Type Rule.** Headlines sit in Studio Navy on light grounds, and in white on navy bands.

## Typography

**Display Font:** Manrope, sans-serif  
**Body Font:** Inter, sans-serif  
**Arabic Font:** IBM Plex Sans Arabic, falling back to the Latin families. The token is declared; the current layout loads Manrope and Inter, not the Arabic family.

### Hierarchy
- **Display** (700, `clamp(1.75rem, 4vw, 2.75rem)`, 1.1, -0.02em): Homepage hero title.
- **Headline** (700, `clamp(1.75rem, 4vw, 2.5rem)`, 1.2, -0.02em): Section titles.
- **Title** (600, 1.25rem): Card titles.
- **Body** (400, 1rem, 1.5): Default reading text. Large body is 1.125rem / 1.55.
- **Label** (600, 0.875rem): Buttons and compact UI.
- **Eyebrow** (600, 12px, 0.08em, uppercase): Section kickers in Action Blue. Arabic removes uppercase and tracking.

## Layout

Content sits in a 1280px container with 16px mobile padding, 24px from the medium breakpoint, and 48px from the large breakpoint. Breakpoints are 768px and 1024px. Spacing follows a 4px baseline from 4px to 80px. Sections pad 48px vertically on small screens and 80px from medium up. The fixed header is 56px tall; main content is offset by that height.

Grids collapse to one column, then two, three, or four. Stats are two columns on small screens and four from medium. Product cards on the homepage use a four-column grid from the large breakpoint.

## Elevation & Depth

Mostly flat, with tonal surface steps rather than lifted cards. Depth comes from the glass header, overlay menus, the mobile drawer, and a light card border animation.

**Shadow Vocabulary**
- **Header scrolled** (`0 4px 20px rgba(0, 0, 0, 0.06)`): Sticky header after scroll.
- **Menu** (`0 12px 32px rgba(0, 0, 0, 0.08)`): Products mega-menu.
- **Drawer** (`-8px 0 32px rgba(0, 0, 0, 0.12)`): Mobile navigation panel.
- **Contact panel** (`0 12px 32px rgba(15, 23, 42, 0.06)`): Form container, which also uses a 12px radius.

### Named Rules
**The Flat Card Rule.** Default cards do not float on a drop shadow. Their edge is the animated 1.5px brand-box border.

## Shapes

Cards, FAQ rows, most marketing blocks, and buttons are square (`0` radius). Form inputs use 8px. The contact panel uses 12px. Pills use a full radius. Hero photography is square-cornered.

## Components

### Buttons
Square rectangles, 700 weight, 48px minimum height, large size 56px. Primary is Deep Action with white text and a navy hover. The homepage hero primary is Studio Navy. Outline is a 2px current-color border that fills navy on hover. Filled buttons carry a small Proof Green corner. Focus-visible uses a 2px Deep Action ring. Active state nudges down 1px. Button groups stack full-width on small screens and sit in a row from medium. The header menu button is a 44px Studio Navy square.

### Cards
White square panels with 24px padding and the brand-box border trace. Titles are Manrope 600 navy; supporting text is 0.875rem muted ink. Icon tiles are 48px squares: solid Action Blue, a pale blue tint, or a pale green tint. Linked cards inherit text color and drop the underline.

### Inputs
8px radius, Surface Low fill, hairline border, 14px by 16px padding. Hover darkens the border. Focus turns the fill white, the border Action Blue, and adds a 3px pale blue ring. Labels are 0.8125rem Studio Navy.

### Navigation
Fixed glass header, 56px, hairline bottom. Links are 0.875rem muted ink; active and hover use Action Blue with a 2px underline. The Start a Project button appears from the large breakpoint. Below that, a 44px navy menu button opens a right-hand drawer. Products open a mega-menu with icon rows.

### Wordmark
Typeset “LiteWeb”: Manrope 700, “Lite” in Action Blue, “Web” in Studio Navy. On the dark homepage footer, “Web” turns white.

### Signature: brand-box
Cards and FAQ items use a square white panel with a 22s conic border trace from Action Blue to Proof Green. Reduced motion freezes the angle.

## Do's and Don'ts

### Do:
- **Do** keep logo blue for primary actions and logo green for stats and highlighted words, using the deepened companions wherever the sampled value fails WCAG AA.
- **Do** set headlines in Manrope and body copy in Inter on English pages.
- **Do** keep default marketing cards square and use the brand-box edge.
- **Do** keep the 1280px container, 56px header, and 768 / 1024 breakpoints.
- **Do** preserve logical properties and RTL mirroring on Arabic pages.

### Don't:
- **Don't** treat this recorded system as a required look for a later redesign; it documents the incumbent site.
- **Don't** invent a separate logo image; the public mark is the typeset wordmark.
- **Don't** add drop shadows to default cards; elevation belongs to header, menus, drawer, and the contact panel.
- **Don't** load unused visual claims; published stats stay as stored in CMS data.
