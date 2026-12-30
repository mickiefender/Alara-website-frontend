"use client"

import { useEffect, useState } from "react"
import { Capacitor } from "@capacitor/core"
import { BellRing } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { platformAPI } from "@/lib/api"

interface UpdateResponse {
  update_available: boolean
  update_required: boolean
  latest_version: string
  latest_build_number: number
  title: string
  description: string
  release_notes: string[]
  store_url: string
  reminder_interval_hours?: number
}

export function AppUpdateChecker() {
  const [update, setUpdate] = useState<UpdateResponse | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return

    const platform = Capacitor.getPlatform()
    if (platform !== "android" && platform !== "ios") return

    const version = process.env.NEXT_PUBLIC_APP_VERSION || "1.0"
    const normalizedVersion = /^\d+\.\d+(?:\.\d+)?$/.test(version)
      ? `${version}${version.split(".").length === 2 ? ".0" : ""}`
      : "1.0.0"
    const build = Number(process.env.NEXT_PUBLIC_APP_BUILD || 1)
    const lastKey = `alara_update_check_${platform}`
    const dismissedKey = `alara_optional_update_dismissed_${platform}`

    async function check() {
      try {
        const response = await platformAPI.appVersionCheck(platform as "android" | "ios", normalizedVersion, build)
        const data = response.data as UpdateResponse
        if (!data.update_available) return

        const reminderHours = data.reminder_interval_hours || 24
        if (!data.update_required) {
          const dismissedAt = Number(localStorage.getItem(dismissedKey) || 0)
          if (dismissedAt && Date.now() - dismissedAt < reminderHours * 60 * 60 * 1000) return
        }
        setUpdate(data)
        setOpen(true)
      } catch {
        // Update checks must never block the application when the API is unavailable.
      }
    }

    const lastChecked = Number(localStorage.getItem(lastKey) || 0)
    if (Date.now() - lastChecked >= 60 * 60 * 1000) {
      localStorage.setItem(lastKey, String(Date.now()))
      void check()
    }
  }, [])

  function updateNow() {
    if (update?.store_url) window.open(update.store_url, "_system")
  }

  function dismiss() {
    if (!update) return
    if (!update.update_required) {
      localStorage.setItem(
        `alara_optional_update_dismissed_${Capacitor.getPlatform()}`,
        String(Date.now()),
      )
    }
    setOpen(false)
  }

  if (!update) return null

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (!update.update_required) setOpen(next)
    }}>
      <DialogContent
        className="max-w-md rounded-2xl"
        onEscapeKeyDown={(event) => {
          if (update.update_required) event.preventDefault()
        }}
        onPointerDownOutside={(event) => {
          if (update.update_required) event.preventDefault()
        }}
      >
        <DialogHeader className="items-center text-center">
          <div className="mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <BellRing className="h-7 w-7 text-primary" />
          </div>
          <DialogTitle>{update.title || "A New Version of Alara Is Available!"}</DialogTitle>
          <DialogDescription>
            {update.description || "A newer version of Alara includes improvements and new features."}
          </DialogDescription>
        </DialogHeader>
        {update.release_notes?.length > 0 && (
          <div className="rounded-lg border border-border bg-muted/30 p-4">
            <p className="mb-2 text-sm font-semibold">What&apos;s new</p>
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              {update.release_notes.map((note, index) => (
                <li key={index}>• {note}</li>
              ))}
            </ul>
          </div>
        )}
        {update.update_required && (
          <p className="text-center text-sm font-medium text-destructive">
            This update is required before you can continue using Alara.
          </p>
        )}
        <DialogFooter className="gap-2 sm:justify-center">
          {!update.update_required && (
            <Button variant="outline" onClick={dismiss}>Later</Button>
          )}
          <Button onClick={updateNow}>Update Now</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
