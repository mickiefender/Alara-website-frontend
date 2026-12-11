"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { DataStateEmpty, DataStateError, DataStateLoading } from "@/components/data-state"
import { useToast } from "@/hooks/use-toast"
import { useAuthContext } from "@/lib/auth-context"
import { academicsAPI, getErrorMessage } from "@/lib/api"
import { Settings, Save, Trash2, Plus, Calculator } from "lucide-react"

interface GradingPolicy {
  id: number
  academic_session: number
  session_name?: string
  name: string
  assessment_type: string
  assessment_type_display: string
  weightage: number
  is_active: boolean
}

const isValidGradingPolicy = (obj: any): obj is GradingPolicy => {
  return obj && 
    typeof obj.id === 'number' &&
    typeof obj.academic_session === 'number' &&
    typeof obj.name === 'string' &&
    typeof obj.assessment_type === 'string' &&
    typeof obj.assessment_type_display === 'string' &&
    typeof obj.weightage === 'number' &&
    typeof obj.is_active === 'boolean'
}


interface AcademicSession {
  id: number
  name: string
  is_current: boolean
}

const DEFAULT_POLICIES = [
  { assessment_type: 'exam', weightage: 60, name: 'Exam' },
  { assessment_type: 'test', weightage: 10, name: 'Test' },
  { assessment_type: 'quiz', weightage: 10, name: 'Quiz' },
  { assessment_type: 'assignment', weightage: 10, name: 'Assignment' },
  { assessment_type: 'attendance', weightage: 10, name: 'Attendance' },
]

export function GradingPolicyManagement() {
  const { user } = useAuthContext()
  const { toast } = useToast()
  const canManagePolicies = user?.role === "school_admin" || (user?.permissions ?? []).includes("manage_grading_policy")
  const [policies, setPolicies] = useState<GradingPolicy[]>([])
  const [sessions, setSessions] = useState<AcademicSession[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(true)
  const [policiesLoading, setPoliciesLoading] = useState(false)
  const [sessionsError, setSessionsError] = useState("")
  const [policiesError, setPoliciesError] = useState("")
  const [selectedSession, setSelectedSession] = useState<string>("")
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [showSessionDialog, setShowSessionDialog] = useState(false)
  const [sessionName, setSessionName] = useState("")
  const [confirmSaveDefaults, setConfirmSaveDefaults] = useState(false)
  const [policyPendingDelete, setPolicyPendingDelete] = useState<GradingPolicy | null>(null)
  const [editingPolicy, setEditingPolicy] = useState<GradingPolicy | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  
  // Form state
  const [formData, setFormData] = useState({
    assessment_type: "exam",
    weightage: 0,
    name: "Default Grading Policy",
    is_active: true,
  })

  useEffect(() => {
    fetchSessions()
  }, [])

  useEffect(() => {
    if (selectedSession) {
      fetchPolicies(selectedSession)
    }
  }, [selectedSession])

  const fetchSessions = async () => {
    setSessionsError("")
    setSessionsLoading(true)
    try {
      const res = await academicsAPI.academicSessions()
      const sessionsData = res.data.results || res.data || []
      if (!Array.isArray(sessionsData)) throw new Error("The server returned an invalid academic sessions response.")
      setSessions(sessionsData)
      
      // Select current session by default
      const currentSession = sessionsData.find((s: AcademicSession) => s.is_current)
      if (currentSession) {
        setSelectedSession(currentSession.id.toString())
      } else if (sessionsData.length > 0) {
        setSelectedSession(sessionsData[0].id.toString())
      }
    } catch (error) {
      console.error("Failed to fetch grading-policy sessions:", error)
      setSessionsError(getErrorMessage(error, "Could not load academic sessions."))
    } finally {
      setSessionsLoading(false)
    }
  }

  const handleCreateSession = async () => {
    const name = sessionName.trim()
    if (!name || !canManagePolicies) return

    try {
      setSaving(true)
      const term = sessions.length + 1
      const currentYear = new Date().getFullYear()
      await academicsAPI.createAcademicSession({
        name,
        term: term,
        start_date: `${currentYear}-01-01`,
        end_date: `${currentYear}-04-30`,
        is_current: sessions.length === 0,
        is_active: true,
      })
      setShowSessionDialog(false)
      setSessionName("")
      toast({ title: "Academic session created", description: `${name} is ready for grading policies.` })
      await fetchSessions()
    } catch (error) {
      console.error("Failed to create grading-policy session:", error)
      toast({ title: "Could not create session", description: getErrorMessage(error, "Please try again."), variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  const fetchPolicies = async (sessionId: string) => {
    setPoliciesError("")
    setPoliciesLoading(true)
    try {
      const res = await academicsAPI.gradingPoliciesBySession(parseInt(sessionId))
      const rawPolicies = Array.isArray(res.data?.results)
        ? res.data.results
        : Array.isArray(res.data)
          ? res.data
          : null
      if (!rawPolicies) throw new Error("The server returned an invalid grading policies response.")
      const validPolicies = rawPolicies.filter(isValidGradingPolicy)
      if (rawPolicies.length > 0 && validPolicies.length !== rawPolicies.length) {
        throw new Error("The server returned grading policies in an unexpected format.")
      }
      setPolicies(validPolicies)
    } catch (error) {
      console.error("Failed to fetch grading policies:", error)
      setPoliciesError(getErrorMessage(error, "Could not load grading policies."))
    } finally {
      setPoliciesLoading(false)
    }
  }

  const handleSavePolicies = async () => {
    if (!canManagePolicies) return
    if (!selectedSession) {
      toast({ title: "Select an academic session", description: "Choose a session before saving grading policies.", variant: "destructive" })
      return
    }

    try {
      setSaving(true)
      const policiesData = DEFAULT_POLICIES.map((policy) => ({
        assessment_type: policy.assessment_type,
        name: formData.name,
        weightage: policies.find((existing) => existing.assessment_type === policy.assessment_type)?.weightage ?? policy.weightage,
        is_active: true,
      }))

      await academicsAPI.bulkCreateGradingPolicies({
        session_id: parseInt(selectedSession),
        policies: policiesData,
      })

      setConfirmSaveDefaults(false)
      toast({ title: "Default policies saved", description: "Grading weightages have been updated." })
      await fetchPolicies(selectedSession)
    } catch (error) {
      console.error("Failed to save grading policies:", error)
      toast({ title: "Could not save policies", description: getErrorMessage(error, "Please try again."), variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  const handleAddPolicy = async () => {
    if (!canManagePolicies) return
    if (!selectedSession) {
      toast({ title: "Select an academic session", description: "Choose a session before adding a policy.", variant: "destructive" })
      return
    }

    try {
      setSaving(true)
      await academicsAPI.createGradingPolicy({
        academic_session: parseInt(selectedSession),
        name: formData.name,
        assessment_type: formData.assessment_type,
        weightage: formData.weightage,
        is_active: formData.is_active,
      })

      toast({ title: "Policy added", description: `${formData.name} is now part of this session's grading policy.` })
      setShowAddDialog(false)
      setFormData({
        assessment_type: "exam",
        weightage: 0,
        name: "Default Grading Policy",
        is_active: true,
      })
      await fetchPolicies(selectedSession)
    } catch (error) {
      console.error("Failed to add grading policy:", error)
      toast({ title: "Could not add policy", description: getErrorMessage(error, "Please try again."), variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  const handleUpdatePolicy = async () => {
    if (!canManagePolicies) return
    if (!editingPolicy) return

    try {
      setSaving(true)
      await academicsAPI.updateGradingPolicy(editingPolicy.id, {
        name: editingPolicy.name,
        assessment_type: editingPolicy.assessment_type,
        weightage: editingPolicy.weightage,
        is_active: editingPolicy.is_active,
      })

      toast({ title: "Policy updated", description: `${editingPolicy.name} has been updated.` })
      setEditingPolicy(null)
      await fetchPolicies(selectedSession)
    } catch (error) {
      console.error("Failed to update grading policy:", error)
      toast({ title: "Could not update policy", description: getErrorMessage(error, "Please try again."), variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  const handleDeletePolicy = async () => {
    if (!canManagePolicies || !policyPendingDelete) return
    try {
      setDeleting(true)
      await academicsAPI.deleteGradingPolicy(policyPendingDelete.id)
      toast({ title: "Policy deleted", description: `${policyPendingDelete.name} has been removed.` })
      setPolicyPendingDelete(null)
      await fetchPolicies(selectedSession)
    } catch (error) {
      console.error("Failed to delete grading policy:", error)
      toast({ title: "Could not delete policy", description: getErrorMessage(error, "Please try again."), variant: "destructive" })
    } finally {
      setDeleting(false)
    }
  }

  const calculateTotalWeightage = () => {
    return policies.reduce((sum, p) => {
      const weight = p.is_active ? (p.weightage ?? 0) : 0
      return sum + weight
    }, 0)
  }

  const isValidWeightage = calculateTotalWeightage() === 100

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Grading Policy Management</h2>
          <p className="text-gray-500">Configure how different assessment types are weighted</p>
        </div>
      </div>

      {!canManagePolicies && (
        <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground" role="status">
          You have read-only access to grading policies. Contact a school administrator to make changes.
        </div>
      )}

      {/* Session Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Academic Session
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 items-center">
            <Select value={selectedSession} onValueChange={setSelectedSession}>
              <SelectTrigger className="w-full md:w-1/3">
                <SelectValue placeholder="Select Academic Session" />
              </SelectTrigger>
              <SelectContent>
                {sessions.map((session) => (
                  <SelectItem key={session.id} value={session.id.toString()}>
                    {session.name} {session.is_current ? '(Current)' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {canManagePolicies && (
              <Button variant="outline" onClick={() => setShowSessionDialog(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Create Session
              </Button>
            )}
          </div>
          {sessionsLoading ? <DataStateLoading message="Loading academic sessions…" /> : sessionsError ? (
            <DataStateError message={sessionsError} onRetry={() => void fetchSessions()} />
          ) : sessions.length === 0 ? (
            <DataStateEmpty
              title="No academic sessions"
              description={canManagePolicies ? "Create an academic session before configuring grading policies." : "There are no academic sessions available to view."}
            />
          ) : null}
        </CardContent>
      </Card>

      {selectedSession && !sessionsError && (
        <>
          {/* Default Policies */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calculator className="w-5 h-5" />
                  Default Grading Weightage
                </div>
                {canManagePolicies && (
                  <Button
                    onClick={() => setConfirmSaveDefaults(true)}
                    disabled={saving || policiesLoading || !isValidWeightage}
                    className={isValidWeightage ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}
                  >
                    <Save className="w-4 h-4 mr-2" />
                    {saving ? "Saving..." : "Save Default Policies"}
                  </Button>
                )}
              </CardTitle>
              <CardDescription>
                Set default weightage for each assessment type. Total must equal 100%.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {policiesLoading ? <DataStateLoading message="Loading grading policies…" /> : policiesError ? (
                <DataStateError message={policiesError} onRetry={() => void fetchPolicies(selectedSession)} />
              ) : <div className="space-y-4">
                {DEFAULT_POLICIES.map((policy) => {
                  const existingPolicy = policies.find(p => p.assessment_type === policy.assessment_type)
                  return (
                    <div key={policy.assessment_type} className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <Label className="font-medium">{policy.name}</Label>
                        <p className="text-sm text-gray-500">{policy.assessment_type}</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="w-32">
                        <Input
                          type="number"
                          value={(existingPolicy?.weightage ?? policy.weightage) ?? 0}
                          disabled={!canManagePolicies || policiesLoading}
                          onChange={(e) => {
                            const newWeightage = parseFloat(e.target.value) || 0
                            // Try to update locally first for UI responsiveness
                            const updatedPolicies = policies.map(p => 
                              p.assessment_type === policy.assessment_type 
                                ? { ...p, weightage: newWeightage }
                                : p
                            )
                            // If not exists, add it
                            if (!existingPolicy) {
                              updatedPolicies.push({
                                id: 0,
                                academic_session: parseInt(selectedSession),
                                name: "Default Grading Policy",
                                assessment_type: policy.assessment_type,
                                assessment_type_display: policy.name,
                                weightage: newWeightage,
                                is_active: true,
                              })
                            }
                            setPolicies(updatedPolicies)
                          }}
                          min={0}
                          max={100}
                          step={1}
                        />
                        </div>
                        <span className="text-gray-500">%</span>
                        {existingPolicy?.is_active !== false ? (
                          <Badge variant="default" className="bg-green-100 text-green-800">Active</Badge>
                        ) : (
                          <Badge variant="secondary">Inactive</Badge>
                        )}
                      </div>
                    </div>
                  )
                })}
                
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <Label className="font-bold text-lg">Total Weightage</Label>
                  <div className="flex items-center gap-4">
                    <span className={`text-2xl font-bold ${isValidWeightage ? 'text-green-600' : 'text-red-600'}`}>
                      {calculateTotalWeightage()}%
                    </span>
                    {!isValidWeightage && (
                      <Badge variant="destructive">Must equal 100%</Badge>
                    )}
                    {isValidWeightage && (
                      <Badge className="bg-green-100 text-green-800">Valid</Badge>
                    )}
                  </div>
                </div>
              </div>}
            </CardContent>
          </Card>

          {/* Custom Policies */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div>Custom Policies</div>
                {canManagePolicies && (
                  <Button onClick={() => setShowAddDialog(true)} disabled={policiesLoading || Boolean(policiesError)}>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Custom Policy
                  </Button>
                )}
              </CardTitle>
              <CardDescription>
                Add additional custom assessment types beyond the defaults
              </CardDescription>
            </CardHeader>
            <CardContent>
              {policiesLoading ? (
                <DataStateLoading message="Loading custom policies…" />
              ) : policiesError ? (
                <p className="text-sm text-destructive" role="alert">{policiesError}</p>
              ) : policies.filter((policy) => !DEFAULT_POLICIES.find((item) => item.assessment_type === policy.assessment_type)).length === 0 ? (
                <DataStateEmpty
                  title="No custom policies yet"
                  description={canManagePolicies ? "Add a custom assessment type to this session when needed." : "This session has no additional assessment types."}
                  action={canManagePolicies ? <Button variant="outline" onClick={() => setShowAddDialog(true)}><Plus className="mr-2 h-4 w-4" />Add Custom Policy</Button> : undefined}
                />
              ) : (
                <div className="space-y-2">
                  {policies.filter(p => !DEFAULT_POLICIES.find(d => d.assessment_type === p.assessment_type)).map((policy) => (
                    <div key={policy.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <Label className="font-medium">{policy.assessment_type_display}</Label>
                        <p className="text-sm text-gray-500">{policy.weightage}%</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {canManagePolicies && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => setEditingPolicy(policy)}>
                              Edit
                            </Button>
                            <Button size="sm" variant="destructive" aria-label={`Delete ${policy.name}`} onClick={() => setPolicyPendingDelete(policy)}>
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Add Policy Dialog */}
      <Dialog open={showAddDialog && canManagePolicies} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Custom Grading Policy</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Assessment Type</Label>
              <Input
                value={formData.assessment_type}
                onChange={(e) => setFormData({ ...formData, assessment_type: e.target.value })}
                placeholder="e.g., project, homework"
              />
            </div>
            <div>
              <Label>Weightage (%)</Label>
              <Input
                type="number"
                value={formData.weightage}
                onChange={(e) => setFormData({ ...formData, weightage: parseFloat(e.target.value) || 0 })}
                min={0}
                max={100}
              />
            </div>
            <div>
              <Label>Policy Name</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
            <Button onClick={handleAddPolicy} disabled={saving || !formData.assessment_type.trim() || !formData.name.trim()}>
              {saving ? "Saving..." : "Add Policy"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Policy Dialog */}
      <Dialog open={!!editingPolicy && canManagePolicies} onOpenChange={() => setEditingPolicy(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Grading Policy</DialogTitle>
          </DialogHeader>
          {editingPolicy && (
            <div className="space-y-4">
              <div>
                <Label>Assessment Type</Label>
                <Input
                  value={editingPolicy.assessment_type}
                  onChange={(e) => setEditingPolicy({ ...editingPolicy, assessment_type: e.target.value })}
                />
              </div>
              <div>
                <Label>Weightage (%)</Label>
                <Input
                  type="number"
                  value={editingPolicy.weightage}
                  onChange={(e) => setEditingPolicy({ ...editingPolicy, weightage: parseFloat(e.target.value) || 0 })}
                  min={0}
                  max={100}
                />
              </div>
              <div>
                <Label>Policy Name</Label>
                <Input
                  value={editingPolicy.name}
                  onChange={(e) => setEditingPolicy({ ...editingPolicy, name: e.target.value })}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingPolicy(null)}>Cancel</Button>
            <Button onClick={handleUpdatePolicy} disabled={saving}>
              {saving ? "Saving..." : "Update Policy"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showSessionDialog && canManagePolicies} onOpenChange={setShowSessionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Academic Session</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="grading-session-name">Session name</Label>
            <Input
              id="grading-session-name"
              value={sessionName}
              onChange={(event) => setSessionName(event.target.value)}
              placeholder="e.g. First Term 2026"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSessionDialog(false)} disabled={saving}>Cancel</Button>
            <Button onClick={() => void handleCreateSession()} disabled={saving || !sessionName.trim()}>
              {saving ? "Creating…" : "Create Session"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmSaveDefaults} onOpenChange={(open) => !saving && setConfirmSaveDefaults(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Save default grading policies?</AlertDialogTitle>
            <AlertDialogDescription>
              This will apply the default assessment weightages to the selected academic session.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={saving} onClick={(event) => { event.preventDefault(); void handleSavePolicies() }}>
              {saving ? "Saving…" : "Save Policies"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(policyPendingDelete)} onOpenChange={(open) => !open && !deleting && setPolicyPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete grading policy?</AlertDialogTitle>
            <AlertDialogDescription>
              {policyPendingDelete ? `“${policyPendingDelete.name}” will be permanently removed from this session.` : "This policy will be permanently removed."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => { event.preventDefault(); void handleDeletePolicy() }}
            >
              {deleting ? "Deleting…" : "Delete Policy"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

