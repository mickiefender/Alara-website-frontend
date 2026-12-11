"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { academicsAPI, authAPI } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { ChevronLeft, ChevronRight, Trash2, Edit2, Search, X } from "lucide-react"
import { TableLoadingState } from "@/components/page-loading-state"
import { Suspense } from "react"

interface Subject {
  id: number
  name: string
  code: string
  description?: string
  school?: number
}

function generateSubjectCode(name: string, sequence: number) {
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase())
    .join("") || "SUB"

  return `${initials}${String(sequence).padStart(3, "0")}`
}

function SubjectsPageContent() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [subjectCount, setSubjectCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [isOpen, setIsOpen] = useState(false)
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null)
  const [formData, setFormData] = useState({ name: "", code: "", description: "", credit_hours: "3" })
  const [schoolId, setSchoolId] = useState<number | null>(null)

  const itemsPerPage = 10

  const fetchUserAndSubjects = async () => {
    try {
      setLoading(true)
      setError(null)
      
      // Get authenticated user's school
      const userRes = await authAPI.me()
      console.log("[v0] User data:", userRes.data)
      
      if (!userRes.data.school) {
        setError("Your account is not associated with a school. Contact your administrator.")
        setLoading(false)
        return
      }
      
      setSchoolId(userRes.data.school)
      console.log("[v0] School ID set to:", userRes.data.school)
      
      // Fetch subjects
      const response = await academicsAPI.subjects()
      const subjectList = Array.isArray(response.data) ? response.data : response.data.results || []
      setSubjects(subjectList)
      setSubjectCount(Array.isArray(response.data) ? subjectList.length : response.data.count ?? subjectList.length)
      setError(null)
    } catch (err: any) {
      console.log("[v0] Error loading user/subjects:", err?.response?.data || err?.message)
      setError("Failed to load subjects. Please ensure you are logged in as a school admin.")
    } finally {
      setLoading(false)
    }
  }

  const fetchSubjects = async () => {
    try {
      setLoading(true)
      setError(null)
      
      // Fetch subjects
      const response = await academicsAPI.subjects()
      const subjectList = Array.isArray(response.data) ? response.data : response.data.results || []
      setSubjects(subjectList)
      setSubjectCount(Array.isArray(response.data) ? subjectList.length : response.data.count ?? subjectList.length)
      setError(null)
    } catch (err: any) {
      console.log("[v0] Error loading subjects:", err?.response?.data || err?.message)
      setError("Failed to load subjects. Please ensure you are logged in as a school admin.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUserAndSubjects()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (!formData.name) {
        setError("Subject name is required")
        return
      }
      
      if (!schoolId) {
        setError("School ID not loaded. Please refresh the page.")
        return
      }

      const code = editingSubject ? formData.code : generateSubjectCode(formData.name, subjectCount + 1)
      const data = {
        name: formData.name,
        code,
        description: formData.description,
        credit_hours: parseInt(formData.credit_hours, 10),
      }

      console.log("[v0] Submitting subject data:", data)

      if (editingSubject) {
        await academicsAPI.updateSubject(editingSubject.id, data)
      } else {
        await academicsAPI.createSubject({ ...data, school: schoolId })
      }
      setIsOpen(false)
      setEditingSubject(null)
      setFormData({ name: "", code: "", description: "", credit_hours: "3" })
      setError(null)
      fetchUserAndSubjects()
    } catch (err: any) {
      console.log("[v0] Error details:", err?.response?.data)
      setError(err?.response?.data?.detail || JSON.stringify(err?.response?.data) || "Failed to save subject")
    }
  }

  const handleEdit = (subject: Subject) => {
    setEditingSubject(subject)
    setFormData({ 
      name: subject.name, 
      code: subject.code || "",
      description: subject.description || "",
      credit_hours: "3"
    })
    setIsOpen(true)
  }

  const handleDelete = async (id: number) => {
    if (confirm("Are you sure?")) {
      try {
        await academicsAPI.deleteSubject(id)
        fetchUserAndSubjects()
      } catch (err) {
        setError("Failed to delete subject")
      }
    }
  }

  const filteredSubjects = subjects.filter(
    (s) =>
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.code.toLowerCase().includes(searchTerm.toLowerCase()),
  )

  const totalPages = Math.ceil(filteredSubjects.length / itemsPerPage)
  const paginatedSubjects = filteredSubjects.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-black">Subject List</h1>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button className="bg-red-600 text-white hover:bg-red-700">+ Add Subject</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingSubject ? "Edit Subject" : "Add New Subject"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label>Subject Name</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  autoComplete="name"
                />
              </div>
              <div>
                <Label>Description</Label>
                <Input
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  autoComplete="off"
                />
              </div>
              {editingSubject ? (
                <div>
                  <Label>Subject Code</Label>
                  <Input
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    placeholder="e.g. MATH101"
                    required
                    autoComplete="off"
                  />
                </div>
              ) : (
                <div>
                  <Label>Subject Code</Label>
                  <Input value={generateSubjectCode(formData.name, subjectCount + 1)} readOnly />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Generated from the subject initials and next sequence number.
                  </p>
                </div>
              )}
              <div>
                <Label>Credit Hours</Label>
                <Input
                  type="number"
                  value={formData.credit_hours}
                  onChange={(e) => setFormData({ ...formData, credit_hours: e.target.value })}
                  min="1"
                  max="10"
                  autoComplete="off"
                />
              </div>
              <Button type="submit" className="w-full bg-red-600 text-white hover:bg-red-700">
                {editingSubject ? "Update" : "Create"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search subjects"
            placeholder="Search subjects by name or code"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value)
              setCurrentPage(1)
            }}
            className="h-10 rounded-xl border-border bg-background pl-10 pr-10 shadow-sm transition-shadow placeholder:text-muted-foreground/70 focus-visible:shadow-md focus-visible:ring-primary/30"
            autoComplete="off"
          />
          {searchTerm && (
            <button
              type="button"
              aria-label="Clear subject search"
              onClick={() => {
                setSearchTerm("")
                setCurrentPage(1)
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {filteredSubjects.length} {filteredSubjects.length === 1 ? "subject" : "subjects"}
        </p>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase">Subject Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase">Subject Code</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase">Description</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableLoadingState colSpan={4} message="Loading subjects..." />
            ) : paginatedSubjects.map((subject) => (
              <tr key={subject.id} className="border-b hover:bg-gray-50">
                <td className="px-6 py-3 font-medium">{subject.name}</td>
                <td className="px-6 py-3">#{subject.code}</td>
                <td className="px-6 py-3">{subject.description || "N/A"}</td>
                <td className="px-6 py-3 flex gap-2">
                  <button onClick={() => handleEdit(subject)} className="text-blue-600">
                    <Edit2 size={18} />
                  </button>
                  <button onClick={() => handleDelete(subject.id)} className="text-red-600">
                    <Trash2 size={18} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex justify-between items-center">
        <span className="text-sm text-gray-600">{itemsPerPage} / page</span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
          >
            <ChevronLeft size={18} />
          </Button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
            <Button
              key={page}
              variant={currentPage === page ? "default" : "outline"}
              size="sm"
              onClick={() => setCurrentPage(page)}
              className={currentPage === page ? "bg-secondary" : ""}
            >
              {page}
            </Button>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
          >
            <ChevronRight size={18} />
          </Button>
        </div>
      </div>
    </div>
  )
}

export default function SubjectsPage() {
  return (
    <Suspense fallback={<div className="text-center py-8">Loading...</div>}>
      <SubjectsPageContent />
    </Suspense>
  )
}
