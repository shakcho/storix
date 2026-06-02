import type { Appearance } from '@clerk/types';

/**
 * Global Clerk appearance, mapped onto Storix's design tokens so every Clerk
 * surface (SignIn, SignUp, UserButton, UserProfile…) matches the app.
 *
 * Both layers below resolve against our CSS variables, which flip with the
 * `.dark` class — so Clerk follows the app's light/dark theme with no extra
 * wiring:
 *   - `variables` feed Clerk's own color system via `hsl(var(--token))`
 *   - `elements` apply our Tailwind utility classes for structural pieces
 */
export const clerkAppearance: Appearance = {
  variables: {
    colorPrimary: 'hsl(var(--primary))',
    colorText: 'hsl(var(--foreground))',
    colorTextSecondary: 'hsl(var(--muted-foreground))',
    colorTextOnPrimaryBackground: 'hsl(var(--primary-foreground))',
    colorBackground: 'hsl(var(--card))',
    colorInputBackground: 'hsl(var(--background))',
    colorInputText: 'hsl(var(--foreground))',
    colorDanger: 'hsl(var(--destructive))',
    colorNeutral: 'hsl(var(--foreground))',
    borderRadius: '0.6rem',
    fontFamily: 'var(--font-lato), sans-serif',
  },
  elements: {
    rootBox: 'w-full',
    card: 'bg-card border border-border shadow-xl',
    headerTitle: 'text-foreground',
    headerSubtitle: 'text-muted-foreground',

    socialButtonsBlockButton:
      'bg-background border border-border text-foreground hover:bg-accent transition-colors',
    socialButtonsBlockButtonText: 'text-foreground font-medium',

    dividerLine: 'bg-border',
    dividerText: 'text-muted-foreground',

    formFieldLabel: 'text-foreground',
    formFieldInput:
      'bg-background border border-input text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring',
    formFieldInputShowPasswordButton: 'text-muted-foreground hover:text-foreground',
    formButtonPrimary:
      'bg-primary text-primary-foreground hover:bg-primary/90 normal-case shadow-none',

    footerActionText: 'text-muted-foreground',
    footerActionLink: 'text-primary hover:text-primary/80',
    identityPreviewText: 'text-foreground',
    identityPreviewEditButton: 'text-primary hover:text-primary/80',

    // UserButton dropdown
    userButtonPopoverCard: 'bg-popover border border-border shadow-xl',
    userButtonPopoverActionButton: 'text-foreground hover:bg-accent',
    userButtonPopoverActionButtonText: 'text-foreground',
    userPreviewMainIdentifier: 'text-foreground',
    userPreviewSecondaryIdentifier: 'text-muted-foreground',

    badge: 'bg-primary/10 text-primary',
  },
};
