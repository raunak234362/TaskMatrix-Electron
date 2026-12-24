import { useState } from "react";
import { toast } from "react-toastify";
import { ChevronRight, Loader2 } from "lucide-react";
import { useDispatch } from "react-redux";
import Service from "../../../../api/Service";
import Input from "../../../fields/input";
import Select from "../../../fields/Select";
import { addStaff, updateStaffData } from "../../../../store/userSlice";
import { cleanObject } from "../EmployeeHRSections";
import {
  DRAFT_STORAGE_KEY,
  EMPLOYMENT_STAGE_OPTIONS,
  ROLE_OPTIONS,
  inputClass,
  labelClass,
  selectClass,
} from "./employeeConstants";

const StepBasicAccount = ({
  register,
  handleSubmit,
  watch,
  setValue,
  getValues,
  errors,
  departmentOptions,
  createdUserId,
  createdUser,
  onCreated,
  onUpdated,
  onContinue,
}) => {
  const dispatch = useDispatch();
  const [saving, setSaving] = useState(false);

  const onSubmitAccount = async (data) => {
    const upperUsername = data?.username ? String(data.username).trim().toUpperCase() : "";
    const payload = cleanObject({
      username: upperUsername,
      email: data.email?.trim(),
      firstName: data.firstName?.trim(),
      middleName: data.middleName?.trim(),
      lastName: data.lastName?.trim(),
      phone: data.phone?.trim(),
      extension: data.extension?.trim(),
      designation: data.designation?.trim(),
      employmentStage: data.employmentStage,
      role: data.role || "STAFF",
      departmentId: data.departmentId,
      isActive: true,
    });

    try {
      setSaving(true);
      if (!createdUserId) {
        const res = await Service.AddEmployee(payload);
        const userObj = res?.data?.user || res?.user || res?.data;
        const newId = userObj?.id || userObj?.userId;
        if (!newId) {
          toast.error("Account created but user ID was missing in response");
          return;
        }
        dispatch(addStaff(userObj));
        localStorage.removeItem(DRAFT_STORAGE_KEY);
        if (!getValues("officialEmail") && data.email) {
          setValue("officialEmail", data.email.trim());
        }
        toast.success("Employee user account created! Continue with HR Profile.");
        onCreated?.(newId, userObj);
        onContinue?.();
      } else {
        const res = await Service.EditEmployeeByID(createdUserId, payload);
        const updated = res?.data?.user || res?.data || { ...createdUser, ...payload };
        dispatch(updateStaffData(updated));
        toast.success("User account updated!");
        onUpdated?.(updated);
        onContinue?.();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save employee account");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmitAccount, (formErrs) => {
        const first = Object.keys(formErrs)[0];
        toast.error(formErrs[first]?.message || "Please fill all required account fields");
      })}
      className="space-y-6"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <Input
            label="Username *"
            labelClassName="uppercase tracking-wider text-xs"
            type="text"
            {...register("username", {
              required: "Username is required",
              setValueAs: (v) => (typeof v === "string" ? v.toUpperCase() : v),
              onChange: (e) => {
                const upper = e.target.value.toUpperCase();
                e.target.value = upper;
                setValue("username", upper, { shouldDirty: true, shouldValidate: true });
              },
            })}
            placeholder="WBT-220"
            className={`${inputClass} uppercase`}
          />
          {errors.username && (
            <p className="text-red-600 text-xs mt-1">{errors.username.message}</p>
          )}
        </div>

        <div>
          <Input
            label="First Name *"
            labelClassName="uppercase tracking-wider text-xs"
            type="text"
            {...register("firstName", { required: "First name is required" })}
            placeholder="Jane"
            className={inputClass}
          />
          {errors.firstName && (
            <p className="text-red-600 text-xs mt-1">{errors.firstName.message}</p>
          )}
        </div>

        <Input
          label="Middle Name"
          labelClassName="uppercase tracking-wider text-xs"
          type="text"
          {...register("middleName")}
          placeholder="Optional"
          className={inputClass}
        />

        <Input
          label="Last Name"
          labelClassName="uppercase tracking-wider text-xs"
          type="text"
          {...register("lastName")}
          placeholder="Doe"
          className={inputClass}
        />

        <div>
          <Input
            label="Official Mail Id *"
            labelClassName="uppercase tracking-wider text-xs"
            type="email"
            {...register("email", { required: "Official email is required" })}
            placeholder="employee@whiteboardtec.com"
            className={inputClass}
          />
          {errors.email && (
            <p className="text-red-600 text-xs mt-1">{errors.email.message}</p>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <Input
              label="Mobile Number *"
              labelClassName="uppercase tracking-wider text-xs"
              type="tel"
              {...register("phone", { required: "Mobile number is required" })}
              placeholder="+91XXXXXXXXXX"
              className={inputClass}
            />
            {errors.phone && (
              <p className="text-red-600 text-xs mt-1">{errors.phone.message}</p>
            )}
          </div>
          <Input
            label="Extension"
            labelClassName="uppercase tracking-wider text-xs"
            type="text"
            {...register("extension")}
            placeholder="101"
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass}>Department</label>
          <Select
            options={departmentOptions}
            value={watch("departmentId")}
            onChange={(_, value) => setValue("departmentId", value)}
            placeholder="Select Department..."
            className={selectClass}
          />
        </div>

        <div>
          <Input
            label="Designation *"
            labelClassName="uppercase tracking-wider text-xs"
            type="text"
            {...register("designation", { required: "Designation is required" })}
            placeholder="Structural Engineer"
            className={inputClass}
          />
          {errors.designation && (
            <p className="text-red-600 text-xs mt-1">{errors.designation.message}</p>
          )}
        </div>

        <div>
          <label className={labelClass}>Role</label>
          <Select
            options={ROLE_OPTIONS}
            value={watch("role")}
            onChange={(_, value) => setValue("role", value)}
            placeholder="Select role..."
            className={selectClass}
          />
        </div>

        <div>
          <label className={labelClass}>Employment Stage</label>
          <Select
            options={EMPLOYMENT_STAGE_OPTIONS}
            value={watch("employmentStage")}
            onChange={(_, value) => setValue("employmentStage", value)}
            placeholder="Select stage..."
            showSearch={false}
            className={selectClass}
          />
        </div>
      </div>

      <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-3">
        <span className="text-xs text-gray-500">
          {createdUserId
            ? `User ID: ${createdUserId}`
            : "Step 1 creates the User record so HR sections can be linked."}
        </span>
        <div className="flex items-center gap-3">
          {createdUserId && (
            <button
              type="button"
              onClick={onContinue}
              className="px-5 py-1.5 bg-white border-2 border-gray-300 hover:border-black text-xs font-bold uppercase cursor-pointer"
            >
              Skip to Profile →
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-1.5 bg-green-50 text-black border-2 border-green-700/80 hover:bg-green-100 text-sm font-bold uppercase tracking-tight inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : createdUserId ? (
              <>
                Update Account & Continue
                <ChevronRight className="w-4 h-4" />
              </>
            ) : (
              <>
                Create User & Continue
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
};

export default StepBasicAccount;
