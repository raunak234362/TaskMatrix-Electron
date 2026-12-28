import { useState } from "react";
import { toast } from "react-toastify";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import Service from "../../../../api/Service";
import {
  cleanObject,
  FAMILY_RELATION_OPTIONS,
  unwrapData,
  unwrapList,
} from "../EmployeeHRSections";
import LockedStepNotice from "./LockedStepNotice";
import { inputClass, labelClass } from "./employeeConstants";

const StepFamilyMembers = ({
  createdUserId,
  profileSaved,
  familyMembers,
  setFamilyMembers,
  onUnlockRedirect,
  onBack,
  onNext,
}) => {
  const [saving, setSaving] = useState(false);
  const [familyForm, setFamilyForm] = useState({
    relation: "FATHER",
    fullName: "",
    dateOfBirth: "",
    contactNumber: "",
    isDependent: false,
  });

  if (!createdUserId || !profileSaved) {
    return (
      <LockedStepNotice
        title={!createdUserId ? "Create User First" : "Save HR Profile First"}
        message="Family member records require an initialized Employee Profile."
        buttonLabel={!createdUserId ? "Go to Step 1" : "Go to Step 2: HR Profile"}
        onAction={onUnlockRedirect}
      />
    );
  }

  const handleAddFamily = async (e) => {
    e.preventDefault();
    if (!familyForm.fullName.trim()) {
      toast.error("Family member full name is required");
      return;
    }
    const payload = cleanObject({
      relation: familyForm.relation,
      fullName: familyForm.fullName.trim(),
      dateOfBirth: familyForm.dateOfBirth,
      contactNumber: familyForm.contactNumber.trim(),
      isDependent: Boolean(familyForm.isDependent),
    });
    try {
      setSaving(true);
      const res = await Service.AddEmployeeFamilyMember(createdUserId, payload);
      const listRes = await Service.GetEmployeeFamilyMembers(createdUserId).catch(() => null);
      const parsed = unwrapList(listRes);
      setFamilyMembers(
        parsed.length > 0 ? parsed : [...familyMembers, unwrapData(res) || payload]
      );
      setFamilyForm({
        relation: "SPOUSE",
        fullName: "",
        dateOfBirth: "",
        contactNumber: "",
        isDependent: false,
      });
      toast.success("Family member added");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add family member");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFamily = async (memberId) => {
    try {
      await Service.DeleteEmployeeFamilyMember(createdUserId, memberId);
      setFamilyMembers((prev) => prev.filter((m) => m.id !== memberId));
      toast.success("Family member removed");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to remove family member");
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAddFamily}
        className="bg-[#f4faf0] border border-green-600/40 p-5 space-y-4"
      >
        <h4 className="text-sm font-bold text-black uppercase tracking-wider">
          Add Family Member
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className={labelClass}>Relation *</label>
            <select
              value={familyForm.relation}
              onChange={(e) => setFamilyForm({ ...familyForm, relation: e.target.value })}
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
              value={familyForm.fullName}
              onChange={(e) => setFamilyForm({ ...familyForm, fullName: e.target.value })}
              placeholder="Enter name as shown on Aadhaar Card"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Date of Birth</label>
            <input
              type="date"
              value={familyForm.dateOfBirth}
              onChange={(e) => setFamilyForm({ ...familyForm, dateOfBirth: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Contact Number</label>
            <input
              type="tel"
              value={familyForm.contactNumber}
              onChange={(e) => setFamilyForm({ ...familyForm, contactNumber: e.target.value })}
              placeholder="+91-9000000001"
              className={inputClass}
            />
          </div>
        </div>
        <div className="flex items-center justify-between pt-2">
          <label className="inline-flex items-center gap-2 text-xs font-bold uppercase text-black cursor-pointer">
            <input
              type="checkbox"
              checked={familyForm.isDependent}
              onChange={(e) => setFamilyForm({ ...familyForm, isDependent: e.target.checked })}
              className="accent-green-600"
            />
            Is this family member financially dependent on the employee?
          </label>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 bg-green-50 border-2 border-green-700/80 hover:bg-green-100 text-xs font-bold uppercase text-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {saving ? "Adding..." : "Add Family Member"}
          </button>
        </div>
      </form>

      {familyMembers.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {familyMembers.map((m, idx) => (
            <div
              key={m.id || idx}
              className="p-3.5 bg-white border border-gray-200 border-l-4 border-l-green-600 flex items-start justify-between gap-2"
            >
              <div>
                <span className="px-2 py-0.5 bg-gray-100 text-[10px] font-bold uppercase">
                  {m.relation}
                </span>
                <p className="text-sm font-bold text-black mt-1">{m.fullName}</p>
                <p className="text-xs text-gray-600">
                  DOB: {m.dateOfBirth ? String(m.dateOfBirth).slice(0, 10) : "—"} • Contact:{" "}
                  {m.contactNumber || "—"}
                </p>
              </div>
              {m.id && (
                <button
                  type="button"
                  onClick={() => handleDeleteFamily(m.id)}
                  className="p-1 text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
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
          Continue to Statutory & Docs <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default StepFamilyMembers;
