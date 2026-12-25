"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { getErrorMessage, usersAPI } from "@/lib/api"
import {
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  UserPlus,
  Users,
} from "lucide-react"
import { toast } from "sonner"

type Parent = {
  id: number
  first_name: string
  last_name: string
  email: string
  phone: string
  is_active_user: boolean
  children: Array<{ id: number; student_name: string; student_id: string | null; status: string }>
}

type Student = { user_id: number; first_name: string; last_name: string; student_id: string }
type Relationship = { id: number; parent: number; parent_name: string; student_name: string; status: string; relationship_type: string }

const initialForm = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  password: "",
  relationship_type: "guardian",
  student_ids: [] as number[],
}

const statusStyles: Record<string, string> = {
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300",
  pending: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  revoked: "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300",
}

export default function ParentsManagementPage() {
  const [parents, setParents] = useState<Parent[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [relationships, setRelationships] = useState<Relationship[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showStudentWarning, setShowStudentWarning] = useState(false)
  const [search, setSearch] = useState("")
  const [form, setForm] = useState(initialForm)
  const [existingParentId, setExistingParentId] = useState("")
  const [existingStudentIds, setExistingStudentIds] = useState<number[]>([])
  const [existingRelationshipType, setExistingRelationshipType] = useState("guardian")
  const [linking, setLinking] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const [parentResponse, studentResponse, relationshipResponse] = await Promise.all([
        usersAPI.parents(),
        usersAPI.students(),
        usersAPI.parentRelationships(),
      ])
      setParents(parentResponse.data.results ?? parentResponse.data)
      setStudents(studentResponse.data.results ?? studentResponse.data)
      setRelationships(relationshipResponse.data)
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to load parent records."))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const filteredParents = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return parents
    return parents.filter((parent) =>
      `${parent.first_name} ${parent.last_name} ${parent.email} ${parent.phone}`.toLowerCase().includes(term),
    )
  }, [parents, search])

  const updateForm = (field: string, value: string) => setForm((current) => ({ ...current, [field]: value }))
  const toggleStudent = (id: number) => setForm((current) => ({
    ...current,
    student_ids: current.student_ids.includes(id)
      ? current.student_ids.filter((studentId) => studentId !== id)
      : [...current.student_ids, id],
  }))

  const createParent = async () => {
    if (!form.student_ids.length) {
      setShowStudentWarning(true)
      toast.error("Select at least one student before creating the parent account.")
      return
    }

    if (!form.first_name || !form.last_name || !form.email || !form.password) {
      toast.error("Complete the required parent details.")
      return
    }
    setSaving(true)
    try {
      await usersAPI.createParent(form)
      toast.success("Parent account and child relationships created.")
      setForm(initialForm)
      setShowStudentWarning(false)
      await load()
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to create the parent account."))
    } finally {
      setSaving(false)
    }
  }

  const updateRelationship = async (relationship: Relationship, status: string) => {
    try {
      await usersAPI.updateParentRelationshipStatus(relationship.parent, relationship.id, status)
      toast.success(`Relationship ${status}.`)
      await load()
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to update the relationship."))
    }
  }

  const linkExistingParent = async () => {
    if (!existingParentId || !existingStudentIds.length) {
      toast.error("Select an existing parent and at least one student.")
      return
    }
    setLinking(true)
    try {
      await usersAPI.linkExistingParent({
        parent_id: Number(existingParentId),
        student_ids: existingStudentIds,
        relationship_type: existingRelationshipType,
      })
      toast.success("Student link added.")
      setExistingStudentIds([])
      await load()
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to link the student."))
    } finally {
      setLinking(false)
    }
  }

  const removeRelationship = async (relationship: Relationship) => {
    try {
      await usersAPI.removeParentRelationship(relationship.id)
      toast.success("Student link removed.")
      await load()
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to remove the student link."))
    }
  }

  return (
    <div className="min-h-full bg-muted/20">
      <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
              <Link href="/dashboard/school-admin" className="hover:text-foreground">School admin</Link>
              <ChevronRight className="h-4 w-4" />
              <span className="font-medium text-foreground">Parents</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Parents</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage parent accounts and the students they can access.
            </p>
          </div>
          <Button className="gap-2" onClick={() => document.getElementById("create-parent")?.scrollIntoView({ behavior: "smooth" })}>
            <Plus className="h-4 w-4" />
            Add parent
          </Button>
        </header>

        <section aria-label="Parent account overview" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Parent accounts", value: parents.length, icon: Users },
            { label: "Active accounts", value: parents.filter((parent) => parent.is_active_user).length, icon: CheckCircle2 },
            { label: "Pending links", value: relationships.filter((item) => item.status === "pending").length, icon: ShieldAlert },
            { label: "Approved links", value: relationships.filter((item) => item.status === "approved").length, icon: ClipboardList },
          ].map((stat) => {
            const Icon = stat.icon
            return (
              <Card key={stat.label} className="border-border bg-card shadow-sm">
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-sm text-muted-foreground">{stat.label}</p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums">{stat.value}</p>
                  </div>
                  <Icon className="h-5 w-5 text-muted-foreground" />
                </CardContent>
              </Card>
            )
          })}
        </section>

        <div id="create-parent" className="grid gap-5 xl:grid-cols-2">
          <Card className="border-border bg-card shadow-sm">
            <CardHeader className="border-b border-border px-5 py-4">
              <CardTitle className="text-base">Create parent account</CardTitle>
              <CardDescription>
                Enter the parent&apos;s contact details and portal password.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-sm font-medium">
                  First name
                  <Input
                    autoComplete="given-name"
                    placeholder="First name"
                    value={form.first_name}
                    onChange={(event) => updateForm("first_name", event.target.value)}
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  Last name
                  <Input
                    autoComplete="family-name"
                    placeholder="Last name"
                    value={form.last_name}
                    onChange={(event) => updateForm("last_name", event.target.value)}
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
                  Email address
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      className="pl-9"
                      autoComplete="email"
                      type="email"
                      placeholder="parent@example.com"
                      value={form.email}
                      onChange={(event) => updateForm("email", event.target.value)}
                    />
                  </div>
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  Phone number <span className="font-normal text-muted-foreground">(optional)</span>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      className="pl-9"
                      autoComplete="tel"
                      placeholder="Phone number"
                      value={form.phone}
                      onChange={(event) => updateForm("phone", event.target.value)}
                    />
                  </div>
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  Portal password
                  <div className="relative">
                    <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      className="pl-9"
                      autoComplete="new-password"
                      type="password"
                      placeholder="Set a password"
                      value={form.password}
                      onChange={(event) => updateForm("password", event.target.value)}
                    />
                  </div>
                </label>
              </div>
              <label className="block space-y-1.5 text-sm font-medium">
                Relationship to student
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={form.relationship_type}
                  onChange={(event) => updateForm("relationship_type", event.target.value)}
                >
                  <option value="guardian">Guardian</option>
                  <option value="mother">Mother</option>
                  <option value="father">Father</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <Button className="gap-2" onClick={() => void createParent()} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                {saving ? "Creating account..." : "Create account"}
              </Button>
            </CardContent>
          </Card>

          <Card className="border-border bg-card shadow-sm">
            <CardHeader className="border-b border-border px-5 py-4">
              <CardTitle className="text-base">Students for this parent</CardTitle>
              <CardDescription>
                Select the students this new parent account should be connected to.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 p-5">
              <p className="text-sm text-muted-foreground">
                {form.student_ids.length} student{form.student_ids.length === 1 ? "" : "s"} selected
              </p>
              {showStudentWarning && form.student_ids.length === 0 && (
                <p
                  role="alert"
                  className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
                >
                  Select at least one student before creating the parent account.
                </p>
              )}
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {loading ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">Loading students...</p>
                ) : students.length ? (
                  students.map((student) => {
                    const userId = student.user_id ?? (student as Student & { id?: number }).id
                    if (!userId) return null
                    const selected = form.student_ids.includes(userId)
                    return (
                      <label
                        key={userId}
                        className={`flex cursor-pointer items-center gap-3 rounded-md border p-3 transition-colors ${
                          selected ? "border-primary/50 bg-primary/5" : "border-border hover:bg-muted/40"
                        }`}
                      >
                        <input
                          className="h-4 w-4 accent-primary"
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleStudent(userId)}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">
                            {student.first_name} {student.last_name}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {student.student_id || "Student ID unavailable"}
                          </span>
                        </span>
                        {selected && <CheckCircle2 className="h-4 w-4 text-primary" />}
                      </label>
                    )
                  })
                ) : (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No students are available to link.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="border-b border-border px-5 py-4">
            <CardTitle className="text-base">Add a student to an existing parent</CardTitle>
            <CardDescription>
              Use this when the parent already has an account. It avoids creating a duplicate profile.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 p-5">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium">
                Parent account
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={existingParentId}
                  onChange={(event) => setExistingParentId(event.target.value)}
                >
                  <option value="">Select a parent</option>
                  {parents.map((parent) => (
                    <option key={parent.id} value={parent.id}>
                      {parent.first_name} {parent.last_name} — {parent.email}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                Relationship to student
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={existingRelationshipType}
                  onChange={(event) => setExistingRelationshipType(event.target.value)}
                >
                  <option value="guardian">Guardian</option>
                  <option value="mother">Mother</option>
                  <option value="father">Father</option>
                  <option value="other">Other</option>
                </select>
              </label>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">Students to connect</p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {students.map((student) => {
                  const userId = student.user_id ?? (student as Student & { id?: number }).id
                  if (!userId) return null
                  const selected = existingStudentIds.includes(userId)
                  return (
                    <label
                      key={userId}
                      className={`flex cursor-pointer items-center gap-3 rounded-md border p-3 transition-colors ${
                        selected ? "border-primary/50 bg-primary/5" : "border-border hover:bg-muted/40"
                      }`}
                    >
                      <input
                        className="h-4 w-4 accent-primary"
                        type="checkbox"
                        checked={selected}
                        onChange={() =>
                          setExistingStudentIds((current) =>
                            selected ? current.filter((id) => id !== userId) : [...current, userId],
                          )
                        }
                      />
                      <span className="min-w-0 text-sm">
                        <span className="block truncate font-medium">
                          {student.first_name} {student.last_name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {student.student_id || "Student ID unavailable"}
                        </span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>
            <Button
              className="gap-2"
              onClick={() => void linkExistingParent()}
              disabled={linking}
            >
              {linking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {linking ? "Adding student..." : "Add student link"}
            </Button>
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="flex flex-col gap-4 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Parent accounts</CardTitle>
              <CardDescription className="mt-1">Search accounts and review linked students.</CardDescription>
            </div>
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-10 pl-9"
                placeholder="Search parents"
                aria-label="Search parents"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading parent accounts...
              </div>
            ) : filteredParents.length ? (
              <div className="overflow-x-auto">
                <table className="min-w-[760px] text-left text-sm">
                  <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3 font-medium">Parent</th>
                      <th className="px-5 py-3 font-medium">Contact</th>
                      <th className="px-5 py-3 font-medium">Linked students</th>
                      <th className="px-5 py-3 font-medium">Account status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredParents.map((parent) => (
                      <tr key={parent.id} className="border-t border-border hover:bg-muted/20">
                        <td className="px-5 py-4">
                          <p className="font-medium">{parent.first_name} {parent.last_name}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">Parent account</p>
                        </td>
                        <td className="px-5 py-4">
                          <p>{parent.email}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {parent.phone || "No phone number"}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap gap-1.5">
                            {parent.children.length ? (
                              parent.children.map((child) => (
                                <Badge key={child.id} variant="outline" className="font-normal">
                                  {child.student_name}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-muted-foreground">No linked students</span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <Badge
                            variant="outline"
                            className={parent.is_active_user ? statusStyles.approved : statusStyles.revoked}
                          >
                            {parent.is_active_user ? "Active" : "Suspended"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center">
                <Users className="mx-auto h-8 w-8 text-muted-foreground/50" />
                <p className="mt-3 font-medium">No parent accounts found</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {search ? "Try another search." : "Create a parent account to get started."}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="border-b border-border px-5 py-4">
            <CardTitle className="text-base">Relationship approvals</CardTitle>
            <CardDescription>Review and manage parent access to students.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 p-5">
            {loading ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Loading relationships...</p>
            ) : relationships.length ? (
              relationships.map((relationship) => (
                <div
                  key={relationship.id}
                  className="flex flex-col gap-3 rounded-md border border-border p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium">
                      {relationship.parent_name} <span className="text-muted-foreground">→</span> {relationship.student_name}
                    </p>
                    <p className="mt-1 text-xs capitalize text-muted-foreground">
                      {relationship.relationship_type} relationship
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className={`capitalize ${statusStyles[relationship.status] || ""}`}
                    >
                      {relationship.status}
                    </Badge>
                    {relationship.status !== "approved" && (
                      <Button
                        size="sm"
                        className="gap-1.5"
                        onClick={() => void updateRelationship(relationship, "approved")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-destructive hover:text-destructive"
                      onClick={() => void removeRelationship(relationship)}
                    >
                      Remove link
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No parent-student relationships to review.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
