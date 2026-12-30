"use client"

import type React from "react"
import { ThemeProvider } from "@/components/theme-provider"
import { SchoolThemeProvider } from "@/components/school-theme-provider"
import { AuthProvider } from "@/lib/auth-context"
import { AppUpdateChecker } from "@/components/app-update-checker"

interface ClientProvidersProps {
  children: React.ReactNode
}

export function ClientProviders({ children }: ClientProvidersProps) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      forcedTheme="light"
      enableSystem={false}
      themes={["light"]}
      disableTransitionOnChange={false}
      storageKey="school-management-theme"
    >
      <AuthProvider>
        <SchoolThemeProvider>
          {children}
          <AppUpdateChecker />
        </SchoolThemeProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}
