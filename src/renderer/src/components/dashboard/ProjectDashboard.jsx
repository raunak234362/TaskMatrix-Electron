import { useEffect, useState, useMemo, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import Service from "../../api/Service";
import { Calendar, Loader2 } from "lucide-react";
import { setProjectData } from "../../store/projectSlice";
import { setProjectDashboardData } from "../../store/dashboardSlice";
import Modal from "../ui/Modal";
import GetProjectById from "../project/projects/GetProjectById";
import MonthlyProjectStats from "./components/MonthlyProjectStats";
import ProjectListModal from "./components/ProjectListModal";
import { Button } from "../ui/button";
import {
  MONTHS_SHORT,
  buildYearMonthDateRange,
  extractArrayList,
  getProjectDateValue,
  groupProjectsByTeam,
  matchesYearMonthFilter,
  normalizeProjectStatus,
  normalizeStageGroup,
  parseLocalOrIsoDate,
} from "./projectDashboardUtils";

const ProjectDashboard = () => {
  const dispatch = useDispatch();
  const projects = useSelector(
    (state) => state.projectInfo?.projectData || [],
  );
  const projectDashboardCache = useSelector(
    (state) => state.dashboardInfo?.projectDashboard,
  );
  const cacheKey = `${sessionStorage.getItem("userId") || ""}:${sessionStorage.getItem("userRole") || ""}`;
  const isCacheValid = Boolean(
    projectDashboardCache?.initialized && projectDashboardCache?.cacheKey === cacheKey,
  );
  const isStale = Boolean(projectDashboardCache?.stale);

  const [selectedYear, setSelectedYear] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [loading, setLoading] = useState(!isCacheValid);
  const [dateFilterLoading, setDateFilterLoading] = useState(false);
  const [dateScopedProjects, setDateScopedProjects] = useState(null);
  const [selectedProjectForModal, setSelectedProjectForModal] =
    useState(null);

  const allTasks = isCacheValid ? projectDashboardCache.allTasks : [];
  const allTeams = isCacheValid ? projectDashboardCache.allTeams : [];

  // List Modal State
  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [listModalProjects, setListModalProjects] = useState([]);
  const [listModalStatus, setListModalStatus] = useState("");

  const months = MONTHS_SHORT;

  const years = useMemo(() => {
    const yearSet = new Set();
    const currentYear = new Date().getFullYear();
    for (let i = 0; i < 5; i += 1) {
      yearSet.add(currentYear - i);
    }
    projects.forEach((p) => {
      const d = parseLocalOrIsoDate(getProjectDateValue(p));
      if (d) yearSet.add(d.getFullYear());
    });
    allTasks.forEach((t) => {
      const taskDate = parseLocalOrIsoDate(
        t?.start_date || t?.startDate || t?.created_at || t?.createdAt,
      );
      if (taskDate) yearSet.add(taskDate.getFullYear());
    });
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [projects, allTasks]);

  const fetchDashboardData = useCallback(async ({ background = false } = {}) => {
    try {
      if (!background && !isCacheValid) {
        setLoading(true);
      }
      const [projectsRes, tasksRes, teamsRes] = await Promise.all([
        Service.GetAllProjectsAllPages(),
        Service.GetAllTask(),
        Service.AllTeam(),
      ]);

      const payload = { cacheKey };
      if (teamsRes) {
        payload.allTeams = extractArrayList(teamsRes);
      }
      if (tasksRes) {
        payload.allTasks = extractArrayList(tasksRes);
      }

      dispatch(setProjectDashboardData(payload));

      if (projectsRes) {
        dispatch(setProjectData(extractArrayList(projectsRes)));
      }
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  }, [cacheKey, dispatch, isCacheValid]);

  useEffect(() => {
    if (!isCacheValid) {
      fetchDashboardData();
    } else {
      setLoading(false);
      if (isStale) {
        fetchDashboardData({ background: true });
      }
    }
  }, [isCacheValid, isStale, fetchDashboardData]);

  useEffect(() => {
    const handleRefresh = () => {
      fetchDashboardData({ background: true });
    };
    window.addEventListener("dashboard-refresh", handleRefresh);
    window.addEventListener("project-updated", handleRefresh);
    return () => {
      window.removeEventListener("dashboard-refresh", handleRefresh);
      window.removeEventListener("project-updated", handleRefresh);
    };
  }, [fetchDashboardData]);

  // When a specific year (with or without a month) is selected, query server-side date range with 50-per-page pagination
  useEffect(() => {
    if (selectedYear === null || selectedYear === undefined) {
      setDateScopedProjects(null);
      setDateFilterLoading(false);
      return undefined;
    }

    let active = true;
    const { startDate, endDate } = buildYearMonthDateRange(
      selectedYear,
      selectedMonth,
    );

    const fetchScopedProjects = async () => {
      try {
        setDateFilterLoading(true);
        const res = await Service.GetAllProjectsAllPages({ startDate, endDate });
        if (active) {
          setDateScopedProjects(extractArrayList(res));
        }
      } catch (error) {
        console.error("Error fetching date-filtered projects:", error);
        if (active) {
          setDateScopedProjects(null);
        }
      } finally {
        if (active) {
          setDateFilterLoading(false);
        }
      }
    };

    fetchScopedProjects();
    return () => {
      active = false;
    };
  }, [selectedYear, selectedMonth]);

  const enrichProjectsWithStats = useCallback(
    (projectList) => {
      const tasksByProjectId = new Map();
      allTasks.forEach((task) => {
        const pid =
          task?.project?.id ??
          task?.project?._id ??
          task?.project_id ??
          task?.projectId;
        if (pid === undefined || pid === null) return;
        const key = String(pid);
        if (!tasksByProjectId.has(key)) tasksByProjectId.set(key, []);
        tasksByProjectId.get(key).push(task);
      });

      return projectList.map((project) => {
        const projectTasks = tasksByProjectId.get(String(project.id)) || [];
        const workedSeconds = projectTasks.reduce((sum, task) => {
          const st = String(task?.status || "").trim().toLowerCase();
          if (st === "wrong_allocation" || st === "absent") return sum;
          const taskSeconds = (task.workingHourTask || []).reduce(
            (tSum, wht) => tSum + (Number(wht?.duration_seconds) || 0),
            0,
          );
          return sum + taskSeconds;
        }, 0);

        const estimatedHours = Number(project.estimatedHours) || 0;
        const workedHours = workedSeconds / 3600;
        const isOverrun = workedHours > estimatedHours && estimatedHours > 0;

        return {
          ...project,
          workedSeconds,
          workedHours,
          isOverrun,
        };
      });
    },
    [allTasks],
  );

  const projectsWithStats = useMemo(
    () => enrichProjectsWithStats(projects),
    [projects, enrichProjectsWithStats],
  );

  const filteredProjects = useMemo(() => {
    if (selectedYear !== null && selectedYear !== undefined && dateScopedProjects !== null) {
      return enrichProjectsWithStats(dateScopedProjects);
    }

    return projectsWithStats.filter((project) =>
      matchesYearMonthFilter(
        getProjectDateValue(project),
        selectedYear,
        selectedMonth,
      ),
    );
  }, [
    dateScopedProjects,
    enrichProjectsWithStats,
    projectsWithStats,
    selectedYear,
    selectedMonth,
  ]);

  // Group projects by Team
  const projectsByTeam = useMemo(
    () => groupProjectsByTeam(filteredProjects, allTeams),
    [filteredProjects, allTeams],
  );

  const handleStatClick = (clickedProjects, stage, status) => {
    let filtered =
      stage === "ALL"
        ? clickedProjects
        : clickedProjects.filter((p) => normalizeStageGroup(p.stage) === stage);
    if (status !== "TOTAL") {
      const targetStatus = normalizeProjectStatus(status);
      filtered = filtered.filter(
        (p) => normalizeProjectStatus(p.status) === targetStatus,
      );
    }
    setListModalProjects(filtered);
    setListModalStatus(`${stage} - ${status.replace("_", " ")}`);
    setIsListModalOpen(true);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-gray-700">
        <Loader2 className="w-8 h-8 animate-spin mb-2 text-green-600" />
        <p className="text-lg font-medium">Loading Dashboard Data...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full animate-in fade-in duration-500">
      {/* Filters Header */}
      <div className="shrink-0 mb-2 bg-white p-2 md:p-3 rounded-xl border border-black/5 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-2 md:gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 md:gap-4 flex-1">
          <div className="relative min-w-[140px]">
            <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 w-3.5 h-3.5" />
            <select
              value={selectedYear === null ? "all" : selectedYear}
              onChange={(e) =>
                setSelectedYear(
                  e.target.value === "all" ? null : parseInt(e.target.value),
                )
              }
              className="pl-8 pr-6 py-1.5 bg-white border border-black/10 rounded-lg text-xs md:text-sm font-bold text-black focus:ring-1 focus:ring-green-500 outline-none appearance-none cursor-pointer hover:bg-green-50 transition-colors w-full"
            >
              <option value="all">All Years</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 w-3.5 h-3.5 pointer-events-none" />
          </div>

          <div className="flex-1 min-w-0">
            {/* Mobile Month Dropdown */}
            <div className="md:hidden relative w-full">
              <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 w-3.5 h-3.5" />
              <select
                value={selectedMonth === null ? "all" : selectedMonth}
                onChange={(e) =>
                  setSelectedMonth(
                    e.target.value === "all" ? null : parseInt(e.target.value),
                  )
                }
                className="pl-8 pr-6 py-1.5 bg-white border border-black/10 rounded-lg text-xs font-bold text-black focus:ring-1 focus:ring-green-500 outline-none appearance-none cursor-pointer hover:bg-green-50 transition-colors w-full"
              >
                <option value="all">All Months</option>
                {months.map((month, index) => (
                  <option key={month} value={index}>
                    {month}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 w-3.5 h-3.5 pointer-events-none" />
            </div>

            {/* Desktop Month Buttons */}
            <div className="hidden md:flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
              <Button
                onClick={() => setSelectedMonth(null)}
                className={`px-3 py-1 rounded-lg text-xs lg:text-sm font-bold transition-all whitespace-nowrap h-8 ${selectedMonth === null
                  ? "bg-green-200 text-black border border-black/10"
                  : "bg-gray-50 text-gray-600 border border-transparent hover:bg-green-50"
                  }`}
              >
                All Months
              </Button>
              {months.map((month, index) => (
                <Button
                  key={month}
                  onClick={() => setSelectedMonth(index)}
                  className={`px-3 py-1 rounded-lg text-xs lg:text-sm font-bold transition-all whitespace-nowrap h-8 ${selectedMonth === index
                    ? "bg-green-200 text-black border border-black/10"
                    : "bg-gray-50 text-gray-600 border border-transparent hover:bg-green-50"
                    }`}
                >
                  {month}
                </Button>
              ))}
            </div>
          </div>
          {dateFilterLoading && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 shrink-0 px-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-green-600" />
              <span>Updating...</span>
            </div>
          )}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 pb-10">
        {/* Monthly Workload Stats */}
        <MonthlyProjectStats
          tasks={allTasks}
          projects={projectsWithStats}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          teams={allTeams}
          projectsByTeam={projectsByTeam}
          handleStatClick={handleStatClick}
        />
      </div>


      <ProjectListModal
        isOpen={isListModalOpen}
        onClose={() => setIsListModalOpen(false)}
        status={listModalStatus}
        projects={listModalProjects}
        onProjectSelect={(project) => {
          setSelectedProjectForModal(project);
          // setIsListModalOpen(false); // Optional: close list modal when opening details
        }}
      />

      {selectedProjectForModal && (
        <Modal
          isOpen={!!selectedProjectForModal}
          onClose={() => setSelectedProjectForModal(null)}
          hideHeader={true}
        >
          <GetProjectById
            id={selectedProjectForModal.id}
            onClose={() => setSelectedProjectForModal(null)}
          />
        </Modal>
      )}
    </div>
  );
};
//added
export default ProjectDashboard;

const ChevronDown = ({ className }) => (
  <svg
    className={className}
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      d="M19 9l-7 7-7-7"
    />
  </svg>
);
