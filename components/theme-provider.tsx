'use client'

import * as React from 'react'
import {
  ThemeProvider as NextThemesProvider,
  type ThemeProviderProps,
  useTheme as useNextTheme,
} from 'next-themes'

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
      {...props}
    >
      {children}
    </NextThemesProvider>
  )
}

export function useTheme() {
  const { theme, resolvedTheme, setTheme } = useNextTheme()
  const activeTheme = resolvedTheme ?? theme ?? 'dark'

  const toggleTheme = React.useCallback(() => {
    setTheme(activeTheme === 'dark' ? 'light' : 'dark')
  }, [activeTheme, setTheme])

  return { theme: activeTheme, setTheme, toggleTheme }
}
