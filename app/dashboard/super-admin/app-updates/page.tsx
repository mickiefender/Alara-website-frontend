"use client"

import { useEffect, useMemo, useState } from "react"
import { BellRing, Pencil, Plus, Smartphone } from "lucide-react"
import { PageHeader } from "@/components/super-admin/page-header"
import { StatCard, StatCardGrid } from "@/components/super-admin/stat-card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { getErrorMessage, platformAPI } from "@/lib/api"
import type { AnyObj } from "@/components/super-admin/types"

type Platform = "android" | "ios"

const EMPTY = {
  platform: "android" as Platform,
  latest_version: "1.0.0",
  latest_build_number: 1,
  minimum_supported_version: "1.0.0",
  minimum_supported_build_number: 1,
  store_url: "",
  is_enabled: true,
  update_type: "optional",
  reminder_interval_hours: 24,
  effective_date: "",
  title: "A New Version of Alara Is Available!",
  description: "We've improved Alara to give you a better experience.",
  release_notes: "",
  announcement_status: "published",
}

export default function AppUpdatesPage() {
  const [configurations, setConfigurations] = useState<AnyObj[]>([])
  const [announcements, setAnnouncements] = useState<AnyObj[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<AnyObj | null>(null)
  const [announcementEditing, setAnnouncementEditing] = useState<AnyObj | null>(null)
  const [form, setForm] = useState(EMPTY)

  async function load() {
    setLoading(true)
    try {
      const [configs, updates] = await Promise.all([
        platformAPI.appVersionConfigurations(),
        platformAPI.appUpdateAnnouncements(),
      ])
      setConfigurations(configs.data?.results || configs.data || [])
      setAnnouncements(updates.data?.results || updates.data || [])
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load app update settings."))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  function openEditor(platform: Platform = "android", existing?: AnyObj) {
    setEditing(existing || null)
    const announcement = announcements.find((item) => item.platform === platform) || null
    setAnnouncementEditing(announcement)
    setForm(existing ? {
      ...EMPTY,
      platform,
      latest_version: existing.latest_version || "1.0.0",
      latest_build_number: Number(existing.latest_build_number || 1),
      minimum_supported_version: existing.minimum_supported_version || "1.0.0",
      minimum_supported_build_number: Number(existing.minimum_supported_build_number || 1),
      store_url: existing.store_url || "",
      is_enabled: Boolean(existing.is_enabled),
      update_type: existing.update_type || "optional",
      reminder_interval_hours: Number(existing.reminder_interval_hours || 24),
      effective_date: existing.effective_date ? String(existing.effective_date).slice(0, 16) : "",
      title: announcement?.title || EMPTY.title,
      description: announcement?.description || EMPTY.description,
      release_notes: Array.isArray(announcement?.release_notes) ? announcement.release_notes.join("\n") : "",
      announcement_status: announcement?.status || "published",
    } : {
      ...EMPTY,
      platform,
      title: announcement?.title || EMPTY.title,
      description: announcement?.description || EMPTY.description,
      release_notes: Array.isArray(announcement?.release_notes) ? announcement.release_notes.join("\n") : "",
      announcement_status: announcement?.status || "published",
    })
    setOpen(true)
  }

  async function save() {
    setBusy(true)
    setError("")
    try {
      const configPayload = {
        platform: form.platform,
        latest_version: form.latest_version,
        latest_build_number: Number(form.latest_build_number),
        minimum_supported_version: form.minimum_supported_version,
        minimum_supported_build_number: Number(form.minimum_supported_build_number),
        store_url: form.store_url,
        is_enabled: form.is_enabled,
        update_type: form.update_type,
        reminder_interval_hours: Number(form.reminder_interval_hours),
        effective_date: form.effective_date ? new Date(form.effective_date).toISOString() : null,
      }
      let configuration
      if (editing) {
        configuration = await platformAPI.updateAppVersionConfiguration(editing.id, configPayload)
      } else {
        configuration = await platformAPI.createAppVersionConfiguration(configPayload)
      }

      const announcementPayload = {
        platform: form.platform,
        title: form.title,
        description: form.description,
        release_notes: form.release_notes.split("\n").map((line) => line.trim()).filter(Boolean),
        status: form.announcement_status,
        effective_date: form.effective_date ? new Date(form.effective_date).toISOString() : null,
      }
      if (announcementEditing) {
        await platformAPI.updateAppUpdateAnnouncement(announcementEditing.id, announcementPayload)
      } else {
        await platformAPI.createAppUpdateAnnouncement(announcementPayload)
      }
      setOpen(false)
      await load()
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save app update settings."))
    } finally {
      setBusy(false)
    }
  }

  const stats = useMemo(() => ({
    published: announcements.filter((item) => item.status === "published").length,
    enabled: configurations.filter((item) => item.is_enabled).length,
    mandatory: configurations.filter((item) => item.update_type === "mandatory").length,
  }), [announcements, configurations])

  return (
    <div className="space-y-6">
      <PageHeader
        title="App Update Management"
        description="Publish and control Android and iOS update notifications centrally."
        actions={
          <Button onClick={() => openEditor("android")}>
            <Plus className="mr-2 h-4 w-4" /> Publish update
          </Button>
        }
      />
      {error && <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}
      <StatCardGrid>
        <StatCard title="Published announcements" value={stats.published} icon={BellRing} />
        <StatCard title="Enabled platforms" value={stats.enabled} icon={Smartphone} />
        <StatCard title="Mandatory policies" value={stats.mandatory} icon={BellRing} />
      </StatCardGrid>

      <div className="rounded-xl border border-border bg-card">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Platform</TableHead><TableHead>Latest version</TableHead><TableHead>Minimum</TableHead>
            <TableHead>Type</TableHead><TableHead>Status</TableHead><TableHead />
          </TableRow></TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">Loading...</TableCell></TableRow>
            ) : configurations.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No app update policies configured.</TableCell></TableRow>
            ) : configurations.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">{item.platform === "android" ? "Android" : "iOS"}</TableCell>
                <TableCell>{item.latest_version} ({item.latest_build_number})</TableCell>
                <TableCell>{item.minimum_supported_version} ({item.minimum_supported_build_number})</TableCell>
                <TableCell><Badge variant={item.update_type === "mandatory" ? "destructive" : "secondary"}>{item.update_type}</Badge></TableCell>
                <TableCell><Badge variant={item.is_enabled ? "default" : "outline"}>{item.is_enabled ? "Enabled" : "Disabled"}</Badge></TableCell>
                <TableCell><Button variant="ghost" size="sm" onClick={() => openEditor(item.platform, item)}><Pencil className="mr-1 h-4 w-4" /> Edit</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "Edit app update" : "Publish app update"}</DialogTitle><DialogDescription>Configure platform, notification, and enforcement settings.</DialogDescription></DialogHeader>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2"><Label>Platform</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value as Platform })}><option value="android">Android</option><option value="ios">iOS</option></select></div>
            <div className="space-y-2"><Label>Announcement status</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.announcement_status} onChange={(e) => setForm({ ...form, announcement_status: e.target.value })}><option value="published">Published</option><option value="draft">Draft</option><option value="disabled">Disabled</option><option value="archived">Archived</option></select></div>
            <div className="space-y-2"><Label>Android / iOS latest version</Label><Input value={form.latest_version} onChange={(e) => setForm({ ...form, latest_version: e.target.value })} /></div>
            <div className="space-y-2"><Label>Latest build number</Label><Input type="number" min={1} value={form.latest_build_number} onChange={(e) => setForm({ ...form, latest_build_number: Number(e.target.value) })} /></div>
            <div className="space-y-2"><Label>Minimum supported version</Label><Input value={form.minimum_supported_version} onChange={(e) => setForm({ ...form, minimum_supported_version: e.target.value })} /></div>
            <div className="space-y-2"><Label>Minimum supported build</Label><Input type="number" min={1} value={form.minimum_supported_build_number} onChange={(e) => setForm({ ...form, minimum_supported_build_number: Number(e.target.value) })} /></div>
            <div className="space-y-2 sm:col-span-2"><Label>Store URL</Label><Input value={form.store_url} onChange={(e) => setForm({ ...form, store_url: e.target.value })} placeholder={form.platform === "android" ? "https://play.google.com/store/apps/details?id=..." : "https://apps.apple.com/app/..." } /></div>
            <div className="space-y-2"><Label>Update title</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div className="space-y-2"><Label>Reminder interval (hours)</Label><Input type="number" min={1} value={form.reminder_interval_hours} onChange={(e) => setForm({ ...form, reminder_interval_hours: Number(e.target.value) })} /></div>
            <div className="space-y-2 sm:col-span-2"><Label>Update description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="space-y-2 sm:col-span-2"><Label>Release notes (one per line)</Label><Textarea rows={5} value={form.release_notes} onChange={(e) => setForm({ ...form, release_notes: e.target.value })} /></div>
            <div className="space-y-2"><Label>Effective date</Label><Input type="datetime-local" value={form.effective_date} onChange={(e) => setForm({ ...form, effective_date: e.target.value })} /></div>
            <div className="space-y-2"><Label>Update type</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.update_type} onChange={(e) => setForm({ ...form, update_type: e.target.value })}><option value="optional">Optional</option><option value="mandatory">Mandatory</option></select></div>
            <div className="flex items-center gap-3 sm:col-span-2"><Switch checked={form.is_enabled} onCheckedChange={(checked) => setForm({ ...form, is_enabled: checked })} /><Label>Enable update notification</Label></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={busy} onClick={save}>{busy ? "Saving..." : "Save and publish"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
