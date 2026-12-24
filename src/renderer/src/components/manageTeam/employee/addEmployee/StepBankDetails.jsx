import { useState } from "react";
import { toast } from "react-toastify";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import Service from "../../../../api/Service";
import { cleanObject, unwrapData, unwrapList } from "../EmployeeHRSections";
import LockedStepNotice from "./LockedStepNotice";
import { inputClass, labelClass } from "./employeeConstants";

const StepBankDetails = ({
  createdUserId,
  profileSaved,
  bankAccounts,
  setBankAccounts,
  onUnlockRedirect,
  onBack,
  onNext,
}) => {
  const [saving, setSaving] = useState(false);
  const [bankForm, setBankForm] = useState({
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    isPrimary: true,
  });

  if (!createdUserId || !profileSaved) {
    return (
      <LockedStepNotice
        title={!createdUserId ? "Create User First" : "Save HR Profile First"}
        message="Bank details require an initialized Employee Profile."
        buttonLabel={!createdUserId ? "Go to Step 1" : "Go to Step 2: HR Profile"}
        onAction={onUnlockRedirect}
      />
    );
  }

  const handleAddBank = async (e) => {
    e.preventDefault();
    if (!bankForm.bankName.trim() || !bankForm.accountNumber.trim() || !bankForm.ifscCode.trim()) {
      toast.error("Bank name, account number, and IFSC code are required");
      return;
    }
    const payload = cleanObject({
      bankName: bankForm.bankName.trim(),
      accountNumber: bankForm.accountNumber.trim(),
      ifscCode: bankForm.ifscCode.trim().toUpperCase(),
      isPrimary: Boolean(bankForm.isPrimary),
    });
    try {
      setSaving(true);
      const res = await Service.AddEmployeeBankDetail(createdUserId, payload);
      const listRes = await Service.GetEmployeeBankDetails(createdUserId).catch(() => null);
      const parsed = unwrapList(listRes);
      setBankAccounts(
        parsed.length > 0 ? parsed : [...bankAccounts, unwrapData(res) || payload]
      );
      setBankForm({ bankName: "", accountNumber: "", ifscCode: "", isPrimary: false });
      toast.success("Bank account added");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add bank account");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBank = async (bankId) => {
    try {
      await Service.DeleteEmployeeBankDetail(createdUserId, bankId);
      setBankAccounts((prev) => prev.filter((b) => b.id !== bankId));
      toast.success("Bank account removed");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to delete bank account");
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAddBank}
        className="bg-[#f4faf0] border border-green-600/40 p-5 space-y-4"
      >
        <h4 className="text-sm font-bold text-black uppercase tracking-wider">
          Add Bank Account
        </h4>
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
            <label className={labelClass}>Account Number *</label>
            <input
              type="text"
              value={bankForm.accountNumber}
              onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>IFSC Code *</label>
            <input
              type="text"
              value={bankForm.ifscCode}
              onChange={(e) =>
                setBankForm({ ...bankForm, ifscCode: e.target.value.toUpperCase() })
              }
              placeholder="HDFC0001234"
              className={`${inputClass} uppercase`}
            />
          </div>
        </div>
        <div className="flex items-center justify-between pt-2">
          <label className="inline-flex items-center gap-2 text-xs font-bold uppercase text-black cursor-pointer">
            <input
              type="checkbox"
              checked={bankForm.isPrimary}
              onChange={(e) => setBankForm({ ...bankForm, isPrimary: e.target.checked })}
              className="accent-green-600"
            />
            Primary Salary Account
          </label>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 bg-green-50 border-2 border-green-700/80 hover:bg-green-100 text-xs font-bold uppercase text-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {saving ? "Saving..." : "Add Bank Account"}
          </button>
        </div>
      </form>

      {bankAccounts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {bankAccounts.map((b, idx) => (
            <div
              key={b.id || idx}
              className="p-3.5 bg-white border border-gray-200 border-l-4 border-l-green-600 flex items-start justify-between gap-2"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-black">{b.bankName}</span>
                  {b.isPrimary && (
                    <span className="px-2 py-0.5 bg-green-50 border border-green-300 text-green-800 text-[10px] font-bold uppercase">
                      Primary
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-600 mt-1">
                  Account: XXXXXXXX{b.accountLast4 || "XXXX"} • IFSC: {b.ifscCode}
                </p>
              </div>
              {b.id && (
                <button
                  type="button"
                  onClick={() => handleDeleteBank(b.id)}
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
          Continue to Salary <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default StepBankDetails;
