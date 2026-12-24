import {
  UserCheck,
  Briefcase,
  GraduationCap,
  Users,
  CreditCard,
  Landmark,
  Wallet,
  ClipboardCheck,
} from "lucide-react";

export const DRAFT_STORAGE_KEY = "taskmatrix_add_employee_draft_v3";

export const SECTIONS = [
  {
    key: "account",
    label: "1. Basic Account",
    title: "Step 1: Create User Account",
    subtitle: "Creates the base employee account (POST /employee) and generates the Employee User ID.",
    apiHint: "POST /employee",
    icon: UserCheck,
  },
  {
    key: "profile",
    label: "2. HR Profile",
    title: "Step 2: HR Profile & Employment",
    subtitle: "Required before saving qualifications, family, statutory IDs, bank, salary, or documents.",
    apiHint: "PUT /employee/{userId}/profile",
    icon: Briefcase,
  },
  {
    key: "qualifications",
    label: "3. Qualification & Probation",
    title: "Step 3: Qualifications & Probation",
    subtitle: "Add one or more academic qualifications and optionally record a probation event.",
    apiHint: "POST /qualifications & /probation",
    icon: GraduationCap,
  },
  {
    key: "family",
    label: "4. Family Members",
    title: "Step 4: Family Members",
    subtitle: "Add parents, spouse, and children one by one.",
    apiHint: "POST /employee/{userId}/family",
    icon: Users,
  },
  {
    key: "statutoryDocs",
    label: "5. Statutory & Docs",
    title: "Step 5: Statutory IDs & Document Uploads",
    subtitle: "Save encrypted Aadhaar/PAN/UAN/PF/ESIC/Passport IDs and upload PDF or JPEG files.",
    apiHint: "PUT /statutory & POST /documents",
    icon: CreditCard,
  },
  {
    key: "bank",
    label: "6. Bank Details",
    title: "Step 6: Bank Account Details",
    subtitle: "Add encrypted salary disbursement bank accounts.",
    apiHint: "POST /employee/{userId}/bank",
    icon: Landmark,
  },
  {
    key: "salary",
    label: "7. Salary Details",
    title: "Step 7: Compensation Structure",
    subtitle: "Create the initial effective-dated monthly salary structure.",
    apiHint: "POST /employee/{userId}/salary",
    icon: Wallet,
  },
  {
    key: "summary",
    label: "8. Onboarding Summary",
    title: "Step 8: Onboarding Status & Finish",
    subtitle: "Live onboarding checklist returned by the backend.",
    apiHint: "GET /employee/{userId}/onboarding-status",
    icon: ClipboardCheck,
  },
];

export const ROLE_OPTIONS = [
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

export const EMPLOYMENT_STAGE_OPTIONS = [
  { label: "Permanent Employee", value: "PERMANENT_EMPLOYEE" },
  { label: "Permanent Employee on Probation", value: "PERMANENT_EMPLOYEE_ON_PROBATION" },
  { label: "Trainee", value: "TRAINEE" },
  { label: "Trainee on Probation", value: "TRAINEE_ON_PROBATION" },
  { label: "Internship", value: "INTERNSHIP" },
];

export const GENDER_OPTIONS = [
  { label: "Male", value: "MALE" },
  { label: "Female", value: "FEMALE" },
  { label: "Other", value: "OTHER" },
];

export const EXPERIENCE_TYPE_OPTIONS = [
  { label: "Experienced", value: "EXPERIENCED" },
  { label: "Fresher", value: "FRESHER" },
];

export const BLOOD_GROUP_OPTIONS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => ({
  label: bg,
  value: bg,
}));

export const MARITAL_STATUS_OPTIONS = [
  { label: "Single", value: "SINGLE" },
  { label: "Married", value: "MARRIED" },
  { label: "Divorced", value: "DIVORCED" },
  { label: "Widowed", value: "WIDOWED" },
];

export const MAX_DOC_BYTES = 10 * 1024 * 1024;
export const ALLOWED_DOC_TYPES = ["application/pdf", "image/jpeg", "image/jpg"];

export const labelClass = "block text-xs font-bold text-black uppercase tracking-wider mb-1";
export const inputClass =
  "w-full px-3 py-2 border border-black bg-white text-sm text-black rounded-none focus:outline-none focus:ring-1 focus:ring-green-600";
export const selectClass = "rounded-none border-black h-[38px] text-sm font-normal tracking-normal";
