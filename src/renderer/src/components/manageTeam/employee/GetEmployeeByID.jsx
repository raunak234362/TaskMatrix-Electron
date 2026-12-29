// components/employee/GetEmployeeByID.jsx
import { useEffect, useState, useCallback, useMemo } from "react";
import { useSelector } from "react-redux";
import Service from "../../../api/Service";
import {
  EmployeeBankSalarySection,
  EmployeeFamilySection,
  EmployeeOverviewSection,
  EmployeeQualificationsProbationSection,
  EmployeeStatutoryDocumentsSection,
  HR_PRIVILEGED_ROLES,
  unwrapData,
} from "./EmployeeHRSections";
import {
  appendMonthlyTaskHoursToPdf,
  appendMonthlyTaskHoursToWorkbook,
  buildMonthlyTaskHoursReport
} from "./TaskHoursReport";
import ModularEmployeeTaskDrawer from "./EmployeeTaskDrawer";
import ModularDateRangeExportModal from "./DateRangeExportModal";
import InfoRow from "./InfoRow";
import {
  allocToSec,
  calcWorkedSec,
  COMPLETION_LABEL,
  secToHms,
  STATUS_META,
  statusMeta
} from "./employeeTaskUtils";
import {
  Loader2,
  AlertCircle,
  Clock,
  CheckCircle2,
  ListTodo,
  Zap,
  TrendingUp,
  CalendarDays,
  Filter,
  BarChart3,
  AlertTriangle,
  Search,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Tag,
  Layers,
  Edit2,
  Download,
  FileSpreadsheet,
  FileText as FilePdf,
  X,
  FileText,
  UserCheck,
  GraduationCap,
  Users,
  CreditCard,
  Landmark,
} from "lucide-react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { toast } from "react-toastify";
import Button from "../../fields/Button";
import EditEmployee from "./EditEmployee";
import { formatDateTime } from "../../../utils/dateUtils";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  AreaChart,
  Area
} from "recharts";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const getTaskDate = (task) => new Date(task.created_on || task.createdAt || task.created_at);

const getTaskProjectName = (task) =>
  String(task.project?.name || task.project?.projectName || task.projectName || "Unassigned Project");

const getTaskProjectId = (task) =>
  String(task.project_id || task.project?.id || task.project?._id || getTaskProjectName(task));

const cleanReportText = (value) =>
  String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();

const getTaskMilestoneId = (task) =>
  task.mileStone_id ||
  task.mileStoneId ||
  task.milestoneId ||
  task.milestone_id ||
  task.milestone?.id ||
  task.milestone?._id ||
  task.mileStone?.id ||
  task.mileStone?._id;

const getMilestoneList = (response) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.data)) return response.data.data;
  if (Array.isArray(response?.milestones)) return response.milestones;
  return [];
};

const buildHoursSummary = (taskList) => {
  const projects = new Map();

  taskList.forEach((task) => {
    const projectId = getTaskProjectId(task);
    const projectName = getTaskProjectName(task);
    const assignedSec = allocToSec(task.allocatedHours || task.allocationLog?.allocatedHours);
    const workedSec = calcWorkedSec(task.workingHourTask);
    const project = projects.get(projectId) || {
      projectName,
      assignedSec: 0,
      workedSec: 0
    };
    project.assignedSec += assignedSec;
    project.workedSec += workedSec;
    projects.set(projectId, project);
  });

  return {
    projects: Array.from(projects.values()).sort((a, b) => a.projectName.localeCompare(b.projectName))
  };
};

const buildReworkSummary = (taskList) => taskList.flatMap((task) => {
  const sessions = Array.isArray(task.workingHourTask) ? task.workingHourTask : [];
  const reworkSessions = sessions.filter((session) => String(session.type || "").toUpperCase() === "REWORK");
  const isReworkTask = String(task.status || "").toUpperCase() === "REWORK" || reworkSessions.length > 0;
  if (!isReworkTask) return [];

  const reworkSec = reworkSessions.length > 0
    ? calcWorkedSec(reworkSessions)
    : calcWorkedSec(sessions);
  return [{
    taskNumber: task.taskNumber || task.task_number || task.number || task.id || task._id || "—",
    taskName: cleanReportText(task.name || task.description || "—"),
    projectName: getTaskProjectName(task),
    assignedSec: allocToSec(task.allocatedHours || task.allocationLog?.allocatedHours),
    reworkSec
  }];
});

const createMonthlyTaskHoursReport = (taskList, milestonesByProject) =>
  buildMonthlyTaskHoursReport(taskList, {
    milestonesByProject,
    getTaskDate,
    getTaskProjectId,
    getTaskProjectName,
    getTaskMilestoneId,
    allocToSec,
    calcWorkedSec,
    cleanReportText
  });

const getReportPeriod = (scope, selectedMonth, selectedYear, fromDate = "", toDate = "") => {
  const now = new Date();
  let start = null;
  let end = null;
  let label = "All Time";

  if (scope === "range" || scope === "custom") {
    start = fromDate ? new Date(`${fromDate}T00:00:00`) : null;
    end = toDate ? new Date(`${toDate}T23:59:59.999`) : null;
    label = fromDate && toDate ? `${fromDate} to ${toDate}` : fromDate ? `From ${fromDate}` : `Until ${toDate}`;
  } else if (["last30", "last60", "last90"].includes(scope)) {
    const days = Number(scope.slice(4));
    start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - days + 1);
    end = now;
    label = `Last ${days} Days`;
  } else if (scope === "quarter") {
    const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
    start = new Date(now.getFullYear(), quarterStartMonth, 1);
    end = now;
    label = `Q${Math.floor(now.getMonth() / 3) + 1} ${now.getFullYear()}`;
  } else if (scope === "month") {
    start = new Date(selectedYear, selectedMonth - 1, 1);
    end = new Date(selectedYear, selectedMonth, 0, 23, 59, 59, 999);
    label = `${new Date(0, selectedMonth - 1).toLocaleString("default", { month: "long" })} ${selectedYear}`;
  } else if (scope === "year") {
    start = new Date(selectedYear, 0, 1);
    end = new Date(selectedYear, 11, 31, 23, 59, 59, 999);
    label = `Year ${selectedYear}`;
  }

  return { start, end, label };
};

const shouldShowMonthlyHours = (scope, start, end) => {
  if (["last30", "last60", "last90", "quarter", "month", "year"].includes(scope)) {
    return true;
  }
  if (scope !== "range" && scope !== "custom") return false;
  if (!start && !end) return false;

  const rangeStart = start || end;
  const rangeEnd = end || new Date();
  if (!start && end) return true;
  return rangeEnd.getTime() - rangeStart.getTime() >= 29 * 24 * 60 * 60 * 1000;
};

// Calculate EPS Score breakdown for any list of tasks (used for custom date range reports)
const calculateEPSForTasks = (taskList) => {
  if (!taskList || taskList.length === 0) {
    return {
      score: 0,
      completionScore: 0,
      disciplineScore: 0,
      sessionQualityScore: 0,
      underutilizedScore: 0,
      reworkScore: 0,
      overrunScore: 0
    };
  }

  let completedTasks = 0;
  let overrunCount = 0;
  let underutilizedCount = 0;
  let reworkTasks = 0;
  let flagsCount = 0;
  let totalIdlePercent = 0;
  let validSessionTasks = 0;

  const completedStatuses = ["COMPLETED", "VALIDATE_COMPLETE", "COMPLETE", "COMPLETE_OTHER"];

  taskList.forEach((t) => {
    const statusUpper = String(t.status || "").toUpperCase();
    const isCompleted = completedStatuses.includes(statusUpper);
    if (isCompleted) completedTasks++;

    const allocatedSec = allocToSec(t.allocatedHours || t.allocationLog?.allocatedHours);
    const workedSec = calcWorkedSec(t.workingHourTask);

    if (isCompleted && allocatedSec > 0 && workedSec > allocatedSec) overrunCount++;
    if (isCompleted && allocatedSec > 0 && workedSec < allocatedSec * 0.6) underutilizedCount++;

    const hasRework = statusUpper === "REWORK" || (t.workingHourTask || []).some(w => String(w.type || "").toUpperCase() === "REWORK");
    if (hasRework) reworkTasks++;

    if (t.autoCloseActionTaken) flagsCount += 5;
    if (t.workingHourTask && t.workingHourTask.length > 5) flagsCount += 1;

    if (t.workingHourTask && t.workingHourTask.length > 0) {
      const sessions = [...t.workingHourTask].filter(s => s.started_at).sort((a, b) => new Date(a.started_at) - new Date(b.started_at));
      if (sessions.length > 0) {
        const firstStart = new Date(sessions[0].started_at).getTime();
        const lastEnd = sessions[sessions.length - 1].ended_at ? new Date(sessions[sessions.length - 1].ended_at).getTime() : Date.now();
        const wallTime = (lastEnd - firstStart) / 1000;
        const activeTime = sessions.reduce((s, wh) => s + (Number(wh.duration_seconds) || 0), 0);
        if (wallTime > 0 && activeTime > 0) {
          const idle = Math.max(0, wallTime - activeTime);
          totalIdlePercent += idle / wallTime;
          validSessionTasks++;
        }
      }
    }
  });

  const completionScore = taskList.length > 0 ? (completedTasks / taskList.length) * 100 : 0;
  const overrunScore = completedTasks > 0 ? Math.max(0, 100 - (overrunCount / completedTasks) * 100) : 100;
  const underutilizedScore = completedTasks > 0 ? Math.max(0, 100 - (underutilizedCount / completedTasks) * 100) : 100;
  const reworkScore = taskList.length > 0 ? Math.max(0, 100 - (reworkTasks / taskList.length) * 100) : 100;
  const disciplineScore = Math.max(0, 100 - flagsCount);
  const avgIdlePct = validSessionTasks > 0 ? totalIdlePercent / validSessionTasks : 0;
  const sessionQualityScore = Math.max(0, 100 - avgIdlePct * 100);

  const score = (
    completionScore * 0.25 +
    overrunScore * 0.20 +
    underutilizedScore * 0.10 +
    reworkScore * 0.20 +
    disciplineScore * 0.15 +
    sessionQualityScore * 0.10
  );

  return {
    score,
    completionScore,
    disciplineScore,
    sessionQualityScore,
    underutilizedScore,
    reworkScore,
    overrunScore
  };
};

// ─── StatCard ────────────────────────────────────────────────────────────────

const StatCard = ({ icon: Icon, label, value, sub, accentColor = "bg-green-600" }) => (
  <div className="flex items-center gap-3 px-4 py-3 group">
    <div className={`w-1 self-stretch rounded-full ${accentColor} opacity-70 shrink-0`} />
    <div className="min-w-0">
      <p className="text-[10px] font-semibold text-black/50 uppercase tracking-wider mb-0.5">{label}</p>
      <p className="text-xl font-bold text-black leading-none">{value}</p>
      {sub && <p className="text-[10px] text-black/40 font-medium mt-1">{sub}</p>}
    </div>
  </div>
);

// ─── TaskRow ─────────────────────────────────────────────────────────────────

const TaskRow = ({ task }) => {
  const [expanded, setExpanded] = useState(false);
  const meta = statusMeta(task.status);

  const assignedSec = allocToSec(task.allocatedHours || task.allocationLog?.allocatedHours);
  const workedSec = calcWorkedSec(task.workingHourTask);
  const efficiency = assignedSec > 0 ? Math.round((workedSec / assignedSec) * 100) : null;
  const isOverrun = assignedSec > 0 && workedSec > assignedSec;

  const sessions = task.workingHourTask || [];

  return (
    <div
      className={`border rounded-none overflow-hidden transition-all duration-200 ${isOverrun ? "border-red-700 bg-red-50/10" : "border-black bg-white"
        }`}
    >
      {/* Main Row */}
      <div
        className="flex items-start justify-between p-4 cursor-pointer hover:bg-green-50/20 transition-colors gap-4"
        onClick={() => setExpanded((p) => !p)}
      >
        {/* Left */}
        <div className="flex-1 min-w-0">
          <p className="text-md font-bold text-black leading-snug">
            {task.name || "Untitled Task"}
          </p>
          {task.description && task.description !== task.name && (
            <p className="text-sm text-black font-medium mt-0.5 line-clamp-1">{task.description}</p>
          )}

          <div className="flex items-center gap-3 mt-2 flex-wrap">
            {task.created_on && (
              <span className="inline-flex items-center gap-1 text-sm text-black font-bold uppercase">
                <CalendarDays className="w-3 h-3 text-black" />
                {new Date(task.created_on).toLocaleDateString("en-US", {
                  day: "2-digit", month: "2-digit", year: "numeric",
                })}
              </span>
            )}
            {task.project?.name && (
              <span className="text-sm font-bold text-black uppercase truncate max-w-[200px]">
                📁 {task.project.name}
              </span>
            )}
            {task.wbsType && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-black uppercase">
                <Layers className="w-3 h-3 text-black" />
                {task.wbsType}
              </span>
            )}
            {task.Stage && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-purple-700 uppercase">
                <Tag className="w-3 h-3 text-purple-700" />
                {task.Stage}
              </span>
            )}
          </div>
        </div>

        {/* Right */}
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <span
            className={`text-[10px] font-bold uppercase px-3 py-0.5 rounded-none border ${meta.color.replace(/rounded-full/g, 'rounded-none')}`}
          >
            {meta.label}
          </span>

          <div className="text-right space-y-0.5">
            <p className="text-sm text-black font-bold uppercase">
              Assigned:{" "}
              <span className="text-black">{secToHms(assignedSec)}</span>
            </p>
            <p className={`text-sm font-bold uppercase ${isOverrun ? "text-red-700" : "text-black"}`}>
              Worked:{" "}
              <span className={` ${isOverrun ? "text-red-700" : "text-black"}`}>
                {secToHms(workedSec)}
              </span>
            </p>
          </div>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-black mt-1" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-black mt-1" />
          )}
        </div>
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className="border-t border-black bg-gray-50/60 animate-in slide-in-from-top-1 fade-in duration-150">
          {/* Meta Grid */}
          <div className="px-4 py-3 grid grid-cols-2 md:grid-cols-4 gap-3 border-b border-black">
            <DetailCell label="Priority" value={task.priority != null ? `P${task.priority}` : "—"} />
            <DetailCell
              label="Completion"
              value={COMPLETION_LABEL[task.LineItemCompletion] || task.LineItemCompletion || "—"}
            />
            {task.due_date && (
              <DetailCell
                label="Due Date"
                value={new Date(task.due_date).toLocaleDateString("en-US", {
                  day: "2-digit", month: "2-digit", year: "numeric",
                })}
              />
            )}
            {task.updatedAt && (
              <DetailCell
                label="Last Updated"
                value={new Date(task.updatedAt).toLocaleDateString("en-US", {
                  day: "2-digit", month: "2-digit", year: "numeric",
                })}
              />
            )}
            {task.project?.manager && (
              <DetailCell
                label="Manager"
                value={`${task.project.manager.firstName || ""} ${task.project.manager.lastName || ""}`.trim() || "—"}
              />
            )}
          </div>

          {/* Work Sessions */}
          {sessions.length > 0 && (
            <div className="px-4 py-3">
              <p className="text-[9px] font-bold text-black uppercase mb-2">
                Work Sessions ({sessions.length})
              </p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {sessions.map((s, i) => (
                  <div
                    key={s.id || i}
                    className="flex items-center justify-between bg-white rounded-none px-3 py-2 border border-black text-[11px]"
                  >
                    <div className="flex items-center gap-2 text-black font-bold">
                      <span className="w-5 h-5 rounded-none bg-green-50 text-black border border-black flex items-center justify-center text-[9px] font-bold shrink-0">
                        {i + 1}
                      </span>
                      <span>
                        {s.started_at
                          ? new Date(s.started_at).toLocaleString("en-GB", {
                            day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
                          })
                          : "—"}
                      </span>
                      <span className="text-black/40">→</span>
                      <span>
                        {s.ended_at
                          ? new Date(s.ended_at).toLocaleString("en-GB", {
                            day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
                          })
                          : "In Progress"}
                      </span>
                    </div>
                    <span className="font-bold text-black shrink-0 ml-4">
                      {secToHms(Number(s.duration_seconds) || 0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const DetailCell = ({ label, value }) => (
  <div>
    <p className="text-[9px] font-bold text-black uppercase mb-0.5">{label}</p>
    <p className="text-xs font-medium text-black">{value}</p>
  </div>
);

import { createPortal } from "react-dom";

// ─── Main Component ───────────────────────────────────────────────────────────

const GetEmployeeByID = ({ id, onClose }) => {
  const currentUser = useSelector((state) => state.userInfo?.userDetail);
  const [employee, setEmployee] = useState(null);
  const [hrProfile, setHrProfile] = useState(null);
  const [onboardingStatus, setOnboardingStatus] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editModel, setEditModel] = useState(null);
  const [editInitialTab, setEditInitialTab] = useState("account");

  // EPS
  const [epsData, setEpsData] = useState(null);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [epsLoading, setEpsLoading] = useState(false);

  // EPS Trend
  const [trendData, setTrendData] = useState([]);
  const [showTrend, setShowTrend] = useState(false);
  const [trendLoading, setTrendLoading] = useState(false);

  // Tasks
  const [allTasks, setAllTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [taskSearch, setTaskSearch] = useState("");
  const [taskStatusFilter, setTaskStatusFilter] = useState("ALL");
  const [taskDateFrom, setTaskDateFrom] = useState("");
  const [taskDateTo, setTaskDateTo] = useState("");
  const [taskPage, setTaskPage] = useState(1);
  const [taskProjectFilter, setTaskProjectFilter] = useState("ALL");
  const [selectedTask, setSelectedTask] = useState(null);
  const TASKS_PER_PAGE = 15;

  const userRole = sessionStorage.getItem("userRole")?.toLowerCase() || "";
  const normalizedRole = (sessionStorage.getItem("userRole") || "")
    .toUpperCase()
    .trim()
    .replace(/[\s-]+/g, "_");
  const isHrPrivileged = HR_PRIVILEGED_ROLES.includes(normalizedRole);
  const isHrOrAdmin = ["ADMIN", "SYSTEM_ADMIN", "HUMAN_RESOURCE"].includes(normalizedRole);
  const isSelf = Boolean(currentUser?.id && id && String(currentUser.id) === String(id));
  const canViewHrSections = isHrPrivileged || isSelf;
  const canEditSelfOrHr = isHrOrAdmin;

  // ── Fetchers ────────────────────────────────────────────────────────────────

  const fetchEmployee = useCallback(async () => {
    if (!id) { setError("Invalid employee ID"); setLoading(false); return; }
    try {
      setLoading(true); setError(null);
      const [userRes, profileRes, onboardingRes] = await Promise.all([
        Service.FetchEmployeeByID(id),
        Service.GetEmployeeProfile(id).catch(() => null),
        Service.GetEmployeeOnboardingStatus(id).catch(() => null),
      ]);
      setEmployee(userRes?.data?.user || null);
      setHrProfile(unwrapData(profileRes));
      setOnboardingStatus(unwrapData(onboardingRes));
    } catch (err) {
      setError("Failed to load employee");
      console.error(err);
    } finally { setLoading(false); }
  }, [id]);

  const fetchEPS = useCallback(async () => {
    if (!id) return;
    try {
      setEpsLoading(true);
      const res = await Service.GetEmployeeEPS({ employeeId: id, year: selectedYear, month: selectedMonth });
      setEpsData(res?.data || res);
    } catch (err) {
      console.error(err); setEpsData(null);
    } finally { setEpsLoading(false); }
  }, [id, selectedYear, selectedMonth]);

  const fetchMonthlyTrend = useCallback(async () => {
    if (!id) return;
    try {
      setTrendLoading(true);
      setShowTrend(true);

      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;

      let monthsToFetch = 12;
      if (selectedYear === currentYear) {
        monthsToFetch = currentMonth;
      } else if (selectedYear > currentYear) {
        monthsToFetch = 0;
      }

      const months = Array.from({ length: monthsToFetch }, (_, i) => i + 1);

      const promises = months.map(m =>
        Service.GetEmployeeEPS({ employeeId: id, year: selectedYear, month: m })
          .then(res => ({
            month: new Date(0, m - 1).toLocaleString("default", { month: "short" }),
            score: Number(res?.score || res?.data?.score || 0)
          }))
          .catch(() => ({
            month: new Date(0, m - 1).toLocaleString("default", { month: "short" }),
            score: 0
          }))
      );

      const results = await Promise.all(promises);
      setTrendData(results);
    } catch (err) {
      console.error("Trend fetch error:", err);
      toast.error("Failed to fetch efficiency trend");
    } finally {
      setTrendLoading(false);
    }
  }, [id, selectedYear]);

  const fetchAllTasks = useCallback(async () => {
    if (!id) return;
    try {
      setTasksLoading(true);
      const res = await Service.GetAllTaskByUserID(id);
      // API returns { status: "success", data: [...] }
      const list = res?.data ?? res;
      setAllTasks(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error(err); setAllTasks([]);
    } finally { setTasksLoading(false); }
  }, [id]);

  useEffect(() => { fetchEmployee(); }, [fetchEmployee]);
  useEffect(() => { fetchEPS(); }, [fetchEPS]);
  useEffect(() => { fetchAllTasks(); }, [fetchAllTasks]);

  // ── Derived stats (all tasks) ────────────────────────────────────────────────

  const stats = useMemo(() => {
    const projNames = new Set();
    const projectSet = new Set();

    allTasks.forEach((t) => {
      if (t.project_id) projectSet.add(t.project_id);
      if (t.project?.name || t.project?.projectName || t.projectName) {
        projNames.add(getTaskProjectName(t));
      }
    });

    const totalAssignedSec = allTasks.reduce(
      (s, t) => s + allocToSec(t.allocatedHours || t.allocationLog?.allocatedHours), 0
    );
    const totalWorkedSec = allTasks.reduce(
      (s, t) => s + calcWorkedSec(t.workingHourTask), 0
    );
    const completed = allTasks.filter(
      (t) => t.status === "COMPLETED" || t.status === "COMPLETE" || t.status === "VALIDATE_COMPLETE"
    ).length;
    const inProgress = allTasks.filter((t) => t.status === "IN_PROGRESS").length;
    const overrunCount = allTasks.filter((t) => {
      const a = allocToSec(t.allocatedHours || t.allocationLog?.allocatedHours);
      const w = calcWorkedSec(t.workingHourTask);
      return a > 0 && w > a;
    }).length;
    const efficiency = totalAssignedSec > 0
      ? Math.round((totalWorkedSec / totalAssignedSec) * 100)
      : 0;
    const reworkTasks = buildReworkSummary(allTasks);

    return {
      totalAssignedSec,
      totalWorkedSec,
      completed,
      inProgress,
      overrunCount,
      reworkTasks,
      reworkTaskCount: reworkTasks.length,
      reworkWorkedSec: reworkTasks.reduce((total, task) => total + task.reworkSec, 0),
      efficiency,
      projectCount: projectSet.size,
      projectNames: Array.from(projNames)
    };
  }, [allTasks]);

  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showDateRangeModal, setShowDateRangeModal] = useState(false);
  const [dateRangeExportFormat, setDateRangeExportFormat] = useState("pdf");

  const computeStatsForExport = (taskList) => {
    const totalAssignedSec = taskList.reduce(
      (s, t) => s + allocToSec(t.allocatedHours || t.allocationLog?.allocatedHours), 0
    );
    const totalWorkedSec = taskList.reduce(
      (s, t) => s + calcWorkedSec(t.workingHourTask), 0
    );
    const completedCount = taskList.filter(
      (t) => t.status === "COMPLETED" || t.status === "COMPLETE" || t.status === "VALIDATE_COMPLETE"
    ).length;
    const overrunCount = taskList.filter((t) => {
      const a = allocToSec(t.allocatedHours || t.allocationLog?.allocatedHours);
      const w = calcWorkedSec(t.workingHourTask);
      return a > 0 && w > a;
    }).length;

    const epsObj = calculateEPSForTasks(taskList);

    return {
      totalAssignedSec,
      totalWorkedSec,
      completedCount,
      overrunCount,
      totalTasks: taskList.length,
      eps: epsObj
    };
  };

  const generatePdfReport = (
    dataToExport,
    scope,
    fromDate = "",
    toDate = "",
    milestonesByProject = new Map()
  ) => {
    try {
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const employeeName = `${employee.firstName || ""} ${employee.middleName || ""} ${employee.lastName || ""}`.trim();
      const generatedDateStr = new Date().toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });

      const reportPeriod = getReportPeriod(
        scope,
        selectedMonth,
        selectedYear,
        fromDate || taskDateFrom,
        toDate || taskDateTo
      );
      const periodText = reportPeriod.label;

      const exportStats = computeStatsForExport(dataToExport);
      const hoursSummary = buildHoursSummary(dataToExport);
      const reworkSummary = buildReworkSummary(dataToExport);
      const monthlyTaskHoursReport = createMonthlyTaskHoursReport(dataToExport, milestonesByProject);
      const includeMonthlyHours = shouldShowMonthlyHours(
        scope,
        reportPeriod.start,
        reportPeriod.end
      );

      const eps = (epsData && (scope === "month" || scope === "year"))
        ? {
          score: Number(epsData.score || 0),
          completionScore: Number(epsData.components?.completionScore || 0),
          disciplineScore: Number(epsData.components?.disciplineScore || 0),
          sessionQualityScore: Number(epsData.components?.sessionQualityScore || 0),
          underutilizedScore: Number(epsData.components?.underutilizedScore || 0),
          reworkScore: Number(epsData.components?.reworkScore || 0),
          overrunScore: Number(epsData.components?.overrunScore || 0)
        }
        : exportStats.eps;

      // Header Banner
      doc.setFillColor(22, 163, 74);
      doc.rect(0, 0, 210, 24, "F");

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(15);
      doc.setFont("helvetica", "bold");
      doc.text("TASKMATRIX", 14, 14);

      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text("PERFORMANCE REPORT", 58, 14);

      doc.setFontSize(8);
      doc.text(`Generated: ${generatedDateStr}`, 196, 14, { align: "right" });

      let y = 30;

      // Employee Info Box (Matching Image 1)
      doc.setDrawColor(22, 163, 74);
      doc.setFillColor(240, 253, 244);
      doc.roundedRect(14, y, 182, 32, 2, 2, "FD");

      doc.setTextColor(17, 24, 39);
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text(employeeName.toUpperCase(), 18, y + 8);

      doc.setFontSize(8.5);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(22, 163, 74);
      doc.text(`${(employee.designation || "EMPLOYEE").toUpperCase()}  •  STATUS: ${employee.isActive ? "ACTIVE" : "INACTIVE"}`, 18, y + 14);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(75, 85, 99);
      doc.text(`Username: ${employee.username || "—"}   |   Email: ${employee.email || "—"}   |   Phone: ${employee.phone || "—"}`, 18, y + 21);
      
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text(`REPORT PERIOD: ${periodText.toUpperCase()}`, 18, y + 27);

      y += 38;

      // Section 1: EPS Scores (Image 1)
      doc.setFontSize(10.5);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text("1. EMPLOYEE PERFORMANCE SCORE (EPS)", 14, y);
      y += 4;

      const epsPillars = [
        ["Task Completion Rate", eps.completionScore, 25, (score) => score, "Completed tasks"],
        ["Overrun Behavior", eps.overrunScore, 20, (score) => 100 - score, "Tasks over allocation"],
        ["Underutilization Behavior", eps.underutilizedScore, 10, (score) => 100 - score, "Tasks under 60% allocation"],
        ["Rework Frequency", eps.reworkScore, 20, (score) => 100 - score, "Tasks needing rework"],
        ["Time Discipline", eps.disciplineScore, 15, (score) => 100 - score, "Discipline penalties"],
        ["Session Quality", eps.sessionQualityScore, 10, (score) => 100 - score, "Average idle time"],
      ];
      const epsColumns = ["Score Pillar", "Observed Metric", "Score / 100", "Weight", "EPS Contribution"];
      const epsRows = [
        ["OVERALL EPS SCORE", "—", eps.score.toFixed(2), "100%", `${eps.score.toFixed(2)} points`],
        ...epsPillars.map(([label, scoreValue, weight, metric, metricLabel]) => {
          const score = Number(scoreValue || 0);
          return [label, `${Math.max(0, Math.min(100, metric(score))).toFixed(2)}% ${metricLabel}`, score.toFixed(2), `${weight}%`, `${(score * weight / 100).toFixed(2)} points`];
        })
      ];

      autoTable(doc, {
        head: [epsColumns],
        body: epsRows,
        startY: y,
        theme: "grid",
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [22, 163, 74], textColor: [255, 255, 255], fontStyle: "bold" },
        didParseCell: (data) => {
          if (data.section === "body" && data.row.index === 0) {
            data.cell.styles.fontStyle = "bold";
            data.cell.styles.fillColor = [240, 253, 244];
            if (data.column.index === 1) {
              data.cell.styles.textColor = [22, 163, 74];
            }
          }
        },
        margin: { left: 14, right: 14 },
      });

      y = (doc.lastAutoTable?.finalY || y + 50) + 8;

      // Section 2: Task Summary KPIs (Image 1)
      doc.setFontSize(10.5);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text("2. TASK PERFORMANCE SUMMARY", 14, y);
      y += 4;

      const kpiHeaders = ["Total Tasks", "Assigned Hours", "Worked Hours", "Completed Tasks", "Overrun Tasks"];
      const kpiBody = [[
        `${exportStats.totalTasks}`,
        `${Math.floor(exportStats.totalAssignedSec / 3600)}H (${secToHms(exportStats.totalAssignedSec)})`,
        `${Math.floor(exportStats.totalWorkedSec / 3600)}H (${secToHms(exportStats.totalWorkedSec)})`,
        `${exportStats.completedCount} (${exportStats.totalTasks > 0 ? Math.round((exportStats.completedCount / exportStats.totalTasks) * 100) : 0}%)`,
        `${exportStats.overrunCount}`
      ]];

      autoTable(doc, {
        head: [kpiHeaders],
        body: kpiBody,
        startY: y,
        theme: "grid",
        styles: { fontSize: 8, cellPadding: 3, halign: "center" },
        headStyles: { fillColor: [31, 41, 55], textColor: [255, 255, 255], fontStyle: "bold" },
        margin: { left: 14, right: 14 },
      });

      y = (doc.lastAutoTable?.finalY || y + 20) + 8;

      const extraHoursSec = dataToExport.reduce((total, task) => {
        const assignedSec = allocToSec(task.allocatedHours || task.allocationLog?.allocatedHours);
        const workedSec = calcWorkedSec(task.workingHourTask);
        return total + Math.max(0, workedSec - assignedSec);
      }, 0);
      const hoursEfficiency = exportStats.totalAssignedSec > 0
        ? (exportStats.totalWorkedSec / exportStats.totalAssignedSec) * 100
        : 0;
      const projectCount = new Set(dataToExport.map(getTaskProjectId)).size;
      autoTable(doc, {
        head: [["Hours Efficiency (Worked ÷ Assigned)", "Extra Hours Taken", "Total Projects"]],
        body: [[`${hoursEfficiency.toFixed(2)}%`, secToHms(extraHoursSec), `${projectCount}`]],
        startY: y,
        theme: "grid",
        styles: { fontSize: 8, cellPadding: 3, halign: "center" },
        headStyles: { fillColor: [31, 41, 55], textColor: [255, 255, 255], fontStyle: "bold" },
        margin: { left: 14, right: 14 },
      });

      y = (doc.lastAutoTable?.finalY || y + 20) + 8;

      doc.setFontSize(10.5);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text("3. PROJECT HOURS SUMMARY", 14, y);
      y += 4;

      autoTable(doc, {
        head: [["Project", "Assigned Hours", "Worked Hours"]],
        body: hoursSummary.projects.map((project) => [
          project.projectName,
          secToHms(project.assignedSec),
          secToHms(project.workedSec)
        ]),
        startY: y,
        theme: "striped",
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [22, 163, 74], textColor: [255, 255, 255], fontStyle: "bold" },
        margin: { left: 14, right: 14 }
      });

      y = (doc.lastAutoTable?.finalY || y + 20) + 8;

      doc.setFontSize(10.5);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text("4. TASKS & WBS TYPE — FULL REPORT PERIOD", 14, y);
      y += 4;
      autoTable(doc, {
        head: [["Project", "Task", "WBS Type", "Assigned", "Worked", "Extra"]],
        body: dataToExport.map((task) => {
          const assignedSec = allocToSec(task.allocatedHours || task.allocationLog?.allocatedHours);
          const workedSec = calcWorkedSec(task.workingHourTask);
          return [
            getTaskProjectName(task),
            cleanReportText(task.name || task.description || "—"),
            String(task.wbsType || "Other activities"),
            secToHms(assignedSec),
            secToHms(workedSec),
            secToHms(Math.max(0, workedSec - assignedSec))
          ];
        }),
        startY: y,
        theme: "striped",
        styles: { fontSize: 6.5, cellPadding: 1.5, overflow: "linebreak" },
        headStyles: { fillColor: [22, 163, 74], textColor: [255, 255, 255], fontStyle: "bold" },
        columnStyles: { 0: { cellWidth: 34 }, 1: { cellWidth: 62 }, 2: { cellWidth: 34 }, 3: { cellWidth: 17 }, 4: { cellWidth: 17 }, 5: { cellWidth: 17 } },
        margin: { left: 14, right: 14 }
      });

      y = (doc.lastAutoTable?.finalY || y + 20) + 8;

      if (reworkSummary.length > 0) {
        doc.setFontSize(10.5);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(17, 24, 39);
        doc.text("5. REWORK TASKS & HOURS", 14, y);
        y += 4;
        const totalReworkSec = reworkSummary.reduce((total, task) => total + task.reworkSec, 0);
        autoTable(doc, {
          head: [["Rework Task Count", "Total Rework Hours"]],
          body: [[String(reworkSummary.length), secToHms(totalReworkSec)]],
          startY: y,
          theme: "grid",
          styles: { fontSize: 8, cellPadding: 3, halign: "center" },
          headStyles: { fillColor: [31, 41, 55], textColor: [255, 255, 255], fontStyle: "bold" },
          margin: { left: 14, right: 14 }
        });
        y = (doc.lastAutoTable?.finalY || y + 20) + 3;
        autoTable(doc, {
          head: [["Task Number", "Task", "Project", "Assigned", "Rework Hours"]],
          body: reworkSummary.map((task) => [task.taskNumber, task.taskName, task.projectName, secToHms(task.assignedSec), secToHms(task.reworkSec)]),
          startY: y,
          theme: "striped",
          styles: { fontSize: 7, cellPadding: 2, overflow: "linebreak" },
          headStyles: { fillColor: [22, 163, 74], textColor: [255, 255, 255], fontStyle: "bold" },
          columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 57 }, 2: { cellWidth: 45 }, 3: { cellWidth: 22 }, 4: { cellWidth: 22 } },
          margin: { left: 14, right: 14 }
        });
        y = (doc.lastAutoTable?.finalY || y + 20) + 8;
      }

      if (y > 270) {
        doc.addPage();
        y = 20;
      }

      if (includeMonthlyHours && monthlyTaskHoursReport.projectHours.length > 0) {
        y = appendMonthlyTaskHoursToPdf(doc, monthlyTaskHoursReport, {
          startY: y,
          secToHms
        });
      }

      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(156, 163, 175);
        doc.text(`Page ${i} of ${pageCount}`, 196, 290, { align: "right" });
        doc.text(`TaskMatrix Performance Report — ${employeeName}`, 14, 290);
      }

      const fileName = `Performance_Report_${employeeName.replace(/\s+/g, "_")}_${periodText.replace(/[^a-zA-Z0-9]/g, "_")}.pdf`;
      doc.save(fileName);
      toast.success("Performance report PDF generated successfully!");
    } catch (err) {
      console.error("PDF Generation Error:", err);
      toast.error("Failed to generate PDF report");
    }
  };

  const generateExcelReport = (
    dataToExport,
    scope,
    fromDate = "",
    toDate = "",
    milestonesByProject = new Map()
  ) => {
    try {
      const employeeName = `${employee.firstName || ""} ${employee.middleName || ""} ${employee.lastName || ""}`.trim();
      const exportStats = computeStatsForExport(dataToExport);

      const eps = (epsData && (scope === "month" || scope === "year"))
        ? {
          score: Number(epsData.score || 0),
          completionScore: Number(epsData.components?.completionScore || 0),
          disciplineScore: Number(epsData.components?.disciplineScore || 0),
          sessionQualityScore: Number(epsData.components?.sessionQualityScore || 0),
          underutilizedScore: Number(epsData.components?.underutilizedScore || 0),
          reworkScore: Number(epsData.components?.reworkScore || 0),
          overrunScore: Number(epsData.components?.overrunScore || 0)
        }
        : exportStats.eps;

      const reportPeriod = getReportPeriod(
        scope,
        selectedMonth,
        selectedYear,
        fromDate || taskDateFrom,
        toDate || taskDateTo
      );
      const periodText = reportPeriod.label;
      const hoursSummary = buildHoursSummary(dataToExport);
      const monthlyTaskHoursReport = createMonthlyTaskHoursReport(dataToExport, milestonesByProject);
      const includeMonthlyHours = shouldShowMonthlyHours(scope, reportPeriod.start, reportPeriod.end);

      const summaryRows = [
        { Field: "EMPLOYEE PERFORMANCE & TASK REPORT", Value: "" },
        { Field: "Employee Name", Value: employeeName },
        { Field: "Designation", Value: employee.designation || "N/A" },
        { Field: "Email", Value: employee.email || "N/A" },
        { Field: "Phone", Value: employee.phone || "N/A" },
        { Field: "Report Period", Value: periodText },
        { Field: "", Value: "" },
        { Field: "EMPLOYEE PERFORMANCE SCORES (EPS)", Value: "" },
        { Field: "Overall EPS Score", Value: eps.score.toFixed(2) },
        { Field: "Completion Score", Value: eps.completionScore.toFixed(2) },
        { Field: "Discipline Score", Value: eps.disciplineScore.toFixed(2) },
        { Field: "Session Quality Score", Value: eps.sessionQualityScore.toFixed(2) },
        { Field: "Underutilized Score", Value: eps.underutilizedScore.toFixed(2) },
        { Field: "Rework Score", Value: eps.reworkScore.toFixed(2) },
        { Field: "Overrun Score", Value: eps.overrunScore.toFixed(2) },
        { Field: "", Value: "" },
        { Field: "TASK PERFORMANCE SUMMARY", Value: "" },
        { Field: "Total Tasks", Value: exportStats.totalTasks },
        { Field: "Assigned Hours", Value: secToHms(exportStats.totalAssignedSec) },
        { Field: "Worked Hours", Value: secToHms(exportStats.totalWorkedSec) },
        { Field: "Completed Tasks", Value: exportStats.completedCount },
        { Field: "Overrun Tasks", Value: exportStats.overrunCount },
      ];

      const wb = XLSX.utils.book_new();
      const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
      XLSX.utils.book_append_sheet(wb, wsSummary, "Performance Summary");

      const projectRows = hoursSummary.projects.map((project) => ({
        "Project Name": project.projectName,
        "Assigned Hours": secToHms(project.assignedSec),
        "Worked Hours": secToHms(project.workedSec)
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(projectRows), "Project Hours");

      if (includeMonthlyHours) {
        appendMonthlyTaskHoursToWorkbook(wb, XLSX, monthlyTaskHoursReport, secToHms);
      }

      const fileName = `Performance_Report_${employeeName.replace(/\s+/g, "_")}_${periodText.replace(/[^a-zA-Z0-9]/g, "_")}.xlsx`;
      XLSX.writeFile(wb, fileName);
      toast.success("Excel report generated successfully!");
    } catch (err) {
      console.error("Excel Generation Error:", err);
      toast.error("Failed to generate Excel report");
    }
  };

  const handleExport = async (format, scope, customFrom = "", customTo = "") => {
    let dataToExport = [...allTasks];
    const fromStr = customFrom || taskDateFrom;
    const toStr = customTo || taskDateTo;
    const period = getReportPeriod(scope, selectedMonth, selectedYear, fromStr, toStr);

    dataToExport = dataToExport.filter((task) => {
      const taskDate = getTaskDate(task);
      if ((period.start || period.end) && Number.isNaN(taskDate.getTime())) return false;
      if (period.start && taskDate < period.start) return false;
      if (period.end && taskDate > period.end) return false;
      if (taskProjectFilter !== "ALL" && getTaskProjectName(task) !== taskProjectFilter) return false;
      if (taskStatusFilter !== "ALL" && task.status !== taskStatusFilter) return false;
      if (taskSearch.trim()) {
        const query = taskSearch.toLowerCase();
        return (
          (task.name || "").toLowerCase().includes(query) ||
          (task.description || "").toLowerCase().includes(query) ||
          getTaskProjectName(task).toLowerCase().includes(query) ||
          (task.wbsType || "").toLowerCase().includes(query)
        );
      }
      return true;
    });

    if (dataToExport.length === 0) {
      toast.error("No task data found for the selected period");
      setShowExportMenu(false);
      return;
    }

    const projectIds = Array.from(new Set(dataToExport
      .map((task) => task.project_id || task.project?.id || task.project?._id)
      .filter(Boolean)
      .map(String)));
    const milestonesByProject = new Map();
    let milestoneFetchFailed = false;
    await Promise.all(projectIds.map(async (projectId) => {
      try {
        const response = await Service.GetProjectMilestoneById(projectId);
        if (!response) {
          milestoneFetchFailed = true;
          return;
        }
        getMilestoneList(response).forEach((milestone) => {
          const milestoneId = milestone.id || milestone._id || milestone.milestoneId || milestone.mileStoneId;
          if (milestoneId) milestonesByProject.set(`${projectId}:${milestoneId}`, milestone);
        });
      } catch (error) {
        milestoneFetchFailed = true;
        console.error(`Failed to fetch milestones for project ${projectId}:`, error);
      }
    }));
    if (milestoneFetchFailed) {
      toast.warn("Report generated, but some milestone descriptions could not be loaded");
    }

    if (format === "excel") {
      generateExcelReport(dataToExport, scope, fromStr, toStr, milestonesByProject);
    } else if (format === "pdf_summary" || format === "pdf_overview") {
      generatePdfReport(dataToExport, scope, fromStr, toStr, milestonesByProject);
    } else {
      generatePdfReport(dataToExport, scope, fromStr, toStr, milestonesByProject);
    }
    setShowExportMenu(false);
  };

  // ── Filtered tasks ───────────────────────────────────────────────────────────

  const filteredTasks = useMemo(() => {
    let list = [...allTasks];
    if (taskProjectFilter !== "ALL") {
      list = list.filter((t) => (t.project?.name || "") === taskProjectFilter);
    }
    if (taskSearch.trim()) {
      const q = taskSearch.toLowerCase();
      list = list.filter(
        (t) =>
          (t.name || "").toLowerCase().includes(q) ||
          (t.description || "").toLowerCase().includes(q) ||
          (t.project?.name || "").toLowerCase().includes(q) ||
          (t.wbsType || "").toLowerCase().includes(q)
      );
    }
    if (taskStatusFilter !== "ALL") {
      list = list.filter((t) => t.status === taskStatusFilter);
    }
    if (taskDateFrom) {
      const from = new Date(taskDateFrom);
      list = list.filter((t) => t.created_on && new Date(t.created_on) >= from);
    }
    if (taskDateTo) {
      const to = new Date(taskDateTo + "T23:59:59");
      list = list.filter((t) => t.created_on && new Date(t.created_on) <= to);
    }
    list.sort((a, b) => new Date(b.created_on || b.createdAt || 0) - new Date(a.created_on || a.createdAt || 0));
    return list;
  }, [allTasks, taskSearch, taskStatusFilter, taskDateFrom, taskDateTo, taskProjectFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / TASKS_PER_PAGE));
  const pagedTasks = filteredTasks.slice((taskPage - 1) * TASKS_PER_PAGE, taskPage * TASKS_PER_PAGE);

  const uniqueStatuses = useMemo(() => {
    const s = new Set(allTasks.map((t) => t.status).filter(Boolean));
    return ["ALL", ...Array.from(s).sort()];
  }, [allTasks]);

  const handleModel = (emp, tab = "account") => {
    setEditInitialTab(tab);
    setEditModel(emp);
  };
  const handleModelClose = () => {
    setEditModel(null);
    setEditInitialTab("account");
  };

  // ── Guards ───────────────────────────────────────────────────────────────────

  if (loading) {
    return createPortal(
      <div className="fixed inset-0 z-[11000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
        <div className="flex items-center justify-center p-12 text-black bg-white rounded-none border-2 border-black shadow-xl">
          <Loader2 className="w-8 h-8 animate-spin mr-3 text-black" />
          <span className="text-sm font-bold uppercase text-black">Loading employee details...</span>
        </div>
      </div>,
      document.body
    );
  }
  if (error || !employee) {
    return createPortal(
      <div className="fixed inset-0 z-[11000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
        <div className="flex flex-col items-center justify-center p-12 text-red-600 bg-white rounded-none border-2 border-black shadow-xl gap-4">
          <div className="flex items-center">
            <AlertCircle className="w-8 h-8 mr-3 text-black" />
            <span className="text-sm font-bold uppercase text-black">{error || "Employee not found"}</span>
          </div>
          {onClose && (
            <button onClick={onClose} className="px-6 py-1.5 bg-red-50 text-black border-2 border-red-700/80 rounded-none hover:bg-red-100 transition-all font-bold text-sm uppercase shadow-sm cursor-pointer">Close</button>
          )}
        </div>
      </div>,
      document.body
    );
  }

  const isClientOrCdEmployee = [
    "CLIENT",
    "CLIENT_ADMIN",
    "CLIENT_PROJECT_COORDINATOR",
    "CLIENT_GENERAL_CONSTRUCTOR",
    "CLIENT_ESTIMATOR",
    "CLIENT_ACCOUNTANT",
    "CONNECTION_DESIGNER_ADMIN",
    "CONNECTION_DESIGNER_ENGINEER",
  ].includes(String(employee?.role || "").toUpperCase());

  const showEpsTab = employee?.role !== "CLIENT" && employee?.role !== "CLIENT_ADMIN";
  const showPerformanceTab = ![
    "client",
    "client_admin",
    "connection_designer_engineer",
    "connection_designer_admin",
  ].includes(userRole);
  const showHrSubTabs = !isClientOrCdEmployee && canViewHrSections;

  const sidebarTabs = [
    { key: "overview", label: "Overview & Profile", icon: UserCheck, visible: true },
    { key: "qualifications", label: "Qualifications", icon: GraduationCap, visible: showHrSubTabs },
    { key: "probation", label: "Probation", icon: Clock, visible: showHrSubTabs },
    { key: "family", label: "Family Members", icon: Users, visible: showHrSubTabs },
    { key: "statutory", label: "Statutory & Docs", icon: CreditCard, visible: showHrSubTabs },
    { key: "bankSalary", label: "Bank & Salary", icon: Landmark, visible: showHrSubTabs },
    { key: "performance", label: "EPS & Task Performance", icon: TrendingUp, visible: showEpsTab || showPerformanceTab },
  ].filter((t) => t.visible);

  // ── Render ───────────────────────────────────────────────────────────────────
  return createPortal(
    <div className="fixed inset-0 z-[11000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#fcfdfc] rounded-none shadow-2xl border border-gray-200 overflow-hidden animate-in fade-in zoom-in duration-200 w-full max-w-[95vw] mx-auto flex flex-col h-[95vh]">
        {/* Header matching ProjectHeader */}
        <header className="sticky top-0 z-30 bg-[#fcfdfc] flex flex-col md:flex-row md:items-start justify-between gap-4 p-6 pb-4 border-b border-gray-100 shrink-0">
          <div>
            <div className="flex flex-wrap items-center gap-4">
              <h2 className="text-lg md:text-2xl font-semibold text-gray-900 tracking-tight uppercase">
                {[employee.firstName, employee.middleName, employee.lastName].filter(Boolean).join(" ")}
              </h2>
              <span
                className={`px-4 py-1 border rounded-none font-bold text-xs uppercase tracking-tight inline-flex items-center justify-center ${
                  employee.isActive
                    ? "bg-green-50 text-green-800 border-green-600/60"
                    : "bg-red-50 text-red-800 border-red-600/60"
                }`}
              >
                {employee.isActive ? "Active" : "Inactive"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {hrProfile?.employeeCode && (
                <span className="px-4 py-1 bg-gray-200 text-black border border-gray-500 rounded-none font-bold text-xs uppercase tracking-tight shadow-sm inline-flex items-center justify-center">
                  EMP CODE: {hrProfile.employeeCode}
                </span>
              )}
              <span className="px-4 py-1 bg-blue-50 text-blue-800 border border-blue-600/60 rounded-none font-bold text-xs uppercase tracking-tight inline-flex items-center justify-center">
                {employee.designation || "EMPLOYEE PROFILE"}
              </span>
              {(employee.department?.name || hrProfile?.user?.department?.name) && (
                <span className="px-4 py-1 bg-gray-100 text-black border border-gray-400 rounded-none font-bold text-xs uppercase tracking-tight inline-flex items-center justify-center">
                  DEPT: {employee.department?.name || hrProfile?.user?.department?.name}
                </span>
              )}
              {hrProfile?.tenureLabel && (
                <span className="px-4 py-1 bg-green-50 text-green-800 border border-green-600/60 rounded-none font-bold text-xs uppercase tracking-tight inline-flex items-center justify-center">
                  TENURE: {hrProfile.tenureLabel}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:mt-1">
            {(userRole === "admin" || userRole === "deputy_manager" || userRole === "operation_executive" || userRole === "human_resource") && (
              <button
                onClick={() => handleModel(employee)}
                className="flex items-center gap-2 px-6 py-1.5 bg-green-50 text-black border-2 border-green-700/80 rounded-none hover:bg-green-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm cursor-pointer"
              >
                <Edit2 className="w-4 h-4 text-black" />
                Edit Profile
              </button>
            )}
            <button
              onClick={onClose}
              className="px-6 py-1.5 bg-red-50 text-black border-2 border-red-700/80 rounded-none hover:bg-red-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm cursor-pointer"
            >
              Close
            </button>
          </div>
        </header>

        {/* Scrollable Body with Left Sidebar matching GetProjectById */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            {/* Sidebar */}
            <div className="w-full lg:w-64 shrink-0 flex flex-row lg:flex-col gap-1 border-b lg:border-b-0 lg:border-r border-gray-100 pb-4 lg:pb-0 lg:pr-4 overflow-x-auto lg:overflow-x-visible sticky top-0 bg-[#fcfdfc] z-20 self-start no-scrollbar">
              {sidebarTabs.map(({ key, label, icon: TabIcon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`flex items-center gap-3 px-4 py-2.5 text-sm font-semibold tracking-normal rounded-none transition-all text-left cursor-pointer shrink-0 ${
                    activeTab === key
                      ? "bg-green-50 text-green-700 font-bold border-b-4 lg:border-b-0 lg:border-l-4 border-green-600 pl-3"
                      : "text-black hover:bg-gray-50 hover:text-black border-b-4 lg:border-b-0 lg:border-l-4 border-transparent"
                  }`}
                >
                  <TabIcon
                    className={`w-4 h-4 shrink-0 ${
                      activeTab === key ? "text-green-600" : "text-black"
                    }`}
                  />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* Right Tab Content */}
            <div className="flex-1 min-w-0 bg-white border border-gray-200 p-6 w-full space-y-8">
              {activeTab === "overview" && (
                <EmployeeOverviewSection
                  employee={employee}
                  profile={hrProfile}
                  onboardingStatus={onboardingStatus}
                  canEdit={
                    userRole === "admin" ||
                    userRole === "deputy_manager" ||
                    userRole === "operation_executive" ||
                    userRole === "human_resource"
                  }
                  onEditEmployee={() => handleModel(employee, hrProfile ? "account" : "hrProfile")}
                />
              )}

              {activeTab === "qualifications" && showHrSubTabs && (
                <EmployeeQualificationsProbationSection
                  userId={id}
                  profile={hrProfile}
                  canEditSelfOrHr={canEditSelfOrHr}
                  isHrPrivileged={isHrOrAdmin}
                  includeProbation={false}
                  onInitializeProfile={
                    isHrOrAdmin ? () => handleModel(employee, "hrProfile") : undefined
                  }
                  onProfileMutated={fetchEmployee}
                />
              )}

              {activeTab === "probation" && showHrSubTabs && (
                <EmployeeQualificationsProbationSection
                  userId={id}
                  profile={hrProfile}
                  canEditSelfOrHr={canEditSelfOrHr}
                  isHrPrivileged={isHrOrAdmin}
                  includeQualifications={false}
                  onInitializeProfile={
                    isHrOrAdmin ? () => handleModel(employee, "hrProfile") : undefined
                  }
                  onProfileMutated={fetchEmployee}
                />
              )}

              {activeTab === "family" && showHrSubTabs && (
                <EmployeeFamilySection
                  userId={id}
                  profile={hrProfile}
                  canEditSelfOrHr={canEditSelfOrHr}
                  onInitializeProfile={
                    isHrOrAdmin ? () => handleModel(employee, "hrProfile") : undefined
                  }
                />
              )}

              {activeTab === "statutory" && showHrSubTabs && (
                <EmployeeStatutoryDocumentsSection
                  userId={id}
                  profile={hrProfile}
                  canEditSelfOrHr={canEditSelfOrHr}
                  onInitializeProfile={
                    isHrOrAdmin ? () => handleModel(employee, "hrProfile") : undefined
                  }
                />
              )}

              {activeTab === "bankSalary" && showHrSubTabs && (
                <EmployeeBankSalarySection
                  userId={id}
                  profile={hrProfile}
                  canEditSelfOrHr={canEditSelfOrHr}
                  isHrPrivileged={isHrOrAdmin}
                  onInitializeProfile={
                    isHrOrAdmin ? () => handleModel(employee, "hrProfile") : undefined
                  }
                />
              )}

              {/* ── EPS ── */}
              {activeTab === "performance" && showEpsTab && (
                <div>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <h3 className="text-lg font-bold text-black uppercase">Employee Performance Score</h3>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                    className="px-4 py-1.5 bg-white border border-black rounded-none text-xs font-bold focus:outline-none focus:ring-4 focus:ring-green-500/10 cursor-pointer"
                  >
                    {Array.from({ length: 12 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {new Date(0, i).toLocaleString("default", { month: "long" })}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                    className="px-4 py-1.5 bg-white border border-black rounded-none text-xs font-bold focus:outline-none focus:ring-4 focus:ring-green-500/10 cursor-pointer"
                  >
                    {[2024, 2025, 2026].map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>

                  <button
                    onClick={fetchMonthlyTrend}
                    className="flex items-center gap-2 px-4 py-1.5 bg-green-50 text-black border-2 border-green-700/80 rounded-lg hover:bg-green-100 transition-all font-bold text-xs uppercase tracking-tight shadow-sm cursor-pointer ml-2"
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    Generate Efficiency Graph
                  </button>
                </div>
              </div>

              {trendLoading || showTrend ? (
                <div className="mt-8 mb-8 bg-white p-8 rounded-none border border-black shadow-sm animate-in slide-in-from-top-2 fade-in">
                  <div className="flex items-center justify-between mb-8">
                    <div>
                      <h4 className="text-lg font-bold text-black uppercase">Efficiency Trendline</h4>
                      <p className="text-[10px] font-bold text-black uppercase mt-1">
                        Monthly Performance Score for {selectedYear}
                      </p>
                    </div>
                    <button
                      onClick={() => setShowTrend(false)}
                      className="px-5 py-1.5 bg-red-50 text-black border-2 border-red-700/80 rounded-lg hover:bg-red-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  {trendLoading ? (
                    <div className="h-64 flex flex-col items-center justify-center gap-3">
                      <Loader2 className="w-8 h-8 animate-spin text-[#6bbd45]" />
                      <span className="text-[10px] font-bold text-black uppercase">Analyzing Trend Data...</span>
                    </div>
                  ) : (
                    <div className="h-80 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={trendData} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                          <XAxis
                            dataKey="month"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 10, fontWeight: 700, fill: "#000000" }}
                            dy={10}
                          />
                          <YAxis
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 10, fontWeight: 700, fill: "#000000" }}
                            domain={[0, 100]}
                            dx={-10}
                          />
                          <Tooltip
                            contentStyle={{
                              borderRadius: '0px',
                              border: '2px solid black',
                              boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                              fontSize: '11px',
                              fontWeight: '700',
                              textTransform: 'uppercase',
                              padding: '12px'
                            }}
                            cursor={{ stroke: '#6bbd45', strokeWidth: 1, strokeDasharray: '4 4' }}
                          />
                          <Line
                            type="monotone"
                            dataKey="score"
                            stroke="#6bbd45"
                            strokeWidth={4}
                            dot={{ r: 6, fill: "#6bbd45", strokeWidth: 3, stroke: "#fff" }}
                            activeDot={{ r: 8, fill: "#000", strokeWidth: 0 }}
                            animationDuration={1500}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              ) : null}

              {epsLoading ? (
                <div className="flex items-center justify-center py-10 bg-white/50 rounded-none border border-dashed border-black">
                  <Loader2 className="w-6 h-6 animate-spin text-black" />
                </div>
              ) : epsData ? (
                <>
                <p className="mb-3 border border-green-700/30 bg-green-50 px-4 py-3 text-xs font-medium text-black">
                  EPS is the weighted sum of these six scores. Each contribution equals <strong>pillar score × weight</strong>; the weights add up to 100%.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                  {/* Overall Score */}
                  <div className="flex items-center justify-between p-4 bg-white border border-black border-l-8 border-l-green-600 rounded-lg shadow-sm hover:shadow-md hover:bg-gray-50 transition-all">
                    <div className="flex items-center gap-3">
                      
                      <span className="font-semibold text-black uppercase tracking-widest text-md">Overall Score</span>
                    </div>
                    <span className="text-xl font-semibold text-green-700 tracking-tighter">
                      {epsData.score !== undefined ? Number(epsData.score).toFixed(2) : "0.00"}
                    </span>
                  </div>
                  {[
                    { label: "Task Completion Rate", score: epsData.components?.completionScore, weight: 25, metricLabel: "Completed", metric: (score) => score },
                    { label: "Overrun Behavior", score: epsData.components?.overrunScore, weight: 20, metricLabel: "Tasks over allocation", metric: (score) => 100 - score },
                    { label: "Underutilization Behavior", score: epsData.components?.underutilizedScore, weight: 10, metricLabel: "Tasks under 60% allocation", metric: (score) => 100 - score },
                    { label: "Rework Frequency", score: epsData.components?.reworkScore, weight: 20, metricLabel: "Tasks needing rework", metric: (score) => 100 - score },
                    { label: "Time Discipline", score: epsData.components?.disciplineScore, weight: 15, metricLabel: "Discipline penalties", metric: (score) => 100 - score },
                    { label: "Session Quality", score: epsData.components?.sessionQualityScore, weight: 10, metricLabel: "Average idle time", metric: (score) => 100 - score },
                  ].map(({ label, score: rawScore, weight, metricLabel, metric: getMetric }) => {
                    const score = Number(rawScore ?? 0);
                    const observedMetric = Math.max(0, Math.min(100, getMetric(score)));
                    const contribution = score * weight / 100;
                    return (
                      <div key={label} className="p-4 bg-white border border-black border-l-8 border-l-green-600 rounded-lg shadow-sm">
                        <p className="font-semibold text-black uppercase tracking-wide text-xs">{label}</p>
                        <div className="mt-3 flex items-end justify-between gap-2">
                          <div><span className="text-xl font-bold">{observedMetric.toFixed(2)}%</span><span className="ml-1 text-xs text-gray-500">{metricLabel}</span></div>
                          <span className="text-xs font-bold text-green-800">{weight}% weight</span>
                        </div>
                        <p className="mt-2 text-xs text-gray-600">Pillar score: <strong className="text-black">{score.toFixed(2)} / 100</strong></p>
                        <p className="mt-1 border-t border-gray-200 pt-2 text-xs text-gray-600">EPS contribution: <strong className="text-black">{contribution.toFixed(2)} points</strong></p>
                      </div>
                    );
                  })}
                </div>
                </>
              ) : (
                <div className="bg-white/50 rounded-none border border-dashed border-black p-10 text-center">
                  <p className="text-black font-bold text-sm tracking-tight">No EPS data for selected period</p>
                </div>
              )}
            </div>
          )}

          {/* ── Task Performance Report ── */}
          {activeTab === "performance" && showPerformanceTab && (
              <div>

                {/* Section Header */}
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                
                    <div>
                      <h3 className="text-lg font-bold text-black uppercase">Task Performance Report</h3>
                     
                    </div>
                  </div>
                  <div className="flex items-center gap-2 relative">
                    <button
                      onClick={() => setShowExportMenu(!showExportMenu)}
                      className="flex items-center gap-2 px-4 py-1.5 bg-green-50 text-black border-2 border-green-700/80 rounded-lg hover:bg-green-100 transition-all font-bold text-xs uppercase tracking-tight shadow-sm cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Generate Report
                      <ChevronDown className={`w-3 h-3 transition-transform ${showExportMenu ? "rotate-180" : ""}`} />
                    </button>

                    {showExportMenu && (
                      <div className="absolute top-full right-0 mt-2 w-72 max-h-[75vh] overflow-y-auto bg-white rounded-lg border border-black/15 shadow-xl z-50 p-2 animate-in fade-in slide-in-from-top-2">
                        <div className="px-3 py-2 text-[10px] font-bold text-black uppercase border-b border-black/10 flex items-center justify-between">
                          Report Type & Scope
                          <X size={12} className="cursor-pointer text-black hover:text-red-600" onClick={() => setShowExportMenu(false)} />
                        </div>

                        {[
                          { id: "pdf_summary", label: "PDF Summary (EPS & KPIs)", subtitle: "Overview Only (1st Image)", icon: FilePdf, color: "text-green-700" },
                          { id: "pdf_detailed", label: "PDF Full Report", subtitle: "Summary + Hours Breakdown", icon: FilePdf, color: "text-red-700" },
                          { id: "excel", label: "Excel Spreadsheet", subtitle: "Full Data Workbook", icon: FileSpreadsheet, color: "text-emerald-700" },
                        ].map((fmtObj) => (
                          <div key={fmtObj.id} className="space-y-1 mt-2 mb-2 p-1 border-b border-black/10 last:border-0 pb-1.5">
                            <div className="flex items-center justify-between px-2 py-1 bg-gray-50 border border-black/5 rounded">
                              <div className="flex items-center gap-1.5">
                                <fmtObj.icon size={13} className={fmtObj.color} />
                                <span className="text-[10.5px] font-bold uppercase">{fmtObj.label}</span>
                              </div>
                              <span className="text-[8.5px] font-bold text-gray-500">{fmtObj.subtitle}</span>
                            </div>
                            {[
                              { label: "Date Range (From - To)", scope: "range" },
                              { label: "Last 30 Days", scope: "last30" },
                              { label: "Last 60 Days", scope: "last60" },
                              { label: "Last 90 Days", scope: "last90" },
                              { label: "Current Quarter", scope: "quarter" },
                              { label: "Selected Month", scope: "month" },
                              { label: "Selected Year", scope: "year" },
                              { label: "All Time", scope: "all" },
                            ].map((item) => (
                              <button
                                key={item.scope}
                                onClick={() => {
                                  setShowExportMenu(false);
                                  if (item.scope === "range" && !taskDateFrom && !taskDateTo) {
                                    setDateRangeExportFormat(fmtObj.id);
                                    setShowDateRangeModal(true);
                                  } else {
                                    handleExport(fmtObj.id, item.scope);
                                  }
                                }}
                                className="w-full text-left px-3 py-1 hover:bg-green-50 text-[10px] font-bold text-black hover:text-green-700 rounded-md transition-all cursor-pointer flex items-center justify-between"
                              >
                                <span>{item.label}</span>
                                {item.scope === "range" && (taskDateFrom || taskDateTo) && (
                                  <span className="text-[8px] bg-green-100 text-green-800 px-1 py-0.5 rounded font-mono">
                                    {taskDateFrom ? taskDateFrom.slice(5) : "start"} → {taskDateTo ? taskDateTo.slice(5) : "end"}
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        ))}

                        <div className="pt-1 border-t border-black/10">
                          <button
                            onClick={() => {
                              setShowExportMenu(false);
                              setDateRangeExportFormat("pdf_summary");
                              setShowDateRangeModal(true);
                            }}
                            className="w-full text-center py-1.5 bg-green-50 hover:bg-green-100 text-green-800 text-[10px] font-black uppercase rounded border border-green-300 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            <CalendarDays size={12} />
                            Select Custom Date Range...
                          </button>
                        </div>
                      </div>
                    )}

                    <button
                      onClick={fetchAllTasks}
                      disabled={tasksLoading}
                      className="flex items-center gap-2 px-4 py-1.5 bg-green-50 text-black border-2 border-green-700/80 rounded-lg hover:bg-green-100 transition-all font-bold text-xs uppercase tracking-tight shadow-sm disabled:opacity-40 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${tasksLoading ? "animate-spin" : ""}`} />
                      Refresh
                    </button>
                  </div>
                </div>

                {tasksLoading ? (
                  <div className="flex flex-col items-center justify-center py-16 bg-white rounded-none border border-dashed border-black gap-2">
                    <Loader2 className="w-7 h-7 animate-spin text-black" />
                    <p className="text-[11px] font-bold text-black uppercase">Loading tasks…</p>
                  </div>
                ) : allTasks.length === 0 ? (
                  <div className="bg-white rounded-none border border-dashed border-black p-12 text-center">
                    <ListTodo className="w-10 h-10 text-black mx-auto mb-3" />
                    <p className="text-black font-bold text-sm uppercase">No tasks found for this employee</p>
                  </div>
                ) : (
                  <>
                    {/* ── Stat Cards — dashboard style ── */}
                    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
                      {[
                        { label: "Total Tasks", value: allTasks.length, icon: ListTodo, accent: "border-l-indigo-500" },
                        { label: "Assigned", value: `${Math.floor(stats.totalAssignedSec / 3600)}H`, sub: secToHms(stats.totalAssignedSec), icon: Clock, accent: "border-l-blue-500" },
                        { label: "Worked", value: `${Math.floor(stats.totalWorkedSec / 3600)}H`, sub: secToHms(stats.totalWorkedSec), icon: TrendingUp, accent: "border-l-violet-500" },
                        { label: "Completed", value: stats.completed, sub: `${allTasks.length > 0 ? Math.round((stats.completed / allTasks.length) * 100) : 0}% of total`, icon: CheckCircle2, accent: "border-l-green-600" },
                        { label: "Overrun", value: stats.overrunCount, sub: stats.overrunCount > 0 ? "needs attention" : "all good", icon: AlertTriangle, accent: stats.overrunCount > 0 ? "border-l-red-500" : "border-l-green-600" },
                        { label: "Rework", value: stats.reworkTaskCount, sub: secToHms(stats.reworkWorkedSec), icon: RefreshCw, accent: stats.reworkTaskCount > 0 ? "border-l-amber-500" : "border-l-green-600" },
                      ].map(({ label, value, sub, icon: Icon, accent }) => (
                        <div key={label} className={`flex items-center justify-between p-4 bg-white border border-black border-l-8 ${accent} rounded-lg shadow-sm hover:shadow-md hover:bg-gray-50 transition-all`}>
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="min-w-0">
                              <span className="font-semibold text-black uppercase tracking-widest text-md block">{label}</span>
                             
                            </div>
                          </div>
                          <span className="text-md font-semibold text-black tracking-tighter shrink-0 ml-2">{value}</span>
                        </div>
                      ))}
                    </div>

                    {stats.reworkTaskCount > 0 && (
                      <div className="mb-6 overflow-hidden border border-amber-300 bg-amber-50">
                        <div className="flex items-center justify-between gap-3 border-b border-amber-200 px-4 py-3">
                          <h4 className="text-xs font-bold uppercase tracking-wide text-black">Rework Tasks</h4>
                          <span className="text-xs font-semibold text-black">{stats.reworkTaskCount} tasks · {secToHms(stats.reworkWorkedSec)} total rework</span>
                        </div>
                        <div className="overflow-x-auto">
                          <div className="min-w-[760px]">
                            <div className="grid grid-cols-[120px_minmax(0,1.2fr)_minmax(0,1fr)_auto_auto] gap-3 border-b border-amber-200 px-4 py-2 text-[10px] font-bold uppercase text-gray-600">
                              <span>Task Number</span><span>Task</span><span>Project</span><span>Assigned</span><span>Rework</span>
                            </div>
                            <div className="divide-y divide-amber-100">
                              {stats.reworkTasks.map((task, index) => (
                                <div key={`${task.taskNumber}-${index}`} className="grid grid-cols-[120px_minmax(0,1.2fr)_minmax(0,1fr)_auto_auto] gap-3 px-4 py-2 text-xs">
                                  <span className="font-bold text-black">{task.taskNumber}</span>
                                  <span className="truncate text-gray-700">{task.taskName}</span>
                                  <span className="truncate text-gray-700">{task.projectName}</span>
                                  <span className="text-gray-700">{secToHms(task.assignedSec)}</span>
                                  <span className="font-semibold text-black">{secToHms(task.reworkSec)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* ── Filter Bar (project pills + search in same area) ── */}
                    <div className="bg-gray-50/70 rounded-lg p-4 mb-4 border border-black/5">
                      <div className="flex flex-wrap gap-4 items-end">
                        {/* Search Task */}
                        <div className="flex-1 min-w-[200px]">
                          <span className="text-[10px] font-black text-black/60 uppercase tracking-wider block mb-1">Search Task</span>
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-black/40" />
                            <input
                              type="text"
                              placeholder="Search by name..."
                              value={taskSearch}
                              onChange={(e) => { setTaskSearch(e.target.value); setTaskPage(1); }}
                              className="w-full pl-9 pr-3 py-1.5 bg-white text-xs font-semibold rounded-md border border-black/15 focus:outline-none focus:ring-1 focus:ring-green-600/30 text-black shadow-sm"
                            />
                          </div>
                        </div>

                        {/* Project Filter */}
                        <div className="min-w-[160px]">
                          <span className="text-[10px] font-black text-black/60 uppercase tracking-wider block mb-1">Project</span>
                          <select
                            value={taskProjectFilter}
                            onChange={(e) => { setTaskProjectFilter(e.target.value); setTaskPage(1); }}
                            className="w-full px-3 py-1.5 bg-white border border-black/15 rounded-md text-xs font-semibold focus:outline-none cursor-pointer shadow-sm text-black"
                          >
                            <option value="ALL">All Projects</option>
                            {(stats.projectNames || []).map((name) => (
                              <option key={name} value={name}>{name}</option>
                            ))}
                          </select>
                        </div>

                        {/* Status Filter */}
                        <div className="min-w-[120px]">
                          <span className="text-[10px] font-black text-black/60 uppercase tracking-wider block mb-1">Status</span>
                          <select
                            value={taskStatusFilter}
                            onChange={(e) => { setTaskStatusFilter(e.target.value); setTaskPage(1); }}
                            className="w-full px-3 py-1.5 bg-white border border-black/15 rounded-md text-xs font-semibold focus:outline-none cursor-pointer shadow-sm text-black"
                          >
                            {uniqueStatuses.map((s) => (
                              <option key={s} value={s}>{s === "ALL" ? "All Statuses" : (STATUS_META[s]?.label || s)}</option>
                            ))}
                          </select>
                        </div>

                        {/* Date From */}
                        <div className="w-[130px]">
                          <span className="text-[10px] font-black text-black/60 uppercase tracking-wider block mb-1">From</span>
                          <input
                            type="date"
                            value={taskDateFrom}
                            onChange={(e) => { setTaskDateFrom(e.target.value); setTaskPage(1); }}
                            className="w-full px-2.5 py-1.5 bg-white border border-black/15 rounded-md text-xs font-semibold focus:outline-none shadow-sm text-black"
                          />
                        </div>

                        {/* Date To */}
                        <div className="w-[130px]">
                          <span className="text-[10px] font-black text-black/60 uppercase tracking-wider block mb-1">To</span>
                          <input
                            type="date"
                            value={taskDateTo}
                            onChange={(e) => { setTaskDateTo(e.target.value); setTaskPage(1); }}
                            className="w-full px-2.5 py-1.5 bg-white border border-black/15 rounded-md text-xs font-semibold focus:outline-none shadow-sm text-black"
                          />
                        </div>

                        {/* Clear All & Count */}
                        <div className="flex items-center gap-3 ml-auto shrink-0 pb-1">
                          {(taskSearch || taskStatusFilter !== "ALL" || taskDateFrom || taskDateTo || taskProjectFilter !== "ALL") && (
                            <button
                              onClick={() => {
                                setTaskSearch("");
                                setTaskStatusFilter("ALL");
                                setTaskDateFrom("");
                                setTaskDateTo("");
                                setTaskProjectFilter("ALL");
                                setTaskPage(1);
                              }}
                              className="px-3 py-1.5 bg-red-50 text-red-600 rounded-md text-[10px] font-bold hover:bg-red-100 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Clear All
                            </button>
                          )}
                          <span className="text-[10px] font-bold text-black/50 uppercase">
                            {filteredTasks.length} task{filteredTasks.length !== 1 ? "s" : ""}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* ── Task Table ── */}
                    {filteredTasks.length === 0 ? (
                      <div className="text-center py-16 text-black/30">
                        <ListTodo className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm font-medium">No tasks match your filters</p>
                      </div>
                    ) : (
                      <>
                        <div className="overflow-x-auto rounded-lg border border-black/10 shadow-sm mb-4">
                          <table className="w-full text-sm border-collapse">
                            <thead>
                              <tr className="bg-[#f2f7f0] border-b border-black/8">
                                <th className="text-left px-4 py-3 text-[10px] font-bold text-black uppercase tracking-wider w-[5%]">S.No</th>
                                <th className="text-left px-4 py-3 text-[10px] font-bold text-black uppercase tracking-wider w-[25%]">Task</th>
                                <th className="text-left px-4 py-3 text-[10px] font-bold text-black uppercase tracking-wider w-[18%]">Project Name</th>
                                <th className="text-left px-4 py-3 text-[10px] font-bold text-black uppercase tracking-wider w-[10%]">WBS Type</th>
                                <th className="text-left px-4 py-3 text-[10px] font-bold text-black uppercase tracking-wider">Created Date</th>
                                <th className="text-left px-4 py-3 text-[10px] font-bold text-black uppercase tracking-wider">Est. Hours</th>
                                <th className="text-left px-4 py-3 text-[10px] font-bold text-black uppercase tracking-wider">Worked Hours</th>
                                <th className="text-left px-4 py-3 text-[10px] font-bold text-black uppercase tracking-wider">Overrun</th>
                                <th className="text-left px-4 py-3 text-[10px] font-bold text-black uppercase tracking-wider">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-black/5 bg-white">
                              {pagedTasks.map((task, idx) => {
                                const meta = statusMeta(task.status);
                                const assignedSec = allocToSec(task.allocatedHours || task.allocationLog?.allocatedHours);
                                const workedSec = calcWorkedSec(task.workingHourTask);
                                const isOverrun = assignedSec > 0 && workedSec > assignedSec;
                                const serialNumber = (taskPage - 1) * TASKS_PER_PAGE + idx + 1;
                                return (
                                  <tr
                                    key={task.id || idx}
                                    onClick={() => setSelectedTask(task)}
                                    className="cursor-pointer transition-colors hover:bg-green-50/50 border-b border-black/5 last:border-0"
                                  >
                                    <td className="px-4 py-3 text-xs text-black/50 font-bold">
                                      {serialNumber}
                                    </td>
                                    <td className="px-4 py-3">
                                      <p className="font-semibold text-black text-xs leading-snug line-clamp-1">{task.name || "Untitled"}</p>
                                    </td>
                                    <td className="px-4 py-3">
                                      <span className="text-xs text-black/80 font-semibold line-clamp-1">{task.project?.name || "—"}</span>
                                    </td>
                                    <td className="px-4 py-3">
                                      <span className="text-xs text-black/60 font-semibold uppercase">{task.wbsType || "—"}</span>
                                    </td>
                                    <td className="px-4 py-3">
                                      <span className="text-xs text-black/80 font-semibold whitespace-nowrap">
                                        {task.created_on ? new Date(task.created_on).toLocaleDateString("en-US", { day: "2-digit", month: "2-digit", year: "numeric" }) : (task.createdAt ? new Date(task.createdAt).toLocaleDateString("en-US", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—")}
                                      </span>
                                    </td>
                                    <td className="px-4 py-3">
                                      <span className="text-xs font-semibold text-black/70 whitespace-nowrap">{secToHms(assignedSec)}</span>
                                    </td>
                                    <td className="px-4 py-3">
                                      <span className={`text-xs font-bold whitespace-nowrap ${isOverrun ? "text-red-600" : "text-black/70"}`}>{secToHms(workedSec)}</span>
                                    </td>
                                    <td className="px-4 py-3">
                                      {isOverrun ? (
                                        <span className="inline-block text-[9px] font-bold px-2 py-0.5 rounded bg-red-50 text-red-600 border border-red-200 uppercase tracking-tight">
                                          Overrun
                                        </span>
                                      ) : (
                                        <span className="inline-block text-[9px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-600 border border-blue-200 uppercase tracking-tight">
                                          Normal
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-4 py-3">
                                      <span className={`inline-block text-[9px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-tight ${meta.color}`}>
                                        {meta.label}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        {/* Pagination */}
                        {filteredTasks.length > TASKS_PER_PAGE && (
                          <div className="flex items-center justify-between pt-3 border-t border-black/5">
                            <span className="text-[10px] font-medium text-black/40">
                              {(taskPage - 1) * TASKS_PER_PAGE + 1}–{Math.min(taskPage * TASKS_PER_PAGE, filteredTasks.length)} of {filteredTasks.length}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => setTaskPage((p) => Math.max(1, p - 1))}
                                disabled={taskPage === 1}
                                className="px-3 py-1.5 bg-white border border-black/10 rounded-md text-xs font-medium text-black hover:bg-gray-50 disabled:opacity-30 transition-all cursor-pointer shadow-sm"
                              >← Prev</button>
                              <span className="px-3 py-1.5 bg-green-700 text-white text-xs font-semibold rounded-md">
                                {taskPage} / {totalPages}
                              </span>
                              <button
                                onClick={() => setTaskPage((p) => Math.min(totalPages, p + 1))}
                                disabled={taskPage === totalPages}
                                className="px-3 py-1.5 bg-white border border-black/10 rounded-md text-xs font-medium text-black hover:bg-gray-50 disabled:opacity-30 transition-all cursor-pointer shadow-sm"
                              >Next →</button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                    {/* ── Task Detail Drawer (with fresh fetch) ── */}
                    {selectedTask && (
                      <ModularEmployeeTaskDrawer
                        taskId={selectedTask.id} 
                        onClose={() => setSelectedTask(null)} 
                      />
                    )}
                  </>
                )}
              </div>
            )}
          {editModel && (
            <EditEmployee
              employeeData={employee}
              initialTab={editInitialTab}
              onClose={handleModelClose}
              onSuccess={fetchEmployee}
            />
          )}

          {showDateRangeModal && (
            <ModularDateRangeExportModal
              defaultFrom={taskDateFrom}
              defaultTo={taskDateTo}
              defaultFormat={dateRangeExportFormat}
              onClose={() => setShowDateRangeModal(false)}
              onExport={handleExport}
            />
          )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

// ─── DateRangeExportModal ───────────────────────────────────────────────────
const DateRangeExportModal = ({ defaultFrom, defaultTo, defaultFormat, onClose, onExport }) => {
  const [fromDate, setFromDate] = useState(defaultFrom || "");
  const [toDate, setToDate] = useState(defaultTo || "");
  const [format, setFormat] = useState(defaultFormat || "pdf");

  return createPortal(
    <div
      className="fixed inset-0 z-[12000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-none border-2 border-black shadow-2xl w-full max-w-md p-6 space-y-5 animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-black pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-green-50 border border-black">
              <CalendarDays className="w-5 h-5 text-green-700" />
            </div>
            <div>
              <h3 className="text-base font-bold text-black uppercase">Date Range Performance Report</h3>
              <p className="text-[10px] font-bold text-black/60 uppercase">
                Download performance report for custom date period
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-black hover:bg-gray-100 border border-black cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-black uppercase mb-1">From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-black text-xs font-bold focus:ring-1 focus:ring-green-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-black uppercase mb-1">To Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-black text-xs font-bold focus:ring-1 focus:ring-green-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-black uppercase mb-1">Report Format & Content</label>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => setFormat("pdf_summary")}
                className={`flex items-center justify-between px-3 py-2 border font-bold text-xs uppercase tracking-wide transition-all cursor-pointer ${
                  format === "pdf_summary" || format === "pdf" ? "bg-green-700 text-white border-green-800 shadow" : "bg-white text-black border-black hover:bg-gray-50"
                }`}
              >
                <span className="flex items-center gap-2">
                  <FilePdf size={14} /> PDF Summary (EPS & KPIs Only)
                </span>
                <span className="text-[9px] font-normal opacity-80">(Overview Page)</span>
              </button>
              <button
                type="button"
                onClick={() => setFormat("pdf_detailed")}
                className={`flex items-center justify-between px-3 py-2 border font-bold text-xs uppercase tracking-wide transition-all cursor-pointer ${
                  format === "pdf_detailed" ? "bg-green-700 text-white border-green-800 shadow" : "bg-white text-black border-black hover:bg-gray-50"
                }`}
              >
                <span className="flex items-center gap-2">
                  <FilePdf size={14} /> PDF Full Report
                </span>
                <span className="text-[9px] font-normal opacity-80">(Summary + Hours Breakdown)</span>
              </button>
              <button
                type="button"
                onClick={() => setFormat("excel")}
                className={`flex items-center justify-between px-3 py-2 border font-bold text-xs uppercase tracking-wide transition-all cursor-pointer ${
                  format === "excel" ? "bg-green-700 text-white border-green-800 shadow" : "bg-white text-black border-black hover:bg-gray-50"
                }`}
              >
                <span className="flex items-center gap-2">
                  <FileSpreadsheet size={14} /> Excel Workbook
                </span>
                <span className="text-[9px] font-normal opacity-80">(.XLSX)</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-black">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-gray-100 text-black border border-black font-bold text-xs uppercase hover:bg-gray-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (!fromDate && !toDate) {
                toast.warn("Please select at least a From or To date");
                return;
              }
              onExport(format, "range", fromDate, toDate);
              onClose();
            }}
            className="flex items-center gap-2 px-5 py-2 bg-green-600 text-white border border-black font-bold text-xs uppercase hover:bg-green-700 shadow cursor-pointer"
          >
            <Download size={14} /> Download Report
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default GetEmployeeByID;

// ─── EmployeeTaskDrawer (Fetches fresh task data) ──────────────────────────────
const EmployeeTaskDrawer = ({ taskId, onClose }) => {
  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!taskId) return;
    setLoading(true);
    Service.GetTaskById(taskId)
      .then(res => setTask(res?.data || null))
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, [taskId]);

  if (!task) {
    if (loading) {
       return (
          <div className="fixed inset-0 z-[11500] flex" onClick={onClose}>
            <div className="ml-auto w-full max-w-lg h-full bg-white shadow-2xl border-l border-black/10 flex flex-col justify-center items-center animate-in slide-in-from-right duration-200" onClick={e => e.stopPropagation()}>
               <Loader2 className="w-8 h-8 animate-spin text-green-600" />
            </div>
          </div>
       );
    }
    return null;
  }

  const t = task;
  const meta = statusMeta(t.status);
  const assignedSec = allocToSec(t.allocatedHours || t.allocationLog?.allocatedHours);
  const workedSec = calcWorkedSec(t.workingHourTask);
  const isOverrun = assignedSec > 0 && workedSec > assignedSec;
  const sessions = t.workingHourTask || [];

  return (
    <div
      className="fixed inset-0 z-[11500] flex"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="ml-auto w-full max-w-lg h-full bg-white shadow-2xl border-l border-black/10 flex flex-col animate-in slide-in-from-right duration-200 overflow-hidden">
        {/* Drawer Header — WBT card style: green left border + black border bottom */}
        <div className="flex items-start gap-4 p-5 border-b border-black/8 border-l-4 border-l-green-600">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className={`inline-block text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${meta?.color || ''}`}>{meta?.label || t.status}</span>
              {isOverrun && <span className="inline-block text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-red-100 text-red-600 border border-red-200">Overrun</span>}
            </div>
            <h3 className="text-base font-bold text-black leading-snug">{t.name || "Untitled Task"}</h3>
            {t.description && t.description !== t.name && (
              <p className="text-xs text-black/50 mt-1 line-clamp-2">{t.description}</p>
            )}
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-gray-100 text-black/40 hover:text-black transition-colors cursor-pointer shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Time Stats — WBT card style */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Assigned", value: secToHms(assignedSec), accent: "border-l-blue-500" },
              { label: "Worked", value: secToHms(workedSec), accent: isOverrun ? "border-l-red-500" : "border-l-green-600" },
            ].map(({ label, value, accent }) => (
              <div key={label} className={`bg-gray-50 rounded-lg p-4 border border-black/8 border-l-4 ${accent}`}>
                <p className="text-[10px] font-semibold text-black/40 uppercase tracking-wider mb-1">{label}</p>
                <p className={`text-sm font-bold ${isOverrun && label === "Worked" ? "text-red-600" : "text-black"}`}>{value}</p>
              </div>
            ))}
          </div>

          {/* Meta Details */}
          <div className="border border-black/8 border-l-4 border-l-green-600 rounded-lg overflow-hidden">
            <div className="px-4 py-2 bg-gray-50 border-b border-black/5">
              <p className="text-[10px] font-semibold text-black/50 uppercase tracking-wider">Task Details</p>
            </div>
            <div className="divide-y divide-black/5">
              {[
                { label: "Project", value: t.project?.name || "—" },
                { label: "WBS Type", value: t.wbsType || "—" },
                { label: "Stage", value: t.Stage || "—" },
                { label: "Priority", value: t.priority != null ? `P${t.priority}` : "—" },
                { label: "Completion", value: COMPLETION_LABEL?.[t.LineItemCompletion] || t.LineItemCompletion || "—" },
                { label: "Created", value: t.created_on ? new Date(t.created_on).toLocaleDateString("en-US", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—" },
                { label: "Created By", value: t.credatedByUser ? `${t.credatedByUser.firstName || ""} ${t.credatedByUser.lastName || ""}`.trim() : "—" },
                { label: "Due Date", value: t.due_date ? new Date(t.due_date).toLocaleDateString("en-US", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—" },
                { label: "Manager", value: t.project?.manager ? `${t.project.manager.firstName || ""} ${t.project.manager.lastName || ""}`.trim() || "—" : "—" },
              ].filter(r => r.value && r.value !== "—").map(({ label, value }) => (
                <div key={label} className="flex justify-between items-center px-4 py-2.5">
                  <span className="text-[10px] font-semibold text-black/40 uppercase tracking-wider">{label}</span>
                  <span className="text-xs font-medium text-black text-right max-w-[55%] truncate" title={value}>{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Work Sessions */}
          {sessions.length > 0 && (
            <div className="border border-black/8 border-l-4 border-l-green-600 rounded-lg overflow-hidden">
              <div className="px-4 py-2 bg-gray-50 border-b border-black/5 flex items-center justify-between">
                <p className="text-[10px] font-semibold text-black/50 uppercase tracking-wider">Work Sessions</p>
                <span className="text-[10px] font-semibold text-black/30">{sessions.length} session{sessions.length !== 1 ? "s" : ""}</span>
              </div>
              <div className="divide-y divide-black/5 max-h-48 overflow-y-auto">
                {sessions.map((s, i) => (
                  <div key={s.id || i} className="flex items-center justify-between px-4 py-2.5 text-xs">
                    <div className="flex items-center gap-2 text-black/60">
                      <span className="w-5 h-5 rounded-full bg-green-50 border border-green-200 text-green-700 flex items-center justify-center text-[9px] font-bold shrink-0">{i + 1}</span>
                      <span>
                        {s.started_at ? new Date(s.started_at).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}
                        {" → "}
                        {s.ended_at ? new Date(s.ended_at).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : <span className="text-green-600 font-semibold">Active</span>}
                      </span>
                    </div>
                    <span className="font-semibold text-black shrink-0 ml-3">{secToHms(Number(s.duration_seconds) || 0)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Comments */}
          {t.taskcomment && t.taskcomment.length > 0 && (
            <div className="border border-black/8 border-l-4 border-l-green-600 rounded-lg overflow-hidden">
              <div className="px-4 py-2 bg-gray-50 border-b border-black/5 flex items-center justify-between">
                <p className="text-[10px] font-semibold text-black/50 uppercase tracking-wider">Comments</p>
                <span className="text-[10px] font-semibold text-black/30">{t.taskcomment.length} comment{t.taskcomment.length !== 1 ? "s" : ""}</span>
              </div>
              <div className="divide-y divide-black/5 max-h-48 overflow-y-auto">
                {t.taskcomment.map((c, i) => (
                  <div key={c.id || i} className="px-4 py-3 text-xs flex flex-col gap-1.5">
                    <div className="flex justify-between items-start">
                      <span className="font-bold text-black">{c.user?.firstName || "User"} {c.user?.lastName || ""}</span>
                      <span className="text-[9px] text-black/40 font-semibold uppercase tracking-widest">{c.created_on || c.createdAt ? new Date(c.created_on || c.createdAt).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : ""}</span>
                    </div>
                    <div className="text-black/80 font-medium whitespace-pre-wrap text-[11px]" dangerouslySetInnerHTML={{ __html: c.data || c.comment || "" }} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
