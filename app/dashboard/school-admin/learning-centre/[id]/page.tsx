"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { ChevronLeft, Clock, Eye, Play } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ProtectedRoute } from "@/lib/protected-route"
import { getErrorMessage, learningAPI, resolveImageUrl } from "@/lib/api"

type Tutorial = {
  id: number
  title: string
  description: string
  category: number
  category_name: string
  video_source: "UPLOAD" | "YOUTUBE"
  video_url: string
  youtube_embed_url: string
  thumbnail_url: string
  duration_seconds: number
  view_count: number
  progress_seconds: number
  completed: boolean
  created_at: string
}

function formatDuration(seconds: number) {
  if (!seconds) return "Duration unavailable"
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60
  return `${minutes}:${String(remainder).padStart(2, "0")}`
}

function TutorialViewer() {
  const params = useParams<{ id: string }>()
  const tutorialId = Number(params.id)
  const [tutorial, setTutorial] = useState<Tutorial | null>(null)
  const [related, setRelated] = useState<Tutorial[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [playbackError, setPlaybackError] = useState("")
  const videoRef = useRef<HTMLVideoElement>(null)
  const lastSavedRef = useRef(0)
  const viewRecordedRef = useRef(false)

  useEffect(() => {
    if (!tutorialId) return
    setLoading(true)
    learningAPI.publishedTutorial(tutorialId)
      .then(async (response) => {
        const item = response.data as Tutorial
        setTutorial(item)
        if (!viewRecordedRef.current) {
          viewRecordedRef.current = true
          await learningAPI.recordView(item.id)
        }
        const relatedResponse = await learningAPI.publishedTutorials({
          category: item.category,
          page_size: 6,
        })
        const rows = (relatedResponse.data.results || relatedResponse.data || []) as Tutorial[]
        setRelated(rows.filter((row) => row.id !== item.id))
      })
      .catch((loadError) => setError(getErrorMessage(loadError)))
      .finally(() => setLoading(false))
  }, [tutorialId])

  async function saveProgress(seconds: number, completed = false) {
    if (!tutorial) return
    try {
      await learningAPI.saveProgress(tutorial.id, Math.floor(seconds), completed)
    } catch (progressError) {
      setError(getErrorMessage(progressError))
    }
  }

  function handleTimeUpdate() {
    const video = videoRef.current
    if (!video) return
    const now = Date.now()
    if (now - lastSavedRef.current >= 5000) {
      lastSavedRef.current = now
      void saveProgress(video.currentTime)
    }
  }

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading tutorial...</div>
  if (!tutorial) return <div className="p-8"><p className="text-red-700">{error || "Tutorial unavailable."}</p><Button asChild variant="outline"><Link href="/dashboard/school-admin/learning-centre">Back to Tutorial Centre</Link></Button></div>

  const youtubeStart = tutorial.progress_seconds > 0 ? `&start=${Math.floor(tutorial.progress_seconds)}` : ""
  const youtubeUrl = tutorial.youtube_embed_url
    ? `${tutorial.youtube_embed_url}?rel=0${youtubeStart}`
    : ""

  return (
    <div className="min-h-full bg-slate-50 px-4 py-6 md:px-8">
      <div className="mx-auto max-w-6xl">
        <Link href="/dashboard/school-admin/learning-centre" className="inline-flex items-center text-sm font-medium text-[#9b2030]">
          <ChevronLeft className="mr-1 h-4 w-4" />Back to Tutorial Centre
        </Link>
        {error && <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <main>
            <div className="overflow-hidden rounded-2xl bg-black shadow-xl">
              {tutorial.video_source === "YOUTUBE" ? (
                <iframe
                  className="aspect-video w-full"
                  src={youtubeUrl}
                  title={tutorial.title}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <video
                  ref={videoRef}
                  className="aspect-video w-full"
                  src={resolveImageUrl(tutorial.video_url)}
                  controls
                  onLoadedMetadata={() => {
                    if (videoRef.current && tutorial.progress_seconds > 0) {
                      videoRef.current.currentTime = tutorial.progress_seconds
                    }
                  }}
                  onTimeUpdate={handleTimeUpdate}
                  onEnded={() => {
                    if (videoRef.current) void saveProgress(videoRef.current.currentTime, true)
                  }}
                  onError={() => setPlaybackError("This video could not be played. Please try again later.")}
                />
              )}
            </div>
            {playbackError && <div className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{playbackError}</div>}
            <div className="mt-6">
              <Badge>{tutorial.category_name}</Badge>
              <h1 className="mt-3 text-3xl font-bold text-slate-900">{tutorial.title}</h1>
              <div className="mt-3 flex gap-5 text-sm text-slate-500">
                <span className="flex items-center gap-1"><Clock className="h-4 w-4" />{formatDuration(tutorial.duration_seconds)}</span>
                <span className="flex items-center gap-1"><Eye className="h-4 w-4" />{tutorial.view_count} views</span>
              </div>
              <p className="mt-5 whitespace-pre-wrap text-slate-700">{tutorial.description}</p>
            </div>
          </main>

          <aside>
            <h2 className="text-lg font-semibold text-slate-900">Related tutorials</h2>
            <div className="mt-4 space-y-4">
              {related.map((item) => (
                <Link key={item.id} href={`/dashboard/school-admin/learning-centre/${item.id}`} className="flex gap-3 rounded-xl border bg-white p-3 hover:border-[#9b2030]">
                  <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    {item.thumbnail_url ? (
                      <img src={resolveImageUrl(item.thumbnail_url)} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center"><Play className="h-5 w-5 text-slate-400" /></div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-sm font-semibold text-slate-900">{item.title}</p>
                    <p className="mt-1 text-xs text-slate-500">{formatDuration(item.duration_seconds)}</p>
                  </div>
                </Link>
              ))}
              {!related.length && <p className="text-sm text-slate-500">No related tutorials yet.</p>}
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}

export default function TutorialViewerPage() {
  return (
    <ProtectedRoute allowedRoles={["school_admin"]}>
      <TutorialViewer />
    </ProtectedRoute>
  )
}

