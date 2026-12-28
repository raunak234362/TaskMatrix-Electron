import { useState, useMemo, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  User,
  Layout,
  X,
  FileText,
} from "lucide-react";
import FetchTaskByID from "../../../task/FetchTaskByID";
import Service from "../../../../api/Service";

const hasInactiveMemberStatus = (value, seen = new Set()) => {
  if (!value || typeof value !== "object" || seen.has(value)) return false;
  seen.add(value);
  if (Object.prototype.hasOwnProperty.call(value, "isActive") && ![true, "true", 1].includes(value.isActive)) return true;
  if ([true, 1, "true"].includes(value.is_disabled)) return true;
  return Object.values(value).some((nested) => hasInactiveMemberStatus(nested, seen));
};

const TeamCalendar = ({
  members,
  selectedTeamName,
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState("user");
  const [selectedMember, setSelectedMember] = useState("all");
  const [selectedProject, setSelectedProject] = useState("all");
  const [selectedDateModal, setSelectedDateModal] = useState(null);
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  const getTaskHours = (task) => {
    const parseDurationToMinutes = (durationStr) => {
      if (!durationStr || durationStr === "00:00:00") return 0;
      const parts = String(durationStr).split(":");
      if (parts.length === 3) {
        return (
          parseInt(parts[0]) * 60 + parseInt(parts[1]) + parseInt(parts[2]) / 60
        );
      }
      return 0;
    };

    const assigned = task.allocationLog?.allocatedHours
      ? parseFloat(task.allocationLog.allocatedHours)
      : task.hours
        ? parseFloat(task.hours)
        : task.duration
          ? parseDurationToMinutes(task.duration) / 60
          : 0;

    const worked = (task.workingHourTask || []).reduce(
      (sum, entry) => {
        if (entry.duration_seconds) return sum + entry.duration_seconds / 3600;
        return sum + (entry.duration || 0) / 60;
      },
      0,
    );

    return { assigned, worked };
  };

  const formatHours = (hours) => {
    if (!hours && hours !== 0) return "00h 00m";
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return `${h.toString().padStart(2, "0")}h ${m.toString().padStart(2, "0")}m`;
  };

  const userTotalHoursMap = useMemo(() => {
    if (!selectedDateModal) return {};
    const map = {};
    (selectedDateModal.tasks || []).forEach((task) => {
      const { worked, assigned } = getTaskHours(task);
      const userName = task.userName || "Unknown";
      if (!map[userName]) map[userName] = { worked: 0, assigned: 0 };
      map[userName].worked += worked;
      map[userName].assigned += assigned;
    });
    return map;
  }, [selectedDateModal]);

  const [allProjects, setAllProjects] = useState([]);

  const activeMembers = useMemo(
    () => (members || []).filter((member) => !hasInactiveMemberStatus(member)),
    [members],
  );

  useEffect(() => {
    Service.GetAllProjects(1, 10000).then((res) => {
      const data = Array.isArray(res) ? res : (res?.data || []);
      setAllProjects(Array.isArray(data) ? data : []);
    });
  }, []);

  const getDayTasks = (date) => {
    const dayTasks = [];
    activeMembers.forEach((m) => {
      const user = m.member || {};
      const memberId = m.id || m.userId || user.id;
      if (
        viewMode === "user" &&
        selectedMember !== "all" &&
        String(memberId) !== String(selectedMember)
      ) {
        return;
      }

      const userName =
        `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
        m.f_name ||
        m.firstName ||
        "Unknown";

      (m.tasks || []).forEach((task) => {
        const pId = task.project?.id || task.project_id;
        if (
          viewMode === "project" &&
          selectedProject !== "all" &&
          String(pId) !== String(selectedProject)
        ) {
          return;
        }

        if (!task.start_date || !task.due_date) return;
        const start = new Date(task.start_date);
        const end = new Date(task.due_date);
        start.setHours(0, 0, 0, 0);
        end.setHours(0, 0, 0, 0);

        if (date >= start && date <= end) {
          dayTasks.push({ ...task, userName });
        }
      });
    });
    return dayTasks;
  };

  const daysInMonth = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth() + 1,
    0,
  ).getDate();
  const firstDayOfMonth = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    1,
  ).getDay();

  const monthName = currentDate.toLocaleString("default", { month: "long" });
  const year = currentDate.getFullYear();

  const handlePrevMonth = () => {
    setCurrentDate(
      new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1),
    );
  };

  const handleNextMonth = () => {
    setCurrentDate(
      new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1),
    );
  };

  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const padding = Array.from({ length: firstDayOfMonth }, () => null);

  return (
    <>
      <div className="bg-white p-4 sm:p-6 lg:p-8 rounded-[2.5rem] border border-black/5 shadow-soft mb-8 sm:mb-12">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 sm:mb-10">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-green-50 text-green-700 border border-black/5 rounded-2xl shadow-sm">
              <CalendarIcon size={24} strokeWidth={2.5} />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-black uppercase tracking-tight">
                Team Calendar - {selectedTeamName}
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div className="flex bg-gray-100/50 p-1 rounded-2xl border border-black/5 overflow-x-auto custom-scrollbar">
              <button
                onClick={() => setViewMode("user")}
                className={`px-3 sm:px-4 py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-widest flex items-center gap-2 transition-all whitespace-nowrap ${viewMode === "user"
                  ? "bg-white text-black shadow-medium border border-black/5"
                  : "text-black/40 hover:text-black"
                  }`}
              >
                <User size={14} strokeWidth={2.5} />
                User View
              </button>
              <button
                onClick={() => setViewMode("project")}
                className={`px-3 sm:px-4 py-2 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-widest flex items-center gap-2 transition-all whitespace-nowrap ${viewMode === "project"
                  ? "bg-white text-black shadow-medium border border-black/5"
                  : "text-black/40 hover:text-black"
                  }`}
              >
                <Layout size={14} strokeWidth={2.5} />
                Project View
              </button>
            </div>

            {viewMode === "user" ? (
              <select
                value={selectedMember}
                onChange={(e) => setSelectedMember(e.target.value)}
                className="px-4 pr-10 py-2.5 bg-white border border-black/10 rounded-2xl text-[10px] sm:text-xs font-black text-black uppercase tracking-wider focus:outline-none focus:ring-4 focus:ring-green-500/10 transition-all cursor-pointer shadow-sm min-w-[150px] sm:min-w-[200px]"
              >
                <option value="all">Select Team Member</option>
                {activeMembers.map((m) => {
                  const user = m.member || {};
                  const name =
                    `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
                    m.f_name ||
                    m.firstName ||
                    "Unknown";
                  const memberId = m.id || m.userId || user.id;
                  return (
                    <option key={memberId} value={memberId}>
                      {name}
                    </option>
                  );
                })}
              </select>
            ) : (
              <select
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                className="px-4 pr-10 py-2.5 bg-white border border-black/10 rounded-2xl text-[10px] sm:text-xs font-black text-black uppercase tracking-wider focus:outline-none focus:ring-4 focus:ring-green-500/10 transition-all cursor-pointer shadow-sm min-w-[150px] sm:min-w-[200px]"
              >
                <option value="all">Select Project</option>
                {allProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}

            <div className="flex items-center gap-2 sm:gap-3 bg-white border border-black/10 rounded-2xl px-3 sm:px-4 py-1.5 shadow-sm">
              <button
                onClick={handlePrevMonth}
                className="p-1 hover:bg-gray-100 rounded-xl transition-colors text-black"
              >
                <ChevronLeft size={18} strokeWidth={2.5} />
              </button>
              <span className="text-[10px] sm:text-sm font-black text-black uppercase tracking-widest min-w-[100px] sm:min-w-[140px] text-center">
                {monthName} {year}
              </span>
              <button
                onClick={handleNextMonth}
                className="p-1 hover:bg-gray-100 rounded-xl transition-colors text-black"
              >
                <ChevronRight size={18} strokeWidth={2.5} />
              </button>
            </div>
          </div>
        </div>
        <div className="mb-8 flex flex-wrap items-center gap-4 sm:gap-6">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-green-500 shadow-sm"></div>
            <span className="text-[9px] sm:text-[10px] font-black text-black/60 uppercase tracking-widest">
              Normal Hours
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-sm"></div>
            <span className="text-[9px] sm:text-[10px] font-black text-black/60 uppercase tracking-widest">
              Stretching
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-sm"></div>
            <span className="text-[9px] sm:text-[10px] font-black text-black/60 uppercase tracking-widest">
              Absent
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-orange-500 shadow-sm"></div>
            <span className="text-[9px] sm:text-[10px] font-black text-black/60 uppercase tracking-widest">
              Not Assigned
            </span>
          </div>
        </div>

        <div className="overflow-x-auto custom-scrollbar -mx-2 sm:-mx-0 px-2 sm:px-0">
          <div className="grid grid-cols-7 gap-px bg-black/20 border-2 border-black/20 rounded-xl sm:rounded-4xl overflow-hidden shadow-inner min-w-[700px]">
            {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((day) => (
              <div
                key={day}
                className="bg-gray-100 py-3 text-center text-[10px] font-black text-black uppercase tracking-[0.2em]"
              >
                {day}
              </div>
            ))}
            {[...padding, ...days].map((day, idx) => {
              const date = new Date(year, currentDate.getMonth(), day || 1);
              date.setHours(0, 0, 0, 0);

              let dayTasks = [];
              let userTotalHoursMapDay = {};

              if (day) {
                dayTasks = getDayTasks(date);
                dayTasks.forEach((task) => {
                  const { worked, assigned } = getTaskHours(task);
                  const userName = task.userName || "Unknown";
                  if (!userTotalHoursMapDay[userName])
                    userTotalHoursMapDay[userName] = { worked: 0, assigned: 0 };
                  userTotalHoursMapDay[userName].worked += worked;
                  userTotalHoursMapDay[userName].assigned += assigned;
                });
              }

              return (
                <div
                  key={idx}
                  onClick={() =>
                    day &&
                    dayTasks.length > 0 &&
                    setSelectedDateModal({ date, tasks: dayTasks })
                  }
                  className={`bg-white min-h-[140px] p-2 transition-all duration-300 hover:bg-gray-50 group flex flex-col ${day === null
                    ? "bg-gray-50/50"
                    : dayTasks.length > 0
                      ? "cursor-pointer"
                      : ""
                    }`}
                >
                  {day && (
                    <>
                      <span className="text-sm font-black text-black/40 group-hover:text-black transition-colors px-2 pt-1">
                        {day}
                      </span>
                      <div className="mt-2 flex flex-col gap-1 overflow-y-auto custom-scrollbar flex-1 max-h-[100px] pb-1">
                        {dayTasks.map((t, tIdx) => (
                          <div
                            key={tIdx}
                            className={`px-2 py-1.5 rounded-lg border flex flex-col gap-0.5 shadow-sm transition-colors ${(userTotalHoursMapDay[t.userName || "Unknown"]?.worked || 0) > 8.5
                                ? "bg-blue-50 border-blue-200 hover:bg-blue-100"
                                : t.status === "ABSENT" ||
                                  (t.name || t.title || "")
                                    .toUpperCase()
                                    .includes("ABSENT")
                                  ? "bg-red-50 border-red-200 hover:bg-red-100"
                                  : (userTotalHoursMapDay[t.userName || "Unknown"]?.worked || 0) === 0 &&
                                    (t.name || t.title || "")
                                      .toUpperCase()
                                      .includes("NOT ASSIGNED")
                                    ? "bg-orange-50 border-orange-200 hover:bg-orange-100"
                                    : "bg-green-50 border-green-200 hover:bg-green-100"
                              }`}
                            title={t.name || t.title}
                          >
                            <span
                              className={`text-[11px] font-semibold truncate tracking-tight ${(userTotalHoursMapDay[t.userName || "Unknown"]?.worked || 0) > 8.5
                                  ? "text-blue-900"
                                  : t.status === "ABSENT" ||
                                    (t.name || t.title || "")
                                      .toUpperCase()
                                      .includes("ABSENT")
                                    ? "text-red-900"
                                    : (userTotalHoursMapDay[
                                      t.userName || "Unknown"
                                    ]?.worked || 0) === 0 &&
                                      (t.name || t.title || "")
                                        .toUpperCase()
                                        .includes("NOT ASSIGNED")
                                      ? "text-orange-900"
                                      : "text-green-900"
                                }`}
                            >
                              {t.name || t.title || "Task"}
                            </span>
                            <span
                              className={`text-[10px] font-bold truncate tracking-wider uppercase ${(userTotalHoursMapDay[t.userName || "Unknown"]?.worked || 0) > 8.5
                                  ? "text-blue-800"
                                  : t.status === "ABSENT" ||
                                    (t.name || t.title || "")
                                      .toUpperCase()
                                      .includes("ABSENT")
                                    ? "text-red-700/80"
                                    : (userTotalHoursMapDay[
                                      t.userName || "Unknown"
                                    ]?.worked || 0) === 0 &&
                                      (t.name || t.title || "")
                                        .toUpperCase()
                                        .includes("NOT ASSIGNED")
                                      ? "text-orange-700/80"
                                      : "text-green-700/80"
                                }`}
                            >
                              {t.userName}
                            </span>
                          </div>
                        ))}
                        {dayTasks.length === 0 && (
                          <div className="px-2 py-4 bg-gray-50/50 text-black/30 text-[9px] font-black uppercase tracking-widest rounded-lg border border-dashed border-black/5 text-center h-full flex items-center justify-center">
                            No Tasks
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected Date Tasks Modal */}
      {selectedDateModal && (
        <div className="fixed inset-0 z-9999 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-[90%] max-h-[85vh] rounded-4xl shadow-2xl overflow-hidden flex flex-col border border-black/10 animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-black/5 flex justify-between items-center bg-gray-50/50">
              <div>
                <h3 className="text-xl font-black text-black uppercase tracking-tight">
                  Tasks on{" "}
                  {selectedDateModal.date.toLocaleDateString("en-US", {
                    month: "2-digit",
                    day: "2-digit",
                    year: "numeric",
                  })}
                </h3>
                <p className="text-sm font-bold text-black/40 uppercase tracking-widest mt-1">
                  {selectedDateModal.tasks.length}{" "}
                  {selectedDateModal.tasks.length === 1 ? "Task" : "Tasks"}{" "}
                  Scheduled
                </p>
              </div>
              <button
                onClick={() => setSelectedDateModal(null)}
                className="p-3 hover:bg-red-50 hover:text-red-500 text-black/40 rounded-full transition-colors"
                title="Close Modal"
              >
                <X size={24} strokeWidth={2.5} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto custom-scrollbar flex-1 bg-gray-50/20">
              <div className="space-y-6">
                {Object.values(
                  (selectedDateModal.tasks || []).reduce((acc, task) => {
                    const userName = task.userName || "Unknown";
                    if (!acc[userName]) acc[userName] = { userName, tasks: [], worked: 0, assigned: 0 };
                    const { worked, assigned } = getTaskHours(task);
                    acc[userName].worked += worked;
                    acc[userName].assigned += assigned;
                    acc[userName].tasks.push(task);
                    return acc;
                  }, {})
                ).map((userGroup, idx) => (
                  <div key={idx} className="bg-white rounded-[1.5rem] border border-black/5 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300" style={{ animationDelay: `${idx * 50}ms` }}>
                    {/* User Header */}
                    <div className={`p-4 sm:p-5 flex flex-col sm:flex-row justify-between sm:items-center gap-4 border-b border-black/5 transition-colors ${userGroup.worked > 8.5
                        ? "bg-blue-50/50"
                        : userGroup.tasks.some(t => t.status === "ABSENT" || (t.name || t.title || "").toUpperCase().includes("ABSENT"))
                          ? "bg-red-50/50"
                          : userGroup.worked === 0 && userGroup.tasks.some(t => (t.name || t.title || "").toUpperCase().includes("NOT ASSIGNED"))
                            ? "bg-orange-50/50"
                            : "bg-green-50/30"
                      }`}>
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full border flex flex-col items-center justify-center shadow-sm shrink-0 ${userGroup.worked > 8.5
                            ? "bg-white border-blue-200 text-blue-600"
                            : userGroup.tasks.some(t => t.status === "ABSENT" || (t.name || t.title || "").toUpperCase().includes("ABSENT"))
                              ? "bg-white border-red-200 text-red-600"
                              : userGroup.worked === 0 && userGroup.tasks.some(t => (t.name || t.title || "").toUpperCase().includes("NOT ASSIGNED"))
                                ? "bg-white border-orange-200 text-orange-600"
                                : "bg-white border-green-200 text-green-600"
                          }`}>
                          <User size={24} strokeWidth={2.5} />
                        </div>
                        <div>
                          <h4 className={`text-base font-black uppercase tracking-wider ${userGroup.worked > 8.5
                              ? "text-blue-900"
                              : userGroup.tasks.some(t => t.status === "ABSENT" || (t.name || t.title || "").toUpperCase().includes("ABSENT"))
                                ? "text-red-900"
                                : userGroup.worked === 0 && userGroup.tasks.some(t => (t.name || t.title || "").toUpperCase().includes("NOT ASSIGNED"))
                                  ? "text-orange-900"
                                  : "text-green-900"
                            }`}>
                            {userGroup.userName}
                          </h4>
                          <div className="flex flex-wrap items-center gap-2 mt-1.5">
                            <span className="text-sm font-bold text-black/60 uppercase tracking-widest bg-white border border-black/5 px-2.5 py-1 rounded-lg shadow-sm">
                              A: {formatHours(userGroup.assigned)}
                            </span>
                            <span className="text-sm font-bold text-black/60 uppercase tracking-widest bg-white border border-black/5 px-2.5 py-1 rounded-lg shadow-sm">
                              W: {formatHours(userGroup.worked)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 sm:gap-1.5 w-full sm:w-auto">
                        <div className="flex gap-2">
                          {userGroup.worked > 8.5 && (
                            <span className="px-3 py-1.5 bg-blue-100 text-blue-700 text-[10px] font-black uppercase tracking-widest rounded-xl border border-blue-200 animate-pulse shadow-sm">
                              Stretching
                            </span>
                          )}
                          {userGroup.tasks.some(t => t.status === "ABSENT" || (t.name || t.title || "").toUpperCase().includes("ABSENT")) && (
                            <span className="px-3 py-1.5 bg-red-100 text-red-700 text-[10px] font-black uppercase tracking-widest rounded-xl border border-red-200 shadow-sm">
                              Absent
                            </span>
                          )}
                          {userGroup.worked === 0 && userGroup.tasks.some(t => (t.name || t.title || "").toUpperCase().includes("NOT ASSIGNED")) && (
                            <span className="px-3 py-1.5 bg-orange-100 text-orange-700 text-[10px] font-black uppercase tracking-widest rounded-xl border border-orange-200 shadow-sm">
                              Not Assigned
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-black text-black/40 uppercase tracking-widest">
                          {userGroup.tasks.length} {userGroup.tasks.length === 1 ? "Task" : "Tasks"}
                        </span>
                      </div>
                    </div>

                    {/* User's Tasks */}
                    <div className="p-3 sm:p-4 flex flex-col gap-3 bg-white">
                      {userGroup.tasks.map((task, tIdx) => (
                        <div
                          key={task.id || task._id || tIdx}
                          onClick={() => setSelectedTaskId(task.id || task._id)}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border border-black/5 hover:border-black/15 transition-all cursor-pointer bg-gray-50/50 hover:bg-gray-50 shadow-sm group"
                        >
                          <div className="flex items-start gap-4">
                            <div className="p-2.5 bg-primary/10 shrink-0 rounded-xl border border-primary/20 group-hover:bg-primary/20 transition-colors">
                              <FileText size={18} className="text-primary" />
                            </div>
                            <div>
                              <h5 className="text-sm font-semibold text-black leading-tight mb-1 group-hover:text-primary transition-colors">
                                {task.name || task.title || "Untitled Task"}
                              </h5>
                              <p className="text-sm font-bold text-black/80 uppercase tracking-widest flex items-center gap-1.5">
                                <Layout size={10} />
                                {task.project?.name || task.projectName || `Project ${task.project_id || ""}` || "Project"}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 w-full sm:w-auto border-t sm:border-t-0 pt-3 sm:pt-0 border-black/5">
                            <div className="flex flex-col gap-1.5">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-black/50 uppercase tracking-widest bg-white border border-black/5 px-2 py-0.5 rounded shadow-sm">
                                  A: {formatHours(getTaskHours(task).assigned)}
                                </span>
                                <span className="text-sm font-bold text-black/50 uppercase tracking-widest bg-white border border-black/5 px-2 py-0.5 rounded shadow-sm">
                                  W: {formatHours(getTaskHours(task).worked)}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 text-[12px] font-bold text-black/40 uppercase tracking-widest">
                                <CalendarIcon size={10} />
                                <span>
                                  {new Date(task.start_date || new Date()).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })} - {new Date(task.due_date || new Date()).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })}
                                </span>
                              </div>
                            </div>
                            <span
                              className={`px-3 py-1.5 text-[12px] font-black uppercase tracking-widest rounded-xl border shrink-0 ${task.status === "COMPLETE" || task.status === "COMPLETED"
                                  ? "bg-green-50 text-green-700 border-green-200"
                                  : task.status === "IN_PROGRESS"
                                    ? "bg-primary/10 text-primary border-primary/30"
                                    : "bg-gray-100 text-gray-600 border-gray-200"
                                }`}
                            >
                              {task.status || "Pending"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedTaskId && (
        <FetchTaskByID
          id={selectedTaskId}
          onClose={() => setSelectedTaskId(null)}
          readOnly
        />
      )}
    </>
  );
};

export default TeamCalendar;
