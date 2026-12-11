"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { attendanceAPI, academicsAPI } from "@/lib/api"
import { ProfileAvatar } from "@/components/profile-avatar"
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts"
import { Calendar as CalendarIcon, Filter, Search, TrendingUp, TrendingDown, Users, BookOpen, Clock, CheckCircle, XCircle, AlertCircle, Loader2 } from "lucide-react"
import { format, subDays } from "date-fns"

interface OverallReport {
  total_records: number
  present: number
  absent: number
  late: number
  excused: number
  attendance_percentage: number
  unique_students: number
  unique_classes: number
  daily_trend: Array<{
    date: string
    total: number
    present: number
    absent: number
    percentage: number
  }>
}

interface ClassReport {
  class_id: number
  class_name: string
  total_records: number
  present: number
  absent: number
  late: number
  excused: number
  attendance_percentage: number
}

interface SubjectReport {
  subject_id: number
  subject_name: string
  class_name: string
  total_records: number
  present: number
  absent: number
  late: number
  attendance_percentage: number
}

interface StudentAttendanceSummary {
  student_id: number
  student_name: string
  profile_picture_url?: string | null
  class_id: number
  class_name: string
  total_days: number
  present_days: number
  absent_days: number
  late_days: number
  excused_days: number
  attendance_percentage: number
}

const COLORS = ["#22c55e", "#ef4444", "#eab308", "#6b7280"]

export function AttendanceAnalytics() {
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState("overview")
  const [classes, setClasses] = useState<any[]>([])
  const [selectedClass, setSelectedClass] = useState<string>("all")
  const [dateRange, setDateRange] = useState<{
    from: Date | undefined
    to: Date | undefined
  }>({
    from: subDays(new Date(), 30),
    to: new Date(),
  })

  const [overallReport, setOverallReport] = useState<OverallReport | null>(null)
  const [classReport, setClassReport] = useState<ClassReport[]>([])
  const [subjectReport, setSubjectReport] = useState<SubjectReport[]>([])
  const [studentSummary, setStudentSummary] = useState<StudentAttendanceSummary[]>([])
  const [studentSearch, setStudentSearch] = useState("")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchClasses()
  }, [])

  useEffect(() => {
    fetchAllReports()
  }, [selectedClass, dateRange.from, dateRange.to])

  const fetchClasses = async () => {
    try {
      const res = await academicsAPI.get("/classes/")
      setClasses(res.data.results || res.data || [])
    } catch (err) {
      console.error("Failed to fetch classes:", err)
    }
  }

  const fetchAllReports = async () => {
    setLoading(true)
    setError(null)
    try {
      const startDate = dateRange.from ? format(dateRange.from, "yyyy-MM-dd") : undefined
      const endDate = dateRange.to ? format(dateRange.to, "yyyy-MM-dd") : undefined
      const classId = selectedClass !== "all" ? parseInt(selectedClass) : undefined

      const [overallRes, classRes, subjectRes, studentRes] = await Promise.all([
        attendanceAPI.overallReport(startDate, endDate),
        attendanceAPI.classReport(classId, startDate, endDate),
        attendanceAPI.subjectReport(classId, startDate, endDate),
        attendanceAPI.studentSummary(classId, startDate, endDate),
      ])
      setOverallReport(overallRes.data)
      setClassReport(classRes.data.results || [])
      setSubjectReport(subjectRes.data.results || [])
      setStudentSummary(studentRes.data.results || [])
    } catch (err: any) {
      console.error("Failed to fetch attendance reports:", err)
      setError(err?.response?.data?.detail || "Failed to load attendance data")
    } finally {
      setLoading(false)
    }
  }

  const pieData = overallReport
    ? [
        { name: "Present", value: overallReport.present },
        { name: "Absent", value: overallReport.absent },
        { name: "Late", value: overallReport.late },
        { name: "Excused", value: overallReport.excused },
      ].filter((d) => d.value > 0)
    : []

  const filteredStudentSummary = studentSummary
    .filter((student) =>
      `${student.student_name} ${student.class_name}`.toLowerCase().includes(studentSearch.trim().toLowerCase()),
    )
    .sort((a, b) => a.attendance_percentage - b.attendance_percentage || a.student_name.localeCompare(b.student_name))

  const studentCount = new Set(studentSummary.map((student) => student.student_id)).size
  const studentsNeedingAttention = new Set(
    studentSummary
      .filter((student) => student.attendance_percentage < 75)
      .map((student) => student.student_id),
  ).size
  const reportedAttendancePercentage = Number(overallReport?.attendance_percentage)
  const totalAttendanceRecords = Number(overallReport?.total_records)
  const presentAttendanceRecords = Number(overallReport?.present)
  const overallAttendancePercentage =
    overallReport?.attendance_percentage != null && Number.isFinite(reportedAttendancePercentage)
      ? reportedAttendancePercentage
      : Number.isFinite(totalAttendanceRecords) &&
          totalAttendanceRecords > 0 &&
          Number.isFinite(presentAttendanceRecords)
        ? (presentAttendanceRecords / totalAttendanceRecords) * 100
        : 0

  const formatDate = (dateStr: string) => {
    try {
      return format(new Date(dateStr), "MMM dd")
    } catch {
      return dateStr
    }
  }

  if (loading && !overallReport) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="flex items-center justify-center py-16">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Loading attendance data...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error) {
    return (
      <Card className="w-full">
        <CardContent className="flex items-center justify-center py-16">
          <div className="text-center">
            <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <p className="text-red-500 font-medium">{error}</p>
            <Button onClick={fetchAllReports} className="mt-4">
              Retry
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
            <div className="flex flex-wrap gap-4 items-center">
              <div className="w-full md:w-48">
                <label className="text-sm font-medium text-gray-600 mb-1 block">Class</label>
                <Select value={selectedClass} onValueChange={setSelectedClass}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Classes" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Classes</SelectItem>
                    {classes.map((cls) => (
                      <SelectItem key={cls.id} value={cls.id.toString()}>
                        {cls.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="w-full md:w-48">
                <label className="text-sm font-medium text-gray-600 mb-1 block">Date Range</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-start text-left font-normal">
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {dateRange.from ? (
                        dateRange.to ? (
                          `${format(dateRange.from, "MMM dd")} - ${format(dateRange.to, "MMM dd")}`
                        ) : (
                          format(dateRange.from, "MMM dd, yyyy")
                        )
                      ) : (
                        "Select dates"
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="range"
                      selected={dateRange}
                      onSelect={(range) => setDateRange({ from: range?.from, to: range?.to })}
                      numberOfMonths={2}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            <Button variant="outline" onClick={fetchAllReports} className="gap-2">
              <Filter className="h-4 w-4" />
              Apply Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Overview Stats */}
      {overallReport && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-green-700">Attendance Rate</p>
                  <p className="text-2xl font-bold text-green-600 mt-1">
                    {overallAttendancePercentage.toFixed(1)}%
                  </p>
                  <div className="flex items-center mt-1">
                    {overallAttendancePercentage >= 75 ? (
                      <TrendingUp className="h-4 w-4 text-green-600 mr-1" />
                    ) : (
                      <TrendingDown className="h-4 w-4 text-red-600 mr-1" />
                    )}
                    <span className="text-xs text-green-600">
                      {overallAttendancePercentage >= 75 ? "Good standing" : "Needs attention"}
                    </span>
                  </div>
                </div>
                <div className="h-10 w-10 rounded-full bg-green-200 flex items-center justify-center">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-blue-700">Total Records</p>
                  <p className="text-2xl font-bold text-blue-600 mt-1">{overallReport.total_records}</p>
                  <p className="text-xs text-blue-600 mt-1">
                    Across {overallReport.unique_classes} classes
                  </p>
                </div>
                <div className="h-10 w-10 rounded-full bg-blue-200 flex items-center justify-center">
                  <Clock className="h-5 w-5 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-purple-700">Active Students</p>
                  <p className="text-2xl font-bold text-purple-600 mt-1">{overallReport.unique_students}</p>
                  <p className="text-xs text-purple-600 mt-1">With attendance records</p>
                </div>
                <div className="h-10 w-10 rounded-full bg-purple-200 flex items-center justify-center">
                  <Users className="h-5 w-5 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-amber-50 to-amber-100 border-amber-200">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-amber-700">Absence Rate</p>
                  <p className="text-2xl font-bold text-amber-600 mt-1">
                    {overallReport.total_records > 0
                      ? ((overallReport.absent / overallReport.total_records) * 100).toFixed(1)
                      : 0}
                    %
                  </p>
                  <p className="text-xs text-amber-600 mt-1">{overallReport.absent} absent</p>
                </div>
                <div className="h-10 w-10 rounded-full bg-amber-200 flex items-center justify-center">
                  <XCircle className="h-5 w-5 text-amber-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2 gap-1 sm:grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="classes">By Class</TabsTrigger>
          <TabsTrigger value="subjects">By Subject</TabsTrigger>
          <TabsTrigger value="students">Students</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Attendance Trend Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Attendance Trend</CardTitle>
                <CardDescription>Daily attendance percentage over time</CardDescription>
              </CardHeader>
              <CardContent>
                {overallReport?.daily_trend && overallReport.daily_trend.length > 0 ? (
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={overallReport.daily_trend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis
                          dataKey="date"
                          tickFormatter={formatDate}
                          tick={{ fontSize: 12 }}
                        />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                        <Tooltip
                          formatter={(value: number) => [`${value.toFixed(1)}%`, "Attendance"]}
                          labelFormatter={(label) => formatDate(label)}
                        />
                        <Line
                          type="monotone"
                          dataKey="percentage"
                          stroke="#22c55e"
                          strokeWidth={2}
                          dot={{ fill: "#22c55e", r: 4 }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-80 flex items-center justify-center text-gray-500">
                    No trend data available
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Status Distribution Pie Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Status Distribution</CardTitle>
                <CardDescription>Breakdown of attendance status</CardDescription>
              </CardHeader>
              <CardContent>
                {pieData.length > 0 ? (
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={5}
                          dataKey="value"
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-80 flex items-center justify-center text-gray-500">
                    No attendance data
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Daily Details Table */}
          {overallReport?.daily_trend && overallReport.daily_trend.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Daily Attendance Details</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-4 font-medium text-gray-600">Date</th>
                        <th className="text-right py-3 px-4 font-medium text-gray-600">Total</th>
                        <th className="text-right py-3 px-4 font-medium text-green-600">Present</th>
                        <th className="text-right py-3 px-4 font-medium text-red-600">Absent</th>
                        <th className="text-right py-3 px-4 font-medium text-gray-600">Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {overallReport.daily_trend.slice(-10).reverse().map((day, idx) => (
                        <tr key={idx} className="border-b hover:bg-gray-50">
                          <td className="py-3 px-4">{formatDate(day.date)}</td>
                          <td className="text-right py-3 px-4">{day.total}</td>
                          <td className="text-right py-3 px-4 text-green-600">{day.present}</td>
                          <td className="text-right py-3 px-4 text-red-600">{day.absent}</td>
                          <td className="text-right py-3 px-4 font-medium">
                            <span
                              className={
                                day.percentage >= 75
                                  ? "text-secondary"
                                  : day.percentage >= 50
                                  ? "text-yellow-600"
                                  : "text-red-600"
                              }
                            >
                              {day.percentage.toFixed(1)}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="students" className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="flex items-center justify-between py-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Students with records</p>
                  <p className="mt-1 text-2xl font-semibold">{studentCount}</p>
                </div>
                <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
                  <Users className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between py-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Attendance records</p>
                  <p className="mt-1 text-2xl font-semibold">
                    {studentSummary.reduce((total, student) => total + student.total_days, 0)}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
                  <CheckCircle className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between py-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Below 75% attendance</p>
                  <p className="mt-1 text-2xl font-semibold">{studentsNeedingAttention}</p>
                </div>
                <div className="rounded-xl bg-amber-50 p-3 text-amber-700">
                  <AlertCircle className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Student attendance summary</CardTitle>
                <CardDescription>
                  Attendance totals for each student in the selected class and date range.
                </CardDescription>
              </div>
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={studentSearch}
                  onChange={(event) => setStudentSearch(event.target.value)}
                  placeholder="Search students or classes"
                  aria-label="Search students or classes"
                  className="pl-9"
                />
              </div>
            </CardHeader>
            <CardContent>
              {filteredStudentSummary.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px]">
                    <thead>
                      <tr className="border-b text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <th className="px-3 py-3">Student</th>
                        <th className="px-3 py-3">Class</th>
                        <th className="px-3 py-3 text-right">Records</th>
                        <th className="px-3 py-3 text-right">Present</th>
                        <th className="px-3 py-3 text-right">Absent</th>
                        <th className="px-3 py-3 text-right">Late</th>
                        <th className="px-3 py-3 text-right">Excused</th>
                        <th className="px-3 py-3 text-right">Attendance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStudentSummary.map((student) => (
                        <tr key={`${student.student_id}-${student.class_id}`} className="border-b last:border-0 hover:bg-muted/30">
                          <td className="px-3 py-3">
                            <div className="flex min-w-44 items-center gap-3">
                              <ProfileAvatar
                                src={student.profile_picture_url}
                                userId={student.student_id}
                                alt={student.student_name}
                                size="sm"
                              />
                              <span className="font-medium text-foreground">{student.student_name}</span>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-muted-foreground">{student.class_name}</td>
                          <td className="px-3 py-3 text-right tabular-nums">{student.total_days}</td>
                          <td className="px-3 py-3 text-right font-medium tabular-nums text-emerald-700">{student.present_days}</td>
                          <td className="px-3 py-3 text-right font-medium tabular-nums text-rose-700">{student.absent_days}</td>
                          <td className="px-3 py-3 text-right tabular-nums text-amber-700">{student.late_days}</td>
                          <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">{student.excused_days}</td>
                          <td className="px-3 py-3 text-right">
                            <span className={`inline-flex min-w-16 justify-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                              student.attendance_percentage >= 90
                                ? "bg-emerald-50 text-emerald-700"
                                : student.attendance_percentage >= 75
                                  ? "bg-blue-50 text-blue-700"
                                  : "bg-amber-50 text-amber-700"
                            }`}>
                              {student.attendance_percentage.toFixed(1)}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-14 text-center">
                  <div className="mb-4 rounded-2xl bg-muted p-4 text-muted-foreground">
                    {studentSummary.length ? <Search className="h-6 w-6" /> : <Users className="h-6 w-6" />}
                  </div>
                  <p className="font-medium">
                    {studentSummary.length ? "No students match your search" : "No student attendance records found"}
                  </p>
                  <p className="mt-1 max-w-md text-sm text-muted-foreground">
                    {studentSummary.length
                      ? "Try another student or class name."
                      : "Try a different class or date range to view recorded attendance."}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* By Class Tab */}
        <TabsContent value="classes" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Class Attendance Bar Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Attendance by Class</CardTitle>
                <CardDescription>Comparison of attendance rates across classes</CardDescription>
              </CardHeader>
              <CardContent>
                {classReport.length > 0 ? (
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={classReport} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12 }} />
                        <YAxis
                          type="category"
                          dataKey="class_name"
                          width={100}
                          tick={{ fontSize: 12 }}
                        />
                        <Tooltip
                          formatter={(value: number) => [`${value.toFixed(1)}%`, "Attendance"]}
                        />
                        <Bar dataKey="attendance_percentage" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-80 flex items-center justify-center text-gray-500">
                    No class data available
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Class Attendance Table */}
            <Card>
              <CardHeader>
                <CardTitle>Class Performance</CardTitle>
                <CardDescription>Detailed attendance stats per class</CardDescription>
              </CardHeader>
              <CardContent>
                {classReport.length > 0 ? (
                  <div className="overflow-x-auto max-h-96 overflow-y-auto">
                    <table className="w-full">
                      <thead className="sticky top-0 bg-white">
                        <tr className="border-b">
                          <th className="text-left py-3 px-4 font-medium text-gray-600">Class</th>
                          <th className="text-right py-3 px-4 font-medium text-gray-600">Present</th>
                          <th className="text-right py-3 px-4 font-medium text-gray-600">Absent</th>
                          <th className="text-right py-3 px-4 font-medium text-gray-600">Late</th>
                          <th className="text-right py-3 px-4 font-medium text-gray-600">%</th>
                        </tr>
                      </thead>
                      <tbody>
                        {classReport.map((cls, idx) => (
                          <tr key={idx} className="border-b hover:bg-gray-50">
                            <td className="py-3 px-4 font-medium">{cls.class_name}</td>
                            <td className="text-right py-3 px-4 text-green-600">{cls.present}</td>
                            <td className="text-right py-3 px-4 text-red-600">{cls.absent}</td>
                            <td className="text-right py-3 px-4 text-yellow-600">{cls.late}</td>
                            <td className="text-right py-3 px-4 font-medium">
                              <span
                                className={
                                  cls.attendance_percentage >= 75
                                    ? "text-green-600"
                                    : cls.attendance_percentage >= 50
                                    ? "text-yellow-600"
                                    : "text-red-600"
                                }
                              >
                                {cls.attendance_percentage.toFixed(1)}%
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="flex items-center justify-center py-12 text-gray-500">
                    No class data available
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* By Subject Tab */}
        <TabsContent value="subjects" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Attendance by Subject</CardTitle>
              <CardDescription>Subject-wise attendance analysis</CardDescription>
            </CardHeader>
            <CardContent>
              {subjectReport.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-4 font-medium text-gray-600">Subject</th>
                        <th className="text-left py-3 px-4 font-medium text-gray-600">Class</th>
                        <th className="text-right py-3 px-4 font-medium text-gray-600">Present</th>
                        <th className="text-right py-3 px-4 font-medium text-gray-600">Absent</th>
                        <th className="text-right py-3 px-4 font-medium text-gray-600">Late</th>
                        <th className="text-right py-3 px-4 font-medium text-gray-600">Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subjectReport.map((subj, idx) => (
                        <tr key={idx} className="border-b hover:bg-gray-50">
                          <td className="py-3 px-4 font-medium">{subj.subject_name}</td>
                          <td className="py-3 px-4 text-gray-600">{subj.class_name}</td>
                          <td className="text-right py-3 px-4 text-green-600">{subj.present}</td>
                          <td className="text-right py-3 px-4 text-red-600">{subj.absent}</td>
                          <td className="text-right py-3 px-4 text-yellow-600">{subj.late}</td>
                          <td className="text-right py-3 px-4 font-medium">
                            <span
                              className={
                                subj.attendance_percentage >= 75
                                  ? "text-green-600"
                                  : subj.attendance_percentage >= 50
                                  ? "text-yellow-600"
                                  : "text-red-600"
                              }
                            >
                              {subj.attendance_percentage.toFixed(1)}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex items-center justify-center py-12 text-gray-500">
                  <div className="text-center">
                    <BookOpen className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <p>No subject data available</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
