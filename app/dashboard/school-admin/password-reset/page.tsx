"use client"

import { GraduationCap, KeyRound, Users } from "lucide-react"
import { ProtectedRoute } from "@/lib/protected-route"
import { PasswordResetDirectory } from "@/components/password-reset-directory"
import { Toaster } from "@/components/ui/sonner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function SchoolAdminPasswordResetPage() {
  return (
    <ProtectedRoute allowedRoles={["school_admin"]}>
      <Toaster position="top-right" />
      <div className="mx-auto max-w-7xl space-y-7 px-4 py-6 md:px-6 lg:py-8">
        <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Security and access</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground md:text-3xl">Password resets</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Reset a student or teacher&apos;s sign-in password. Select the account type below to find the right person.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3 rounded-lg border border-border bg-card px-4 py-3">
            <KeyRound className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            <div>
              <p className="text-xs text-muted-foreground">Password requirement</p>
              <p className="text-sm font-medium text-foreground">At least 8 characters</p>
            </div>
          </div>
        </header>

        <Tabs defaultValue="students" className="space-y-5">
          <TabsList className="h-auto w-full justify-start rounded-lg border border-border bg-card p-1 sm:w-fit">
            <TabsTrigger
              value="students"
              className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
            >
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              Students
            </TabsTrigger>
            <TabsTrigger
              value="teachers"
              className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              Teachers
            </TabsTrigger>
          </TabsList>

          <TabsContent value="students">
            <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
              <header className="border-b border-border px-5 py-4">
                <h2 className="text-base font-semibold text-foreground">Student accounts</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">Find a student and reset their sign-in password.</p>
              </header>
              <div className="p-3 sm:p-5">
                <PasswordResetDirectory role="student" />
              </div>
            </section>
          </TabsContent>

          <TabsContent value="teachers">
            <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
              <header className="border-b border-border px-5 py-4">
                <h2 className="text-base font-semibold text-foreground">Teacher accounts</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">Find a teacher and reset their sign-in password.</p>
              </header>
              <div className="p-3 sm:p-5">
                <PasswordResetDirectory role="teacher" />
              </div>
            </section>
          </TabsContent>
        </Tabs>
      </div>
    </ProtectedRoute>
  )
}
