/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { Check, Lock, Save } from "lucide-react";
import Service from "../../../api/Service";
import { DRAFT_STORAGE_KEY, SECTIONS } from "./addEmployee/employeeConstants";
import StepBasicAccount from "./addEmployee/StepBasicAccount";
import StepHRProfile from "./addEmployee/StepHRProfile";
import StepQualificationProbation from "./addEmployee/StepQualificationProbation";
import StepFamilyMembers from "./addEmployee/StepFamilyMembers";
import StepStatutoryDocuments from "./addEmployee/StepStatutoryDocuments";
import StepBankDetails from "./addEmployee/StepBankDetails";
import StepSalaryDetails from "./addEmployee/StepSalaryDetails";
import StepOnboardingSummary from "./addEmployee/StepOnboardingSummary";

const AddEmployee = ({ onClose, onSuccess, onEmployeeCreated }) => {
  const [activeSection, setActiveSection] = useState("account");
  const [departmentOptions, setDepartmentOptions] = useState([]);

  // Created entity state
  const [createdUserId, setCreatedUserId] = useState(null);
  const [createdUser, setCreatedUser] = useState(null);
  const [profileSaved, setProfileSaved] = useState(false);

  // Per-API saved lists
  const [qualifications, setQualifications] = useState([]);
  const [probationHistory, setProbationHistory] = useState([]);
  const [familyMembers, setFamilyMembers] = useState([]);
  const [statutorySaved, setStatutorySaved] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [salaries, setSalaries] = useState([]);

  const initialDraft = useMemo(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          return {
            role: "STAFF",
            employmentStage: "PERMANENT_EMPLOYEE_ON_PROBATION",
            probationMonths: 3,
            ...parsed,
          };
        }
      }
    } catch {
      // Ignore malformed draft
    }
    return {
      role: "STAFF",
      employmentStage: "PERMANENT_EMPLOYEE_ON_PROBATION",
      probationMonths: 3,
    };
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = useForm({
    defaultValues: initialDraft,
    shouldUnregister: false,
  });

  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const res = await Service.AllDepartments();
        const data = Array.isArray(res) ? res : res?.data || [];
        setDepartmentOptions(data.map((d) => ({ label: d.name, value: d.id })));
      } catch (error) {
        console.error("Error fetching departments:", error);
      }
    };
    fetchDepartments();
  }, []);

  const currentSectionIndex = SECTIONS.findIndex((s) => s.key === activeSection);
  const currentSectionMeta = SECTIONS[currentSectionIndex] || SECTIONS[0];

  const handleSaveDraft = () => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(getValues()));
      toast.success("Form draft saved locally");
    } catch {
      toast.error("Could not save draft locally");
    }
  };

  const handleCloseModal = () => {
    if (createdUserId) {
      onSuccess?.(createdUser);
    } else {
      onClose?.();
    }
  };

  const sectionDone = {
    account: Boolean(createdUserId),
    profile: profileSaved,
    qualifications: qualifications.length > 0 || probationHistory.length > 0,
    family: familyMembers.length > 0,
    statutoryDocs: statutorySaved || documents.length > 0,
    bank: bankAccounts.length > 0,
    salary: salaries.length > 0,
    summary: Boolean(createdUserId && profileSaved),
  };

  const createdFullName = [createdUser?.firstName, createdUser?.lastName]
    .filter(Boolean)
    .join(" ");

  const redirectToRequiredUnlockStep = () =>
    setActiveSection(!createdUserId ? "account" : "profile");

  return (
    <div className="w-full relative bg-[#fcfdfc] flex flex-col gap-6 p-4">
      {/* Header matching ProjectHeader */}
      <div className="sticky top-0 z-30 bg-[#fcfdfc] flex flex-col md:flex-row md:items-start justify-between gap-4 pb-4 border-b border-gray-100">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg md:text-2xl font-semibold text-gray-900 tracking-tight uppercase">
              {createdFullName ? `Onboarding: ${createdFullName}` : "Add New Employee"}
            </h2>
            {createdUserId && (
              <span className="px-3 py-0.5 bg-green-50 text-green-800 border border-green-600/60 text-xs font-bold uppercase">
                User Created ✓
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <span className="px-4 py-1 bg-green-50 text-green-800 border border-green-600/60 rounded-none font-bold text-xs uppercase tracking-tight inline-flex items-center justify-center">
              Step {currentSectionIndex + 1} of {SECTIONS.length}
            </span>
            <span className="px-4 py-1 bg-gray-200 text-black border border-gray-500 rounded-none font-bold text-xs uppercase tracking-tight shadow-sm inline-flex items-center justify-center">
              API: {currentSectionMeta.apiHint}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 md:mt-1">
          {!createdUserId && (
            <button
              type="button"
              onClick={handleSaveDraft}
              className="px-5 py-1.5 bg-green-50 text-black border-2 border-green-700/80 rounded-none hover:bg-green-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save Draft
            </button>
          )}
          <button
            type="button"
            onClick={handleCloseModal}
            className="px-5 py-1.5 bg-red-50 text-black border-2 border-red-700/80 rounded-none hover:bg-red-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm inline-flex items-center justify-center cursor-pointer"
          >
            {createdUserId ? "Done & Close" : "Close"}
          </button>
        </div>
      </div>

      {/* Main Layout with Sidebar */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <div className="w-full lg:w-64 shrink-0 flex flex-row lg:flex-col gap-1 border-b lg:border-b-0 lg:border-r border-gray-100 pb-4 lg:pb-0 lg:pr-4 overflow-x-auto lg:overflow-x-visible sticky top-[110px] bg-[#fcfdfc] z-20 self-start no-scrollbar">
          <span className="hidden lg:block px-4 pb-2 text-xs font-bold uppercase tracking-wider text-gray-500">
            Onboarding Steps
          </span>
          {SECTIONS.map(({ key, label, icon: SectionIcon }) => {
            const isLocked =
              (key === "profile" && !createdUserId) ||
              (!["account", "profile"].includes(key) && (!createdUserId || !profileSaved));
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveSection(key)}
                className={`flex items-center justify-between gap-2 px-4 py-2.5 text-sm font-semibold tracking-normal rounded-none transition-all text-left cursor-pointer shrink-0 ${
                  activeSection === key
                    ? "bg-green-50 text-green-700 font-bold border-b-4 lg:border-b-0 lg:border-l-4 border-green-600 pl-3"
                    : "text-black hover:bg-gray-50 border-b-4 lg:border-b-0 lg:border-l-4 border-transparent"
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <SectionIcon
                    className={`w-4 h-4 shrink-0 ${
                      activeSection === key ? "text-green-600" : "text-black"
                    }`}
                  />
                  <span className="truncate">{label}</span>
                </span>
                {sectionDone[key] ? (
                  <Check className="w-3.5 h-3.5 text-green-600 shrink-0 hidden lg:block" />
                ) : isLocked ? (
                  <Lock className="w-3 h-3 text-gray-400 shrink-0 hidden lg:block" />
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Right Step Content */}
        <div className="flex-1 min-w-0 bg-white border border-gray-200 p-6 space-y-6 w-full">
          <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
            <div className="w-1.5 h-6 bg-[#6bbd45] shrink-0" />
            <div>
              <h3 className="text-lg font-bold text-black tracking-wider uppercase">
                {currentSectionMeta.title}
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">{currentSectionMeta.subtitle}</p>
            </div>
          </div>

          {activeSection === "account" && (
            <StepBasicAccount
              register={register}
              handleSubmit={handleSubmit}
              watch={watch}
              setValue={setValue}
              getValues={getValues}
              errors={errors}
              departmentOptions={departmentOptions}
              createdUserId={createdUserId}
              createdUser={createdUser}
              onCreated={(newId, userObj) => {
                setCreatedUserId(newId);
                setCreatedUser(userObj);
                onEmployeeCreated?.(userObj);
              }}
              onUpdated={(updated) => setCreatedUser(updated)}
              onContinue={() => setActiveSection("profile")}
            />
          )}

          {activeSection === "profile" && (
            <StepHRProfile
              createdUserId={createdUserId}
              profileSaved={profileSaved}
              register={register}
              watch={watch}
              setValue={setValue}
              getValues={getValues}
              onSaved={() => {
                setProfileSaved(true);
                setActiveSection("qualifications");
              }}
              onBack={() => setActiveSection("account")}
              onGoToAccount={() => setActiveSection("account")}
            />
          )}

          {activeSection === "qualifications" && (
            <StepQualificationProbation
              createdUserId={createdUserId}
              profileSaved={profileSaved}
              qualifications={qualifications}
              setQualifications={setQualifications}
              probationHistory={probationHistory}
              setProbationHistory={setProbationHistory}
              onUnlockRedirect={redirectToRequiredUnlockStep}
              onBack={() => setActiveSection("profile")}
              onNext={() => setActiveSection("family")}
            />
          )}

          {activeSection === "family" && (
            <StepFamilyMembers
              createdUserId={createdUserId}
              profileSaved={profileSaved}
              familyMembers={familyMembers}
              setFamilyMembers={setFamilyMembers}
              onUnlockRedirect={redirectToRequiredUnlockStep}
              onBack={() => setActiveSection("qualifications")}
              onNext={() => setActiveSection("statutoryDocs")}
            />
          )}

          {activeSection === "statutoryDocs" && (
            <StepStatutoryDocuments
              createdUserId={createdUserId}
              profileSaved={profileSaved}
              statutorySaved={statutorySaved}
              setStatutorySaved={setStatutorySaved}
              documents={documents}
              setDocuments={setDocuments}
              onUnlockRedirect={redirectToRequiredUnlockStep}
              onBack={() => setActiveSection("family")}
              onNext={() => setActiveSection("bank")}
            />
          )}

          {activeSection === "bank" && (
            <StepBankDetails
              createdUserId={createdUserId}
              profileSaved={profileSaved}
              bankAccounts={bankAccounts}
              setBankAccounts={setBankAccounts}
              onUnlockRedirect={redirectToRequiredUnlockStep}
              onBack={() => setActiveSection("statutoryDocs")}
              onNext={() => setActiveSection("salary")}
            />
          )}

          {activeSection === "salary" && (
            <StepSalaryDetails
              createdUserId={createdUserId}
              profileSaved={profileSaved}
              salaries={salaries}
              setSalaries={setSalaries}
              onUnlockRedirect={redirectToRequiredUnlockStep}
              onBack={() => setActiveSection("bank")}
              onNext={() => setActiveSection("summary")}
            />
          )}

          {activeSection === "summary" && (
            <StepOnboardingSummary
              createdUserId={createdUserId}
              createdUser={createdUser}
              sectionDone={sectionDone}
              counts={{
                qualifications: qualifications.length,
                familyMembers: familyMembers.length,
                statutorySaved,
                documents: documents.length,
                bankAccounts: bankAccounts.length,
                salaries: salaries.length,
              }}
              onSelectStep={setActiveSection}
              onGoToAccount={() => setActiveSection("account")}
              onBack={() => setActiveSection("salary")}
              onFinish={() => onSuccess?.(createdUser)}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default AddEmployee;
