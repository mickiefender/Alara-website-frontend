"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { BookOpen, Clock, Eye, Play, Search } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ProtectedRoute } from "@/lib/protected-route"
import { getErrorMessage, learningAPI, resolveImageUrl } from "@/lib/api"

type Tutorial = {
  id: number
  title: string
  description: string
  category: number
  category_name: string
  video_source: "UPLOAD" | "YOUTUBE"
  thumbnail_url: string
  duration_seconds: number
  view_count: number
  created_at: string
}

function formatDuration(seconds: number) {
  if (!seconds) return "Duration unavailable"
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60
  return `${minutes}:${String(remainder).padStart(2, "0")}`
}

function TutorialCard({ tutorial }: { tutorial: Tutorial }) {
  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
      <div className="relative aspect-video overflow-hidden bg-slate-100">
        {tutorial.thumbnail_url ? (
          <img src={resolveImageUrl(tutorial.thumbnail_url)} alt="" className="h-full w-full object-cover transition group-hover:scale-105" />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-[#7b1721] to-[#cc4a57]">
            <Play className="h-12 w-12 text-white/80" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
        <Badge className="absolute left-3 top-3 bg-white/95 text-slate-900">{tutorial.category_name}</Badge>
      </div>
      <div className="p-5">
        <h3 className="line-clamp-2 text-lg font-semibold text-slate-900">{tutorial.title}</h3>
        <p className="mt-2 line-clamp-2 text-sm text-slate-600">{tutorial.description}</p>
        <div className="mt-4 flex items-center gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{formatDuration(tutorial.duration_seconds)}</span>
          <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5" />{tutorial.view_count} views</span>
        </div>
        <Button asChild className="mt-5 w-full">
          <Link href={`/dashboard/school-admin/learning-centre/${tutorial.id}`}>
            <Play className="mr-2 h-4 w-4" />Watch Tutorial
          </Link>
        </Button>
      </div>
    </article>
  )
}

function LearningCentreContent() {
  const [tutorials, setTutorials] = useState<Tutorial[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("all")

  useEffect(() => {
    learningAPI.publishedTutorials({ page_size: 100, ordering: "display_order" })
      .then((response) => setTutorials(response.data.results || response.data || []))
      .catch((loadError) => setError(getErrorMessage(loadError)))
      .finally(() => setLoading(false))
  }, [])

  const categories = useMemo(() => {
    const map = new Map<number, string>()
    tutorials.forEach((tutorial) => map.set(tutorial.category, tutorial.category_name))
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }))
  }, [tutorials])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return tutorials.filter((tutorial) => {
      const matchesCategory = category === "all" || String(tutorial.category) === category
      const matchesSearch =
        !query ||
        tutorial.title.toLowerCase().includes(query) ||
        tutorial.description.toLowerCase().includes(query) ||
        tutorial.category_name.toLowerCase().includes(query)
      return matchesCategory && matchesSearch
    })
  }, [tutorials, search, category])

  const recentlyAdded = useMemo(
    () => [...filtered].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 4),
    [filtered],
  )
  const popular = useMemo(
    () => [...filtered].sort((a, b) => b.view_count - a.view_count).slice(0, 4),
    [filtered],
  )

  return (
    <div className="min-h-full bg-slate-50">
      <section className="bg-gradient-to-br from-[#7b1721] via-[#9b2030] to-[#cf5964] px-4 py-12 text-white md:px-8 md:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="text-sm font-semibold uppercase tracking-widest text-white/75">
            Alara Tutorial Centre
          </div>
          <h1 className="mt-4 max-w-3xl text-3xl font-bold md:text-5xl">Welcome to Alara Tutorial Centre</h1>
          <p className="mt-4 max-w-2xl text-base text-white/85 md:text-lg">
            Learn how to get the most out of Alara with step-by-step video tutorials.
          </p>
          <div className="relative mt-8 max-w-2xl">
            <Search className="absolute left-4 top-3.5 h-5 w-5 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search tutorials..."
              className="h-12 border-0 bg-white pl-12 text-slate-900 shadow-xl"
            />
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 md:px-8">
        {error && <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>}
        <nav aria-label="Tutorial categories" className="flex gap-2 overflow-x-auto pb-2">
          <Button variant={category === "all" ? "default" : "outline"} onClick={() => setCategory("all")}>All tutorials</Button>
          {categories.map((item) => (
            <Button key={item.id} variant={category === String(item.id) ? "default" : "outline"} onClick={() => setCategory(String(item.id))}>
              {item.name}
            </Button>
          ))}
        </nav>

        {loading && <p className="text-sm text-slate-500">Loading learning resources...</p>}
        {!loading && !tutorials.length && (
          <div className="rounded-2xl border border-dashed p-12 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
            <h2 className="mt-4 text-lg font-semibold">No tutorials have been published yet</h2>
            <p className="mt-2 text-sm text-slate-500">New tutorials from the Alara team will appear here.</p>
          </div>
        )}

        {!loading && tutorials.length > 0 && (
          <>
            <section>
              <div className="mb-5 flex items-end justify-between">
                <div><p className="text-sm font-semibold text-[#9b2030]">Start here</p><h2 className="text-2xl font-bold text-slate-900">Recently Added</h2></div>
              </div>
              {recentlyAdded.length ? (
                <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">{recentlyAdded.map((tutorial) => <TutorialCard key={tutorial.id} tutorial={tutorial} />)}</div>
              ) : <p className="text-sm text-slate-500">No tutorials match your search.</p>}
            </section>

            <section>
              <div className="mb-5"><p className="text-sm font-semibold text-[#9b2030]">Most watched</p><h2 className="text-2xl font-bold text-slate-900">Popular Tutorials</h2></div>
              {popular.length ? (
                <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">{popular.map((tutorial) => <TutorialCard key={tutorial.id} tutorial={tutorial} />)}</div>
              ) : <p className="text-sm text-slate-500">No popular tutorials match your search.</p>}
            </section>

            <section>
              <h2 className="mb-5 text-2xl font-bold text-slate-900">All Tutorials</h2>
              <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{filtered.map((tutorial) => <TutorialCard key={tutorial.id} tutorial={tutorial} />)}</div>
              {!filtered.length && <p className="text-sm text-slate-500">No tutorials match your search.</p>}
            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default function LearningCentrePage() {
  return (
    <ProtectedRoute allowedRoles={["school_admin"]}>
      <LearningCentreContent />
    </ProtectedRoute>
  )
}

