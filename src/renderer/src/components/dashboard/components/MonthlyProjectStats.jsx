import React, { useMemo } from "react";
import { Users } from "lucide-react";
import { motion } from "framer-motion";
import { formatSeconds } from "../../../utils/timeUtils";
import { MONTHS_SHORT, buildTeamSummary } from "../projectDashboardUtils";

const MonthlyProjectStats = ({
  tasks,
  projects,
  selectedMonth,
  selectedYear,
  teams = [],
  projectsByTeam,
  handleStatClick,
}) => {
  const isFiltered =
    (selectedMonth !== null && selectedMonth !== undefined) ||
    (selectedYear !== null && selectedYear !== undefined);

  const teamSummary = useMemo(
    () =>
      buildTeamSummary({
        teams,
        projectsByTeam,
        projects,
        tasks,
        selectedYear,
        selectedMonth,
      }),
    [projects, tasks, teams, projectsByTeam, selectedMonth, selectedYear],
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-2 gap-4">
      {teamSummary.map((team) => (
        <motion.div
          key={team.teamName}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-xl shadow-sm border border-black/5 overflow-hidden hover:border-black/20 transition-all group"
        >
          {/* Team Header */}
          <div className="bg-green-100/50 p-2 sm:p-3 border-b border-black/5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 shrink-0">
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-black/60" />
              <h3 className="text-sm sm:text-base font-bold text-black uppercase tracking-widest truncate">
                {team.teamName}
              </h3>
            </div>
            
            <div className="flex items-center gap-4 shrink-0">
              <button
                onClick={() => {
                  const teamProjects =
                    team.projects || projectsByTeam[team.id]?.projects || [];
                  handleStatClick(teamProjects, "ALL", "TOTAL");
                }}
                className="flex items-center gap-1.5 hover:opacity-70 transition-opacity cursor-pointer group/headerprojects"
              >
                <span className="text-[10px] sm:text-[11px] text-gray-500 uppercase tracking-widest">
                  Awarded Projects:
                </span>
                <span className="text-sm sm:text-base font-bold text-gray-800">
                  {team.projectCount}
                </span>
              </button>
              
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] sm:text-[11px] text-black/50 uppercase tracking-widest">
                  Project Time:
                </span>
                <span className="text-sm sm:text-base font-bold text-black">
                  {formatSeconds(team.totalSeconds)}
                </span>
              </div>
            </div>
          </div>

          <div className="p-3 sm:p-4 space-y-3">
            {/* IFA/IFC/COR Grid */}
            <div className="border border-black/5 rounded-lg overflow-hidden bg-white">
              <div className="grid grid-cols-3 divide-x divide-black/5">
                {["IFA", "IFC", "COR"].map((stage) => (
                  <div key={stage} className="flex flex-col">
                    {/* Header */}
                    <div className="bg-gray-50/80 border-b border-black/5 py-1 text-center text-xs font-bold tracking-widest text-black/60 uppercase">
                      {stage}
                    </div>
                    {/* Content */}
                    <div className="p-1 space-y-0.5">
                      {[
                        {
                          label: "Active",
                          key: "active",
                          color: "green",
                          status: "ACTIVE",
                        },
                        {
                          label: "On-Hold",
                          key: "onHold",
                          color: "orange",
                          status: "ONHOLD",
                        },
                        {
                          label: "Completed",
                          key: "completed",
                          color: "blue",
                          status: "COMPLETE",
                        },
                      ].map((item) => (
                        <button
                          key={item.key}
                          onClick={() =>
                            handleStatClick(
                              team.projects ||
                                projectsByTeam[team.id]?.projects ||
                                [],
                              stage,
                              item.status,
                            )
                          }
                          className={`w-full flex items-center justify-between px-1.5 py-0.5 rounded-md hover:bg-gray-50 transition-all cursor-pointer group/btn`}
                        >
                          <span className="text-xs font-semibold text-gray-600 uppercase truncate">
                            {item.label}
                          </span>
                          <span
                            className={`text-sm font-bold ${item.key === "active"
                              ? "text-green-600"
                              : item.key === "onHold"
                                ? "text-orange-500"
                                : "text-blue-500"
                              }`}
                          >
                            {(team.stats[stage])?.[item.key] || 0}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Monthly Breakdown Section (Only when filtered) */}
            {isFiltered && (
              <div className="space-y-1.5 pt-2 border-t border-black/5">
                <h4 className="text-[9px] font-bold text-black/40 uppercase tracking-widest px-1">
                  Monthly Breakdown
                </h4>
                <div className="space-y-1 max-h-24 overflow-y-auto pr-1 custom-scrollbar">
                  {Object.entries(team.monthlyBreakdown)
                    .sort((a, b) => {
                      const [monthA, yearA] = a[0].split(" ");
                      const [monthB, yearB] = b[0].split(" ");
                      const yearDiff = Number(yearB) - Number(yearA);
                      if (yearDiff !== 0) return yearDiff;
                      return (
                        MONTHS_SHORT.indexOf(monthB) -
                        MONTHS_SHORT.indexOf(monthA)
                      );
                    })
                    .map(([monthYear, seconds]) => (
                      <div
                        key={monthYear}
                        className="flex items-center justify-between py-0.5 px-1.5 rounded-md hover:bg-gray-50 transition-colors"
                      >
                        <span className="text-[10px] font-medium text-gray-600">
                          {monthYear}
                        </span>
                        <span className="text-[10px] font-bold text-black">
                          {formatSeconds(seconds)}
                        </span>
                      </div>
                    ))}
                  {Object.keys(team.monthlyBreakdown).length === 0 && (
                    <p className="text-[9px] text-gray-400 italic text-center py-1">
                      No task data
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      ))}
    </div>
  );
};

export default MonthlyProjectStats;
