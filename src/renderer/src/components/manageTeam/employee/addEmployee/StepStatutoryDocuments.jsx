import { useState } from "react";
import { toast } from "react-toastify";
import { ChevronLeft, ChevronRight, FileText, Trash2, Upload } from "lucide-react";
import Service from "../../../../api/Service";
import { cleanObject, DOC_TYPE_OPTIONS, unwrapList } from "../EmployeeHRSections";
import LockedStepNotice from "./LockedStepNotice";
import {
  ALLOWED_DOC_TYPES,
  MAX_DOC_BYTES,
  inputClass,
  labelClass,
} from "./employeeConstants";

const StepStatutoryDocuments = ({
  createdUserId,
  profileSaved,
  statutorySaved,
  setStatutorySaved,
  documents,
  setDocuments,
  onUnlockRedirect,
  onBack,
  onNext,
}) => {
  const [savingStatutory, setSavingStatutory] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [statForm, setStatForm] = useState({
    aadhaarNo: "",
    panNo: "",
    uanNo: "",
    pfNo: "",
    esicNo: "",
    passportNo: "",
  });
  const [docType, setDocType] = useState("AADHAAR");
  const [docFile, setDocFile] = useState(null);

  if (!createdUserId || !profileSaved) {
    return (
      <LockedStepNotice
        title={!createdUserId ? "Create User First" : "Save HR Profile First"}
        message="Statutory IDs and encrypted documents require an initialized Employee Profile."
        buttonLabel={!createdUserId ? "Go to Step 1" : "Go to Step 2: HR Profile"}
        onAction={onUnlockRedirect}
      />
    );
  }

  const handleSaveStatutory = async (e) => {
    e.preventDefault();
    if (!/^\d{12}$/.test(statForm.aadhaarNo.trim())) {
      toast.error("Enter a valid 12-digit Aadhaar number");
      return;
    }
    if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(statForm.panNo.trim().toUpperCase())) {
      toast.error("Enter a valid PAN number");
      return;
    }
    const payload = cleanObject({
      aadhaarNo: statForm.aadhaarNo.trim(),
      panNo: statForm.panNo.trim().toUpperCase(),
      uanNo: statForm.uanNo.trim(),
      pfNo: statForm.pfNo.trim(),
      esicNo: statForm.esicNo.trim(),
      passportNo: statForm.passportNo.trim().toUpperCase(),
    });
    if (Object.keys(payload).length === 0) {
      toast.error("Enter at least one statutory ID to save");
      return;
    }
    try {
      setSavingStatutory(true);
      await Service.UpsertEmployeeStatutory(createdUserId, payload);
      setStatutorySaved(true);
      toast.success("Encrypted statutory details saved");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save statutory details");
    } finally {
      setSavingStatutory(false);
    }
  };

  const handleFilePick = (e) => {
    const selected = e.target.files?.[0];
    e.target.value = "";
    if (!selected) return;
    const ext = selected.name.split(".").pop()?.toLowerCase() || "";
    const validExt = ["pdf", "jpg", "jpeg"].includes(ext);
    const validMime = !selected.type || ALLOWED_DOC_TYPES.includes(selected.type.toLowerCase());
    if (!validExt || !validMime) {
      toast.error("Only PDF or JPEG (.pdf, .jpg, .jpeg) files are accepted");
      return;
    }
    if (selected.size > MAX_DOC_BYTES) {
      toast.error("Document must be 10 MB or smaller");
      return;
    }
    setDocFile(selected);
  };

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (docType === "AADHAAR" && !/^\d{12}$/.test(statForm.aadhaarNo.trim())) {
      toast.error("Enter a valid Aadhaar number before uploading the Aadhaar Card");
      return;
    }
    if (docType === "PAN" && !/^[A-Z]{5}\d{4}[A-Z]$/.test(statForm.panNo.trim().toUpperCase())) {
      toast.error("Enter a valid PAN number before uploading the PAN Card");
      return;
    }
    if (!docFile) {
      toast.error("Please choose a PDF or JPEG file first");
      return;
    }
    try {
      setUploadingDoc(true);
      await Service.UploadEmployeeDocument(createdUserId, { docType, file: docFile });
      const listRes = await Service.GetEmployeeDocuments(createdUserId).catch(() => null);
      const parsed = unwrapList(listRes);
      setDocuments(
        parsed.length > 0
          ? parsed
          : [...documents, { id: Date.now(), docType, fileName: docFile.name }]
      );
      setDocFile(null);
      toast.success(`${docType} document uploaded`);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to upload document");
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleContinue = () => {
    const hasAadhaar = documents.some((doc) => String(doc.docType || "").toUpperCase() === "AADHAAR");
    const hasPan = documents.some((doc) => String(doc.docType || "").toUpperCase() === "PAN");
    if (!statutorySaved || !hasAadhaar || !hasPan) {
      toast.error("Save Aadhaar and PAN numbers, then upload both Aadhaar and PAN documents before continuing");
      return;
    }
    onNext?.();
  };

  const handleDeleteDocument = async (documentId) => {
    try {
      await Service.DeleteEmployeeDocument(createdUserId, documentId);
      setDocuments((prev) => prev.filter((d) => d.id !== documentId));
      toast.success("Document removed");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to delete document");
    }
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSaveStatutory}
        className="bg-[#f4faf0] border border-green-600/40 p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-black uppercase tracking-wider">
            Statutory Identification (AES-256-GCM Encrypted)
          </h4>
          {statutorySaved && (
            <span className="px-2.5 py-0.5 bg-green-100 text-green-800 border border-green-400 text-xs font-bold uppercase">
              Saved ✓
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className={labelClass}>Aadhaar No *</label>
            <input
              type="text"
              value={statForm.aadhaarNo}
              onChange={(e) => {
                setStatForm({ ...statForm, aadhaarNo: e.target.value.replace(/\D/g, "") });
                setStatutorySaved(false);
              }}
              placeholder="12-digit Aadhaar"
              required
              maxLength={12}
              inputMode="numeric"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>PAN No *</label>
            <input
              type="text"
              value={statForm.panNo}
              onChange={(e) =>
                {
                  setStatForm({ ...statForm, panNo: e.target.value.toUpperCase() });
                  setStatutorySaved(false);
                }
              }
              placeholder="ABCDE1234F"
              required
              maxLength={10}
              className={`${inputClass} uppercase`}
            />
          </div>
          <div>
            <label className={labelClass}>Passport No</label>
            <input
              type="text"
              value={statForm.passportNo}
              onChange={(e) =>
                setStatForm({ ...statForm, passportNo: e.target.value.toUpperCase() })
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
              placeholder="KA/BAN/0000000/000/0000000"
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
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingStatutory}
            className="px-5 py-2 bg-green-50 border-2 border-green-700/80 hover:bg-green-100 text-xs font-bold uppercase text-black cursor-pointer"
          >
            {savingStatutory ? "Saving..." : "Save Statutory IDs"}
          </button>
        </div>
      </form>

      <form
        onSubmit={handleUploadDocument}
        className="bg-white border border-gray-200 p-5 space-y-4"
      >
        <h4 className="text-sm font-bold text-black uppercase tracking-wider">
          Upload Documents (.pdf, .jpg, .jpeg — Max 10 MB)
        </h4>
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-[220px]">
            <label className={labelClass}>Document Type</label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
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
            <label className={labelClass}>Select File</label>
            <label className="flex items-center justify-between gap-2 px-3 py-2 border border-dashed border-black bg-gray-50 hover:bg-[#f4faf0] cursor-pointer text-xs font-bold text-black">
              <span className="truncate">{docFile ? docFile.name : "Choose PDF or JPEG..."}</span>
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
            disabled={uploadingDoc || !docFile}
            className="px-5 py-2 bg-green-50 border-2 border-green-700/80 hover:bg-green-100 text-xs font-bold uppercase text-black disabled:opacity-40 cursor-pointer"
          >
            {uploadingDoc ? "Uploading..." : "Upload Document"}
          </button>
        </div>

        {documents.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            {documents.map((d, idx) => (
              <div
                key={d.id || idx}
                className="p-3 bg-gray-50 border border-gray-200 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-green-700 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase text-green-800 block">
                      {d.docType}
                    </span>
                    <span className="text-xs font-semibold text-black truncate block">
                      {d.fileName || d.originalName || "Uploaded Document"}
                    </span>
                  </div>
                </div>
                {d.id && (
                  <button
                    type="button"
                    onClick={() => handleDeleteDocument(d.id)}
                    className="p-1 text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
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
          onClick={handleContinue}
          className="px-6 py-1.5 bg-green-50 text-black border-2 border-green-700/80 hover:bg-green-100 text-sm font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
        >
          Continue to Bank Details <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default StepStatutoryDocuments;
