/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  CreditCard,
  Edit2,
  GraduationCap,
  KeyRound,
  Landmark,
  Loader2,
  UserCheck,
  Users,
} from "lucide-react";
import Service from "../../api/Service";
import AuthService from "../../api/auth";
import { setUserData } from "../../store/userSlice";
import EditEmployee from "../manageTeam/employee/EditEmployee";
import ChangePasswordModal from "./ChangePasswordModal";
import {
  EmployeeBankSalarySection,
  EmployeeFamilySection,
  EmployeeOverviewSection,
  EmployeeQualificationsProbationSection,
  EmployeeStatutoryDocumentsSection,
  HR_PRIVILEGED_ROLES,
  unwrapData,
} from "../manageTeam/employee/EmployeeHRSections";

const Profile = () => {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.userInfo.userDetail);
  const userRole = sessionStorage.getItem("userRole")?.toLowerCase() || "";
  const normalizedRole = (sessionStorage.getItem("userRole") || "")
    .toUpperCase()
    .trim()
    .replace(/[\s-]+/g, "_");

  const [activeTab, setActiveTab] = useState("overview");
  const [hrProfile, setHrProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editInitialTab, setEditInitialTab] = useState("account");
  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);

  const isFirstLogin = user?.isFirstLogin ?? user?.is_firstLogin ?? user?.firstLogin;

  const isClientOrCdUser = [
    "CLIENT",
    "CLIENT_ADMIN",
    "CLIENT_PROJECT_COORDINATOR",
    "CLIENT_GENERAL_CONSTRUCTOR",
    "CLIENT_ESTIMATOR",
    "CLIENT_ACCOUNTANT",
    "CONNECTION_DESIGNER",
    "CONNECTION_DESIGNER_ADMIN",
    "CONNECTION_DESIGNER_ENGINEER",
  ].includes(String(user?.role || normalizedRole || "").toUpperCase());

  const isHrPrivileged = HR_PRIVILEGED_ROLES.includes(normalizedRole);

  useEffect(() => {
    const fetchMeAnalytics = async () => {
      try {
        await AuthService.getMeAnalytics();
      } catch (error) {
        console.error("Error fetching me analytics score:", error);
      }
    };
    fetchMeAnalytics();
  }, []);

  useEffect(() => {
    if (isFirstLogin === false) {
      setIsChangePasswordModalOpen(true);
    }
  }, [isFirstLogin]);

  const fetchMyProfile = async () => {
    if (!user?.id || isClientOrCdUser) return;
    try {
      setProfileLoading(true);
      const res = await Service.GetEmployeeProfile(user.id).catch(() => null);
      setHrProfile(unwrapData(res));
    } finally {
      setProfileLoading(false);
    }
  };

  useEffect(() => {
    fetchMyProfile();
  }, [user?.id, isClientOrCdUser]);

  const handleUpdateSuccess = async () => {
    try {
      const response = await Service.GetUserByToken();
      if (response?.data?.user) {
        dispatch(setUserData(response.data.user));
      }
      await fetchMyProfile();
      toast.success("Profile updated successfully");
    } catch (error) {
      console.error("Failed to refresh user data:", error);
      toast.error("Profile updated, but failed to refresh view. Please reload.");
    }
  };

  if (!user) {
    return (
      <div className="flex justify-center items-center h-64 text-gray-700 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-green-700" />
        <span className="text-sm font-bold uppercase">Loading user details...</span>
      </div>
    );
  }

  const isHrOrAdmin = ["ADMIN", "SYSTEM_ADMIN", "HUMAN_RESOURCE"].includes(normalizedRole);

  const canEditBasicProfile = [
    "admin",
    "system_admin",
    "human_resource",
    "connection_designer",
    "connection_designer_admin",
    "connection_designer_engineer",
    "client",
    "client_admin",
    "client_project_coordinator",
    "client_general_constructor",
  ].includes(userRole);

  const tabs = [
    { key: "overview", label: "My Profile", icon: UserCheck, visible: true },
    {
      key: "qualifications",
      label: "Qualifications",
      icon: GraduationCap,
      visible: !isClientOrCdUser,
    },
    { key: "family", label: "Family Members", icon: Users, visible: !isClientOrCdUser },
    {
      key: "statutory",
      label: "Statutory & Docs",
      icon: CreditCard,
      visible: !isClientOrCdUser,
    },
    { key: "bank", label: "Bank Details", icon: Landmark, visible: !isClientOrCdUser },
  ].filter((t) => t.visible);

  const fullName = [user.firstName, user.middleName, user.lastName].filter(Boolean).join(" ");

  return (
    <div className="w-full bg-[#fcfdfc] border border-gray-200 p-6 flex flex-col gap-6">
      {/* Header matching ProjectHeader */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-4 border-b border-gray-100">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-green-50 border-2 border-green-700/80 flex items-center justify-center text-2xl font-bold text-green-800 uppercase shrink-0">
            {user.firstName?.[0] || "U"}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg md:text-2xl font-semibold text-gray-900 tracking-tight uppercase">
                {fullName || user.username}
              </h2>
              <span className="px-3 py-0.5 bg-green-50 text-green-800 border border-green-600/60 text-xs font-bold uppercase">
                Active
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              {hrProfile?.employeeCode && (
                <span className="px-3 py-0.5 bg-gray-200 text-black border border-gray-500 text-xs font-bold uppercase">
                  EMP CODE: {hrProfile.employeeCode}
                </span>
              )}
              <span className="px-3 py-0.5 bg-blue-50 text-blue-800 border border-blue-600/60 text-xs font-bold uppercase">
                {user.designation || user.role || "USER"}
              </span>
              {(hrProfile?.user?.department?.name || user.department?.name) && (
                <span className="px-3 py-0.5 bg-gray-100 text-black border border-gray-400 text-xs font-bold uppercase">
                  DEPT: {hrProfile?.user?.department?.name || user.department?.name}
                </span>
              )}
              {hrProfile?.tenureLabel && (
                <span className="px-3 py-0.5 bg-green-50 text-green-800 border border-green-600/60 text-xs font-bold uppercase">
                  TENURE: {hrProfile.tenureLabel}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEditBasicProfile && (
            <button
              type="button"
              onClick={() => {
                setEditInitialTab("account");
                setIsEditModalOpen(true);
              }}
              className="px-5 py-1.5 bg-green-50 text-black border-2 border-green-700/80 hover:bg-green-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Edit2 className="w-4 h-4" />
              Update Profile
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsChangePasswordModalOpen(true)}
            className="px-5 py-1.5 bg-white text-black border-2 border-black hover:bg-gray-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            Change Password
          </button>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {!isClientOrCdUser && (
          <div className="w-full lg:w-60 shrink-0 flex flex-row lg:flex-col gap-1 border-b lg:border-b-0 lg:border-r border-gray-100 pb-4 lg:pb-0 lg:pr-4 overflow-x-auto lg:overflow-x-visible bg-[#fcfdfc]">
            {tabs.map(({ key, label, icon: TabIcon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`flex items-center gap-3 px-4 py-2.5 text-sm font-semibold tracking-normal rounded-none transition-all text-left cursor-pointer shrink-0 ${
                  activeTab === key
                    ? "bg-green-50 text-green-700 font-bold border-b-4 lg:border-b-0 lg:border-l-4 border-green-600 pl-3"
                    : "text-black hover:bg-gray-50 border-b-4 lg:border-b-0 lg:border-l-4 border-transparent"
                }`}
              >
                <TabIcon
                  className={`w-4 h-4 shrink-0 ${
                    activeTab === key ? "text-green-600" : "text-black"
                  }`}
                />
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 min-w-0 bg-white border border-gray-200 p-6 w-full">
          {profileLoading && activeTab === "overview" ? (
            <div className="flex items-center justify-center py-12 gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-green-700" />
              <span className="text-xs font-bold uppercase text-black">Loading profile...</span>
            </div>
          ) : (
            <>
              {activeTab === "overview" && (
                <EmployeeOverviewSection
                  employee={user}
                  profile={hrProfile}
                  onboardingStatus={null}
                  canEdit={canEditBasicProfile}
                  onEditEmployee={() => {
                    setEditInitialTab("hrProfile");
                    setIsEditModalOpen(true);
                  }}
                />
              )}

              {activeTab === "qualifications" && !isClientOrCdUser && (
                <EmployeeQualificationsProbationSection
                  userId={user.id}
                  profile={hrProfile}
                  canEditSelfOrHr={isHrOrAdmin}
                  isHrPrivileged={isHrOrAdmin}
                  includeProbation={false}
                  onInitializeProfile={
                    isHrOrAdmin
                      ? () => {
                          setEditInitialTab("hrProfile");
                          setIsEditModalOpen(true);
                        }
                      : undefined
                  }
                  onProfileMutated={fetchMyProfile}
                />
              )}

              {activeTab === "family" && !isClientOrCdUser && (
                <EmployeeFamilySection
                  userId={user.id}
                  profile={hrProfile}
                  canEditSelfOrHr={isHrOrAdmin}
                  onInitializeProfile={
                    isHrOrAdmin
                      ? () => {
                          setEditInitialTab("hrProfile");
                          setIsEditModalOpen(true);
                        }
                      : undefined
                  }
                />
              )}

              {activeTab === "statutory" && !isClientOrCdUser && (
                <EmployeeStatutoryDocumentsSection
                  userId={user.id}
                  profile={hrProfile}
                  canEditSelfOrHr={isHrOrAdmin}
                  onInitializeProfile={
                    isHrOrAdmin
                      ? () => {
                          setEditInitialTab("hrProfile");
                          setIsEditModalOpen(true);
                        }
                      : undefined
                  }
                />
              )}

              {activeTab === "bank" && !isClientOrCdUser && (
                <EmployeeBankSalarySection
                  userId={user.id}
                  profile={hrProfile}
                  canEditSelfOrHr={isHrOrAdmin}
                  isHrPrivileged={isHrOrAdmin}
                  includeSalary={false}
                  onInitializeProfile={
                    isHrOrAdmin
                      ? () => {
                          setEditInitialTab("hrProfile");
                          setIsEditModalOpen(true);
                        }
                      : undefined
                  }
                />
              )}
            </>
          )}
        </div>
      </div>

      {isEditModalOpen && (
        <EditEmployee
          employeeData={user}
          initialTab={editInitialTab}
          onClose={() => setIsEditModalOpen(false)}
          onSuccess={handleUpdateSuccess}
        />
      )}

      {isChangePasswordModalOpen && (
        <ChangePasswordModal
          id={user.id}
          onClose={() => setIsChangePasswordModalOpen(false)}
          onSuccess={() => setIsChangePasswordModalOpen(false)}
        />
      )}
    </div>
  );
};

export default Profile;
