import { useState } from "react";
import { toast } from "react-toastify";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Service from "../../../../api/Service";
import { cleanObject, unwrapData, unwrapList } from "../EmployeeHRSections";
import LockedStepNotice from "./LockedStepNotice";
import { inputClass, labelClass } from "./employeeConstants";

const StepSalaryDetails = ({
  createdUserId,
  profileSaved,
  salaries,
  setSalaries,
  onUnlockRedirect,
  onBack,
  onNext,
}) => {
  const [saving, setSaving] = useState(false);
  const [salaryForm, setSalaryForm] = useState({
    fixedCtcMonthly: "",
    fixedGrossMonthly: "",
    netTakeHomeMonthly: "",
    currency: "INR",
    effectiveFrom: new Date().toISOString().slice(0, 10),
    revisionNotes: "Initial onboarding salary structure",
  });

  if (!createdUserId || !profileSaved) {
    return (
      <LockedStepNotice
        title={!createdUserId ? "Create User First" : "Save HR Profile First"}
        message="Salary compensation revisions require an initialized Employee Profile."
        buttonLabel={!createdUserId ? "Go to Step 1" : "Go to Step 2: HR Profile"}
        onAction={onUnlockRedirect}
      />
    );
  }

  const handleSaveSalary = async (e) => {
    e.preventDefault();
    if (
      salaryForm.fixedCtcMonthly === "" ||
      salaryForm.fixedGrossMonthly === "" ||
      salaryForm.netTakeHomeMonthly === ""
    ) {
      toast.error("Fixed CTC, Fixed Gross, and Net Take Home are required");
      return;
    }
    const payload = cleanObject({
      fixedCtcMonthly: Number(salaryForm.fixedCtcMonthly),
      fixedGrossMonthly: Number(salaryForm.fixedGrossMonthly),
      netTakeHomeMonthly: Number(salaryForm.netTakeHomeMonthly),
      currency: salaryForm.currency.trim().toUpperCase() || "INR",
      effectiveFrom: salaryForm.effectiveFrom,
      revisionNotes: salaryForm.revisionNotes.trim(),
    });
    try {
      setSaving(true);
      const res = await Service.CreateEmployeeSalaryRevision(createdUserId, payload);
      const listRes = await Service.GetEmployeeSalaryStructures(createdUserId).catch(() => null);
      const parsed = unwrapList(listRes);
      setSalaries(parsed.length > 0 ? parsed : [unwrapData(res) || payload]);
      toast.success("Salary structure saved");
      onNext?.();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save salary structure");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSaveSalary}
        className="bg-[#f4faf0] border border-green-600/40 p-5 space-y-4"
      >
        <h4 className="text-sm font-bold text-black uppercase tracking-wider">
          Initial Salary Structure
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className={labelClass}>Fixed CTC (Monthly) *</label>
            <input
              type="number"
              min="0"
              value={salaryForm.fixedCtcMonthly}
              onChange={(e) =>
                setSalaryForm({ ...salaryForm, fixedCtcMonthly: e.target.value })
              }
              placeholder="75000"
              className={inputClass}
            />
            <p className="mt-1 text-xs font-semibold text-gray-600">
              Annual CTC: {salaryForm.fixedCtcMonthly
                ? `${salaryForm.currency || "INR"} ${(Number(salaryForm.fixedCtcMonthly) * 12).toLocaleString("en-IN")}`
                : "—"}
            </p>
          </div>
          <div>
            <label className={labelClass}>Fixed Gross (Monthly) *</label>
            <input
              type="number"
              min="0"
              value={salaryForm.fixedGrossMonthly}
              onChange={(e) =>
                setSalaryForm({ ...salaryForm, fixedGrossMonthly: e.target.value })
              }
              placeholder="65000"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Net Take Home (Monthly) *</label>
            <input
              type="number"
              min="0"
              value={salaryForm.netTakeHomeMonthly}
              onChange={(e) =>
                setSalaryForm({ ...salaryForm, netTakeHomeMonthly: e.target.value })
              }
              placeholder="58000"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Currency</label>
            <input
              type="text"
              value={salaryForm.currency}
              onChange={(e) =>
                setSalaryForm({ ...salaryForm, currency: e.target.value.toUpperCase() })
              }
              className={`${inputClass} uppercase`}
            />
          </div>
          <div>
            <label className={labelClass}>Effective From *</label>
            <input
              type="date"
              value={salaryForm.effectiveFrom}
              onChange={(e) =>
                setSalaryForm({ ...salaryForm, effectiveFrom: e.target.value })
              }
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Revision Notes</label>
            <input
              type="text"
              value={salaryForm.revisionNotes}
              onChange={(e) =>
                setSalaryForm({ ...salaryForm, revisionNotes: e.target.value })
              }
              className={inputClass}
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2 bg-green-50 border-2 border-green-700/80 hover:bg-green-100 text-xs font-bold uppercase text-black cursor-pointer"
          >
            {saving ? "Saving..." : "Save Salary & View Summary →"}
          </button>
        </div>
      </form>

      {salaries.length > 0 && (
        <div className="p-4 bg-white border border-gray-200 border-l-4 border-l-green-600 text-sm">
          <span className="text-xs font-bold uppercase text-green-800">
            Saved Current Compensation
          </span>
          <p className="font-bold text-black mt-1">
            CTC: {salaries[0].currency || "INR"} {salaries[0].fixedCtcMonthly} | Gross:{" "}
            {salaries[0].fixedGrossMonthly} | Net Take Home: {salaries[0].netTakeHomeMonthly}
          </p>
          <p className="text-xs text-gray-600 mt-1">
            Annual CTC: {salaries[0].currency || "INR"} {(Number(salaries[0].fixedCtcMonthly || 0) * 12).toLocaleString("en-IN")}
          </p>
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
          onClick={onNext}
          className="px-6 py-1.5 bg-green-50 text-black border-2 border-green-700/80 hover:bg-green-100 text-sm font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
        >
          Go to Summary <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default StepSalaryDetails;
