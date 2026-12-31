import { useEffect, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import Select from "react-select";
import Input from "../fields/input";
import Button from "../fields/Button";
import MultipleFileUpload from "../fields/MultipleFileUpload";
import SectionTitle from "../ui/SectionTitle";
import Service from "../../api/Service";

import {
  SubmittalDescriptionBuilder,
  SubmittalNotesBuilder,
} from "./SubmittalContentBuilder";
import { truncateWords } from "../../utils/stringUtils";

const AddSubmittal = ({ project, initialData, onSuccess, submittalData = [] }) => {
  const userDetail = useSelector((state) => state.userInfo.userDetail);
  const fabricators = useSelector(
    (state) => state.fabricatorInfo.fabricatorData,
  );
  const staff = useSelector((state) => state.userInfo.staffData);
  const [milestones, setMilestones] = useState([]);
  const [submittedMilestoneIds, setSubmittedMilestoneIds] = useState(new Set());
  const userRoleStr = (sessionStorage.getItem('userRole') || "").toLowerCase().trim();
  if (userRoleStr === "operation_executive_trainee") {
    return (
      <div className="p-4 text-center text-red-500 font-medium">
        You do not have permission to add a Submittal.
      </div>
    );
  }

  const projectId = project?.id;
  const fabricatorId = project?.fabricatorID;

  const fetchMileStone = async () => {
    try {
      const response = await Service.GetPendingSubmittal();
      const allPending = Array.isArray(response) ? response : response?.data || [];
      const projectMilestones = allPending.filter(
        (m) =>
          String(m.projectId || m.project_id || m.project?.id) ===
          String(project.id || project._id),
      );
      setMilestones(projectMilestones);

      if (projectId) {
        const submittalsRes = await Service.GetSubmittalByProjectId(projectId);
        const submittalsList = Array.isArray(submittalsRes) ? submittalsRes : [];
        const submittedIds = new Set();
        submittalsList.forEach((sub) => {
          // Check all possible milestone link fields
          if (sub.mileStoneId) submittedIds.add(String(sub.mileStoneId));
          if (sub.mileStoneBelongsTo) {
            const id = sub.mileStoneBelongsTo.id || sub.mileStoneBelongsTo._id;
            if (id) submittedIds.add(String(id));
          }
          if (Array.isArray(sub.mileStones)) {
            sub.mileStones.forEach((m) => {
              const id = m.id || m._id;
              if (id) submittedIds.add(String(id));
            });
          }
          // mileStoneIds is the primary link field
          if (Array.isArray(sub.mileStoneIds)) {
            sub.mileStoneIds.forEach((link) => {
              const id = typeof link === "string" ? link : (link?.id || link?.mileStoneId || link?.milestoneId);
              if (id) submittedIds.add(String(id));
            });
          }
        });
        setSubmittedMilestoneIds(submittedIds);
      }
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    fetchMileStone();
  }, [project.id, project._id]);

  const { register, handleSubmit, control, setValue, watch, reset } = useForm({
    defaultValues: {
      subject: initialData?.subject || "",
      stage: initialData?.stage || "",
      mileStoneIds: [],   // array of milestone IDs
      isConnectionDesign: false,
      approvalCompletion: false,
      fabricationCompletion: false,
      changeOrderCompletion: false,
      notes: initialData?.notes || "",
    },
  });
  const [description, setDescription] = useState(
    initialData?.description || "",
  );
  const [notes, setNotes] = useState(initialData?.notes || "");
  const [recipientGreeting, setRecipientGreeting] = useState("");
  const [resetTrigger, setResetTrigger] = useState(0);
  const [files, setFiles] = useState([]);
  const [cdEngineers, setCdEngineers] = useState([]);
  const [fetchingEngineers, setFetchingEngineers] = useState(false);
  const [pocs, setPocs] = useState([]);
  const [fetchingPocs, setFetchingPocs] = useState(false);
  const [isCDMode, setIsCDMode] = useState(false);

  const connectionDesignerID = project?.connectionDesignerID;
  const targetFabricatorID = fabricatorId || project?.fabricator?.id || project?.fabricator_id;

  // Fetch Fabricator POCs via API
  useEffect(() => {
    const fetchPocs = async () => {
      if (targetFabricatorID) {
        try {
          setFetchingPocs(true);
          const res = await Service.GetFabricatorPOC(targetFabricatorID);
          let list = [];
          if (Array.isArray(res)) {
            list = res;
          } else if (res?.data?.pointOfContact && Array.isArray(res.data.pointOfContact)) {
            list = res.data.pointOfContact;
          } else if (res?.pointOfContact && Array.isArray(res.pointOfContact)) {
            list = res.pointOfContact;
          } else if (res?.data && Array.isArray(res.data)) {
            list = res.data;
          } else if (res?.pocs && Array.isArray(res.pocs)) {
            list = res.pocs;
          }

          setPocs(list);
        } catch (err) {
          console.error("Failed to fetch fabricator POCs", err);
          setPocs([]);
        } finally {
          setFetchingPocs(false);
        }
      } else {
        setPocs([]);
      }
    };
    fetchPocs();
  }, [targetFabricatorID]);

  useEffect(() => {
    const fetchEngineers = async () => {
      if (connectionDesignerID) {
        try {
          setFetchingEngineers(true);
          const res = await Service.FetchConnectionDesignerByID(connectionDesignerID);
          setCdEngineers(res?.data?.CDEngineers || []);
        } catch (err) {
          console.error("Failed to fetch engineers", err);
          setCdEngineers([]);
        } finally {
          setFetchingEngineers(false);
        }
      } else {
        setCdEngineers([]);
      }
    };
    fetchEngineers();
  }, [connectionDesignerID]);

  const selectedFabricator = fabricators?.find(
    (f) => String(f.id) === String(fabricatorId),
  );

  const projectClientPMs = project?.clientProjectManagers || project?.data?.clientProjectManagers;

  const clientPMOptions =
    Array.isArray(projectClientPMs) && projectClientPMs.length > 0
      ? projectClientPMs.map((m) => {
          if (typeof m === "object" && m !== null) {
            const name = `${m.firstName || ""} ${m.middleName ? m.middleName + " " : ""}${m.lastName || ""}`.trim();
            return {
              label: name || m.username || m.email || "Unnamed Client PM",
              value: m.id || m._id,
            };
          }
          return { label: String(m), value: String(m) };
        })
      : [];

  const fetchedPocOptions = pocs.map((p) => ({
    label: `${p.firstName || ""} ${p.middleName ? p.middleName + " " : ""}${p.lastName || ""}`.trim() || p.email || p.name || "Unnamed POC",
    value: p.id || p._id,
  }));

  const pocOptions =
    clientPMOptions.length > 0
      ? clientPMOptions
      : fetchedPocOptions.length > 0
      ? fetchedPocOptions
      : (
          selectedFabricator?.pointOfContact?.map((p) => ({
            label: `${p.firstName} ${p.middleName ?? ""} ${p.lastName}`.trim(),
            value: p.id,
          })) ?? []
        );

  const cdEngineerOptions =
    cdEngineers?.map((e) => ({
      label: `${e.firstName} ${e.lastName} (CD Engineer)`,
      value: e.id,
    })) ?? [];

  const recipientOptions =
    staff
      ?.filter((s) => s && ["ADMIN", "SALES"].includes(s.role))
      .map((s) => ({
        label: `${s.firstName} ${s.lastName}`,
        value: s.id,
      })) ?? [];

  const activeRecipientOptions = isCDMode ? cdEngineerOptions : pocOptions;

  const filteredMilestones =
    milestones?.filter((m) => {
      if (isCDMode) {
        return !!m.isConnectionDesign;
      } else {
        return !m.isConnectionDesign;
      }
    }) ?? [];

  const mileStoneOptions =
    filteredMilestones.map((m) => {
      const labelParts = [];
      if (m.subject) {
        labelParts.push(m.subject);
      } else if (m.description) {
        // Strip HTML tags from description for label
        const plainDesc = truncateWords(m.description, 10);
        labelParts.push(plainDesc);
      }

      if (m.subSubject) {
        labelParts.push(m.subSubject);
      }

      if (m.stage) {
        labelParts.push(m.stage);
      }

      const mId = m.id || m._id;
      const isAlreadySubmitted = submittedMilestoneIds.has(String(mId));
      let label = labelParts.join(" - ") || "Unnamed Milestone";
      if (isAlreadySubmitted) {
        label += " (Already Submitted)";
      }

      return {
        label,
        value: mId,
        isDisabled: isAlreadySubmitted,
      };
    }) ?? [];

  useEffect(() => {
    setValue("sender_id", String(userDetail?.id));
  }, []);

  useEffect(() => {
    register("isConnectionDesign");
  }, [register]);

  useEffect(() => {
    if (initialData?.subject) return; // Do not override if editing
    let nextNum = 1;
    if (submittalData && submittalData.length > 0) {
      let maxNum = 0;
      submittalData.forEach((sub) => {
        const regex = isCDMode ? /DR#(\d+)/i : /TR#(\d+)/i;
        const match = sub.subject?.match(regex);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxNum) maxNum = num;
        }
      });
      if (maxNum > 0) {
        nextNum = maxNum + 1;
      } else {
        const regex = isCDMode ? /DR#\d+/i : /TR#\d+/i;
        nextNum = submittalData.filter(r => r.subject?.match(regex)).length + 1;
      }
    }
    const prefix = isCDMode
      ? `DR#${String(nextNum).padStart(3, "0")} - `
      : `TR#${String(nextNum).padStart(3, "0")} - `;
    setValue("subject", prefix);
  }, [submittalData, setValue, initialData, isCDMode]);

  const [loading, setLoading] = useState(false);

  const onSubmit = async (data) => {
    try {
      setLoading(true);
      const userRoleStr = sessionStorage.getItem("userRole")?.toLowerCase() || "";
      const autoApproveRoles = [
        "admin",
        "deputy_manager",
        "dept_manager",
        "operation_executive",
        "project_manager"
      ];

      const payload = {
        ...data,
        fabricator_id: fabricatorId,
        project_id: projectId,
        isConnectionDesign: isCDMode,
        description,
        notes,
        files,
        isAproovedByAdmin: autoApproveRoles.includes(userRoleStr),
      };

      const formData = new FormData();
      Object.entries(payload).forEach(([key, value]) => {
        if (key === "multipleRecipients" && Array.isArray(value)) {
          value.forEach((v) => formData.append("multipleRecipients[]", v));
        } else if (key === "mileStoneIds") {
          // Send as mileStoneIds[] array
          const links = Array.isArray(value) ? value : (value ? [value] : []);
          links.forEach((v) => formData.append("mileStoneIds[]", v));
        } else if (Array.isArray(value)) {
          value.forEach((v) => formData.append(key, v));
        } else if (value !== null && value !== undefined) {
          formData.append(key, value);
        }
      });

      const selectedFabricator = fabricators?.find((f) => String(f.id) === String(fabricatorId));
      const fabricatorName = selectedFabricator?.fabName || project?.fabricatorName || project?.fabricator?.fabName || "";
      const projectName = project?.projectName || project?.name || "";

      const res = await Service.AddSubmittal(formData, fabricatorName, projectName);
      if (res && res.success === false) {
        toast.error(res.message || "Failed to create Submittal");
        return;
      }
      toast.success("Submittal Created Successfully!");

      // Update linked milestones to 100% now that submission is completed
      const rawMilestoneIds = data.mileStoneIds || [];
      const linkedMilestoneIds = Array.isArray(rawMilestoneIds)
        ? rawMilestoneIds
        : [rawMilestoneIds];
      for (const mId of linkedMilestoneIds) {
        const idStr = typeof mId === "string" ? mId : (mId?.id || mId?.mileStoneId || mId?.milestoneId);
        if (idStr) {
          try {
            await Service.UpdateCompletionPercentById(idStr, {
              completeionPercentage: 100,
            });
          } catch (e) {
            console.warn("Could not update milestone completion to 100%:", e);
          }
        }
      }

      window.dispatchEvent(new Event('dashboard-refresh'));
      window.dispatchEvent(new Event('submittal-updated'));
      window.dispatchEvent(new Event('milestone-updated'));

      reset();
      await fetchMileStone();
      setDescription("");
      setNotes("");
      setRecipientGreeting("");
      setResetTrigger((n) => n + 1);
      setFiles([]);
      onSuccess?.();
    } catch (err) {
      console.error(err);
      const errMsg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.data?.message ||
        (typeof err?.response?.data === "string" ? err.response.data : null) ||
        err?.message ||
        "Failed to create Submittal";
      toast.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full mx-auto bg-white p-4 rounded-xl shadow">
      {/* Recipient Category Toggle */}
      <div className="flex bg-gray-100/50 p-1 rounded-lg gap-1 mb-4">
        <button
          type="button"
          onClick={() => {
            setIsCDMode(false);
            setValue("multipleRecipients", []); // Clear selection when switching modes
            setValue("mileStoneIds", []);
            setValue("stage", "");
            setValue("isConnectionDesign", false);
          }}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${!isCDMode
            ? "bg-white text-black shadow-sm"
            : "text-gray-500 hover:text-gray-700"
            }`}
        >
          CLIENT
        </button>
        <button
          type="button"
          onClick={() => {
            setIsCDMode(true);
            setValue("multipleRecipients", []); // Clear selection when switching modes
            setValue("mileStoneIds", []);
            setValue("stage", "");
            setValue("isConnectionDesign", true);
          }}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${isCDMode
            ? "bg-white text-black shadow-sm"
            : "text-gray-500 hover:text-gray-700"
            }`}
        >
          CONNECTION DESIGNER
        </button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-700">
            Select {isCDMode ? "CD Engineer" : "Client"} Recipients *
          </label>
          <Controller
            name="multipleRecipients"
            control={control}
            rules={{ required: "Recipient required" }}
            render={({ field }) => (
              <Select
                isMulti
                placeholder={
                  isCDMode
                    ? (fetchingEngineers ? "Fetching engineers..." : "Select engineers...")
                    : (fetchingPocs ? "Fetching POCs..." : "Select POCs...")
                }
                options={activeRecipientOptions}
                isLoading={isCDMode ? fetchingEngineers : fetchingPocs}
                value={
                  activeRecipientOptions.filter((o) => (field.value || []).includes(o.value))
                }
                onChange={(options) => {
                  field.onChange(options ? options.map((o) => o.value) : []);
                  if (options && options.length > 0) {
                    const names = options.map((o) => o.label.split(" (")[0]).join(", ");
                    setRecipientGreeting(`Dear ${names},`);
                  } else {
                    setRecipientGreeting("");
                  }
                }}
                className="text-sm"
              />
            )}
          />
        </div>
        <label className="text-sm font-medium text-gray-700">
          Select Milestone *
        </label>
        <Controller
          name="mileStoneIds"
          control={control}
          rules={{ required: "Milestone required" }}
          render={({ field }) => {
            // field.value is an array; display the first selected milestone
            const selectedId = Array.isArray(field.value) ? field.value[0] : field.value;
            return (
              <Select
                placeholder="Select Project Milestone"
                options={mileStoneOptions}
                value={
                  mileStoneOptions.find((o) => String(o.value) === String(selectedId)) || null
                }
                onChange={(option) => {
                  const selectedVal = option ? option.value : "";
                  // store as array
                  field.onChange(selectedVal ? [String(selectedVal)] : []);
                  if (selectedVal) {
                    const selectedMilestone = milestones.find(
                      (m) => String(m.id || m._id) === String(selectedVal),
                    );
                    if (selectedMilestone) {
                      setValue("stage", selectedMilestone.stage || "");
                    }
                  } else {
                    setValue("stage", "");
                  }
                }}
              />
            );
          }}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Stage"
            placeholder="Stage"
            {...register("stage", { required: true })}
          />
          <Input
            label="Subject"
            placeholder="Enter Submittal Subject"
            {...register("subject", { required: true })}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            ["approvalCompletion", "100% Approval Completion"],
            ["fabricationCompletion", "100% Fabrication Completion"],
            ["changeOrderCompletion", "Change Order Completion"],
          ].map(([name, label]) => (
            <label key={name} className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                {...register(name)}
                className="h-4 w-4 accent-green-600"
              />
              {label}
            </label>
          ))}
        </div>

        <SubmittalDescriptionBuilder
          value={description}
          onChange={setDescription}
          greetingText={recipientGreeting}
          suggestedNextTr={(() => {
            const subj = watch("subject") || "";
            const match = subj.match(/(TR|DR)#(\d+)/i);
            if (!match) return isCDMode ? "DR#002" : "TR#002";
            const nextNum = parseInt(match[2], 10) + 1;
            return `${match[1].toUpperCase()}#${String(nextNum).padStart(3, "0")}`;
          })()}
          resetTrigger={resetTrigger}
        />

        <SubmittalNotesBuilder
          value={notes}
          onChange={setNotes}
          currentTr={(() => {
            const subj = watch("subject") || "";
            const match = subj.match(/((?:TR|DR)#\d+)/i);
            return match ? match[1].toUpperCase() : "";
          })()}
          resetTrigger={resetTrigger}
        />

        <MultipleFileUpload onFilesChange={setFiles} initialFiles={files} />

        <div className="flex justify-center w-full mt-6">
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Submitting..." : "Submit Submittal"}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default AddSubmittal;
