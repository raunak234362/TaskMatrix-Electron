import { useState } from "react";
import { toast } from "react-toastify";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import Service from "../../../../api/Service";
import {
  cleanObject,
  PROBATION_ACTION_OPTIONS,
  QUALIFICATION_LEVEL_OPTIONS,
  SCORE_TYPE_OPTIONS,
  unwrapData,
  unwrapList,
} from "../EmployeeHRSections";
import LockedStepNotice from "./LockedStepNotice";
import { inputClass, labelClass } from "./employeeConstants";

const StepQualificationProbation = ({
  createdUserId,
  profileSaved,
  qualifications,
  setQualifications,
  probationHistory,
  setProbationHistory,
  onUnlockRedirect,
  onBack,
  onNext,
}) => {
  const [savingQual, setSavingQual] = useState(false);
  const [savingProbation, setSavingProbation] = useState(false);
  const [qualForm, setQualForm] = useState({
    qualificationLevel: "GRADUATION",
    courseName: "",
    specialization: "",
    institutionName: "",
    boardOrUniversity: "",
    yearOfPassing: "",
    scoreType: "PERCENTAGE",
    score: "",
    isHighest: true,
  });
  const [probForm, setProbForm] = useState({
    action: "INITIAL",
    durationMonths: 3,
    previousEndDate: "",
    newEndDate: "",
    reason: "",
  });

  if (!createdUserId || !profileSaved) {
    return (
      <LockedStepNotice
        title={!createdUserId ? "Create User First" : "Save HR Profile First"}
        message="Qualifications and probation records require an initialized Employee Profile."
        buttonLabel={!createdUserId ? "Go to Step 1" : "Go to Step 2: HR Profile"}
        onAction={onUnlockRedirect}
      />
    );
  }

  const handleAddQualification = async (e) => {
    e.preventDefault();
    if (!qualForm.courseName.trim() && !qualForm.institutionName.trim()) {
      toast.error("Enter at least course name or institution name");
      return;
    }
    const payload = cleanObject({
      ...qualForm,
      courseName: qualForm.courseName.trim(),
      specialization: qualForm.specialization.trim(),
      institutionName: qualForm.institutionName.trim(),
      boardOrUniversity: qualForm.boardOrUniversity.trim(),
      yearOfPassing: qualForm.yearOfPassing ? Number(qualForm.yearOfPassing) : undefined,
      score: qualForm.score.trim(),
      isHighest: Boolean(qualForm.isHighest),
    });
    try {
      setSavingQual(true);
      const res = await Service.AddEmployeeQualification(createdUserId, payload);
      const listRes = await Service.GetEmployeeQualifications(createdUserId).catch(() => null);
      const parsed = unwrapList(listRes);
      setQualifications(
        parsed.length > 0 ? parsed : [...qualifications, unwrapData(res) || payload]
      );
      setQualForm({
        qualificationLevel: "GRADUATION",
        courseName: "",
        specialization: "",
        institutionName: "",
        boardOrUniversity: "",
        yearOfPassing: "",
        scoreType: "PERCENTAGE",
        score: "",
        isHighest: false,
      });
      toast.success("Qualification added");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add qualification");
    } finally {
      setSavingQual(false);
    }
  };

  const handleDeleteQualification = async (qualId) => {
    try {
      await Service.DeleteEmployeeQualification(createdUserId, qualId);
      setQualifications((prev) => prev.filter((q) => q.id !== qualId));
      toast.success("Qualification removed");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to remove qualification");
    }
  };

  const handleRecordProbation = async (e) => {
    e.preventDefault();
    if (
      (probForm.action === "EXTENDED" || probForm.action === "CONFIRMED") &&
      !probForm.reason.trim()
    ) {
      toast.error("Reason is required for EXTENDED or CONFIRMED probation actions");
      return;
    }
    const payload = cleanObject({
      action: probForm.action,
      durationMonths: probForm.durationMonths ? Number(probForm.durationMonths) : undefined,
      previousEndDate: probForm.previousEndDate,
      newEndDate: probForm.newEndDate,
      reason: probForm.reason.trim(),
    });
    try {
      setSavingProbation(true);
      const res = await Service.RecordEmployeeProbationEvent(createdUserId, payload);
      setProbationHistory((prev) => [unwrapData(res) || payload, ...prev]);
      setProbForm({
        action: "INITIAL",
        durationMonths: 3,
        previousEndDate: "",
        newEndDate: "",
        reason: "",
      });
      toast.success("Probation event recorded");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to record probation event");
    } finally {
      setSavingProbation(false);
    }
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleAddQualification}
        className="bg-[#f4faf0] border border-green-600/40 p-5 space-y-4"
      >
        <h4 className="text-sm font-bold text-black uppercase tracking-wider">
          Add Academic Qualification
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className={labelClass}>Qualification Level</label>
            <select
              value={qualForm.qualificationLevel}
              onChange={(e) =>
                setQualForm({ ...qualForm, qualificationLevel: e.target.value })
              }
              className={inputClass}
            >
              {QUALIFICATION_LEVEL_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Course Name</label>
            <input
              type="text"
              value={qualForm.courseName}
              onChange={(e) => setQualForm({ ...qualForm, courseName: e.target.value })}
              placeholder="e.g. B.Tech"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Specialization</label>
            <input
              type="text"
              value={qualForm.specialization}
              onChange={(e) => setQualForm({ ...qualForm, specialization: e.target.value })}
              placeholder="e.g. Civil Engineering"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Institution Name</label>
            <input
              type="text"
              value={qualForm.institutionName}
              onChange={(e) => setQualForm({ ...qualForm, institutionName: e.target.value })}
              placeholder="e.g. NIT Surathkal"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Board / University</label>
            <input
              type="text"
              value={qualForm.boardOrUniversity}
              onChange={(e) =>
                setQualForm({ ...qualForm, boardOrUniversity: e.target.value })
              }
              placeholder="e.g. NITK"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Year of Passing</label>
            <input
              type="number"
              min="1950"
              max="2100"
              value={qualForm.yearOfPassing}
              onChange={(e) => setQualForm({ ...qualForm, yearOfPassing: e.target.value })}
              placeholder="2020"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Score Type</label>
            <select
              value={qualForm.scoreType}
              onChange={(e) => setQualForm({ ...qualForm, scoreType: e.target.value })}
              className={inputClass}
            >
              {SCORE_TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Score / CGPA</label>
            <input
              type="text"
              value={qualForm.score}
              onChange={(e) => setQualForm({ ...qualForm, score: e.target.value })}
              placeholder="8.4"
              className={inputClass}
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-xs font-bold uppercase text-black cursor-pointer">
              <input
                type="checkbox"
                checked={qualForm.isHighest}
                onChange={(e) => setQualForm({ ...qualForm, isHighest: e.target.checked })}
                className="accent-green-600"
              />
              Highest Qualification
            </label>
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingQual}
            className="px-5 py-2 bg-green-50 border-2 border-green-700/80 hover:bg-green-100 text-xs font-bold uppercase text-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {savingQual ? "Saving..." : "Add Qualification"}
          </button>
        </div>
      </form>

      {qualifications.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {qualifications.map((q, idx) => (
            <div
              key={q.id || idx}
              className="p-3.5 bg-white border border-gray-200 border-l-4 border-l-green-600 flex items-start justify-between gap-2"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-gray-100 text-[10px] font-bold uppercase">
                    {q.qualificationLevel}
                  </span>
                  {q.isHighest && (
                    <span className="px-2 py-0.5 bg-green-50 border border-green-300 text-green-800 text-[10px] font-bold uppercase">
                      Highest
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-black mt-1">
                  {q.courseName} {q.specialization ? `(${q.specialization})` : ""}
                </p>
                <p className="text-xs text-gray-600">
                  {q.institutionName} • {q.yearOfPassing || "—"} • {q.score || "—"}
                </p>
              </div>
              {q.id && (
                <button
                  type="button"
                  onClick={() => handleDeleteQualification(q.id)}
                  className="p-1 text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <form
        onSubmit={handleRecordProbation}
        className="bg-gray-50 border border-gray-200 p-5 space-y-4"
      >
        <h4 className="text-sm font-bold text-black uppercase tracking-wider">
          Record Initial Probation Event (Optional)
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className={labelClass}>Action</label>
            <select
              value={probForm.action}
              onChange={(e) => setProbForm({ ...probForm, action: e.target.value })}
              className={inputClass}
            >
              {PROBATION_ACTION_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Duration (Months)</label>
            <input
              type="number"
              min="0"
              value={probForm.durationMonths}
              onChange={(e) => setProbForm({ ...probForm, durationMonths: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Previous End Date</label>
            <input
              type="date"
              value={probForm.previousEndDate}
              onChange={(e) => setProbForm({ ...probForm, previousEndDate: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>New End Date</label>
            <input
              type="date"
              value={probForm.newEndDate}
              onChange={(e) => setProbForm({ ...probForm, newEndDate: e.target.value })}
              className={inputClass}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1 min-w-[220px]">
            <label className={labelClass}>
              Reason {probForm.action !== "INITIAL" ? "*" : "(Optional)"}
            </label>
            <input
              type="text"
              value={probForm.reason}
              onChange={(e) => setProbForm({ ...probForm, reason: e.target.value })}
              placeholder="Initial probation period"
              className={inputClass}
            />
          </div>
          <button
            type="submit"
            disabled={savingProbation}
            className="px-5 py-2 bg-white border-2 border-black hover:bg-gray-100 text-xs font-bold uppercase cursor-pointer"
          >
            {savingProbation ? "Recording..." : "Record Probation"}
          </button>
        </div>
        {probationHistory.length > 0 && (
          <p className="text-xs font-bold text-green-700">
            {probationHistory.length} probation event(s) recorded
          </p>
        )}
      </form>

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
          Continue to Family <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default StepQualificationProbation;
