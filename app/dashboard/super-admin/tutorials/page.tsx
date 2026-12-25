"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  BookOpen,
  Eye,
  Film,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  UploadCloud,
  Youtube,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { getErrorMessage, learningAPI, resolveImageUrl } from "@/lib/api"

type Tutorial = {
  id: number
  title: string
  description: string
  category: number
  category_name: string
  video_source: "UPLOAD" | "YOUTUBE"
  video_url: string
  youtube_url?: string
  youtube_video_id?: string
  thumbnail_url: string
  youtube_embed_url: string
  target_audience: string
  display_order: number
  duration_seconds: number
  status: "DRAFT" | "PUBLISHED"
  view_count: number
  created_at: string
}

type Category = {
  id: number
  name: string
  description: string
  tutorial_count: number
}

const EMPTY_FORM = {
  title: "",
  description: "",
  category: "",
  video_source: "YOUTUBE" as "UPLOAD" | "YOUTUBE",
  youtube_url: "",
  target_audience: "school_admin",
  display_order: "0",
  duration_seconds: "0",
  status: "DRAFT" as "DRAFT" | "PUBLISHED",
}

export default function TutorialManagementPage() {
  const [tutorials, setTutorials] = useState<Tutorial[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [tutorialDialog, setTutorialDialog] = useState(false)
  const [categoryDialog, setCategoryDialog] = useState(false)
  const [preview, setPreview] = useState<Tutorial | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [categoryForm, setCategoryForm] = useState({ id: 0, name: "", description: "" })

  async function load() {
    setLoading(true)
    setError("")
    try {
      const [tutorialResponse, categoryResponse] = await Promise.all([
        learningAPI.managementTutorials({ page_size: 100 }),
        learningAPI.categories(),
      ])
      setTutorials(tutorialResponse.data.results || tutorialResponse.data || [])
      setCategories(categoryResponse.data.results || categoryResponse.data || [])
    } catch (loadError) {
      setError(getErrorMessage(loadError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return tutorials
      .filter((tutorial) => {
        const matchesSearch =
          !query ||
          tutorial.title.toLowerCase().includes(query) ||
          tutorial.description.toLowerCase().includes(query) ||
          tutorial.category_name.toLowerCase().includes(query)
        const matchesStatus = statusFilter === "all" || tutorial.status === statusFilter
        const matchesCategory =
          categoryFilter === "all" || String(tutorial.category) === categoryFilter
        return matchesSearch && matchesStatus && matchesCategory
      })
      .sort((a, b) => a.display_order - b.display_order)
  }, [tutorials, search, statusFilter, categoryFilter])

  function openCreate() {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setVideoFile(null)
    setThumbnailFile(null)
    setUploadProgress(0)
    setTutorialDialog(true)
  }

  function openEdit(tutorial: Tutorial) {
    setEditingId(tutorial.id)
    setForm({
      title: tutorial.title,
      description: tutorial.description,
      category: String(tutorial.category),
      video_source: tutorial.video_source,
      youtube_url: tutorial.youtube_url || "",
      target_audience: tutorial.target_audience,
      display_order: String(tutorial.display_order),
      duration_seconds: String(tutorial.duration_seconds || 0),
      status: tutorial.status,
    })
    setVideoFile(null)
    setThumbnailFile(null)
    setUploadProgress(0)
    setTutorialDialog(true)
  }

  async function saveTutorial(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError("")
    setMessage("")
    try {
      const data = new FormData()
      data.append("title", form.title)
      data.append("description", form.description)
      data.append("category", form.category)
      data.append("video_source", form.video_source)
      data.append("target_audience", form.target_audience)
      data.append("display_order", form.display_order)
      data.append("duration_seconds", form.duration_seconds)
      data.append("status", form.status)
      if (form.video_source === "YOUTUBE") data.append("youtube_url", form.youtube_url)
      if (videoFile) data.append("video_file", videoFile)
      if (thumbnailFile) data.append("thumbnail", thumbnailFile)
      const progress = (event: any) => {
        if (event.total) setUploadProgress(Math.round((event.loaded * 100) / event.total))
      }
      if (editingId) {
        await learningAPI.updateTutorial(editingId, data, progress)
      } else {
        await learningAPI.createTutorial(data, progress)
      }
      setTutorialDialog(false)
      setMessage(editingId ? "Tutorial updated." : "Tutorial added.")
      await load()
    } catch (saveError) {
      setError(getErrorMessage(saveError))
    } finally {
      setBusy(false)
    }
  }

  async function togglePublished(tutorial: Tutorial) {
    setBusy(true)
    setError("")
    try {
      if (tutorial.status === "PUBLISHED") {
        await learningAPI.unpublishTutorial(tutorial.id)
      } else {
        await learningAPI.publishTutorial(tutorial.id)
      }
      await load()
    } catch (toggleError) {
      setError(getErrorMessage(toggleError))
    } finally {
      setBusy(false)
    }
  }

  async function deleteTutorial(tutorial: Tutorial) {
    if (!window.confirm(`Delete "${tutorial.title}"? This cannot be undone.`)) return
    setBusy(true)
    setError("")
    try {
      await learningAPI.deleteTutorial(tutorial.id)
      await load()
    } catch (deleteError) {
      setError(getErrorMessage(deleteError))
    } finally {
      setBusy(false)
    }
  }

  async function moveTutorial(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= filtered.length) return
    const next = [...filtered]
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item)
    const orders = next.map((tutorial, order) => ({
      id: tutorial.id,
      display_order: order,
    }))
    setBusy(true)
    try {
      await learningAPI.reorderTutorials(orders)
      await load()
    } catch (reorderError) {
      setError(getErrorMessage(reorderError))
    } finally {
      setBusy(false)
    }
  }

  function openCategory(category?: Category) {
    setCategoryForm({
      id: category?.id || 0,
      name: category?.name || "",
      description: category?.description || "",
    })
    setCategoryDialog(true)
  }

  async function saveCategory(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError("")
    try {
      if (categoryForm.id) {
        await learningAPI.updateCategory(categoryForm.id, {
          name: categoryForm.name,
          description: categoryForm.description,
        })
      } else {
        await learningAPI.createCategory({
          name: categoryForm.name,
          description: categoryForm.description,
        })
      }
      setCategoryDialog(false)
      await load()
    } catch (categoryError) {
      setError(getErrorMessage(categoryError))
    } finally {
      setBusy(false)
    }
  }

  async function deleteCategory(category: Category) {
    if (!window.confirm(`Delete category "${category.name}"?`)) return
    setBusy(true)
    setError("")
    try {
      await learningAPI.deleteCategory(category.id)
      await load()
    } catch (categoryError) {
      setError(getErrorMessage(categoryError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-[#9b2030]">Learning Centre</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Tutorial Management</h1>
          <p className="mt-2 text-sm text-slate-600">
            Publish one central video library for every school administrator.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => openCategory()}>
            <FolderPlus className="mr-2 h-4 w-4" />Manage Categories
          </Button>
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" />Add Tutorial
          </Button>
        </div>
      </div>

      {(error || message) && (
        <div className={`rounded-lg p-3 text-sm ${error ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
          {error || message}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardContent className="pt-6"><p className="text-sm text-slate-500">Tutorials</p><p className="text-3xl font-bold">{tutorials.length}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-slate-500">Published</p><p className="text-3xl font-bold">{tutorials.filter((item) => item.status === "PUBLISHED").length}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-slate-500">Total views</p><p className="text-3xl font-bold">{tutorials.reduce((sum, item) => sum + item.view_count, 0)}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Categories</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {categories.map((category) => (
            <div key={category.id} className="flex items-start justify-between rounded-lg border p-3">
              <div>
                <p className="font-semibold">{category.name}</p>
                <p className="text-xs text-slate-500">{category.tutorial_count} tutorials</p>
              </div>
              <div className="flex">
                <Button variant="ghost" size="icon" aria-label={`Edit ${category.name}`} onClick={() => openCategory(category)}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" aria-label={`Delete ${category.name}`} onClick={() => deleteCategory(category)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            </div>
          ))}
          {!categories.length && <p className="text-sm text-slate-500">No categories yet.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="space-y-4">
          <CardTitle>All tutorials</CardTitle>
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tutorials..." />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-44"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent><SelectItem value="all">All statuses</SelectItem><SelectItem value="PUBLISHED">Published</SelectItem><SelectItem value="DRAFT">Draft</SelectItem></SelectContent>
            </Select>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-full md:w-56"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent><SelectItem value="all">All categories</SelectItem>{categories.map((category) => <SelectItem key={category.id} value={String(category.id)}>{category.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading && <p className="text-sm text-slate-500">Loading tutorials...</p>}
          {!loading && !filtered.length && <p className="text-sm text-slate-500">No tutorials match these filters.</p>}
          {filtered.map((tutorial, index) => (
            <div key={tutorial.id} className="flex flex-col gap-4 rounded-xl border p-4 md:flex-row md:items-center">
              <div className="h-24 w-full overflow-hidden rounded-lg bg-slate-100 md:w-40">
                {tutorial.thumbnail_url ? (
                  <img src={resolveImageUrl(tutorial.thumbnail_url)} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center"><Film className="h-8 w-8 text-slate-400" /></div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-slate-900">{tutorial.title}</h3>
                  <Badge variant={tutorial.status === "PUBLISHED" ? "default" : "secondary"}>{tutorial.status}</Badge>
                  {tutorial.video_source === "YOUTUBE" && <Badge variant="outline"><Youtube className="mr-1 h-3 w-3" />YouTube</Badge>}
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-slate-600">{tutorial.description}</p>
                <p className="mt-2 text-xs text-slate-500">{tutorial.category_name} · {tutorial.view_count} views · Order {tutorial.display_order}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setPreview(tutorial)}><Eye className="mr-1 h-4 w-4" />Preview</Button>
                <Button variant="outline" size="sm" onClick={() => openEdit(tutorial)}><Pencil className="mr-1 h-4 w-4" />Edit</Button>
                <Button variant="outline" size="sm" disabled={busy} onClick={() => togglePublished(tutorial)}>{tutorial.status === "PUBLISHED" ? "Unpublish" : "Publish"}</Button>
                <Button variant="ghost" size="icon" aria-label={`Delete ${tutorial.title}`} onClick={() => deleteTutorial(tutorial)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                <Button variant="ghost" size="sm" disabled={index === 0 || busy} onClick={() => moveTutorial(index, -1)}>↑</Button>
                <Button variant="ghost" size="sm" disabled={index === filtered.length - 1 || busy} onClick={() => moveTutorial(index, 1)}>↓</Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog open={tutorialDialog} onOpenChange={setTutorialDialog}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle>{editingId ? "Edit tutorial" : "Add tutorial"}</DialogTitle><DialogDescription>Uploaded videos use Alara media storage. YouTube links are embedded without downloading the video.</DialogDescription></DialogHeader>
          <form onSubmit={saveTutorial} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2"><Label>Title</Label><Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required /></div>
              <div className="space-y-2 md:col-span-2"><Label>Description</Label><Textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} rows={4} required /></div>
              <div className="space-y-2"><Label>Category</Label><Select value={form.category} onValueChange={(value) => setForm({ ...form, category: value })}><SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger><SelectContent>{categories.map((category) => <SelectItem key={category.id} value={String(category.id)}>{category.name}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-2"><Label>Target audience</Label><Select value={form.target_audience} onValueChange={(value) => setForm({ ...form, target_audience: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="school_admin">School Admin</SelectItem><SelectItem value="teachers">Teachers</SelectItem><SelectItem value="parents">Parents</SelectItem><SelectItem value="students">Students</SelectItem><SelectItem value="all">All</SelectItem></SelectContent></Select></div>
              <div className="space-y-2"><Label>Video source</Label><Select value={form.video_source} onValueChange={(value: "UPLOAD" | "YOUTUBE") => setForm({ ...form, video_source: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="YOUTUBE">YouTube URL</SelectItem><SelectItem value="UPLOAD">Upload video</SelectItem></SelectContent></Select></div>
              <div className="space-y-2"><Label>Status</Label><Select value={form.status} onValueChange={(value: "DRAFT" | "PUBLISHED") => setForm({ ...form, status: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="DRAFT">Draft</SelectItem><SelectItem value="PUBLISHED">Published</SelectItem></SelectContent></Select></div>
              {form.video_source === "YOUTUBE" ? (
                <div className="space-y-2 md:col-span-2"><Label>YouTube URL</Label><Input value={form.youtube_url} onChange={(event) => setForm({ ...form, youtube_url: event.target.value })} placeholder="https://youtube.com/watch?v=..." required /></div>
              ) : (
                <div className="space-y-2 md:col-span-2"><Label>Video file (MP4, WebM, MOV, AVI)</Label><Input type="file" accept="video/mp4,video/webm,video/quicktime,video/x-msvideo" onChange={(event) => setVideoFile(event.target.files?.[0] || null)} required={!editingId} /></div>
              )}
              <div className="space-y-2"><Label>Thumbnail (optional)</Label><Input type="file" accept="image/*" onChange={(event) => setThumbnailFile(event.target.files?.[0] || null)} /></div>
              <div className="space-y-2"><Label>Display order</Label><Input type="number" min="0" value={form.display_order} onChange={(event) => setForm({ ...form, display_order: event.target.value })} /></div>
              <div className="space-y-2"><Label>Duration (seconds)</Label><Input type="number" min="0" value={form.duration_seconds} onChange={(event) => setForm({ ...form, duration_seconds: event.target.value })} /></div>
            </div>
            {busy && uploadProgress > 0 && <p className="text-sm text-slate-600">Upload progress: {uploadProgress}%</p>}
            <DialogFooter><Button type="button" variant="outline" onClick={() => setTutorialDialog(false)}>Cancel</Button><Button type="submit" disabled={busy || !form.category}>{busy ? "Saving..." : editingId ? "Save changes" : "Add tutorial"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={categoryDialog} onOpenChange={setCategoryDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>{categoryForm.id ? "Edit category" : "Add category"}</DialogTitle></DialogHeader>
          <form onSubmit={saveCategory} className="space-y-4">
            <div className="space-y-2"><Label>Name</Label><Input value={categoryForm.name} onChange={(event) => setCategoryForm({ ...categoryForm, name: event.target.value })} required /></div>
            <div className="space-y-2"><Label>Description</Label><Textarea value={categoryForm.description} onChange={(event) => setCategoryForm({ ...categoryForm, description: event.target.value })} rows={3} /></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setCategoryDialog(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save category"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={preview !== null} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader><DialogTitle>{preview?.title}</DialogTitle><DialogDescription>{preview?.description}</DialogDescription></DialogHeader>
          {preview?.video_source === "YOUTUBE" ? (
            <iframe className="aspect-video w-full rounded-lg" src={preview.youtube_embed_url} title={preview.title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
          ) : preview?.video_url ? (
            <video className="aspect-video w-full rounded-lg bg-black" src={resolveImageUrl(preview.video_url)} controls />
          ) : <p className="text-sm text-slate-500">Video unavailable.</p>}
        </DialogContent>
      </Dialog>
    </div>
  )
}

