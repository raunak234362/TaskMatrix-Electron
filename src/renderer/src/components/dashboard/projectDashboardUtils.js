export const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const PROJECT_HOME_TEAM_ORDER = [
  "Tekla",
  "SDS/2",
  "SDS/2 Team 2",
  "PEMB",
  "PEMB Designing",
];

/**
 * Parse YYYY-MM-DD strings as local calendar dates to avoid UTC timezone shifts,
 * while preserving full ISO timestamps and rejecting null/empty/invalid inputs.
 */
export const parseLocalOrIsoDate = (value) => {
  if (!value && value !== 0) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const str = String(value).trim();
  if (!str) return null;

  const ymdMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymdMatch) {
    const [, y, m, d] = ymdMatch;
    const localDate = new Date(Number(y), Number(m) - 1, Number(d));
    return Number.isNaN(localDate.getTime()) ? null : localDate;
  }

  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const buildYearMonthDateRange = (selectedYear, selectedMonth) => {
  if (selectedYear === null || selectedYear === undefined) {
    return { startDate: "", endDate: "" };
  }
  const y = Number(selectedYear);
  if (!Number.isFinite(y)) return { startDate: "", endDate: "" };

  const formatLocal = (d) => {
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yy}-${mm}-${dd}`;
  };

  if (selectedMonth !== null && selectedMonth !== undefined) {
    const m = Number(selectedMonth);
    if (!Number.isFinite(m)) return { startDate: "", endDate: "" };
    return {
      startDate: formatLocal(new Date(y, m, 1)),
      endDate: formatLocal(new Date(y, m + 1, 0)),
    };
  }

  return {
    startDate: `${y}-01-01`,
    endDate: `${y}-12-31`,
  };
};

export const matchesYearMonthFilter = (dateValue, selectedYear, selectedMonth) => {
  const hasYear = selectedYear !== null && selectedYear !== undefined;
  const hasMonth = selectedMonth !== null && selectedMonth !== undefined;
  if (!hasYear && !hasMonth) return true;

  const parsed = parseLocalOrIsoDate(dateValue);
  if (!parsed) return false;

  if (hasYear && parsed.getFullYear() !== Number(selectedYear)) return false;
  if (hasMonth && parsed.getMonth() !== Number(selectedMonth)) return false;
  return true;
};

export const normalizeTeamName = (name) =>
  String(name || "")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();

export const normalizeStageGroup = (rawStage) => {
  const s = String(rawStage || "").trim().toUpperCase();
  if (s === "IFA" || s === "RIFA") return "IFA";
  if (s === "IFC" || s === "RIFC") return "IFC";
  if (s === "COR" || s === "CO" || s === "CO#" || s === "CHANGE ORDER") return "COR";
  return null;
};

export const normalizeProjectStatus = (rawStatus) => {
  const s = String(rawStatus || "").trim().toUpperCase();
  if (s === "ACTIVE" || s === "IN_PROGRESS" || s === "IN PROGRESS") return "ACTIVE";
  if (s === "ONHOLD" || s === "ON_HOLD" || s === "ON-HOLD" || s === "ON HOLD") {
    return "ONHOLD";
  }
  if (s === "COMPLETE" || s === "COMPLETED") return "COMPLETE";
  return s;
};

export const resolveProjectTeam = (project, teams = []) => {
  const rawId =
    project?.team?.id ??
    project?.team?._id ??
    project?.teamID ??
    project?.teamId ??
    project?.team_id;
  const rawName = project?.team?.name || project?.teamName || "";

  if (rawId !== undefined && rawId !== null && String(rawId).trim() !== "") {
    const idStr = String(rawId);
    const matchedTeam = teams.find((t) => String(t?.id ?? t?._id) === idStr);
    return {
      teamId: idStr,
      teamName: rawName || matchedTeam?.name || "Unassigned",
    };
  }

  if (rawName) {
    const targetNorm = normalizeTeamName(rawName);
    const matchedTeam = teams.find(
      (t) => normalizeTeamName(t?.name) === targetNorm,
    );
    if (matchedTeam) {
      return {
        teamId: String(matchedTeam.id ?? matchedTeam._id),
        teamName: matchedTeam.name || rawName,
      };
    }
  }

  return { teamId: "unassigned", teamName: "Unassigned" };
};

export const getProjectDateValue = (project) =>
  project?.startDate || project?.start_date || project?.createdAt || null;

export const groupProjectsByTeam = (projects = [], teams = []) => {
  const grouped = {};

  projects.forEach((project) => {
    const { teamId, teamName } = resolveProjectTeam(project, teams);

    if (!grouped[teamId]) {
      grouped[teamId] = {
        teamName,
        projects: [],
        totalSeconds: 0,
        stats: {
          IFA: { active: 0, onHold: 0, completed: 0, total: 0 },
          IFC: { active: 0, onHold: 0, completed: 0, total: 0 },
          COR: { active: 0, onHold: 0, completed: 0, total: 0 },
        },
      };
    }

    grouped[teamId].projects.push(project);
    grouped[teamId].totalSeconds += project.workedSeconds || 0;

    const stageGroup = normalizeStageGroup(project.stage);
    if (stageGroup) {
      grouped[teamId].stats[stageGroup].total += 1;
      const status = normalizeProjectStatus(project.status);
      if (status === "ACTIVE") grouped[teamId].stats[stageGroup].active += 1;
      else if (status === "ONHOLD") grouped[teamId].stats[stageGroup].onHold += 1;
      else if (status === "COMPLETE") {
        grouped[teamId].stats[stageGroup].completed += 1;
      }
    }
  });

  return grouped;
};

export const extractArrayList = (res) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  if (Array.isArray(res.data?.data)) return res.data.data;
  if (typeof res === "object") {
    const firstArray = Object.values(res).find(Array.isArray);
    if (firstArray) return firstArray;
  }
  return [];
};

export const buildTeamSummary = ({
  teams = [],
  projectsByTeam = {},
  projects = [],
  tasks = [],
  selectedYear = null,
  selectedMonth = null,
}) => {
  const isFiltered =
    (selectedMonth !== null && selectedMonth !== undefined) ||
    (selectedYear !== null && selectedYear !== undefined);
  const summary = {};
  const nameToId = new Map();

  teams.forEach((team) => {
    const id = String(team?.id ?? team?._id ?? "");
    if (!id) return;
    summary[id] = {
      teamName: team.name,
      id,
      projects: [],
      totalSeconds: 0,
      projectCount: 0,
      monthlyBreakdown: {},
      stats: {
        IFA: { active: 0, onHold: 0, completed: 0, total: 0 },
        IFC: { active: 0, onHold: 0, completed: 0, total: 0 },
        COR: { active: 0, onHold: 0, completed: 0, total: 0 },
      },
    };
    const norm = normalizeTeamName(team.name);
    if (norm) nameToId.set(norm, id);
  });

  Object.entries(projectsByTeam).forEach(([teamId, data]) => {
    const keyStr = String(teamId);
    const resolvedKey =
      summary[keyStr]
        ? keyStr
        : nameToId.get(normalizeTeamName(data.teamName)) || keyStr;

    if (!summary[resolvedKey]) {
      summary[resolvedKey] = {
        teamName: data.teamName,
        id: resolvedKey,
        projects: [],
        totalSeconds: 0,
        projectCount: 0,
        monthlyBreakdown: {},
        stats: {
          IFA: { active: 0, onHold: 0, completed: 0, total: 0 },
          IFC: { active: 0, onHold: 0, completed: 0, total: 0 },
          COR: { active: 0, onHold: 0, completed: 0, total: 0 },
        },
      };
      const norm = normalizeTeamName(data.teamName);
      if (norm) nameToId.set(norm, resolvedKey);
    }

    summary[resolvedKey].stats = data.stats;
    summary[resolvedKey].projects = data.projects || [];
    summary[resolvedKey].projectCount = (data.projects || []).length;
    summary[resolvedKey].totalSeconds = 0;
  });

  const projectById = new Map();
  projects.forEach((p) => {
    const pid = p?.id ?? p?._id;
    if (pid !== undefined && pid !== null) {
      projectById.set(String(pid), p);
    }
  });

  tasks.forEach((task) => {
    const taskStatus = String(task?.status || "").trim().toLowerCase();
    if (taskStatus === "wrong_allocation" || taskStatus === "absent") return;

    const taskProjectId =
      task?.project?.id ??
      task?.project?._id ??
      task?.project_id ??
      task?.projectId ??
      (typeof task?.project === "string" || typeof task?.project === "number"
        ? task.project
        : null);

    const project =
      taskProjectId !== null && taskProjectId !== undefined
        ? projectById.get(String(taskProjectId))
        : null;

    const { teamId, teamName } = project
      ? resolveProjectTeam(project, teams)
      : resolveProjectTeam(
          { team: task?.project?.team || task?.team, teamName: task?.project?.teamName },
          teams,
        );

    const targetKey =
      summary[teamId]
        ? teamId
        : nameToId.get(normalizeTeamName(teamName)) || null;
    if (!targetKey || !summary[targetKey]) return;

    const workEntries = Array.isArray(task?.workingHourTask)
      ? task.workingHourTask
      : [];
    if (workEntries.length === 0) return;

    const fallbackTaskDate =
      task?.start_date || task?.startDate || task?.created_at || task?.createdAt;

    workEntries.forEach((wht) => {
      const seconds = Number(wht?.duration_seconds) || 0;
      if (seconds <= 0) return;

      const dateVal = wht?.started_at || wht?.createdAt || fallbackTaskDate;
      const parsedDate = parseLocalOrIsoDate(dateVal);

      if (isFiltered) {
        if (!matchesYearMonthFilter(parsedDate, selectedYear, selectedMonth)) {
          return;
        }
      }

      summary[targetKey].totalSeconds += seconds;
      if (parsedDate) {
        const m = parsedDate.getMonth();
        const y = parsedDate.getFullYear();
        const monthYear = `${MONTHS_SHORT[m]} ${y}`;
        summary[targetKey].monthlyBreakdown[monthYear] =
          (summary[targetKey].monthlyBreakdown[monthYear] || 0) + seconds;
      }
    });
  });

  const normalizedTeamOrder = PROJECT_HOME_TEAM_ORDER.map(normalizeTeamName);
  const validTeams = Object.values(summary).filter((item) =>
    normalizedTeamOrder.includes(normalizeTeamName(item.teamName)),
  );

  return validTeams.sort(
    (a, b) =>
      normalizedTeamOrder.indexOf(normalizeTeamName(a.teamName)) -
      normalizedTeamOrder.indexOf(normalizeTeamName(b.teamName)),
  );
};
