# PZT Web3 Signal Lab 

PROJECT: PZT WEB3 SIGNAL LAB

BUILD PHASE: FOUNDATION / RESPONSIVE APPLICATION SHELL

You are building the new PZT Web3 Signal Lab application from a clean project.

IMPORTANT:

This is NOT a redesign of Degxifi.

Do not copy Degxifi branding, name, logo, colours, proprietary text, or visual identity.

The Degxifi screenshots previously provided are reference material only for understanding general information architecture, navigation patterns, account controls, wallet controls, copy-trading controls, and dashboard density.

PZT Web3 Signal Lab must have its own premium identity and architecture.

==================================================

1. CORE PRODUCT DIRECTION

==================================================

PZT Web3 Signal Lab is a premium, non-custodial, multi-chain Web3 market-intelligence and AI signal platform.

The application will eventually provide:

- Market intelligence

- Crypto market analysis

- Forex intelligence

- AI-assisted signal analysis

- Liquidity intelligence

- Portfolio monitoring

- Positions

- Wallet connectivity

- Non-custodial authentication

- Autonomous trading controls

- Risk controls

- Subscription tiers

- Referral system

- Academy / knowledge system

- AI investment co-pilot

- Multi-chain infrastructure

DO NOT BUILD ALL OF THESE FEATURES YET.

This first build is ONLY the professional application foundation, responsive design system, navigation architecture, and initial page shell.

Do not create fake trading functionality.

Do not pretend that APIs, wallets, AI engines, payments, or blockchain execution are already connected.

Use clearly marked placeholders where future functionality will be inserted.

==================================================

2. BRAND IDENTITY

==================================================

Product name:

PZT Web3 Signal Lab

Parent ecosystem:

PZT Global Holdings Limited

Primary visual identity:

Pearl White:

#F8F8F8

Graphite Black:

#1C1C1C

Royal Navy Blue:

#0B1F4D

Imperial Gold:

#D4AF37

Use these colours with restraint.

The interface should feel:

- Premium

- Institutional

- Intelligent

- Modern

- Secure

- Technical

- Minimal

- Mature

- Trustworthy

Avoid excessive neon colours.

Avoid childish crypto aesthetics.

Avoid excessive gradients.

Avoid visual clutter.

Avoid oversized decorative elements.

The default application experience should be dark, premium, and highly readable.

Green may be used sparingly for positive states, confirmations, or live status indicators, but it must NOT replace the PZT Royal Navy / Imperial Gold identity.

==================================================

3. ABSOLUTE RESPONSIVE DESIGN REQUIREMENT

==================================================

THIS IS A CRITICAL REQUIREMENT.

Build the entire application RESPONSIVE FROM THE FIRST COMPONENT.

Do NOT build desktop first and then attempt to make it responsive later.

The same application must automatically adapt to:

- iPhone

- iOS Safari

- Android phones

- Android Chrome

- Small phones

- Large phones

- iPad / tablets

- Small laptops

- Large laptops

- Desktop monitors

- Large desktop screens

Use responsive CSS architecture and fluid layouts.

DO NOT use fixed desktop-width layouts.

DO NOT create a layout that depends on a specific screen size.

DO NOT use absolute positioning for normal page layout.

DO NOT position important content using hard-coded screen coordinates.

DO NOT allow cards, tables, navigation, buttons, forms, headings, charts, or panels to overlap.

DO NOT allow horizontal page scrolling.

DO NOT allow text to overflow its container.

DO NOT allow buttons to disappear outside the viewport.

DO NOT allow bottom navigation to cover page content.

DO NOT allow modal dialogs to extend beyond the viewport.

DO NOT allow fixed-height containers to cut off dynamic content.

Do not solve responsive problems by simply adding:

overflow-x: hidden

Instead, fix the underlying layout.

Use:

- CSS Grid

- Flexbox

- responsive breakpoints

- minmax()

- clamp()

- fluid spacing

- responsive typography

- max-width containers

- percentage-based widths

- intrinsic sizing

- wrapping

- responsive stacking

- mobile-first layout principles

Use sensible responsive breakpoints rather than designing around one device.

==================================================

4. MOBILE-FIRST ARCHITECTURE

==================================================

The mobile interface is NOT a reduced desktop interface.

Mobile must be treated as a first-class experience.

On phones:

- Content stacks naturally.

- Cards become single-column when necessary.

- Important information remains visible.

- Buttons remain comfortably tappable.

- Navigation remains accessible.

- Tables transform into cards or horizontally scroll only inside their own controlled container when absolutely necessary.

- Charts resize to available width.

- Forms become single-column where appropriate.

- Text wraps naturally.

- No important element should require zooming.

- No content should be clipped.

Use comfortable touch targets.

Interactive controls should generally have a minimum touch target of approximately 44px.

Respect device safe areas.

For iOS devices with notches, Dynamic Island, home indicators, or browser UI, use appropriate safe-area handling such as env(safe-area-inset-top) and env(safe-area-inset-bottom) where required.

==================================================

5. DESKTOP ARCHITECTURE

==================================================

On larger screens:

Use the additional screen space intelligently.

The interface may transition into:

- Wider content areas

- Multi-column dashboards

- Side navigation

- Larger analytical panels

- Two-column or three-column card arrangements

However:

DO NOT stretch every component infinitely across very large monitors.

Use sensible maximum content widths.

Maintain readable line lengths.

Maintain visual hierarchy.

==================================================

6. RESPONSIVE NAVIGATION

==================================================

Create the application navigation architecture now.

Primary navigation should eventually support:

HOME

POSITIONS

DISCOVER

BOT

ACCOUNT

MORE

On mobile:

Use a fixed/sticky bottom navigation system with appropriate safe-area padding.

CRITICAL:

The bottom navigation must NEVER cover page content.

Automatically provide sufficient bottom content padding so the last content element remains completely visible above the navigation and iOS home indicator.

On larger screens:

Transform the navigation into a professional desktop navigation system.

Do not simply stretch the mobile bottom navigation across a desktop screen.

Use a suitable sidebar or top navigation architecture at desktop widths.

Navigation transitions must be responsive and intentional.

==================================================

7. APPLICATION SHELL

==================================================

Create a reusable application shell.

The shell should contain:

- Responsive header

- Application branding

- Responsive navigation

- Main content container

- Page-level spacing system

- Mobile safe-area handling

- Desktop layout handling

- Global notification/status area

- Reusable loading state

- Reusable empty state

- Reusable error state

- Reusable modal/dialog foundation

The shell must be reusable by every future page.

Do not duplicate navigation code across pages.

==================================================

8. HEADER

==================================================

Create a premium PZT Web3 Signal Lab header.

Mobile header:

- PZT Web3 Signal Lab branding

- Compact layout

- Search/action access where appropriate

- No overcrowding

- Proper safe-area spacing

Desktop header:

- Brand

- Global search area

- Status/account area

- Appropriate actions

Do not make the header excessively tall.

Header content must never overlap.

==================================================

9. RESPONSIVE CONTAINER SYSTEM

==================================================

Create a consistent container system.

Pages should use a responsive content container with:

- horizontal padding on small screens

- larger spacing on tablets

- controlled maximum width on desktop

- centered content where appropriate

Use fluid spacing rather than many hard-coded pixel values.

Use CSS variables/design tokens for:

- spacing

- border radius

- typography

- colours

- shadows

- borders

- transitions

==================================================

10. TYPOGRAPHY

==================================================

Create a professional typography hierarchy.

Support:

- Page title

- Section title

- Card title

- Body text

- Supporting text

- Labels

- Financial figures

- Status text

- Navigation text

Typography must scale responsively.

Use clamp() or equivalent responsive sizing where appropriate.

Never allow headings to overflow.

Long text must wrap properly.

==================================================

11. DESIGN SYSTEM

==================================================

Create reusable components for:

- Buttons

- Cards

- Badges

- Status indicators

- Inputs

- Select controls

- Tabs

- Navigation items

- Modals

- Drawers

- Tooltips

- Alerts

- Tables

- Empty states

- Loading states

- Error states

- Section headers

- Stat cards

Do not create separate inconsistent versions of the same component.

Use one central design system.

==================================================

12. DASHBOARD FOUNDATION

==================================================

Create the initial HOME dashboard shell.

The dashboard should contain placeholder sections for:

1. Market Overview

2. Portfolio / Account Summary

3. AI Signal Overview

4. Market Intelligence

5. Recent Activity

6. Risk / System Status

These are STRUCTURAL placeholders for now.

Do not fabricate live financial data.

Clearly distinguish placeholder/demo information from real data.

The layout must automatically change between:

PHONE

TABLET

DESKTOP

On mobile, sections should stack naturally.

On tablet, use intelligent two-column layouts where appropriate.

On desktop, use multi-column layouts where appropriate.

Never force desktop cards into tiny mobile columns.

==================================================

13. ACCOUNT FOUNDATION

==================================================

Create the foundation for an Account page.

It should eventually support:

- Profile

- Authentication

- Connected wallets

- Preferences

- Security

- Notifications

- Data export

- Autonomy controls

For this phase, create the interface structure only.

Do not implement financial permissions or blockchain execution yet.

==================================================

14. WALLET FOUNDATION

==================================================

Create a reusable wallet-connection UI component.

It should eventually support the PZT architecture for non-custodial wallet connections.

For now:

- Create the UI

- Create the state architecture

- Clearly indicate that no wallet is connected

- Provide a connection placeholder/action

- Do not request or store private keys

- Do not create fake wallet balances

- Do not claim a wallet is connected when it is not

Security must be treated as a first-class design requirement.

==================================================

15. ACCESSIBILITY

==================================================

Build with accessibility in mind from the beginning.

Include:

- Semantic HTML

- Proper button elements

- Keyboard navigation

- Visible focus states

- Accessible labels

- Sufficient contrast

- Screen-reader-friendly structure

- No interaction dependent only on colour

- Appropriate ARIA only where necessary

Do not sacrifice accessibility for visual styling.

==================================================

16. PERFORMANCE

==================================================

The application must be designed for performance.

Avoid unnecessary:

- massive component trees

- duplicate rendering

- oversized assets

- unnecessary animations

- excessive shadows

- unnecessary libraries

Animations should be subtle and purposeful.

Respect reduced-motion preferences.

The application should feel fast on mobile networks.

==================================================

17. iOS-SPECIFIC REQUIREMENTS

==================================================

Test the layout conceptually against iOS Safari behaviour.

Pay particular attention to:

- Safe-area insets

- Bottom navigation

- Browser viewport changes

- Dynamic viewport height

- Keyboard opening

- Input focus

- Modal positioning

- Fixed elements

- Touch interactions

- Scroll behaviour

Do not rely blindly on 100vh for important mobile layouts.

Use modern viewport units such as svh/dvh where appropriate.

When the keyboard opens, important controls must remain usable.

==================================================

18. ANDROID-SPECIFIC REQUIREMENTS

==================================================

Ensure compatibility with Android Chrome.

Pay attention to:

- Dynamic viewport height

- Touch targets

- Scroll containers

- Keyboard interaction

- Responsive breakpoints

- Bottom navigation

- Modal behaviour

==================================================

19. DESKTOP-SPECIFIC REQUIREMENTS

==================================================

Ensure compatibility with modern desktop browsers.

The layout must remain professional at:

- 1280px

- 1440px

- 1920px

- larger screens

Do not allow extremely wide content to become unreadable.

Use max-width constraints.

==================================================

20. NO OVERLAPPING CONTENT — HARD RULE

==================================================

Before considering this build complete, inspect every major responsive state.

Specifically check:

- Header vs content

- Content vs bottom navigation

- Cards vs cards

- Buttons vs text

- Icons vs text

- Modals vs viewport

- Forms vs keyboard

- Tables vs viewport

- Charts vs containers

- Long headings vs cards

- Empty states vs navigation

- Footer/navigation vs final content

There must be NO unintended overlap.

There must be NO clipped text.

There must be NO inaccessible controls.

There must be NO horizontal page scrolling.

There must be NO content hidden behind fixed navigation.

If a component needs more vertical space, allow it to grow naturally.

Never force dynamic content into a fixed-height box simply to preserve visual symmetry.

==================================================

21. RESPONSIVE TESTING MODE

==================================================

Build the application so that the following conceptual viewport classes are supported:

SMALL PHONE

approximately 320–374px

STANDARD PHONE

approximately 375–430px

LARGE PHONE

approximately 431–767px

TABLET

approximately 768–1023px

LAPTOP

approximately 1024–1439px

DESKTOP

approximately 1440–1919px

LARGE DESKTOP

1920px+

Do not create separate applications for these sizes.

Create ONE responsive application.

==================================================

22. CODE QUALITY

==================================================

Use clean, maintainable architecture.

Prefer:

- reusable React components

- reusable hooks

- central design tokens

- clear folder structure

- type-safe patterns where supported

- reusable responsive utilities

- clean naming

- separation of UI and future business logic

Do not put the entire application into one component.

Do not duplicate code unnecessarily.

==================================================

23. FUTURE BACKEND COMPATIBILITY

==================================================

The architecture must be prepared for future integration with:

- Supabase

- Authentication

- Database

- Row Level Security

- Market APIs

- AI services

- Wallet adapters

- Blockchain networks

- Payment systems

- Subscription entitlements

But DO NOT implement these integrations in this foundation phase unless they are already available and explicitly required.

Do not invent API keys.

Do not expose secrets.

Do not hard-code private credentials.

==================================================

24. DO NOT BUILD YET

==================================================

Do NOT implement:

- Real-money trading

- Autonomous trading

- Copy trading execution

- Real wallet transactions

- Deposits

- Withdrawals

- Payment processing

- Subscription billing

- Real AI trading signals

- Real market API feeds

- Smart contracts

- Referral payouts

- Investment returns

- Profit guarantees

These will be developed in controlled later stages.

==================================================

25. VISUAL QUALITY STANDARD

==================================================

The final foundation should feel like a serious premium financial technology platform.

Think:

institutional fintech + modern Web3 infrastructure + intelligent AI workspace.

Do NOT make it look like:

- a generic crypto dashboard

- a casino

- a meme-coin website

- a gaming interface

- a copied Degxifi interface

Use restrained visual hierarchy.

Every section should have a reason to exist.

Whitespace should be intentional.

==================================================

26. FINAL INSTRUCTION

==================================================

Build ONLY this FOUNDATION PHASE.

Do not jump ahead and build the entire PZT Web3 Signal Lab.

Do not add unrequested features.

Do not create fake financial functionality.

Do not replace the architecture with shortcuts.

Prioritize:

1. Responsive architecture

2. Mobile usability

3. Desktop usability

4. Accessibility

5. Component reusability

6. Visual consistency

7. Performance

8. Security-conscious foundations

9. Clean code

10. Future scalability

MOST IMPORTANT:

The application must behave as ONE professionally designed responsive product across iOS, Android, tablets, laptops and desktop.

A desktop layout must never simply be compressed into a phone.

A mobile layout must never be stretched into a desktop.

The interface must reflow naturally according to available space.

No overlapping.

No clipping.

No hidden controls.

No horizontal page overflow.

No content underneath navigation.

After completing this phase, STOP.

Do not automatically proceed to backend implementation, AI integration, wallet execution, payment integration, or trading functionality.

Wait for further instructions.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/9c38dea0-1c6d-42ba-a880-c7fd59d49bbe).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
