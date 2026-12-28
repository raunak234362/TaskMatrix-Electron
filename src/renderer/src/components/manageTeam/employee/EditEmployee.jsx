// components/employee/EditEmployee.jsx
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { addMonths } from "date-fns";
import Service from "../../../api/Service";
import {
  Briefcase,
  Check,
  Clock,
  GraduationCap,
  Loader2,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import Input from "../../fields/input";
import Select from "../../fields/Select";
import Toggle from "../../fields/Toggle";
import { useDispatch, useSelector } from "react-redux";
import { updateStaffData, setUserData } from "../../../store/userSlice";
import {
  cleanObject,
  EmployeeBankSalarySection,
  EmployeeFamilySection,
  EmployeeQualificationsProbationSection,
  EmployeeStatutoryDocumentsSection,
  HR_PRIVILEGED_ROLES,
  TotalExperienceField,
  unwrapData,
} from "./EmployeeHRSections";

const EMPLOYMENT_STAGE_OPTIONS = [
  { label: "Permanent Employee", value: "PERMANENT_EMPLOYEE" },
  { label: "Permanent Employee on Probation", value: "PERMANENT_EMPLOYEE_ON_PROBATION" },
  { label: "Trainee", value: "TRAINEE" },
  { label: "Trainee on Probation", value: "TRAINEE_ON_PROBATION" },
  { label: "Internship", value: "INTERNSHIP" },
];

const GENDER_OPTIONS = [
  { label: "Male", value: "MALE" },
  { label: "Female", value: "FEMALE" },
  { label: "Other", value: "OTHER" },
];

const BLOOD_GROUP_OPTIONS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => ({
  label: bg,
  value: bg,
}));

const MARITAL_STATUS_OPTIONS = [
  { label: "Single", value: "SINGLE" },
  { label: "Married", value: "MARRIED" },
  { label: "Divorced", value: "DIVORCED" },
  { label: "Widowed", value: "WIDOWED" },
];

const EXPERIENCE_TYPE_OPTIONS = [
  { label: "Experienced", value: "EXPERIENCED" },
  { label: "Fresher", value: "FRESHER" },
];

const addMonthsToInputDate = (dateValue, months) => {
  if (!dateValue || !Number.isFinite(Number(months))) return "";
  const [year, month, day] = dateValue.split("-").map(Number);
  if (!year || !month || !day) return "";
  const result = new Date(year, month - 1 + Number(months), 1);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, lastDay));
  return `${result.getFullYear()}-${String(result.getMonth() + 1).padStart(2, "0")}-${String(result.getDate()).padStart(2, "0")}`;
};

const EditEmployee = ({ employeeData, initialTab = "account", onClose, onSuccess }) => {
  const dispatch = useDispatch();
  const currentUser = useSelector((state) => state.userInfo.userDetail);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);
  const [employeeCreatedAt, setEmployeeCreatedAt] = useState(employeeData?.createdAt);
  const [hasExistingProfile, setHasExistingProfile] = useState(false);
  const [employeeProfile, setEmployeeProfile] = useState(null);
  const [sameAsCurrentAddress, setSameAsCurrentAddress] = useState(false);

  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const [archiveLastWorkingDay, setArchiveLastWorkingDay] = useState("");
  const [archiveReason, setArchiveReason] = useState("");

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, dirtyFields },
  } = useForm({
    defaultValues: {
      role: "STAFF",
    },
    shouldUnregister: false,
  });

  const watchedCurrentAddress = watch("currentAddress");
  const watchedEmail = watch("email");
  const watchedUsername = watch("username");
  const watchedExperienceType = watch("experienceType");
  const watchedDateOfJoining = watch("dateOfJoining");
  const watchedProbationMonths = watch("probationMonths");
  const watchedAgreementStartDate = watch("agreementStartDate");
  const [agreementTermYears, setAgreementTermYears] = useState("");

  useEffect(() => {
    if (watchedUsername) {
      setValue("employeeCode", String(watchedUsername).trim().toUpperCase(), {
        shouldDirty: Boolean(dirtyFields.username),
      });
    }
  }, [watchedUsername, dirtyFields.username, setValue]);

  useEffect(() => {
    if (watchedExperienceType === "FRESHER") {
      setValue("totalExperienceMonths", "", { shouldDirty: true });
    }
  }, [watchedExperienceType, setValue]);

  useEffect(() => {
    if (watchedDateOfJoining && watchedProbationMonths !== "" && watchedProbationMonths !== undefined) {
      setValue("dateOfConfirmation", addMonthsToInputDate(watchedDateOfJoining, watchedProbationMonths), { shouldDirty: true });
    }
  }, [watchedDateOfJoining, watchedProbationMonths, setValue]);

  useEffect(() => {
    if (watchedAgreementStartDate && agreementTermYears) {
      setValue("agreementEndDate", addMonthsToInputDate(watchedAgreementStartDate, Number(agreementTermYears) * 12), { shouldDirty: true });
    }
  }, [watchedAgreementStartDate, agreementTermYears, setValue]);
  useEffect(() => {
    if (sameAsCurrentAddress) {
      setValue("permanentAddress", watchedCurrentAddress || "", { shouldDirty: true });
    }
  }, [sameAsCurrentAddress, watchedCurrentAddress, setValue]);

  useEffect(() => {
    if (dirtyFields.email && !dirtyFields.officialEmail && watchedEmail !== undefined) {
      setValue("officialEmail", watchedEmail, { shouldDirty: false });
    }
  }, [watchedEmail, dirtyFields.email, dirtyFields.officialEmail, setValue]);

  const isClientRole = [
    "CLIENT",
    "CLIENT_ADMIN",
    "CLIENT_PROJECT_COORDINATOR",
    "CLIENT_GENERAL_CONSTRUCTOR",
    "CLIENT_ESTIMATOR",
    "CLIENT_ACCOUNTANT",
  ].includes(employeeData?.role || "");

  const isCdRole = [
    "CONNECTION_DESIGNER_ADMIN",
    "CONNECTION_DESIGNER_ENGINEER",
  ].includes(employeeData?.role || "");

  const isInternalEmployee = !isClientRole && !isCdRole;

  const roleOptions = isCdRole
    ? [
        { label: "Connection Designer Admin", value: "CONNECTION_DESIGNER_ADMIN" },
        { label: "Connection Designer Engineer", value: "CONNECTION_DESIGNER_ENGINEER" },
      ]
    : isClientRole
    ? [
        { label: "Client", value: "CLIENT" },
        { label: "Client Administrator", value: "CLIENT_ADMIN" },
        { label: "Client Estimator", value: "CLIENT_ESTIMATOR" },
        { label: "Client Accountant", value: "CLIENT_ACCOUNTANT" },
      ]
    : [
        { label: "STAFF", value: "STAFF" },
        { label: "OPERATION_EXECUTIVE", value: "OPERATION_EXECUTIVE" },
        { label: "OPERATION_EXECUTIVE_TRAINEE", value: "OPERATION_EXECUTIVE_TRAINEE" },
        { label: "PROJECT_MANAGER_OFFICER", value: "PROJECT_MANAGER_OFFICER" },
        { label: "DEPUTY_MANAGER", value: "DEPUTY_MANAGER" },
        { label: "DEPT_MANAGER", value: "DEPT_MANAGER" },
        { label: "PROJECT_MANAGER", value: "PROJECT_MANAGER" },
        { label: "TEAM_LEAD", value: "TEAM_LEAD" },
        { label: "SALES_MANAGER", value: "SALES_MANAGER" },
        { label: "SALES_PERSON", value: "SALES_PERSON" },
        { label: "SYSTEM_ADMIN", value: "SYSTEM_ADMIN" },
        { label: "ESTIMATION_HEAD", value: "ESTIMATION_HEAD" },
        { label: "ESTIMATOR", value: "ESTIMATOR" },
        { label: "HUMAN_RESOURCE", value: "HUMAN_RESOURCE" },
      ];

  const selectedRole = watch("role");
  const selectedRoleOption = roleOptions.find((opt) => opt.value === selectedRole) || null;

  const isTrue = (val) => val === true || val === "true" || val === 1;
  const rawRole = sessionStorage.getItem("userRole") || currentUser?.role || "";
  const currentUserRole = String(rawRole).toUpperCase().trim().replace(/[\s-]+/g, "_");
  const isHrPrivileged = HR_PRIVILEGED_ROLES.includes(currentUserRole);
  const isMainFormTab = activeTab === "account" || activeTab === "hrProfile";

  const createdAtDate = employeeCreatedAt ? new Date(employeeCreatedAt) : null;
  const hasRecentCreatedAt =
    !createdAtDate ||
    Number.isNaN(createdAtDate.getTime()) ||
    Date.now() <= addMonths(createdAtDate, 2).getTime();
  const canEditProbation =
    ["ADMIN", "HUMAN_RESOURCE"].includes(currentUserRole) && hasRecentCreatedAt;

  // ── Fetch employee + HR profile data & pre-fill form ──
  useEffect(() => {
    const fetchEmployee = async () => {
      if (!employeeData?.id) {
        setError("Invalid employee ID");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        setEmployeeCreatedAt(employeeData.createdAt);

        const [response, profileRes] = await Promise.all([
          Service.FetchEmployeeByID(employeeData.id),
          isInternalEmployee
            ? Service.GetEmployeeProfile(employeeData.id).catch(() => null)
            : Promise.resolve(null),
        ]);

        const employee = response?.data?.user || response?.user || employeeData;
        if (!employee) throw new Error("Employee not found");
        setEmployeeCreatedAt(employee.createdAt ?? employeeData.createdAt);

        const dateKeys = new Set([
          "joiningDate",
          "dateOfBirth",
          "dateOfJoining",
          "dateOfConfirmation",
          "agreementStartDate",
          "agreementEndDate",
          "dateOfExit",
        ]);

        Object.keys(employee).forEach((key) => {
          let value = employee[key];
          if (key === "isActive") value = isTrue(value);
          if (dateKeys.has(key) && value) {
            value = value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
          }
          if (key === "username" && typeof value === "string") {
            value = value.toUpperCase();
          }
          if (value !== undefined && value !== null) {
            setValue(key, value);
          }
        });

        const hrProfile = unwrapData(profileRes);
        setEmployeeProfile(hrProfile || null);
        if (hrProfile && typeof hrProfile === "object") {
          if (hrProfile.agreementStartDate && hrProfile.agreementEndDate) {
            const start = new Date(String(hrProfile.agreementStartDate).slice(0, 10) + "T12:00:00");
            const end = new Date(String(hrProfile.agreementEndDate).slice(0, 10) + "T12:00:00");
            const years = end.getFullYear() - start.getFullYear();
            if (years >= 1 && years <= 5) setAgreementTermYears(String(years));
          }
          setHasExistingProfile(true);
          [
            "employeeCode",
            "gender",
            "dateOfBirth",
            "bloodGroup",
            "maritalStatus",
            "dateOfJoining",
            "dateOfConfirmation",
            "experienceType",
            "totalExperienceMonths",
            "probationMonths",
            "agreementStartDate",
            "agreementEndDate",
            "workingLocation",
            "dateOfExit",
            "exitReason",
            "officialEmail",
            "personalEmail",
            "emergencyContact",
            "currentAddress",
            "permanentAddress",
          ].forEach((key) => {
            let value = hrProfile[key];
            if (dateKeys.has(key) && value) {
              value = String(value).slice(0, 10);
            }
            if (value !== undefined && value !== null) {
              setValue(key, value);
            }
          });
          if (!hrProfile.officialEmail && employee.email) {
            setValue("officialEmail", employee.email);
          }
        } else {
          setHasExistingProfile(false);
          if (employee.joiningDate) {
            setValue("dateOfJoining", String(employee.joiningDate).slice(0, 10));
          }
          if (employee.email) setValue("officialEmail", employee.email);
          if (employee.address) setValue("currentAddress", employee.address);
          if (employee.probationPeriodDays !== undefined && employee.probationPeriodDays !== null) {
            setValue("probationMonths", Math.round(Number(employee.probationPeriodDays) / 30));
          }
        }
      } catch (err) {
        setError(err?.response?.data?.message || "Failed to load employee");
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchEmployee();
  }, [employeeData, isInternalEmployee, setValue]);

  const ACCOUNT_FIELD_KEYS = [
    "username",
    "email",
    "designation",
    "employmentStage",
    "probationPeriodDays",
    "role",
    "firstName",
    "middleName",
    "lastName",
    "isActive",
    "phone",
    "extension",
    "altPhone",
    "landline",
    "address",
    "zipCode",
    "city",
    "state",
    "country",
    "altLandline",
  ];

  const HR_PROFILE_FIELD_KEYS = [
    "employeeCode",
    "gender",
    "dateOfBirth",
    "bloodGroup",
    "maritalStatus",
    "dateOfJoining",
    "dateOfConfirmation",
    "experienceType",
    "totalExperienceMonths",
    "probationMonths",
    "agreementStartDate",
    "agreementEndDate",
    "workingLocation",
    "dateOfExit",
    "exitReason",
    "officialEmail",
    "personalEmail",
    "emergencyContact",
    "currentAddress",
    "permanentAddress",
  ];

  const hasAccountEdits = ACCOUNT_FIELD_KEYS.some((k) => Boolean(dirtyFields[k]));
  const hasExplicitProfileEdits = HR_PROFILE_FIELD_KEYS.some((k) => Boolean(dirtyFields[k]));
  const hasProfileEdits =
    hasExplicitProfileEdits || Boolean(dirtyFields.email) || Boolean(dirtyFields.address);

  // ── Submit handler ──
  const onSubmit = async (data) => {
    let success = false;
    let updatedEmployee = null;

    const shouldSaveAccount = activeTab === "account" || hasAccountEdits || !isInternalEmployee;
    const shouldSaveProfile =
      isInternalEmployee && (activeTab === "hrProfile" || hasProfileEdits || hasExistingProfile);

    const rawUser =
      data?.username || data?.email || employeeData?.username || employeeData?.email || "";
    const formattedUsername = String(rawUser).trim().toUpperCase();

    const editableFields = [
      "email",
      "designation",
      "probationPeriodDays",
      "role",
      "firstName",
      "middleName",
      "lastName",
      "isActive",
      "phone",
      "extension",
      "altPhone",
      "landline",
      "address",
      "zipCode",
      "city",
      "state",
      "country",
      "altLandline",
    ];
    if (dirtyFields.employmentStage) {
      editableFields.push("employmentStage");
    }

    const accountPayload = Object.fromEntries(
      editableFields
        .filter((field) => data[field] !== undefined && data[field] !== "")
        .map((field) => [field, data[field]])
    );
    accountPayload.username = formattedUsername;
    if (!canEditProbation) {
      delete accountPayload.probationPeriodDays;
    }

    const buildProfilePayload = () => {
      const resolvedOfficialEmail =
        dirtyFields.email && !dirtyFields.officialEmail
          ? data.email?.trim()
          : data.officialEmail?.trim() || data.email?.trim();
      const resolvedCurrentAddress =
        dirtyFields.address && !dirtyFields.currentAddress
          ? data.address?.trim()
          : data.currentAddress?.trim() || data.address?.trim();

      const baseProfilePayload = cleanObject({
        gender: data.gender,
        dateOfBirth: data.dateOfBirth,
        bloodGroup: data.bloodGroup,
        maritalStatus: data.maritalStatus,
        experienceType: data.experienceType,
        totalExperienceMonths:
          data.totalExperienceMonths !== undefined && data.totalExperienceMonths !== ""
            ? Number(data.totalExperienceMonths)
            : undefined,
        workingLocation: data.workingLocation?.trim(),
        officialEmail: resolvedOfficialEmail,
        personalEmail: data.personalEmail?.trim(),
        emergencyContact: data.emergencyContact?.trim(),
        currentAddress: resolvedCurrentAddress,
        permanentAddress: data.permanentAddress?.trim(),
      });

      const hrRestrictedPayload = isHrPrivileged
        ? cleanObject({
            employeeCode: data.employeeCode?.trim(),
            dateOfJoining: data.dateOfJoining,
            dateOfConfirmation: data.dateOfConfirmation,
            probationMonths:
              data.probationMonths !== undefined && data.probationMonths !== ""
                ? Number(data.probationMonths)
                : undefined,
            agreementStartDate: data.agreementStartDate,
            agreementEndDate: data.agreementEndDate,
            dateOfExit: data.dateOfExit,
            exitReason: data.exitReason?.trim(),
          })
        : {};

      return { ...baseProfilePayload, ...hrRestrictedPayload };
    };

    try {
      setSubmitting(true);

      if (shouldSaveAccount) {
        const response = await Service.EditEmployeeByID(employeeData?.id, accountPayload);
        const resUser = response?.data?.user || response?.data || response;
        if (resUser && typeof resUser === "object") {
          updatedEmployee = {
            ...resUser,
            username:
              formattedUsername ||
              (resUser.username ? String(resUser.username).toUpperCase() : ""),
          };
        } else {
          updatedEmployee = {
            ...employeeData,
            ...accountPayload,
            username: formattedUsername,
          };
        }
      }

      if (shouldSaveProfile) {
        const profilePayload = buildProfilePayload();
        if (hasExistingProfile || Object.keys(profilePayload).length > 0) {
          const profileRes = await Service.UpsertEmployeeProfile(
            employeeData.id,
            profilePayload
          );
          const updatedProfile = unwrapData(profileRes);
          if (!updatedEmployee && updatedProfile?.user) {
            updatedEmployee = { ...employeeData, ...updatedProfile.user };
          }
        }
      }

      success = true;
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update employee");
      console.error(err);
    } finally {
      setSubmitting(false);
    }

    if (success) {
      if (updatedEmployee) {
        dispatch(updateStaffData(updatedEmployee));
        if (String(currentUser?.id) === String(employeeData?.id)) {
          dispatch(setUserData(updatedEmployee));
        }
      }

      toast.success(
        shouldSaveProfile && !shouldSaveAccount
          ? "HR profile updated successfully!"
          : "Employee updated successfully!"
      );
      onSuccess?.();
      onClose();
    }
  };

  const handleDelete = () => {
    setShowArchiveConfirm(true);
  };

  const executeArchive = async () => {
    if (!employeeData?.id) return;

    try {
      setDeleting(true);
      const res = await Service.DeleteEmployeeByID(employeeData.id, {
        lastWorkingDay: archiveLastWorkingDay,
        reason: archiveReason,
      });

      if (res && res.success !== false) {
        toast.success("Employee archived successfully");
        setShowArchiveConfirm(false);
        onSuccess?.();
        onClose();
      } else {
        toast.error(res?.message || "Failed to archive employee");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Error archiving employee");
      console.error(err);
    } finally {
      setDeleting(false);
    }
  };

  const labelClass =
    "block text-xs font-bold text-black uppercase tracking-wider mb-1";
  const inputClass = "w-full rounded-none border-black text-sm text-black";
  const selectClass = "rounded-none border-black h-[38px] text-sm font-normal";

  if (loading) {
    return (
      <div className="fixed inset-0 z-[12000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
        <div className="bg-white rounded-none p-12 border border-gray-200 shadow-xl flex items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-[#6bbd45]" />
          <span className="text-sm font-bold uppercase tracking-widest text-black">
            Loading employee...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[12000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#fcfdfc] rounded-none shadow-2xl border border-gray-200 overflow-hidden animate-in fade-in zoom-in duration-200 w-full max-w-[95vw] flex flex-col max-h-[92vh]">
        {/* Header matching ProjectHeader */}
        <header className="flex items-center justify-between p-6 pb-4 border-b border-gray-100 bg-[#fcfdfc] shrink-0">
          <div>
            <h2 className="text-lg md:text-2xl font-semibold text-gray-900 tracking-tight uppercase">
              Edit Employee
            </h2>
            <p className="text-xs text-gray-500 mt-1 uppercase font-bold tracking-wider">
              {[employeeData?.firstName, employeeData?.lastName].filter(Boolean).join(" ") ||
                employeeData?.username}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-1.5 bg-red-50 text-black border-2 border-red-700/80 rounded-none hover:bg-red-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm cursor-pointer"
          >
            Close
          </button>
        </header>

        <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-600 rounded-none text-xs font-bold flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
              {error}
            </div>
          )}

          <div className="flex flex-col lg:flex-row gap-6 items-start">
            {isInternalEmployee && (
              <div className="w-full lg:w-60 shrink-0 flex flex-row lg:flex-col gap-1 border-b lg:border-b-0 lg:border-r border-gray-100 pb-4 lg:pb-0 lg:pr-4 bg-[#fcfdfc] sticky top-0">
                <button
                  type="button"
                  onClick={() => setActiveTab("account")}
                  className={`flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-left cursor-pointer shrink-0 transition-all ${
                    activeTab === "account"
                      ? "bg-green-50 text-green-700 font-bold border-b-4 lg:border-b-0 lg:border-l-4 border-green-600 pl-3"
                      : "text-black hover:bg-gray-50 border-b-4 lg:border-b-0 lg:border-l-4 border-transparent"
                  }`}
                >
                  <UserCheck
                    className={`w-4 h-4 shrink-0 ${
                      activeTab === "account" ? "text-green-600" : "text-black"
                    }`}
                  />
                  <span>1. Account & Contact</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("hrProfile")}
                  className={`flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-left cursor-pointer shrink-0 transition-all ${
                    activeTab === "hrProfile"
                      ? "bg-green-50 text-green-700 font-bold border-b-4 lg:border-b-0 lg:border-l-4 border-green-600 pl-3"
                      : "text-black hover:bg-gray-50 border-b-4 lg:border-b-0 lg:border-l-4 border-transparent"
                  }`}
                >
                  <Briefcase
                    className={`w-4 h-4 shrink-0 ${
                      activeTab === "hrProfile" ? "text-green-600" : "text-black"
                    }`}
                  />
                  <span>2. HR Profile</span>
                </button>
                {isHrPrivileged && [
                  { key: "qualifications", label: "3. Qualifications", icon: GraduationCap },
                  { key: "probation", label: "4. Probation", icon: Clock },
                  { key: "family", label: "5. Family Members", icon: Users },
                  { key: "statutory", label: "6. Statutory & Documents", icon: ShieldCheck },
                  { key: "bankSalary", label: "7. Bank & Salary", icon: Wallet },
                ].map(({ key, label, icon: TabIcon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveTab(key)}
                    className={`flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-left cursor-pointer shrink-0 transition-all ${
                      activeTab === key
                        ? "bg-green-50 text-green-700 font-bold border-b-4 lg:border-b-0 lg:border-l-4 border-green-600 pl-3"
                        : "text-black hover:bg-gray-50 border-b-4 lg:border-b-0 lg:border-l-4 border-transparent"
                    }`}
                  >
                    <TabIcon className={`w-4 h-4 shrink-0 ${activeTab === key ? "text-green-600" : "text-black"}`} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            )}

            <div
              className="flex-1 min-w-0 bg-white border border-gray-200 p-6 space-y-6 w-full"
            >
              {activeTab === "account" && (
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  <Input
                    label="Username"
                    labelClassName="uppercase tracking-wider text-xs"
                    {...register("username", {
                      setValueAs: (v) => (typeof v === "string" ? v.toUpperCase() : v),
                      onChange: (e) => {
                        const upper = e.target.value.toUpperCase();
                        e.target.value = upper;
                        setValue("username", upper, { shouldDirty: true, shouldValidate: true });
                      },
                    })}
                    className={`${inputClass} uppercase`}
                  />
                  <Input
                    label="Official Email"
                    labelClassName="uppercase tracking-wider text-xs"
                    type="email"
                    {...register("email")}
                    className={inputClass}
                  />
                  {isInternalEmployee && (
                    <Input
                      label="Personal Email"
                      labelClassName="uppercase tracking-wider text-xs"
                      type="email"
                      {...register("personalEmail")}
                      placeholder="Can be added later"
                      className={inputClass}
                    />
                  )}
                  <Input
                    label="Designation"
                    labelClassName="uppercase tracking-wider text-xs"
                    {...register("designation")}
                    className={inputClass}
                  />
                  <div className="space-y-1">
                    <label className={labelClass}>Role</label>
                    <Select
                      options={roleOptions}
                      {...register("role")}
                      value={selectedRoleOption?.value}
                      onChange={(_, value) => setValue("role", value, { shouldDirty: true })}
                      placeholder="Select role..."
                      className={selectClass}
                    />
                    {errors.role && (
                      <p className="mt-1 text-xs font-bold text-red-600">
                        {errors.role.message}
                      </p>
                    )}
                  </div>

                  {isInternalEmployee && (
                    <div className="space-y-1">
                      <label className={labelClass}>Employment Stage</label>
                      <Select
                        options={EMPLOYMENT_STAGE_OPTIONS}
                        value={watch("employmentStage")}
                        onChange={(_, value) =>
                          setValue("employmentStage", value, { shouldDirty: true })
                        }
                        placeholder="Select stage..."
                        showSearch={false}
                        className={selectClass}
                      />
                    </div>
                  )}

                  {canEditProbation && (
                    <div>
                      <Input
                        label="Probation Period (Days)"
                        labelClassName="uppercase tracking-wider text-xs"
                        type="number"
                        min="0"
                        max="3650"
                        step="1"
                        {...register("probationPeriodDays", {
                          setValueAs: (value) => (value === "" ? undefined : Number(value)),
                          min: { value: 0, message: "Must be 0 or more days" },
                          max: { value: 3650, message: "Must be 3650 days or less" },
                        })}
                        className={inputClass}
                      />
                      {errors.probationPeriodDays && (
                        <p className="mt-1 text-xs text-red-600">
                          {errors.probationPeriodDays.message}
                        </p>
                      )}
                    </div>
                  )}

                  <Input
                    label="First Name"
                    labelClassName="uppercase tracking-wider text-xs"
                    {...register("firstName")}
                    className={inputClass}
                  />
                  <Input
                    label="Middle Name"
                    labelClassName="uppercase tracking-wider text-xs"
                    {...register("middleName")}
                    className={inputClass}
                  />
                  <Input
                    label="Last Name"
                    labelClassName="uppercase tracking-wider text-xs"
                    {...register("lastName")}
                    className={inputClass}
                  />
                  <div className="flex items-center bg-white p-2 border border-black h-[38px] mt-[21px]">
                    <Toggle
                      label="User Active Status"
                      {...register("isActive")}
                      checked={isTrue(watch("isActive"))}
                      onChange={(e) =>
                        setValue("isActive", e.target.checked, { shouldDirty: true })
                      }
                    />
                  </div>

                  <Input
                    label="Phone"
                    labelClassName="uppercase tracking-wider text-xs"
                    {...register("phone")}
                    className={inputClass}
                  />
                  <Input
                    label="Extension"
                    labelClassName="uppercase tracking-wider text-xs"
                    {...register("extension")}
                    className={inputClass}
                  />
                  <Input
                    label="Alt Phone"
                    labelClassName="uppercase tracking-wider text-xs"
                    {...register("altPhone")}
                    className={inputClass}
                  />
                  <Input
                    label="Landline"
                    labelClassName="uppercase tracking-wider text-xs"
                    {...register("landline")}
                    className={inputClass}
                  />

                  <div className="md:col-span-2 lg:col-span-3">
                    <Input
                      label="Address"
                      labelClassName="uppercase tracking-wider text-xs"
                      {...register("address")}
                      className={inputClass}
                    />
                  </div>
                  <Input
                    label="Zip Code"
                    labelClassName="uppercase tracking-wider text-xs"
                    {...register("zipCode")}
                    className={inputClass}
                  />

                  <Input
                    label="City"
                    labelClassName="uppercase tracking-wider text-xs"
                    {...register("city")}
                    className={inputClass}
                  />
                  <Input
                    label="State"
                    labelClassName="uppercase tracking-wider text-xs"
                    {...register("state")}
                    className={inputClass}
                  />
                  <Input
                    label="Country"
                    labelClassName="uppercase tracking-wider text-xs"
                    {...register("country")}
                    className={inputClass}
                  />
                  <Input
                    label="Alt Landline"
                    labelClassName="uppercase tracking-wider text-xs"
                    {...register("altLandline")}
                    className={inputClass}
                  />
                </div>
              )}

              {activeTab === "hrProfile" && isInternalEmployee && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {isHrPrivileged && (
                      <Input
                        label="Employee Code"
                        labelClassName="uppercase tracking-wider text-xs"
                        {...register("employeeCode")}
                        readOnly
                        placeholder="WBT-0042"
                        className={`${inputClass} uppercase`}
                      />
                    )}

                    <div>
                      <label className={labelClass}>Gender</label>
                      <Select
                        options={GENDER_OPTIONS}
                        value={watch("gender")}
                        onChange={(_, v) => setValue("gender", v, { shouldDirty: true })}
                        placeholder="Select Gender..."
                        showSearch={false}
                        className={selectClass}
                      />
                    </div>

                    <Input
                      label="Date of Birth"
                      labelClassName="uppercase tracking-wider text-xs"
                      type="date"
                      {...register("dateOfBirth")}
                      className={inputClass}
                    />

                    <div>
                      <label className={labelClass}>Blood Group</label>
                      <Select
                        options={BLOOD_GROUP_OPTIONS}
                        value={watch("bloodGroup")}
                        onChange={(_, v) => setValue("bloodGroup", v, { shouldDirty: true })}
                        placeholder="Blood Group..."
                        showSearch={false}
                        className={selectClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Marital Status</label>
                      <Select
                        options={MARITAL_STATUS_OPTIONS}
                        value={watch("maritalStatus")}
                        onChange={(_, v) => setValue("maritalStatus", v, { shouldDirty: true })}
                        placeholder="Marital Status..."
                        showSearch={false}
                        className={selectClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Experience Type</label>
                      <Select
                        options={EXPERIENCE_TYPE_OPTIONS}
                        value={watch("experienceType")}
                        onChange={(_, v) => setValue("experienceType", v, { shouldDirty: true })}
                        placeholder="Experience Type..."
                        showSearch={false}
                        className={selectClass}
                      />
                    </div>

                    {watchedExperienceType !== "FRESHER" && (
                      <TotalExperienceField
                        value={watch("totalExperienceMonths")}
                        onChange={(val) =>
                          setValue("totalExperienceMonths", val, { shouldDirty: true })
                        }
                        inputClassName={inputClass}
                        labelClassName={labelClass}
                      />
                    )}

                    <Input
                      label="Working Location"
                      labelClassName="uppercase tracking-wider text-xs"
                      {...register("workingLocation")}
                      placeholder="Bengaluru"
                      className={inputClass}
                    />

                    <Input
                      label="Official Email"
                      labelClassName="uppercase tracking-wider text-xs"
                      type="email"
                      {...register("officialEmail")}
                      placeholder="Auto-filled from Account Email"
                      className={inputClass}
                    />

                    <Input
                      label="Personal Email (Optional)"
                      labelClassName="uppercase tracking-wider text-xs"
                      type="email"
                      {...register("personalEmail")}
                      placeholder="Can be added later"
                      className={inputClass}
                    />

                    <Input
                      label="Emergency Contact"
                      labelClassName="uppercase tracking-wider text-xs"
                      type="tel"
                      {...register("emergencyContact")}
                      className={inputClass}
                    />

                    {isHrPrivileged && (
                      <>
                        <Input
                          label="Date of Joining"
                          labelClassName="uppercase tracking-wider text-xs"
                          type="date"
                          {...register("dateOfJoining")}
                          className={inputClass}
                        />
                        <Input
                          label="Date of Confirmation"
                          labelClassName="uppercase tracking-wider text-xs"
                          type="date"
                          {...register("dateOfConfirmation")}
                          readOnly
                          className={inputClass}
                        />
                        <Input
                          label="Probation Months"
                          labelClassName="uppercase tracking-wider text-xs"
                          type="number"
                          min="0"
                          max="120"
                          {...register("probationMonths")}
                          className={inputClass}
                        />
                        <Input
                          label="Agreement Start Date"
                          labelClassName="uppercase tracking-wider text-xs"
                          type="date"
                          {...register("agreementStartDate")}
                          className={inputClass}
                        />
                        <div>
                          <label className={labelClass}>Agreement Term (Years)</label>
                          <select
                            value={agreementTermYears}
                            onChange={(e) => setAgreementTermYears(e.target.value)}
                            className={inputClass}
                          >
                            <option value="">Select years...</option>
                            {[1, 2, 3, 4, 5].map((years) => (
                              <option key={years} value={String(years)}>
                                {years} {years === 1 ? "Year" : "Years"}
                              </option>
                            ))}
                          </select>
                        </div>
                        <Input
                          label="Agreement End Date"
                          labelClassName="uppercase tracking-wider text-xs"
                          type="date"
                          {...register("agreementEndDate")}
                          readOnly
                          className={inputClass}
                        />
                        <Input
                          label="Date of Exit"
                          labelClassName="uppercase tracking-wider text-xs"
                          type="date"
                          {...register("dateOfExit")}
                          className={inputClass}
                        />
                        <Input
                          label="Exit Reason"
                          labelClassName="uppercase tracking-wider text-xs"
                          {...register("exitReason")}
                          className={inputClass}
                        />
                      </>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-gray-100">
                    <Input
                      label="Current Address"
                      labelClassName="uppercase tracking-wider text-xs"
                      type="textarea"
                      rows={3}
                      {...register("currentAddress")}
                      className={inputClass}
                    />
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-black uppercase tracking-wider">
                          Permanent Address
                        </span>
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-black cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={sameAsCurrentAddress}
                            onChange={(e) => setSameAsCurrentAddress(e.target.checked)}
                            className="h-3.5 w-3.5 accent-green-600"
                          />
                          Same as Current
                        </label>
                      </div>
                      <Input
                        type="textarea"
                        rows={3}
                        readOnly={sameAsCurrentAddress}
                        {...register("permanentAddress")}
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              )}
              {isHrPrivileged && activeTab === "qualifications" && (
                <EmployeeQualificationsProbationSection
                  userId={employeeData?.id}
                  profile={employeeProfile}
                  canEditSelfOrHr={isHrPrivileged}
                  isHrPrivileged={isHrPrivileged}
                  includeProbation={false}
                  onInitializeProfile={() => setActiveTab("hrProfile")}
                  onProfileMutated={() =>
                    Service.GetEmployeeProfile(employeeData?.id)
                      .then((res) => setEmployeeProfile(unwrapData(res)))
                      .catch((err) => console.error("Failed to refresh HR profile:", err))
                  }
                />
              )}
              {isHrPrivileged && activeTab === "probation" && (
                <EmployeeQualificationsProbationSection
                  userId={employeeData?.id}
                  profile={employeeProfile}
                  canEditSelfOrHr={isHrPrivileged}
                  isHrPrivileged={isHrPrivileged}
                  includeQualifications={false}
                  onInitializeProfile={() => setActiveTab("hrProfile")}
                  onProfileMutated={() =>
                    Service.GetEmployeeProfile(employeeData?.id)
                      .then((res) => setEmployeeProfile(unwrapData(res)))
                      .catch((err) => console.error("Failed to refresh HR profile:", err))
                  }
                />
              )}
              {isHrPrivileged && activeTab === "family" && (
                <EmployeeFamilySection
                  userId={employeeData?.id}
                  profile={employeeProfile}
                  canEditSelfOrHr={isHrPrivileged}
                  onInitializeProfile={() => setActiveTab("hrProfile")}
                />
              )}
              {isHrPrivileged && activeTab === "statutory" && (
                <EmployeeStatutoryDocumentsSection
                  userId={employeeData?.id}
                  profile={employeeProfile}
                  canEditSelfOrHr={isHrPrivileged}
                  onInitializeProfile={() => setActiveTab("hrProfile")}
                />
              )}
              {isHrPrivileged && activeTab === "bankSalary" && (
                <EmployeeBankSalarySection
                  userId={employeeData?.id}
                  profile={employeeProfile}
                  canEditSelfOrHr={isHrPrivileged}
                  isHrPrivileged={isHrPrivileged}
                  onInitializeProfile={() => setActiveTab("hrProfile")}
                />
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="p-5 border-t border-gray-200 bg-white flex justify-end items-center gap-3 shrink-0">
          {isHrPrivileged && (
            <div className="mr-auto">
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting || submitting}
                className={`px-6 py-1.5 rounded-none font-bold text-sm uppercase tracking-tight transition-all flex items-center gap-2 cursor-pointer ${
                  deleting
                    ? "bg-red-50 text-red-300 cursor-not-allowed"
                    : "bg-red-50 hover:bg-red-100 text-red-600 border-2 border-red-700/80 active:scale-95 shadow-sm"
                }`}
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Archiving...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Archive Employee
                  </>
                )}
              </button>
            </div>
          )}
          {isMainFormTab && (
            <button
              type="button"
              onClick={handleSubmit(onSubmit)}
              disabled={submitting}
              className={`px-6 py-1.5 rounded-none font-bold text-sm uppercase tracking-tight transition-all shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-50 ${
                submitting
                  ? "bg-gray-100 text-black/20 cursor-not-allowed"
                  : "bg-green-50 hover:bg-green-100 text-black border-2 border-green-700/80 active:scale-95"
              }`}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  {hasAccountEdits && hasExplicitProfileEdits
                    ? "Save All Changes"
                    : activeTab === "hrProfile"
                    ? "Save HR Profile"
                    : "Save Account Details"}
                </>
              )}
            </button>
          )}
        </footer>

        {/* Archive Confirmation Modal */}
        {showArchiveConfirm && (
          <div className="fixed inset-0 z-[12100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-none shadow-2xl border border-black p-8 w-full max-w-md animate-in zoom-in-95">
              <h3 className="text-xl font-bold text-red-600 mb-4 uppercase tracking-tight">
                Archive Employee
              </h3>
              <p className="text-sm text-gray-600 mb-6">
                Are you sure you want to archive {employeeData?.firstName}{" "}
                {employeeData?.lastName}? Please provide the following details:
              </p>
              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Last Working Day *
                  </label>
                  <input
                    type="date"
                    value={archiveLastWorkingDay}
                    onChange={(e) => setArchiveLastWorkingDay(e.target.value)}
                    className="w-full px-3 py-2 border border-black rounded-none focus:outline-none focus:ring-1 focus:ring-black"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Reason *
                  </label>
                  <textarea
                    value={archiveReason}
                    onChange={(e) => setArchiveReason(e.target.value)}
                    className="w-full px-3 py-2 border border-black rounded-none focus:outline-none focus:ring-1 focus:ring-black min-h-[100px]"
                    placeholder="Enter reason for archiving..."
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowArchiveConfirm(false)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs uppercase rounded-none border border-gray-300 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={executeArchive}
                  disabled={deleting || !archiveLastWorkingDay || !archiveReason.trim()}
                  className={`px-4 py-2 font-bold text-xs uppercase rounded-none flex items-center gap-2 border-2 transition-colors cursor-pointer ${
                    deleting || !archiveLastWorkingDay || !archiveReason.trim()
                      ? "bg-red-200 text-red-50 border-red-200 cursor-not-allowed"
                      : "bg-red-50 hover:bg-red-100 text-red-600 border-red-700/80"
                  }`}
                >
                  {deleting ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Trash2 className="w-3 h-3" />
                  )}
                  Confirm Archive
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EditEmployee;
