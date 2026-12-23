import type { ComponentProps } from 'react'
import type { ClerkProvider } from '@clerk/nextjs'

type Appearance = ComponentProps<typeof ClerkProvider>['appearance']

export const clerkAppearance: Appearance = {
  variables: {
    colorPrimary: 'hsl(var(--primary))',
    colorBackground: 'hsl(var(--card))',
    colorForeground: 'hsl(var(--foreground))',
    colorMutedForeground: 'hsl(var(--muted-foreground))',
    colorInput: 'hsl(var(--input))',
    colorInputForeground: 'hsl(var(--foreground))',
    colorNeutral: 'hsl(var(--foreground))',
    colorDanger: 'hsl(var(--loss))',
    colorSuccess: 'hsl(var(--profit))',
    borderRadius: 'var(--radius)',
  },
}
