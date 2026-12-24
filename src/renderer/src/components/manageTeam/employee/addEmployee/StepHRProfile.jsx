import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import Service from "../../../../api/Service";
import Input from "../../../fields/input";
import Select from "../../../fields/Select";
import { cleanObject, TotalExperienceField } from "../EmployeeHRSections";
import LockedStepNotice from "./LockedStepNotice";
import {
  BLOOD_GROUP_OPTIONS,
  EXPERIENCE_TYPE_OPTIONS,
  GENDER_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  inputClass,
  labelClass,
  selectClass,
} from "./employeeConstants";

const StepHRProfile = ({
  createdUserId,
  profileSaved,
  register,
  watch,
  setValue,
  getValues,
  onSaved,
  onBack,
  onGoToAccount,
}) => {
  const [saving, setSaving] = useState(false);
  const [sameAsCurrentAddress, setSameAsCurrentAddress] = useState(false);
  const currentAddress = watch("currentAddress");
  const accountEmail = watch("email");

  useEffect(() => {
    if (sameAsCurrentAddress) {
      setValue("permanentAddress", currentAddress || "", { shouldDirty: true });
    }
  }, [sameAsCurrentAddress, currentAddress, setValue]);

  useEffect(() => {
    if (accountEmail && !getValues("officialEmail")) {
      setValue("officialEmail", accountEmail);
    }
  }, [accountEmail, getValues, setValue]);

  if (!createdUserId) {
    return (
      <LockedStepNotice
        title="User Account Required First"
        message="Create the employee user account in Step 1 first so the backend can generate a User ID for the HR profile."
        buttonLabel="Go to Step 1: Basic Account"
        onAction={onGoToAccount}
      />
    );
  }

  const handleSaveProfile = async () => {
    const data = getValues();
    const profilePayload = cleanObject({
      employeeCode: data.employeeCode?.trim(),
      gender: data.gender,
      dateOfBirth: data.dateOfBirth,
      bloodGroup: data.bloodGroup,
      maritalStatus: data.maritalStatus,
      dateOfJoining: data.dateOfJoining,
      dateOfConfirmation: data.dateOfConfirmation,
      experienceType: data.experienceType,
      totalExperienceMonths:
        data.totalExperienceMonths !== undefined && data.totalExperienceMonths !== ""
          ? Number(data.totalExperienceMonths)
          : undefined,
      probationMonths:
        data.probationMonths !== undefined && data.probationMonths !== ""
          ? Number(data.probationMonths)
          : undefined,
      agreementStartDate: data.agreementStartDate,
      agreementEndDate: data.agreementEndDate,
      workingLocation: data.workingLocation?.trim(),
      dateOfExit: data.dateOfExit,
      exitReason: data.exitReason?.trim(),
      officialEmail: data.officialEmail?.trim() || data.email?.trim(),
      personalEmail: data.personalEmail?.trim(),
      emergencyContact: data.emergencyContact?.trim(),
      currentAddress: data.currentAddress?.trim(),
      permanentAddress: data.permanentAddress?.trim(),
    });

    try {
      setSaving(true);
      await Service.UpsertEmployeeProfile(createdUserId, profilePayload);
      toast.success("HR Profile saved! You can now add Qualifications, Family, Statutory, Bank & Salary.");
      onSaved?.();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save HR Profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <Input
          label="Employee Code"
          labelClassName="uppercase tracking-wider text-xs"
          type="text"
          {...register("employeeCode")}
          placeholder="WBT-0042"
          className={`${inputClass} uppercase`}
        />

        <div>
          <label className={labelClass}>Gender</label>
          <div className="flex items-center gap-5 h-[38px] px-3 border border-black bg-white">
            {GENDER_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-black cursor-pointer"
              >
                <input
                  type="radio"
                  value={opt.value}
                  {...register("gender")}
                  className="accent-green-600 cursor-pointer"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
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
            onChange={(_, v) => setValue("bloodGroup", v)}
            placeholder="Select Blood Group..."
            showSearch={false}
            className={selectClass}
          />
        </div>

        <div>
          <label className={labelClass}>Marital Status</label>
          <Select
            options={MARITAL_STATUS_OPTIONS}
            value={watch("maritalStatus")}
            onChange={(_, v) => setValue("maritalStatus", v)}
            placeholder="Select Marital Status..."
            showSearch={false}
            className={selectClass}
          />
        </div>

        <Input
          label="Working Location"
          labelClassName="uppercase tracking-wider text-xs"
          type="text"
          {...register("workingLocation")}
          placeholder="Bengaluru"
          className={inputClass}
        />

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
          className={inputClass}
        />

        <div>
          <label className={labelClass}>Experience / Fresher</label>
          <Select
            options={EXPERIENCE_TYPE_OPTIONS}
            value={watch("experienceType")}
            onChange={(_, v) => setValue("experienceType", v)}
            placeholder="Select..."
            showSearch={false}
            className={selectClass}
          />
        </div>

        <TotalExperienceField
          value={watch("totalExperienceMonths")}
          onChange={(val) => setValue("totalExperienceMonths", val, { shouldDirty: true })}
          inputClassName={inputClass}
          labelClassName={labelClass}
        />

        <Input
          label="Probation Period (Months)"
          labelClassName="uppercase tracking-wider text-xs"
          type="number"
          min="0"
          max="120"
          {...register("probationMonths")}
          className={inputClass}
        />

        <Input
          label="Emergency Contact"
          labelClassName="uppercase tracking-wider text-xs"
          type="tel"
          {...register("emergencyContact")}
          placeholder="+91-9000000000"
          className={inputClass}
        />

        <Input
          label="Agreement Start Date"
          labelClassName="uppercase tracking-wider text-xs"
          type="date"
          {...register("agreementStartDate")}
          className={inputClass}
        />

        <Input
          label="Agreement End Date"
          labelClassName="uppercase tracking-wider text-xs"
          type="date"
          {...register("agreementEndDate")}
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
          label="Official Email"
          labelClassName="uppercase tracking-wider text-xs"
          type="email"
          {...register("officialEmail")}
          placeholder="Auto-filled from Account Email"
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
          type="text"
          {...register("exitReason")}
          placeholder="Optional"
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-gray-100">
        <Input
          label="Current Address"
          labelClassName="uppercase tracking-wider text-xs"
          type="textarea"
          rows={3}
          {...register("currentAddress")}
          placeholder="Enter current address"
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
            placeholder="Enter permanent address"
            className={inputClass}
          />
        </div>
      </div>

      <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-1.5 bg-white border-2 border-gray-300 hover:border-black text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>
        <button
          type="button"
          onClick={handleSaveProfile}
          disabled={saving}
          className="px-6 py-1.5 bg-green-50 text-black border-2 border-green-700/80 hover:bg-green-100 text-sm font-bold uppercase tracking-tight inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Saving Profile...
            </>
          ) : (
            <>
              {profileSaved ? "Update Profile & Continue" : "Save Profile & Continue"}
              <ChevronRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default StepHRProfile;
