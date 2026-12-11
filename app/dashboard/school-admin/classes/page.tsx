"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { academicsAPI, apiClient, authAPI } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { ChevronLeft, ChevronRight, Trash2, Edit2, Search, Plus, Users, BookOpen, Users2, UserCheck, School, X } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Suspense } from "react"
import { ClassSubjectsManagement } from "@/components/class-subjects-management"
import { EnrollStudentsInClass } from "@/components/enroll-students-in-class"
import { AssignTeachersToClass } from "@/components/assign-teachers-to-class"
import { AssignSubjectTeachers } from "@/components/assign-subject-teachers"
import { ProfileAvatar } from "@/components/profile-avatar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface Class {
  id: number
  name: string
  code: string
  level?: number
  capacity?: number
  is_active?: boolean
  form_tutor?: {
    id: number
    name: string
    email: string
    phone: string
    gender: string
    profile_picture?: string | null
  }
  teachers?: Array<{
    id: number
    name: string
    email: string
    phone: string
    gender: string
    is_form_tutor: boolean
    profile_picture?: string | null
  }>
}

interface Level {
  id: number
  name: string
}

function ClassesPageContent() {
  const [classes, setClasses] = useState<Class[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [isOpen, setIsOpen] = useState(false)
  const [editingClass, setEditingClass] = useState<Class | null>(null)
  const [formData, setFormData] = useState({ name: "", code: "", level: "", capacity: "" })
  const [schoolId, setSchoolId] = useState<number | null>(null)
  const [levels, setLevels] = useState<Level[]>([])
  const [selectedClassName, setSelectedClassName] = useState<string>("")
  const [sheetOpen, setSheetOpen] = useState(false)
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null) // Declare setSelectedClassId

  const itemsPerPage = 10

  const generateClassCode = (name: string) => {
    return name
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase())
      .join("")
      .substring(0, 4)
      .padEnd(4, "0")
  }

  const fetchUserAndClasses = async () => {
    try {
      setLoading(true)
      setError(null)
      
      // Use authAPI.me() to get current user
      const userRes = await authAPI.me()
      console.log(" User data from authAPI.me():", userRes.data)
      
      if (!userRes.data.school) {
        console.log(" WARNING: User has no school assigned")
        setError("Your account is not associated with a school. Contact your administrator.")
        setLoading(false)
        return
      }
      
      setSchoolId(userRes.data.school)
      console.log(" School ID set to:", userRes.data.school)
      
      // Fetch classes
      const classesResponse = await academicsAPI.classes()
      console.log("Classes response:", classesResponse.data)
      setClasses(classesResponse.data.results || classesResponse.data || [])
      
      // Fetch levels - try with error handling
      try {
        const levelsResponse = await academicsAPI.levels()
        console.log(" Levels response:", levelsResponse.data)
        setLevels(levelsResponse.data.results || levelsResponse.data || [])
      } catch (levelsErr) {
        console.log(" Could not fetch levels, continuing without them:", levelsErr)
        setLevels([])
      }
      
      setError(null)
    } catch (err: any) {
      console.log(" Full error object:", err)
      console.log(" Error status:", err?.response?.status)
      console.log(" Error data:", err?.response?.data)
      console.log(" Error message:", err?.message)
      
      if (err?.response?.status === 401) {
        setError("You are not authenticated. Please log in again.")
      } else if (err?.response?.status === 403) {
        setError("You do not have permission to access this page. Only school admins can view classes.")
      } else {
        setError(`Failed to load school information. Error: ${err?.message}`)
      }
    } finally {
      setLoading(false)
    }
  }

  const fetchClasses = async () => {
    try {
      const response = await academicsAPI.classes()
      setClasses(response.data.results || response.data || [])
    } catch (err) {
      console.log("[v0] Error fetching classes:", err)
      setError("Failed to load classes")
    }
  }

  useEffect(() => {
    fetchUserAndClasses()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (!formData.name || !formData.capacity) {
        setError("Name and capacity are required")
        return
      }

      if (!schoolId) {
        setError("School ID not loaded. Please refresh the page.")
        return
      }

      const submitData: any = {
        name: formData.name,
        capacity: parseInt(formData.capacity, 10),
        school: schoolId,
      }

      // Only include level if provided - it's now optional
      if (formData.level) {
        submitData.level = parseInt(formData.level, 10)
      } else {
        submitData.level = null
      }

      console.log("[v0] Submitting class data:", submitData)

      if (editingClass) {
        await academicsAPI.updateClass(editingClass.id, submitData)
      } else {
        await academicsAPI.createClass(submitData)
      }
      setIsOpen(false)
      setEditingClass(null)
      setFormData({ name: "", code: "", level: "", capacity: "" })
      setError(null)
      fetchUserAndClasses()
    } catch (err: any) {
      console.log("[v0] Error details:", err?.response?.data)
      setError(err?.response?.data?.detail || JSON.stringify(err?.response?.data) || "Failed to save class")
    }
  }

  const handleEdit = (cls: Class) => {
    setEditingClass(cls)
    setFormData({
      name: cls.name,
      code: cls.code,
      level: cls.level?.toString() || "",
      capacity: cls.capacity?.toString() || "",
    })
    setIsOpen(true)
  }

  const handleDelete = async (id: number) => {
    if (confirm("Are you sure?")) {
      try {
        await academicsAPI.deleteClass(id)
        fetchUserAndClasses()
      } catch (err) {
        setError("Failed to delete class")
      }
    }
  }

  const filteredClasses = classes.filter(
    (c) =>
      (c.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.code || "").toLowerCase().includes(searchTerm.toLowerCase()))
      

  const totalPages = Math.ceil(filteredClasses.length / itemsPerPage)
  const paginatedClasses = filteredClasses.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)

  // Inline full-page manage view — keeps the sidebar & top bar visible
  if (selectedClassId) {
    return (
      <ManageClassView
        classId={selectedClassId}
        className={selectedClassName}
        onBack={() => setSelectedClassId(null)}
      />
    )
  }

  return (
    <div className="space-y-6 rounded-2xl bg-muted/30 p-4 pb-8 md:p-6">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Classes</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage classes, enrollments, and teaching assignments.</p>
        </div>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2 bg-primary text-primary-foreground hover:bg-primary-dark">
              <Plus size={20} />
              Add Class
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingClass ? "Edit Class" : "Add New Class"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label>Class Name *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  placeholder="e.g., Primary 1A"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Level (Optional)</Label>
                  <select
                    value={formData.level}
                    onChange={(e) => setFormData({ ...formData, level: e.target.value })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                  >
                    <option value="">Select a level</option>
                    {levels.map((level) => (
                      <option key={level.id} value={level.id}>
                        {level.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>Capacity *</Label>
                  <Input
                    type="number"
                    value={formData.capacity}
                    onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                    required
                    placeholder="e.g., 50"
                  />
                </div>
              </div>
              <Button type="submit" className="w-full">
                {editingClass ? "Update Class" : "Create Class"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Error Message */}
      {error && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4">
          <p className="font-medium text-destructive">Unable to load classes</p>
          <p className="mt-1 text-sm text-destructive">{error}</p>
        </div>
      )}

      {/* Search */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search classes"
            placeholder="Search classes by name or code"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value)
              setCurrentPage(1)
            }}
            className="h-10 rounded-xl border-border bg-background pl-10 pr-10 shadow-sm transition-shadow placeholder:text-muted-foreground/70 focus-visible:shadow-md focus-visible:ring-primary/30"
          />
          {searchTerm && (
            <button
              type="button"
              aria-label="Clear class search"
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
          {filteredClasses.length} {filteredClasses.length === 1 ? "class" : "classes"}
        </p>
      </div>

      {/* Classes Table with Teacher Information */}
      <Card className="overflow-hidden border border-border bg-card shadow-sm">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="text-lg">Classes and form tutors</CardTitle>
          <p className="text-sm text-muted-foreground">Review class assignments and manage each class.</p>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div role="status" className="p-10 text-center text-sm text-muted-foreground">Loading classes…</div>
          ) : paginatedClasses.length === 0 ? (
            <div className="p-8 text-center">
              <BookOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" />
              <p className="font-medium text-foreground">No classes found</p>
              <p className="mt-1 text-sm text-muted-foreground">Add a class or try a different search.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <thead className="border-b border-border bg-muted/50">
                  <tr>
                    <th className="w-12 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Photo
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Teacher Name
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Gender
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Subject
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Class
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Mobile No
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      E-mail
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paginatedClasses.map((cls) => (
                    <tr key={cls.id} className="transition-colors hover:bg-muted/30">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-center">
                          <ProfileAvatar 
                            src={cls.form_tutor?.profile_picture} 
                            alt={cls.form_tutor?.name || 'Teacher'} 
                            size="md"
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-foreground">
                        {cls.form_tutor?.name || 'Not Assigned'}
                      </td>
                      <td className="px-4 py-3.5 capitalize text-muted-foreground">
                        {cls.form_tutor?.gender || '—'}
                      </td>
                      <td className="px-4 py-3.5 text-muted-foreground">—</td>
                      <td className="px-4 py-3.5 text-muted-foreground">
                        {cls.name}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-muted-foreground">
                        {cls.form_tutor?.phone || '—'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">
                        <a href={`mailto:${cls.form_tutor?.email}`} className="text-primary hover:underline">
                          {cls.form_tutor?.email || '—'}
                        </a>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button 
                            onClick={() => handleEdit(cls)}
                            aria-label={`Edit ${cls.name}`}
                            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            title="Edit class"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button 
                            onClick={() => handleDelete(cls.id)}
                            aria-label={`Delete ${cls.name}`}
                            className="rounded-lg p-2 text-destructive transition-colors hover:bg-destructive/10"
                            title="Delete class"
                          >
                            <Trash2 size={16} />
                          </button>
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => {
                              setSelectedClassId(cls.id)
                              setSelectedClassName(cls.name)
                            }}
                            className="ml-1 h-8 bg-primary px-2 text-xs text-primary-foreground hover:bg-primary-dark"
                          >
                            Manage
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm text-muted-foreground">
            Showing <span className="font-medium">{paginatedClasses.length}</span> of{" "}
            <span className="font-medium">{filteredClasses.length}</span> classes
          </span>
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="gap-1"
            >
              <ChevronLeft size={16} />
              Previous
            </Button>
            <div className="flex gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <Button
                  key={page}
                  variant={currentPage === page ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCurrentPage(page)}
                  className={currentPage === page ? "bg-primary text-primary-foreground hover:bg-primary-dark" : ""}
                >
                  {page}
                </Button>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="gap-1"
            >
              Next
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>
      )}

    </div>
  )
}

interface ManageClassViewProps {
  classId: number
  className: string
  onBack: () => void
}

/** Inline full-page class manager — renders inside the dashboard layout,
 *  so the sidebar and top bar remain visible. */
function ManageClassView({ classId, className, onBack }: ManageClassViewProps) {
  return (
    <div className="space-y-6 rounded-2xl bg-muted/30 p-4 pb-8 md:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">Class management</p>
          <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight text-foreground">{className}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure subjects, students, and teachers for this class.
          </p>
        </div>
        <Button variant="outline" onClick={onBack} className="shrink-0 gap-2 self-start sm:self-auto">
          <ChevronLeft size={15} />
          Back to Classes
        </Button>
      </div>

      {/* Single Tabs instance — controls both the tab bar and the panels */}
      <Tabs defaultValue="subjects" className="w-full">
        <TabsList className="grid h-11 w-full grid-cols-2 rounded-xl border border-border bg-card p-1 lg:w-fit lg:grid-cols-4">
          <TabsTrigger value="subjects" className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm rounded-lg">
            <BookOpen size={14} />
            Subjects
          </TabsTrigger>
          <TabsTrigger value="students" className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm rounded-lg">
            <Users size={14} />
            Students
          </TabsTrigger>
          <TabsTrigger value="class-teachers" className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm rounded-lg">
            <UserCheck size={14} />
            Class Teachers
          </TabsTrigger>
          <TabsTrigger value="subject-teachers" className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm rounded-lg">
            <Users2 size={14} />
            Subject Teachers
          </TabsTrigger>
        </TabsList>

        <div className="mt-6 space-y-4">
          <TabsContent value="subjects" className="mt-0 space-y-3">
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <BookOpen size={14} className="text-secondary" />
              Subjects offered by this class.
            </p>
            <ClassSubjectsManagement classId={classId} className={className} />
          </TabsContent>
          <TabsContent value="students" className="mt-0 space-y-3">
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <Users size={14} className="text-secondary" />
              Students enrolled in this class.
            </p>
            <EnrollStudentsInClass classId={classId} className={className} />
          </TabsContent>
          <TabsContent value="class-teachers" className="mt-0 space-y-3">
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <UserCheck size={14} className="text-secondary" />
              Main teachers who manage the entire class.
            </p>
            <AssignTeachersToClass classId={classId} className={className} />
          </TabsContent>
          <TabsContent value="subject-teachers" className="mt-0 space-y-3">
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <Users2 size={14} className="text-secondary" />
              Teachers assigned to specific subjects within this class.
            </p>
            <AssignSubjectTeachers classId={classId} className={className} />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  )
}

export default function ClassesPage() {
  return (
    <Suspense fallback={<div className="text-center py-8">Loading...</div>}>
      <ClassesPageContent />
    </Suspense>
  )
}
