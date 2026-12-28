import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
  Award,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Edit2,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Landmark,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from "lucide-react";
import Service from "../../../api/Service";
import { formatDateTime } from "../../../utils/dateUtils";

export const HR_PRIVILEGED_ROLES = [
  "ADMIN",
  "SYSTEM_ADMIN",
  "HUMAN_RESOURCE",
  "DEPUTY_MANAGER",
];

export const DOC_TYPE_OPTIONS = [
  { label: "Aadhaar Card", value: "AADHAAR" },
  { label: "PAN Card", value: "PAN" },
  { label: "UAN Document", value: "UAN" },
  { label: "PF Document", value: "PF" },
  { label: "ESIC Document", value: "ESIC" },
  { label: "Passport", value: "PASSPORT" },
  { label: "Bank Passbook / Cheque", value: "BANK_PASSBOOK_OR_CHEQUE" },
  { label: "Qualification Certificate", value: "QUALIFICATION" },
  { label: "Other", value: "OTHER" },
];

export const QUALIFICATION_LEVEL_OPTIONS = [
  { label: "SSLC (10th)", value: "SSLC_10TH" },
  { label: "PUC (11th / 12th)", value: "PUC_11TH_12TH" },
  { label: "Diploma", value: "DIPLOMA" },
  { label: "Undergraduate", value: "UNDERGRADUATE" },
  { label: "Postgraduate", value: "POSTGRADUATE" },
  { label: "Doctorate", value: "DOCTORATE" },
  { label: "Certification", value: "CERTIFICATION" },
  { label: "Other", value: "OTHER" },
];

export const SCORE_TYPE_OPTIONS = [
  { label: "Percentage", value: "PERCENTAGE" },
  { label: "CGPA", value: "CGPA" },
  { label: "Grade", value: "GRADE" },
];

export const PROBATION_ACTION_OPTIONS = [
  { label: "Initial", value: "INITIAL" },
  { label: "Extended", value: "EXTENDED" },
  { label: "Confirmed", value: "CONFIRMED" },
];

export const FAMILY_RELATION_OPTIONS = [
  { label: "Father", value: "FATHER" },
  { label: "Mother", value: "MOTHER" },
  { label: "Spouse", value: "SPOUSE" },
  { label: "Child", value: "CHILD" },
  { label: "Son", value: "SON" },
  { label: "Daughter", value: "DAUGHTER" },
];

export const cleanObject = (obj) =>
  Object.fromEntries(
    Object.entries(obj || {}).filter(
      ([, v]) => v !== "" && v !== undefined && v !== null && !Number.isNaN(v)
    )
  );

export const unwrapData = (res) => {
  if (res === null || res === undefined) return null;
  if (Array.isArray(res)) return res;
  if (res?.data !== undefined) return res.data;
  return res;
};

export const unwrapList = (res) => {
  const inner = unwrapData(res);
  if (Array.isArray(inner)) return inner;
  if (Array.isArray(inner?.items)) return inner.items;
  if (Array.isArray(inner?.records)) return inner.records;
  return [];
};

export const formatYearsAndMonths = (totalMonths) => {
  if (totalMonths === null || totalMonths === undefined || totalMonths === "") return "—";
  const parsed = Number(totalMonths);
  if (!Number.isFinite(parsed) || parsed < 0) return "—";
  const wholeMonths = Math.round(parsed);
  const years = Math.floor(wholeMonths / 12);
  const months = wholeMonths % 12;
  const parts = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? "Year" : "Years"}`);
  if (months > 0 || parts.length === 0) {
    parts.push(`${months} ${months === 1 ? "Month" : "Months"}`);
  }
  return parts.join(" ");
};

const formatDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  return d.toLocaleDateString("en-US", {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  });
};

const toDateInput = (val) => {
  if (!val) return "";
  return String(val).slice(0, 10);
};

const formatMoney = (amount, currency = "INR") => {
  if (amount === null || amount === undefined || amount === "") return "—";
  const num = Number(amount);
  if (Number.isNaN(num)) return String(amount);
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 0,
    }).format(num);
  } catch {
    return `${currency} ${num.toLocaleString()}`;
  }
};

const MAX_DOC_BYTES = 10 * 1024 * 1024;
const ALLOWED_DOC_TYPES = ["application/pdf", "image/jpeg", "image/jpg"];

const SectionTitle = ({ title, subtitle, action }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
    <div className="flex items-center gap-3">
      <div className="w-1.5 h-6 bg-[#6bbd45] shrink-0" />
      <div>
        <h3 className="text-lg font-semibold text-black tracking-normal uppercase">{title}</h3>
        {subtitle && <p className="text-xs text-gray-500 mt-0.5 tracking-normal">{subtitle}</p>}
      </div>
    </div>
    {action}
  </div>
);

const DetailRow = ({ label, value, href }) => (
  <div className="flex justify-between items-center pb-2 border-b border-gray-200 gap-4 tracking-normal">
    <span className="font-semibold text-black uppercase tracking-normal text-sm shrink-0">
      {label}:
    </span>
    {href ? (
      <a
        href={href}
        className="font-normal text-green-700 hover:underline text-sm tracking-normal text-right truncate"
      >
        {value || "—"}
      </a>
    ) : (
      <span className="font-normal text-black text-sm tracking-normal text-right break-words">
        {value !== undefined && value !== null && String(value).trim() !== ""
          ? String(value)
          : "—"}
      </span>
    )}
  </div>
);

const MissingProfileBanner = ({ onInitialize }) => (
  <div className="p-6 bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-4">
    <div>
      <p className="text-sm font-bold text-black uppercase">
        HR Profile Not Initialized Yet
      </p>
      <p className="text-xs text-gray-700 mt-1">
        Create the employee profile first to enable qualifications, probation history, family, statutory IDs, bank accounts, salary revisions, and documents.
      </p>
    </div>
    {onInitialize && (
      <button
        type="button"
        onClick={onInitialize}
        className="px-5 py-2 bg-green-50 text-black border-2 border-green-700/80 hover:bg-green-100 font-bold text-xs uppercase tracking-tight cursor-pointer"
      >
        Initialize HR Profile
      </button>
    )}
  </div>
);

const inputClass =
  "w-full px-3 py-2 border border-black bg-white text-sm text-black focus:outline-none focus:ring-1 focus:ring-green-600";
const labelClass =
  "block text-xs font-bold text-black uppercase tracking-wider mb-1";

export const TotalExperienceField = ({ value, onChange, inputClassName = inputClass, labelClassName = labelClass }) => {
  const hasValue = value !== undefined && value !== null && value !== "";
  const numericTotal = hasValue ? Number(value) : 0;
  const yearsVal = hasValue && Number.isFinite(numericTotal) ? Math.floor(numericTotal / 12) : "";
  const monthsVal = hasValue && Number.isFinite(numericTotal) ? numericTotal % 12 : "";

  const handleYearsChange = (raw) => {
    const currentMos = Number.isFinite(numericTotal) ? numericTotal % 12 : 0;
    if (raw === "" && (!hasValue || currentMos === 0)) {
      onChange("");
      return;
    }
    const yrs = Math.max(0, Number(raw || 0));
    onChange(yrs * 12 + currentMos);
  };

  const handleMonthsChange = (raw) => {
    const currentYrs = Number.isFinite(numericTotal) ? Math.floor(numericTotal / 12) : 0;
    if (raw === "" && (!hasValue || currentYrs === 0)) {
      onChange("");
      return;
    }
    const mos = Math.min(11, Math.max(0, Number(raw || 0)));
    onChange(currentYrs * 12 + mos);
  };

  return (
    <div>
      <label className={labelClassName}>Total Experience</label>
      <div className="grid grid-cols-2 gap-2">
        <div className="relative">
          <input
            type="number"
            min="0"
            value={yearsVal}
            onChange={(e) => handleYearsChange(e.target.value)}
            placeholder="Years"
            className={`${inputClassName} pr-10`}
          />
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-gray-500 uppercase pointer-events-none">
            Yrs
          </span>
        </div>
        <div className="relative">
          <input
            type="number"
            min="0"
            max="11"
            value={monthsVal}
            onChange={(e) => handleMonthsChange(e.target.value)}
            placeholder="Months"
            className={`${inputClassName} pr-10`}
          />
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-gray-500 uppercase pointer-events-none">
            Mos
          </span>
        </div>
      </div>
    </div>
  );
};

// ── 1. Overview & HR Profile Section ───────────────────────────────────────────
export const EmployeeOverviewSection = ({
  employee,
  profile,
  onboardingStatus,
  canEdit,
  onEditEmployee,
}) => {
  const userObj = profile?.user || employee;

  const onboardingSteps = (() => {
    if (!onboardingStatus) return [];
    if (Array.isArray(onboardingStatus.steps)) return onboardingStatus.steps;
    const checks = [
      ["profileComplete", "HR Profile"],
      ["hasProfile", "HR Profile"],
      ["hasQualification", "Qualification"],
      ["hasQualifications", "Qualification"],
      ["hasFamily", "Family Details"],
      ["hasStatutory", "Statutory IDs"],
      ["hasBank", "Bank Details"],
      ["hasSalary", "Salary Structure"],
      ["hasDocuments", "Documents"],
    ];
    const items = [];
    const seenLabels = new Set();
    checks.forEach(([key, label]) => {
      if (onboardingStatus[key] !== undefined && !seenLabels.has(label)) {
        seenLabels.add(label);
        items.push({ label, done: Boolean(onboardingStatus[key]) });
      }
    });
    if (onboardingStatus.sections && typeof onboardingStatus.sections === "object") {
      Object.entries(onboardingStatus.sections).forEach(([k, v]) => {
        const done = typeof v === "boolean" ? v : Boolean(v?.completed ?? v?.done);
        items.push({ label: k.replace(/([A-Z])/g, " $1").toUpperCase(), done });
      });
    }
    return items;
  })();

  const completionPct =
    onboardingStatus?.completionPercentage ??
    onboardingStatus?.percentage ??
    (onboardingSteps.length > 0
      ? Math.round(
          (onboardingSteps.filter((s) => s.done || s.completed).length /
            onboardingSteps.length) *
            100
        )
      : null);

  return (
    <div className="space-y-6">
      <SectionTitle
        title="Employee Details"
       
      />

      {!profile && canEdit && (
        <MissingProfileBanner onInitialize={onEditEmployee} />
      )}

      {onboardingStatus && (
        <div className="bg-white border border-gray-200 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-green-700" />
              <span className="text-sm font-bold text-black uppercase tracking-wider">
                Onboarding Completeness
              </span>
            </div>
            {completionPct !== null && (
              <span className="px-3 py-0.5 bg-green-50 border border-green-600/60 text-green-800 text-xs font-bold uppercase">
                {completionPct}% Complete
              </span>
            )}
          </div>
          {completionPct !== null && (
            <div className="w-full h-2 bg-gray-100 overflow-hidden">
              <div
                className="h-full bg-[#6bbd45] transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(0, Number(completionPct)))}%` }}
              />
            </div>
          )}
          {onboardingSteps.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {onboardingSteps.map((step, i) => {
                const done = Boolean(step.done ?? step.completed);
                return (
                  <span
                    key={step.label || step.key || i}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold uppercase border ${
                      done
                        ? "bg-green-50 text-green-800 border-green-300"
                        : "bg-gray-50 text-gray-600 border-gray-200"
                    }`}
                  >
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${done ? "text-green-600" : "text-gray-300"}`}
                    />
                    {step.label || step.name || step.key}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Primary Profile Card matching ProjectDetailsCard */}
      <div className="bg-[#f4faf0] p-6 tracking-normal">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-10 text-sm tracking-normal">
          <div className="space-y-3">
            <DetailRow label="Employee Code" value={profile?.employeeCode} />
            <DetailRow
              label="Username"
              value={employee.username ? String(employee.username).toUpperCase() : "—"}
            />
            <DetailRow label="Designation" value={userObj?.designation || employee.designation} />
            <DetailRow label="Department" value={userObj?.department?.name || employee.department?.name} />
            <DetailRow label="Role" value={userObj?.role || employee.role} />
            <DetailRow
              label="Employment Stage"
              value={userObj?.employmentStage || employee.employmentStage}
            />
            <DetailRow label="Gender" value={profile?.gender} />
            <DetailRow label="Date of Birth" value={formatDate(profile?.dateOfBirth)} />
            <DetailRow label="Blood Group" value={profile?.bloodGroup} />
            <DetailRow label="Marital Status" value={profile?.maritalStatus} />
            <DetailRow label="Tenure" value={profile?.tenureLabel} />
          </div>

          <div className="space-y-3">
            <DetailRow label="Date of Joining" value={formatDate(profile?.dateOfJoining || employee.joiningDate)} />
            <DetailRow label="Date of Confirmation" value={formatDate(profile?.dateOfConfirmation)} />
            <DetailRow label="Experience Type" value={profile?.experienceType} />
            <DetailRow
              label="Total Experience"
              value={formatYearsAndMonths(profile?.totalExperienceMonths)}
            />
            <DetailRow
              label="Probation Period"
              value={
                profile?.probationMonths !== undefined && profile?.probationMonths !== null
                  ? `${profile.probationMonths} Months`
                  : employee.probationPeriodDays !== undefined && employee.probationPeriodDays !== null
                  ? `${employee.probationPeriodDays} Days`
                  : "—"
              }
            />
            <DetailRow label="Agreement Start" value={formatDate(profile?.agreementStartDate)} />
            <DetailRow label="Agreement End" value={formatDate(profile?.agreementEndDate)} />
            <DetailRow label="Working Location" value={profile?.workingLocation} />
            <DetailRow label="Date of Exit" value={formatDate(profile?.dateOfExit || employee.lastWorkingDay)} />
            <DetailRow label="Exit Reason" value={profile?.exitReason || employee.reason} />
            <DetailRow label="Last Updated" value={formatDateTime(profile?.updatedAt || employee.updatedAt)} />
          </div>
        </div>
      </div>

      {/* Contact & Address Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-gray-200 p-5 space-y-3">
          <h4 className="text-sm font-bold text-black uppercase tracking-wider pb-2 border-b border-gray-100">
            Contact Details
          </h4>
          <DetailRow
            label="Official Email"
            value={profile?.officialEmail || employee.email}
            href={(profile?.officialEmail || employee.email) ? `mailto:${profile?.officialEmail || employee.email}` : undefined}
          />
          <DetailRow
            label="Personal Email"
            value={profile?.personalEmail}
            href={profile?.personalEmail ? `mailto:${profile.personalEmail}` : undefined}
          />
          <DetailRow
            label="Mobile Number"
            value={
              employee.phone
                ? `${employee.phone}${employee.extension ? ` (Ext: ${employee.extension})` : ""}`
                : "—"
            }
            href={employee.phone ? `tel:${employee.phone}` : undefined}
          />
          <DetailRow label="Emergency Contact" value={profile?.emergencyContact} />
          <DetailRow label="Alt Phone" value={employee.altPhone} />
          <DetailRow label="Landline" value={employee.landline} />
          <DetailRow label="Alt Landline" value={employee.altLandline} />
        </div>

        <div className="bg-white border border-gray-200 p-5 space-y-4">
          <h4 className="text-sm font-bold text-black uppercase tracking-wider pb-2 border-b border-gray-100">
            Address Information
          </h4>
          <div>
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1">
              Current Address
            </span>
            <p className="text-sm font-semibold text-black leading-relaxed">
              {profile?.currentAddress ||
                [employee.address, employee.city, employee.state, employee.zipCode, employee.country]
                  .filter(Boolean)
                  .join(", ") ||
                "—"}
            </p>
          </div>
          <div className="pt-3 border-t border-gray-100">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1">
              Permanent Address
            </span>
            <p className="text-sm font-semibold text-black leading-relaxed">
              {profile?.permanentAddress || "—"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ── 2. Qualifications and Probation Sections ───────────────────────────────────
export const EmployeeQualificationsProbationSection = ({
  userId,
  profile,
  canEditSelfOrHr,
  isHrPrivileged,
  includeProbation = true,
  includeQualifications = true,
  onInitializeProfile,
  onProfileMutated,
}) => {
  const [qualifications, setQualifications] = useState([]);
  const [probationHistory, setProbationHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showQualForm, setShowQualForm] = useState(false);
  const [editingQualId, setEditingQualId] = useState(null);
  const [qualForm, setQualForm] = useState({
    qualificationLevel: "UNDERGRADUATE",
    courseName: "",
    specialization: "",
    institutionName: "",
    boardOrUniversity: "",
    yearOfPassing: "",
    scoreType: "PERCENTAGE",
    score: "",
    isHighest: false,
  });
  const [savingQual, setSavingQual] = useState(false);

  const [showProbForm, setShowProbForm] = useState(false);
  const [probForm, setProbForm] = useState({
    action: "INITIAL",
    durationMonths: 3,
    previousEndDate: "",
    newEndDate: "",
    reason: "",
  });
  const [savingProb, setSavingProb] = useState(false);

  const loadData = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const [qRes, pRes] = await Promise.all([
        Service.GetEmployeeQualifications(userId).catch(() => null),
        includeProbation
          ? Service.GetEmployeeProbationHistory(userId).catch(() => null)
          : Promise.resolve(null),
      ]);
      setQualifications(unwrapList(qRes));
      setProbationHistory(includeProbation ? unwrapList(pRes) : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [userId]);

  const resetQualForm = () => {
    setEditingQualId(null);
    setQualForm({
      qualificationLevel: "UNDERGRADUATE",
      courseName: "",
      specialization: "",
      institutionName: "",
      boardOrUniversity: "",
      yearOfPassing: "",
      scoreType: "PERCENTAGE",
      score: "",
      isHighest: false,
    });
    setShowQualForm(false);
  };

  const handleEditQual = (q) => {
    setEditingQualId(q.id);
    setQualForm({
      qualificationLevel: q.qualificationLevel || "UNDERGRADUATE",
      courseName: q.courseName || "",
      specialization: q.specialization || "",
      institutionName: q.institutionName || "",
      boardOrUniversity: q.boardOrUniversity || "",
      yearOfPassing: q.yearOfPassing ?? "",
      scoreType: q.scoreType || "PERCENTAGE",
      score: q.score || "",
      isHighest: Boolean(q.isHighest),
    });
    setShowQualForm(true);
  };

  const handleSaveQual = async (e) => {
    e.preventDefault();
    const payload = cleanObject({
      ...qualForm,
      yearOfPassing: qualForm.yearOfPassing ? Number(qualForm.yearOfPassing) : undefined,
      isHighest: Boolean(qualForm.isHighest),
    });
    try {
      setSavingQual(true);
      if (editingQualId) {
        await Service.UpdateEmployeeQualification(userId, editingQualId, payload);
        toast.success("Qualification updated");
      } else {
        await Service.AddEmployeeQualification(userId, payload);
        toast.success("Qualification added");
      }
      resetQualForm();
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save qualification");
    } finally {
      setSavingQual(false);
    }
  };

  const handleDeleteQual = async (qualificationId) => {
    if (!window.confirm("Delete this qualification record?")) return;
    try {
      await Service.DeleteEmployeeQualification(userId, qualificationId);
      toast.success("Qualification deleted");
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to delete qualification");
    }
  };

  const handleRecordProbation = async (e) => {
    e.preventDefault();
    if (
      (probForm.action === "EXTENDED" || probForm.action === "CONFIRMED") &&
      !probForm.reason.trim()
    ) {
      toast.error("Reason is required when action is EXTENDED or CONFIRMED");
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
      setSavingProb(true);
      await Service.RecordEmployeeProbationEvent(userId, payload);
      toast.success("Probation event recorded");
      setShowProbForm(false);
      setProbForm({
        action: "INITIAL",
        durationMonths: 3,
        previousEndDate: "",
        newEndDate: "",
        reason: "",
      });
      await loadData();
      onProfileMutated?.();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to record probation event");
    } finally {
      setSavingProb(false);
    }
  };

  return (
    <div className="space-y-8">
      <SectionTitle
        title={includeQualifications ? "Qualifications" : "Probation History"}
        
      />

      {!profile && <MissingProfileBanner onInitialize={onInitializeProfile} />}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-green-700" />
        </div>
      ) : (
        <>
          {/* Qualifications */}
          {includeQualifications && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-green-700" />
                <h4 className="text-sm font-bold text-black uppercase tracking-wider">
                  Qualifications ({qualifications.length})
                </h4>
              </div>
              {canEditSelfOrHr && profile && (
                <button
                  type="button"
                  onClick={() => {
                    resetQualForm();
                    setShowQualForm((p) => !p);
                  }}
                  className="px-4 py-1.5 bg-green-50 text-black border-2 border-green-700/80 hover:bg-green-100 text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Qualification
                </button>
              )}
            </div>

            {showQualForm && (
              <form
                onSubmit={handleSaveQual}
                className="bg-[#f4faf0] border border-green-600/50 p-5 space-y-4"
              >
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
                      onChange={(e) =>
                        setQualForm({ ...qualForm, courseName: e.target.value })
                      }
                      placeholder="B.Tech"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Specialization</label>
                    <input
                      type="text"
                      value={qualForm.specialization}
                      onChange={(e) =>
                        setQualForm({ ...qualForm, specialization: e.target.value })
                      }
                      placeholder="Civil Engineering"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Institution Name</label>
                    <input
                      type="text"
                      value={qualForm.institutionName}
                      onChange={(e) =>
                        setQualForm({ ...qualForm, institutionName: e.target.value })
                      }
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
                      className={inputClass}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className={labelClass}>Year</label>
                      <input
                        type="number"
                        value={qualForm.yearOfPassing}
                        onChange={(e) =>
                          setQualForm({ ...qualForm, yearOfPassing: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Type</label>
                      <select
                        value={qualForm.scoreType}
                        onChange={(e) =>
                          setQualForm({ ...qualForm, scoreType: e.target.value })
                        }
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
                      <label className={labelClass}>Score</label>
                      <input
                        type="text"
                        value={qualForm.score}
                        onChange={(e) =>
                          setQualForm({ ...qualForm, score: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <label className="inline-flex items-center gap-2 text-xs font-bold uppercase text-black cursor-pointer">
                    <input
                      type="checkbox"
                      checked={qualForm.isHighest}
                      onChange={(e) =>
                        setQualForm({ ...qualForm, isHighest: e.target.checked })
                      }
                      className="accent-green-600"
                    />
                    Mark as Highest Qualification
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={resetQualForm}
                      className="px-4 py-1.5 bg-white border border-gray-300 text-xs font-bold uppercase cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingQual}
                      className="px-5 py-1.5 bg-green-50 border-2 border-green-700/80 text-xs font-bold uppercase text-black hover:bg-green-100 cursor-pointer"
                    >
                      {savingQual ? "Saving..." : editingQualId ? "Update" : "Save"}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {qualifications.length === 0 ? (
              <div className="p-8 bg-gray-50 border border-dashed border-gray-300 text-center text-xs font-bold text-gray-500 uppercase">
                No qualification records added yet
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {qualifications.map((q) => (
                  <div
                    key={q.id}
                    className="p-4 bg-white border border-gray-200 border-l-4 border-l-green-600 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 bg-gray-100 text-black text-[11px] font-bold uppercase">
                            {q.qualificationLevel}
                          </span>
                          {q.isHighest && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-800 border border-green-300 text-[11px] font-bold uppercase">
                              <Award className="w-3 h-3" /> Highest
                            </span>
                          )}
                        </div>
                        <h5 className="text-sm font-bold text-black mt-2">
                          {q.courseName || "Course"}{" "}
                          {q.specialization ? `— ${q.specialization}` : ""}
                        </h5>
                        <p className="text-xs text-gray-600 mt-0.5">
                          {q.institutionName || "—"}
                          {q.boardOrUniversity ? ` (${q.boardOrUniversity})` : ""}
                        </p>
                      </div>
                      {canEditSelfOrHr && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleEditQual(q)}
                            className="p-1.5 hover:bg-green-50 text-black border border-transparent hover:border-green-300 cursor-pointer"
                            title="Edit Qualification"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteQual(q.id)}
                            className="p-1.5 hover:bg-red-50 text-red-600 border border-transparent hover:border-red-300 cursor-pointer"
                            title="Delete Qualification"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs font-semibold text-gray-700">
                      <span>Year: {q.yearOfPassing || "—"}</span>
                      <span>
                        Score: {q.score ? `${q.score} (${q.scoreType || ""})` : "—"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          )}

          {/* Probation History */}
          {includeProbation && (
          <div className="space-y-4 pt-6 border-t border-gray-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-green-700" />
                <h4 className="text-sm font-bold text-black uppercase tracking-wider">
                  Probation History ({probationHistory.length})
                </h4>
              </div>
              {isHrPrivileged && profile && (
                <button
                  type="button"
                  onClick={() => setShowProbForm((p) => !p)}
                  className="px-4 py-1.5 bg-green-50 text-black border-2 border-green-700/80 hover:bg-green-100 text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Record Probation Event
                </button>
              )}
            </div>

            {showProbForm && (
              <form
                onSubmit={handleRecordProbation}
                className="bg-[#f4faf0] border border-green-600/50 p-5 space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className={labelClass}>Action *</label>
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
                      onChange={(e) =>
                        setProbForm({ ...probForm, durationMonths: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Previous End Date</label>
                    <input
                      type="date"
                      value={probForm.previousEndDate}
                      onChange={(e) =>
                        setProbForm({ ...probForm, previousEndDate: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>New End Date</label>
                    <input
                      type="date"
                      value={probForm.newEndDate}
                      onChange={(e) =>
                        setProbForm({ ...probForm, newEndDate: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelClass}>
                    Reason {probForm.action !== "INITIAL" ? "*" : "(Optional)"}
                  </label>
                  <input
                    type="text"
                    value={probForm.reason}
                    onChange={(e) => setProbForm({ ...probForm, reason: e.target.value })}
                    placeholder="Completed probation evaluation satisfactorily"
                    className={inputClass}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowProbForm(false)}
                    className="px-4 py-1.5 bg-white border border-gray-300 text-xs font-bold uppercase cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProb}
                    className="px-5 py-1.5 bg-green-50 border-2 border-green-700/80 text-xs font-bold uppercase text-black hover:bg-green-100 cursor-pointer"
                  >
                    {savingProb ? "Recording..." : "Record Event"}
                  </button>
                </div>
              </form>
            )}

            {probationHistory.length === 0 ? (
              <div className="p-8 bg-gray-50 border border-dashed border-gray-300 text-center text-xs font-bold text-gray-500 uppercase">
                No probation events recorded
              </div>
            ) : (
              <div className="overflow-x-auto border border-gray-200">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#f2f7f0] border-b border-gray-200 text-xs font-bold uppercase text-black">
                      <th className="text-left px-4 py-3">Action</th>
                      <th className="text-left px-4 py-3">Duration</th>
                      <th className="text-left px-4 py-3">Previous End</th>
                      <th className="text-left px-4 py-3">New End</th>
                      <th className="text-left px-4 py-3">Reason</th>
                      <th className="text-left px-4 py-3">Recorded At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {probationHistory.map((item, idx) => (
                      <tr key={item.id || idx}>
                        <td className="px-4 py-3 font-bold text-xs uppercase">
                          <span
                            className={`px-2.5 py-0.5 border ${
                              item.action === "CONFIRMED"
                                ? "bg-green-50 text-green-800 border-green-300"
                                : item.action === "EXTENDED"
                                ? "bg-amber-50 text-amber-800 border-amber-300"
                                : "bg-blue-50 text-blue-800 border-blue-300"
                            }`}
                          >
                            {item.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-black">
                          {item.durationMonths ? `${item.durationMonths} mos` : "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {formatDate(item.previousEndDate)}
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {formatDate(item.newEndDate)}
                        </td>
                        <td className="px-4 py-3 text-black">{item.reason || "—"}</td>
                        <td className="px-4 py-3 text-xs text-gray-500">
                          {formatDateTime(item.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          )}
        </>
      )}
    </div>
  );
};

// ── 3. Family Members Section ──────────────────────────────────────────────────
export const EmployeeFamilySection = ({
  userId,
  profile,
  canEditSelfOrHr,
  onInitializeProfile,
}) => {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    relation: "SPOUSE",
    fullName: "",
    dateOfBirth: "",
    contactNumber: "",
    isDependent: false,
  });

  const loadMembers = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await Service.GetEmployeeFamilyMembers(userId).catch(() => null);
      setMembers(unwrapList(res));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMembers();
  }, [userId]);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      relation: "SPOUSE",
      fullName: "",
      dateOfBirth: "",
      contactNumber: "",
      isDependent: false,
    });
    setShowForm(false);
  };

  const handleEdit = (m) => {
    setEditingId(m.id);
    setForm({
      relation: m.relation || "SPOUSE",
      fullName: m.fullName || "",
      dateOfBirth: toDateInput(m.dateOfBirth),
      contactNumber: m.contactNumber || "",
      isDependent: Boolean(m.isDependent),
    });
    setShowForm(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      toast.error("Full name is required");
      return;
    }
    const payload = cleanObject({
      relation: form.relation,
      fullName: form.fullName.trim(),
      dateOfBirth: form.dateOfBirth,
      contactNumber: form.contactNumber.trim(),
      isDependent: Boolean(form.isDependent),
    });
    try {
      setSaving(true);
      if (editingId) {
        await Service.UpdateEmployeeFamilyMember(userId, editingId, payload);
        toast.success("Family member updated");
      } else {
        await Service.AddEmployeeFamilyMember(userId, payload);
        toast.success("Family member added");
      }
      resetForm();
      await loadMembers();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save family member");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (memberId) => {
    if (!window.confirm("Remove this family member?")) return;
    try {
      await Service.DeleteEmployeeFamilyMember(userId, memberId);
      toast.success("Family member removed");
      await loadMembers();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to remove family member");
    }
  };

  return (
    <div className="space-y-6">
      <SectionTitle
        title="Family Members"
        
        action={
          canEditSelfOrHr &&
          profile && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm((p) => !p);
              }}
              className="px-4 py-1.5 bg-green-50 text-black border-2 border-green-700/80 hover:bg-green-100 text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Family Member
            </button>
          )
        }
      />

      {!profile && <MissingProfileBanner onInitialize={onInitializeProfile} />}

      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-[#f4faf0] border border-green-600/50 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className={labelClass}>Relation *</label>
              <select
                value={form.relation}
                onChange={(e) => setForm({ ...form, relation: e.target.value })}
                className={inputClass}
              >
                {FAMILY_RELATION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Full Name (As per Aadhaar Card) *</label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Enter name as shown on Aadhaar Card"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Date of Birth</label>
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Contact Number</label>
              <input
                type="tel"
                value={form.contactNumber}
                onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                placeholder="+91-9000000001"
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-bold uppercase text-black cursor-pointer">
              <input
                type="checkbox"
                checked={form.isDependent}
                onChange={(e) => setForm({ ...form, isDependent: e.target.checked })}
                className="accent-green-600"
              />
              Is this family member financially dependent on the employee?
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-1.5 bg-white border border-gray-300 text-xs font-bold uppercase cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-1.5 bg-green-50 border-2 border-green-700/80 text-xs font-bold uppercase text-black hover:bg-green-100 cursor-pointer"
              >
                {saving ? "Saving..." : editingId ? "Update" : "Save"}
              </button>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-green-700" />
        </div>
      ) : members.length === 0 ? (
        <div className="p-8 bg-gray-50 border border-dashed border-gray-300 text-center text-xs font-bold text-gray-500 uppercase">
          No family members recorded
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {members.map((m) => (
            <div
              key={m.id}
              className="p-4 bg-white border border-gray-200 border-l-4 border-l-green-600 flex items-start justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-gray-100 text-black text-[11px] font-bold uppercase">
                    {m.relation}
                  </span>
                  {m.isDependent && (
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-bold uppercase">
                      Dependent
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-black pt-1">{m.fullName}</p>
                <p className="text-xs text-gray-600">
                  DOB: {formatDate(m.dateOfBirth)} • Contact: {m.contactNumber || "—"}
                </p>
              </div>
              {canEditSelfOrHr && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEdit(m)}
                    className="p-1.5 hover:bg-green-50 text-black cursor-pointer"
                    title="Edit"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(m.id)}
                    className="p-1.5 hover:bg-red-50 text-red-600 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ── 4. Statutory & Documents Section ───────────────────────────────────────────
export const EmployeeStatutoryDocumentsSection = ({
  userId,
  profile,
  canEditSelfOrHr,
  onInitializeProfile,
}) => {
  const [statutory, setStatutory] = useState(null);
  const [revealed, setRevealed] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showStatForm, setShowStatForm] = useState(false);
  const [savingStat, setSavingStat] = useState(false);
  const [statForm, setStatForm] = useState({
    aadhaarNo: "",
    panNo: "",
    uanNo: "",
    pfNo: "",
    esicNo: "",
    passportNo: "",
  });

  const [uploadDocType, setUploadDocType] = useState("AADHAAR");
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const [previewDoc, setPreviewDoc] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewMime, setPreviewMime] = useState("");
  const [loadingPreview, setLoadingPreview] = useState(false);

  const loadAll = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const [sRes, dRes] = await Promise.all([
        Service.GetEmployeeStatutory(userId).catch(() => null),
        Service.GetEmployeeDocuments(userId).catch(() => null),
      ]);
      const sData = unwrapData(sRes);
      setStatutory(sData);
      if (sData) {
        setStatForm({
          aadhaarNo: "",
          panNo: "",
          uanNo: sData.uanNo || "",
          pfNo: sData.pfNo || "",
          esicNo: sData.esicNo || "",
          passportNo: "",
        });
      }
      setDocuments(unwrapList(dRes));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [userId]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleToggleReveal = async () => {
    if (revealed) {
      setRevealed(null);
      return;
    }
    try {
      const res = await Service.RevealEmployeeStatutory(userId);
      setRevealed(unwrapData(res));
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to reveal statutory details");
    }
  };

  const handleSaveStatutory = async (e) => {
    e.preventDefault();
    const payload = cleanObject({
      aadhaarNo: statForm.aadhaarNo.trim(),
      panNo: statForm.panNo.trim().toUpperCase(),
      uanNo: statForm.uanNo.trim(),
      pfNo: statForm.pfNo.trim(),
      esicNo: statForm.esicNo.trim(),
      passportNo: statForm.passportNo.trim().toUpperCase(),
    });
    try {
      setSavingStat(true);
      await Service.UpsertEmployeeStatutory(userId, payload);
      toast.success("Statutory info saved");
      setShowStatForm(false);
      setRevealed(null);
      await loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save statutory details");
    } finally {
      setSavingStat(false);
    }
  };

  const handleFilePick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    const validExt = ["pdf", "jpg", "jpeg"].includes(ext);
    const validMime = !file.type || ALLOWED_DOC_TYPES.includes(file.type.toLowerCase());
    if (!validExt || !validMime) {
      toast.error("Only PDF or JPEG (.pdf, .jpg, .jpeg) files are accepted");
      return;
    }
    if (file.size > MAX_DOC_BYTES) {
      toast.error("Document must be 10 MB or smaller");
      return;
    }
    setUploadFile(file);
  };

  const handleUploadDoc = async (e) => {
    e.preventDefault();
    if (!uploadFile) {
      toast.error("Please choose a PDF or JPEG file to upload");
      return;
    }
    try {
      setUploadingDoc(true);
      await Service.UploadEmployeeDocument(userId, {
        docType: uploadDocType,
        file: uploadFile,
      });
      toast.success("Document uploaded and encrypted");
      setUploadFile(null);
      await loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to upload document");
    } finally {
      setUploadingDoc(false);
    }
  };

  const handlePreview = async (doc) => {
    try {
      setLoadingPreview(true);
      setPreviewDoc(doc);
      const blob = await Service.StreamEmployeeDocument(userId, doc.id);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
      setPreviewMime(blob.type || doc.mimeType || "");
    } catch (err) {
      setPreviewDoc(null);
      toast.error(err?.response?.data?.message || "Failed to preview document");
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleDownload = async (doc) => {
    try {
      const blob = await Service.DownloadEmployeeDocument(userId, doc.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.fileName || doc.originalName || `${doc.docType || "document"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to download document");
    }
  };

  const handleDeleteDoc = async (docId) => {
    if (!window.confirm("Delete this document?")) return;
    try {
      await Service.DeleteEmployeeDocument(userId, docId);
      toast.success("Document deleted");
      await loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to delete document");
    }
  };

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewDoc(null);
    setPreviewMime("");
  };

  return (
    <div className="space-y-8">
      <SectionTitle
        title="Statutory IDs & Documents"
        
      />

      {!profile && <MissingProfileBanner onInitialize={onInitializeProfile} />}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-green-700" />
        </div>
      ) : (
        <>
          {/* Statutory Info Card */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-green-700" />
                <h4 className="text-sm font-bold text-black uppercase tracking-wider">
                  Statutory Identification
                </h4>
              </div>
              {canEditSelfOrHr && profile && (
                <div className="flex items-center gap-2">
                  {statutory && (
                    <button
                      type="button"
                      onClick={handleToggleReveal}
                      className="px-3.5 py-1.5 bg-white text-black border border-black hover:bg-gray-50 text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {revealed ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" /> Hide PII
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" /> Reveal Unmasked
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowStatForm((p) => !p)}
                    className="px-4 py-1.5 bg-green-50 text-black border-2 border-green-700/80 hover:bg-green-100 text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    {statutory ? "Update Statutory IDs" : "Add Statutory IDs"}
                  </button>
                </div>
              )}
            </div>

            {showStatForm && (
              <form
                onSubmit={handleSaveStatutory}
                className="bg-[#f4faf0] border border-green-600/50 p-5 space-y-4"
              >
                <p className="text-xs text-gray-600">
                  Leave sensitive fields blank if you do not want to overwrite existing encrypted numbers.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className={labelClass}>Aadhaar No</label>
                    <input
                      type="text"
                      value={statForm.aadhaarNo}
                      onChange={(e) =>
                        setStatForm({ ...statForm, aadhaarNo: e.target.value })
                      }
                      placeholder="12-digit Aadhaar"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>PAN No</label>
                    <input
                      type="text"
                      value={statForm.panNo}
                      onChange={(e) =>
                        setStatForm({ ...statForm, panNo: e.target.value.toUpperCase() })
                      }
                      placeholder="ABCDE1234F"
                      className={`${inputClass} uppercase`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Passport No</label>
                    <input
                      type="text"
                      value={statForm.passportNo}
                      onChange={(e) =>
                        setStatForm({
                          ...statForm,
                          passportNo: e.target.value.toUpperCase(),
                        })
                      }
                      className={`${inputClass} uppercase`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>UAN No</label>
                    <input
                      type="text"
                      value={statForm.uanNo}
                      onChange={(e) => setStatForm({ ...statForm, uanNo: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>PF No</label>
                    <input
                      type="text"
                      value={statForm.pfNo}
                      onChange={(e) => setStatForm({ ...statForm, pfNo: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>ESIC No</label>
                    <input
                      type="text"
                      value={statForm.esicNo}
                      onChange={(e) => setStatForm({ ...statForm, esicNo: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowStatForm(false)}
                    className="px-4 py-1.5 bg-white border border-gray-300 text-xs font-bold uppercase cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingStat}
                    className="px-5 py-1.5 bg-green-50 border-2 border-green-700/80 text-xs font-bold uppercase text-black hover:bg-green-100 cursor-pointer"
                  >
                    {savingStat ? "Saving..." : "Save Statutory Info"}
                  </button>
                </div>
              </form>
            )}

            <div className="bg-[#f4faf0] p-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-y-3 gap-x-8">
                <DetailRow
                  label="Aadhaar No"
                  value={
                    revealed?.aadhaarNo ||
                    (statutory?.hasAadhaar
                      ? `XXXX-XXXX-${statutory.aadhaarLast4 || "XXXX"}`
                      : "—")
                  }
                />
                <DetailRow
                  label="PAN No"
                  value={
                    revealed?.panNo ||
                    (statutory?.hasPan ? `XXXXXX${statutory.panLast4 || "XXXX"}` : "—")
                  }
                />
                <DetailRow
                  label="Passport No"
                  value={
                    revealed?.passportNo ||
                    (statutory?.hasPassport
                      ? `XXXX${statutory.passportLast4 || "XXXX"}`
                      : "—")
                  }
                />
                <DetailRow label="UAN No" value={statutory?.uanNo} />
                <DetailRow label="PF No" value={statutory?.pfNo} />
                <DetailRow label="ESIC No" value={statutory?.esicNo} />
              </div>
            </div>
          </div>

          {/* Documents Vault */}
          <div className="space-y-4 pt-6 border-t border-gray-200">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-green-700" />
              <h4 className="text-sm font-bold text-black uppercase tracking-wider">
                Uploaded Documents ({documents.length})
              </h4>
            </div>

            {canEditSelfOrHr && profile && (
              <form
                onSubmit={handleUploadDoc}
                className="p-4 bg-white border border-gray-200 flex flex-wrap items-end gap-4"
              >
                <div className="min-w-[210px]">
                  <label className={labelClass}>Document Type</label>
                  <select
                    value={uploadDocType}
                    onChange={(e) => setUploadDocType(e.target.value)}
                    className={inputClass}
                  >
                    {DOC_TYPE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex-1 min-w-[220px]">
                  <label className={labelClass}>Select PDF or JPEG (Max 10 MB)</label>
                  <label className="flex items-center justify-between gap-2 px-3 py-2 border border-dashed border-black bg-gray-50 hover:bg-[#f4faf0] cursor-pointer text-xs font-bold text-black">
                    <span className="truncate">
                      {uploadFile ? uploadFile.name : "Choose .pdf, .jpg, or .jpeg file..."}
                    </span>
                    <Upload className="w-4 h-4 text-green-700 shrink-0" />
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,application/pdf,image/jpeg"
                      onChange={handleFilePick}
                      className="hidden"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={uploadingDoc || !uploadFile}
                  className="px-5 py-2 bg-green-50 border-2 border-green-700/80 text-xs font-bold uppercase text-black hover:bg-green-100 disabled:opacity-40 cursor-pointer"
                >
                  {uploadingDoc ? "Uploading..." : "Upload Document"}
                </button>
              </form>
            )}

            {documents.length === 0 ? (
              <div className="p-8 bg-gray-50 border border-dashed border-gray-300 text-center text-xs font-bold text-gray-500 uppercase">
                No documents uploaded yet
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-4 bg-white border border-gray-200 border-l-4 border-l-green-600 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="inline-block px-2 py-0.5 bg-green-50 border border-green-300 text-green-800 text-[10px] font-bold uppercase">
                        {doc.docType}
                      </span>
                      <p className="text-sm font-bold text-black truncate mt-1">
                        {doc.fileName || doc.originalName || "Document"}
                      </p>
                      <p className="text-xs text-gray-500">
                        Uploaded {formatDate(doc.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handlePreview(doc)}
                        className="p-1.5 bg-gray-50 hover:bg-green-50 border border-gray-200 text-black cursor-pointer"
                        title="View Document"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(doc)}
                        className="p-1.5 bg-gray-50 hover:bg-green-50 border border-gray-200 text-black cursor-pointer"
                        title="Download Document"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      {canEditSelfOrHr && (
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(doc.id)}
                          className="p-1.5 bg-gray-50 hover:bg-red-50 border border-gray-200 text-red-600 cursor-pointer"
                          title="Delete Document"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-[13000] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closePreview}
        >
          <div
            className="bg-white border-2 border-black w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 bg-[#fcfdfc]">
              <div>
                <p className="text-sm font-bold text-black uppercase">
                  {previewDoc.docType} — {previewDoc.fileName || previewDoc.originalName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownload(previewDoc)}
                  className="px-4 py-1 bg-green-50 border border-green-700 text-xs font-bold uppercase cursor-pointer inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  className="p-1.5 bg-red-50 border border-red-600 text-black hover:bg-red-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-gray-100 flex items-center justify-center overflow-auto p-4">
              {loadingPreview ? (
                <Loader2 className="w-8 h-8 animate-spin text-green-700" />
              ) : previewUrl && previewMime.includes("pdf") ? (
                <iframe
                  src={previewUrl}
                  title={previewDoc.fileName || "Document preview"}
                  className="w-full h-full border border-gray-300 bg-white"
                />
              ) : previewUrl ? (
                <img
                  src={previewUrl}
                  alt={previewDoc.fileName || "Document preview"}
                  className="max-w-full max-h-full object-contain border border-gray-300 bg-white"
                />
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ── 5. Bank & Salary Section ───────────────────────────────────────────────────
export const EmployeeBankSalarySection = ({
  userId,
  profile,
  canEditSelfOrHr,
  isHrPrivileged,
  includeSalary = true,
  onInitializeProfile,
}) => {
  const [banks, setBanks] = useState([]);
  const [revealedAccounts, setRevealedAccounts] = useState({});
  const [salaries, setSalaries] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showBankForm, setShowBankForm] = useState(false);
  const [editingBankId, setEditingBankId] = useState(null);
  const [savingBank, setSavingBank] = useState(false);
  const [bankForm, setBankForm] = useState({
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    isPrimary: true,
  });

  const [showSalaryForm, setShowSalaryForm] = useState(false);
  const [savingSalary, setSavingSalary] = useState(false);
  const [salaryForm, setSalaryForm] = useState({
    fixedCtcMonthly: "",
    fixedGrossMonthly: "",
    netTakeHomeMonthly: "",
    currency: "INR",
    effectiveFrom: new Date().toISOString().slice(0, 10),
    revisionNotes: "",
  });

  const loadData = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const [bRes, sRes] = await Promise.all([
        Service.GetEmployeeBankDetails(userId).catch(() => null),
        includeSalary
          ? Service.GetEmployeeSalaryStructures(userId).catch(() => null)
          : Promise.resolve(null),
      ]);
      setBanks(unwrapList(bRes));
      setSalaries(includeSalary ? unwrapList(sRes) : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [userId]);

  const resetBankForm = () => {
    setEditingBankId(null);
    setBankForm({ bankName: "", accountNumber: "", ifscCode: "", isPrimary: true });
    setShowBankForm(false);
  };

  const handleSaveBank = async (e) => {
    e.preventDefault();
    if (!bankForm.bankName.trim() || !bankForm.ifscCode.trim()) {
      toast.error("Bank name and IFSC code are required");
      return;
    }
    const payload = cleanObject({
      bankName: bankForm.bankName.trim(),
      accountNumber: bankForm.accountNumber.trim(),
      ifscCode: bankForm.ifscCode.trim().toUpperCase(),
      isPrimary: Boolean(bankForm.isPrimary),
    });
    try {
      setSavingBank(true);
      if (editingBankId) {
        await Service.UpdateEmployeeBankDetail(userId, editingBankId, payload);
        toast.success("Bank detail updated");
      } else {
        await Service.AddEmployeeBankDetail(userId, payload);
        toast.success("Bank detail added");
      }
      resetBankForm();
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save bank detail");
    } finally {
      setSavingBank(false);
    }
  };

  const handleDeleteBank = async (bankId) => {
    if (!window.confirm("Delete this bank account?")) return;
    try {
      await Service.DeleteEmployeeBankDetail(userId, bankId);
      toast.success("Bank account deleted");
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to delete bank account");
    }
  };

  const handleRevealBank = async (bankId) => {
    if (revealedAccounts[bankId]) {
      setRevealedAccounts((prev) => {
        const next = { ...prev };
        delete next[bankId];
        return next;
      });
      return;
    }
    try {
      const res = await Service.RevealEmployeeBankAccount(userId, bankId);
      const data = unwrapData(res);
      setRevealedAccounts((prev) => ({
        ...prev,
        [bankId]: data?.accountNumber || "—",
      }));
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to reveal account number");
    }
  };

  const handleCreateSalary = async (e) => {
    e.preventDefault();
    if (!salaryForm.revisionNotes.trim()) {
      toast.error("Revision notes are required for a salary change");
      return;
    }
    const payload = cleanObject({
      fixedCtcMonthly: salaryForm.fixedCtcMonthly !== "" ? Number(salaryForm.fixedCtcMonthly) : undefined,
      fixedGrossMonthly:
        salaryForm.fixedGrossMonthly !== "" ? Number(salaryForm.fixedGrossMonthly) : undefined,
      netTakeHomeMonthly:
        salaryForm.netTakeHomeMonthly !== "" ? Number(salaryForm.netTakeHomeMonthly) : undefined,
      currency: salaryForm.currency.trim().toUpperCase() || "INR",
      effectiveFrom: salaryForm.effectiveFrom,
      revisionNotes: salaryForm.revisionNotes.trim(),
    });
    try {
      setSavingSalary(true);
      await Service.CreateEmployeeSalaryRevision(userId, payload);
      toast.success("Salary structure revision saved");
      setShowSalaryForm(false);
      setSalaryForm({
        fixedCtcMonthly: "",
        fixedGrossMonthly: "",
        netTakeHomeMonthly: "",
        currency: "INR",
        effectiveFrom: new Date().toISOString().slice(0, 10),
        revisionNotes: "",
      });
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create salary revision");
    } finally {
      setSavingSalary(false);
    }
  };

  const currentSalary = salaries.find((s) => s.isCurrent) || salaries[0];

  return (
    <div className="space-y-8">
      <SectionTitle
        title={includeSalary ? "Bank Details & Salary Compensation" : "Bank Account Details"}
        
      />

      {!profile && <MissingProfileBanner onInitialize={onInitializeProfile} />}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-green-700" />
        </div>
      ) : (
        <>
          {/* Bank Accounts */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-green-700" />
                <h4 className="text-sm font-bold text-black uppercase tracking-wider">
                  Bank Accounts ({banks.length})
                </h4>
              </div>
              {canEditSelfOrHr && profile && (
                <button
                  type="button"
                  onClick={() => {
                    resetBankForm();
                    setShowBankForm((p) => !p);
                  }}
                  className="px-4 py-1.5 bg-green-50 text-black border-2 border-green-700/80 hover:bg-green-100 text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Bank Account
                </button>
              )}
            </div>

            {showBankForm && (
              <form
                onSubmit={handleSaveBank}
                className="bg-[#f4faf0] border border-green-600/50 p-5 space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className={labelClass}>Bank Name *</label>
                    <input
                      type="text"
                      value={bankForm.bankName}
                      onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                      placeholder="HDFC Bank"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>
                      Account Number {editingBankId ? "(Optional on edit)" : "*"}
                    </label>
                    <input
                      type="text"
                      value={bankForm.accountNumber}
                      onChange={(e) =>
                        setBankForm({ ...bankForm, accountNumber: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>IFSC Code *</label>
                    <input
                      type="text"
                      value={bankForm.ifscCode}
                      onChange={(e) =>
                        setBankForm({
                          ...bankForm,
                          ifscCode: e.target.value.toUpperCase(),
                        })
                      }
                      placeholder="HDFC0001234"
                      className={`${inputClass} uppercase`}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-xs font-bold uppercase text-black cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bankForm.isPrimary}
                      onChange={(e) =>
                        setBankForm({ ...bankForm, isPrimary: e.target.checked })
                      }
                      className="accent-green-600"
                    />
                    Set as Primary Account
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={resetBankForm}
                      className="px-4 py-1.5 bg-white border border-gray-300 text-xs font-bold uppercase cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingBank}
                      className="px-5 py-1.5 bg-green-50 border-2 border-green-700/80 text-xs font-bold uppercase text-black hover:bg-green-100 cursor-pointer"
                    >
                      {savingBank ? "Saving..." : editingBankId ? "Update" : "Save"}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {banks.length === 0 ? (
              <div className="p-8 bg-gray-50 border border-dashed border-gray-300 text-center text-xs font-bold text-gray-500 uppercase">
                No bank accounts configured
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {banks.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 bg-white border border-gray-200 border-l-4 border-l-green-600 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-green-700" />
                        <span className="text-sm font-bold text-black">{b.bankName}</span>
                        {b.isPrimary && (
                          <span className="px-2 py-0.5 bg-green-50 text-green-800 border border-green-300 text-[10px] font-bold uppercase">
                            Primary
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-gray-700">
                        Account:{" "}
                        <span className="font-mono text-black">
                          {revealedAccounts[b.id] || `XXXXXXXX${b.accountLast4 || "XXXX"}`}
                        </span>
                      </p>
                      <p className="text-xs text-gray-600">IFSC: {b.ifscCode}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isHrPrivileged && (
                        <button
                          type="button"
                          onClick={() => handleRevealBank(b.id)}
                          className="p-1.5 hover:bg-gray-100 text-black cursor-pointer"
                          title={revealedAccounts[b.id] ? "Hide Account" : "Reveal Account"}
                        >
                          {revealedAccounts[b.id] ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                      {canEditSelfOrHr && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBankId(b.id);
                              setBankForm({
                                bankName: b.bankName || "",
                                accountNumber: "",
                                ifscCode: b.ifscCode || "",
                                isPrimary: Boolean(b.isPrimary),
                              });
                              setShowBankForm(true);
                            }}
                            className="p-1.5 hover:bg-green-50 text-black cursor-pointer"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBank(b.id)}
                            className="p-1.5 hover:bg-red-50 text-red-600 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Salary Structures */}
          {includeSalary && (
          <div className="space-y-4 pt-6 border-t border-gray-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-green-700" />
                <h4 className="text-sm font-bold text-black uppercase tracking-wider">
                  Compensation & Salary Revisions
                </h4>
              </div>
              {isHrPrivileged && profile && (
                <button
                  type="button"
                  onClick={() => setShowSalaryForm((p) => !p)}
                  className="px-4 py-1.5 bg-green-50 text-black border-2 border-green-700/80 hover:bg-green-100 text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Salary Revision
                </button>
              )}
            </div>

            {showSalaryForm && (
              <form
                onSubmit={handleCreateSalary}
                className="bg-[#f4faf0] border border-green-600/50 p-5 space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className={labelClass}>Fixed CTC (Monthly) *</label>
                    <input
                      type="number"
                      required
                      value={salaryForm.fixedCtcMonthly}
                      onChange={(e) =>
                        setSalaryForm({ ...salaryForm, fixedCtcMonthly: e.target.value })
                      }
                      className={inputClass}
                    />
                    <p className="mt-1 text-xs font-semibold text-gray-600">
                      Annual CTC: {salaryForm.fixedCtcMonthly
                        ? formatMoney(Number(salaryForm.fixedCtcMonthly) * 12, salaryForm.currency)
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <label className={labelClass}>Fixed Gross (Monthly) *</label>
                    <input
                      type="number"
                      required
                      value={salaryForm.fixedGrossMonthly}
                      onChange={(e) =>
                        setSalaryForm({ ...salaryForm, fixedGrossMonthly: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Net Take Home (Monthly) *</label>
                    <input
                      type="number"
                      required
                      value={salaryForm.netTakeHomeMonthly}
                      onChange={(e) =>
                        setSalaryForm({ ...salaryForm, netTakeHomeMonthly: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Currency</label>
                    <input
                      type="text"
                      value={salaryForm.currency}
                      onChange={(e) =>
                        setSalaryForm({
                          ...salaryForm,
                          currency: e.target.value.toUpperCase(),
                        })
                      }
                      className={`${inputClass} uppercase`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Effective From *</label>
                    <input
                      type="date"
                      required
                      value={salaryForm.effectiveFrom}
                      onChange={(e) =>
                        setSalaryForm({ ...salaryForm, effectiveFrom: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Revision Notes *</label>
                    <input
                      type="text"
                      required
                      value={salaryForm.revisionNotes}
                      onChange={(e) =>
                        setSalaryForm({ ...salaryForm, revisionNotes: e.target.value })
                      }
                      placeholder="Reason for salary revision"
                      className={inputClass}
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSalaryForm(false)}
                    className="px-4 py-1.5 bg-white border border-gray-300 text-xs font-bold uppercase cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingSalary}
                    className="px-5 py-1.5 bg-green-50 border-2 border-green-700/80 text-xs font-bold uppercase text-black hover:bg-green-100 cursor-pointer"
                  >
                    {savingSalary ? "Saving..." : "Save Revision"}
                  </button>
                </div>
              </form>
            )}

            {currentSalary && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-[#f4faf0] border border-gray-200 border-l-4 border-l-green-600">
                  <span className="text-xs font-bold text-gray-600 uppercase">
                    Current Fixed CTC / Mo
                  </span>
                  <p className="text-xl font-bold text-black mt-1">
                    {formatMoney(currentSalary.fixedCtcMonthly, currentSalary.currency)}
                  </p>
                  <p className="text-xs text-gray-600 mt-1">
                    Annual CTC: {formatMoney(Number(currentSalary.fixedCtcMonthly || 0) * 12, currentSalary.currency)}
                  </p>
                </div>
                <div className="p-4 bg-[#f4faf0] border border-gray-200 border-l-4 border-l-green-600">
                  <span className="text-xs font-bold text-gray-600 uppercase">
                    Current Fixed Gross / Mo
                  </span>
                  <p className="text-xl font-bold text-black mt-1">
                    {formatMoney(currentSalary.fixedGrossMonthly, currentSalary.currency)}
                  </p>
                </div>
                <div className="p-4 bg-[#f4faf0] border border-gray-200 border-l-4 border-l-green-600">
                  <span className="text-xs font-bold text-gray-600 uppercase">
                    Net Take Home / Mo
                  </span>
                  <p className="text-xl font-bold text-green-700 mt-1">
                    {formatMoney(currentSalary.netTakeHomeMonthly, currentSalary.currency)}
                  </p>
                </div>
              </div>
            )}

            {salaries.length === 0 ? (
              <div className="p-8 bg-gray-50 border border-dashed border-gray-300 text-center text-xs font-bold text-gray-500 uppercase">
                No salary structure records found
              </div>
            ) : (
              <div className="overflow-x-auto border border-gray-200">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#f2f7f0] border-b border-gray-200 text-xs font-bold uppercase text-black">
                      <th className="text-left px-4 py-3">Effective From</th>
                      <th className="text-left px-4 py-3">Effective To</th>
                      <th className="text-left px-4 py-3">Fixed CTC</th>
                      <th className="text-left px-4 py-3">Fixed Gross</th>
                      <th className="text-left px-4 py-3">Net Take Home</th>
                      <th className="text-left px-4 py-3">Status</th>
                      <th className="text-left px-4 py-3">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {salaries.map((s, idx) => (
                      <tr key={s.id || idx}>
                        <td className="px-4 py-3 font-semibold text-black">
                          {formatDate(s.effectiveFrom)}
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {s.effectiveTo ? formatDate(s.effectiveTo) : "Present"}
                        </td>
                        <td className="px-4 py-3 font-bold text-black">
                          {formatMoney(s.fixedCtcMonthly, s.currency)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-black">
                          {formatMoney(s.fixedGrossMonthly, s.currency)}
                        </td>
                        <td className="px-4 py-3 font-bold text-green-700">
                          {formatMoney(s.netTakeHomeMonthly, s.currency)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${
                              s.isCurrent
                                ? "bg-green-50 text-green-800 border-green-300"
                                : "bg-gray-100 text-gray-600 border-gray-300"
                            }`}
                          >
                            {s.isCurrent ? "Current" : "Historical"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-700">
                          {s.revisionNotes || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          )}
        </>
      )}
    </div>
  );
};
