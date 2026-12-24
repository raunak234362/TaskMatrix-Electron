import { useEffect, useState } from "react";
import { AlertCircle, Check, ChevronLeft, RefreshCw } from "lucide-react";
import Service from "../../../../api/Service";
import { unwrapData } from "../EmployeeHRSections";
import LockedStepNotice from "./LockedStepNotice";

const StepOnboardingSummary = ({
  createdUserId,
  createdUser,
  sectionDone,
  counts,
  onSelectStep,
  onGoToAccount,
  onBack,
  onFinish,
}) => {
  const [onboardingStatus, setOnboardingStatus] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchOnboardingStatus = async () => {
    if (!createdUserId) return;
    try {
      setLoading(true);
      const res = await Service.GetEmployeeOnboardingStatus(createdUserId);
      setOnboardingStatus(unwrapData(res));
    } catch (err) {
      console.error("Error fetching onboarding status:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (createdUserId) {
      fetchOnboardingStatus();
    }
  }, [createdUserId]);

  if (!createdUserId) {
    return (
      <LockedStepNotice
        title="No Employee Created Yet"
        message="Start at Step 1 to create the employee user account first."
        buttonLabel="Go to Step 1: Basic Account"
        onAction={onGoToAccount}
      />
    );
  }

  const onboardingProgressSteps = (() => {
    if (!onboardingStatus) return [];
    if (Array.isArray(onboardingStatus.steps)) return onboardingStatus.steps;
    const checks = [
      ["profileComplete", "HR Profile"],
      ["hasProfile", "HR Profile"],
      ["hasQualification", "Qualification"],
      ["hasQualifications", "Qualification"],
      ["hasFamily", "Family Members"],
      ["hasStatutory", "Statutory IDs"],
      ["hasBank", "Bank Details"],
      ["hasSalary", "Salary Structure"],
      ["hasDocuments", "Documents"],
    ];
    const seen = new Set();
    const list = [];
    checks.forEach(([key, label]) => {
      if (onboardingStatus[key] !== undefined && !seen.has(label)) {
        seen.add(label);
        list.push({ label, done: Boolean(onboardingStatus[key]) });
      }
    });
    if (onboardingStatus.sections && typeof onboardingStatus.sections === "object") {
      Object.entries(onboardingStatus.sections).forEach(([k, v]) => {
        const done = typeof v === "boolean" ? v : Boolean(v?.completed ?? v?.done);
        list.push({ label: k.replace(/([A-Z])/g, " $1").toUpperCase(), done });
      });
    }
    return list;
  })();

  const createdFullName = [createdUser?.firstName, createdUser?.lastName]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase text-gray-600">
          Onboarding Status for {createdFullName || createdUser?.username}
        </span>
        <button
          type="button"
          onClick={fetchOnboardingStatus}
          className="px-3 py-1 bg-white border border-black text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Status
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "User Account", done: sectionDone.account, step: "account" },
          { label: "HR Profile", done: sectionDone.profile, step: "profile" },
          {
            label: `Qualifications (${counts.qualifications})`,
            done: counts.qualifications > 0,
            step: "qualifications",
          },
          {
            label: `Family (${counts.familyMembers})`,
            done: counts.familyMembers > 0,
            step: "family",
          },
          { label: "Statutory IDs", done: counts.statutorySaved, step: "statutoryDocs" },
          {
            label: `Documents (${counts.documents})`,
            done: counts.documents > 0,
            step: "statutoryDocs",
          },
          {
            label: `Bank Accounts (${counts.bankAccounts})`,
            done: counts.bankAccounts > 0,
            step: "bank",
          },
          { label: "Salary Structure", done: counts.salaries > 0, step: "salary" },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onSelectStep(item.step)}
            className={`p-4 border text-left transition-all cursor-pointer ${
              item.done
                ? "bg-[#f4faf0] border-green-600/60"
                : "bg-gray-50 border-gray-200 hover:border-black"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-black">{item.label}</span>
              {item.done ? (
                <Check className="w-4 h-4 text-green-700" />
              ) : (
                <AlertCircle className="w-4 h-4 text-gray-400" />
              )}
            </div>
            <span className="text-[11px] text-gray-600 block mt-1">
              {item.done ? "Completed" : "Click to add"}
            </span>
          </button>
        ))}
      </div>

      {onboardingProgressSteps.length > 0 && (
        <div className="bg-white border border-gray-200 p-4 space-y-2">
          <span className="text-xs font-bold uppercase text-black block">
            Server Onboarding Checklist
          </span>
          <div className="flex flex-wrap gap-2">
            {onboardingProgressSteps.map((s, idx) => (
              <span
                key={s.label || idx}
                className={`px-2.5 py-1 text-xs font-bold uppercase border ${
                  s.done
                    ? "bg-green-50 text-green-800 border-green-300"
                    : "bg-gray-50 text-gray-600 border-gray-200"
                }`}
              >
                {s.label}: {s.done ? "Done" : "Pending"}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="pt-4 border-t border-gray-100 flex justify-between">
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-1.5 bg-white border-2 border-gray-300 hover:border-black text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>
        <button
          type="button"
          onClick={onFinish}
          className="px-6 py-2 bg-green-50 text-black border-2 border-green-700/80 hover:bg-green-100 text-sm font-bold uppercase tracking-tight cursor-pointer"
        >
          Finish & Close
        </button>
      </div>
    </div>
  );
};

export default StepOnboardingSummary;
