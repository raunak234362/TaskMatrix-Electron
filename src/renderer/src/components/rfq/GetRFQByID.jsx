/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import Service from "../../api/Service";

import { Loader2, AlertCircle, Settings, Paperclip, User, Clock, MessageSquare, Send, Layout, ChevronDown, ChevronUp } from "lucide-react";
import ResponseModal from "./ResponseModal";
import RichTextEditor from "../fields/RichTextEditor";
import MultipleFileUpload from "../fields/MultipleFileUpload";
import DataTable from "../ui/table";

import ResponseDetailsModal from "./ResponseDetailsModal";
import Button from "../fields/Button";
import AddEstimation from "../estimation/AddEstimation";
import RenderFiles from "../ui/RenderFiles";
import QuotationRaise from "../connectionDesigner/QuotationRaise";
import { Trash2, X, Download } from "lucide-react";
import { useDispatch } from "react-redux";
import { deleteRFQ } from "../../store/rfqSlice";
import { toast } from "react-toastify";
import EditRFQByID from "./EditRFQByID";
import ConnectionDesignerQuotaByID from "../connectionDesigner/ConnectionDesignerQuotaByID";
import { truncateWords } from "../../utils/stringUtils";
import GetEstimationByID from "../estimation/GetEstimationByID";
import { openFileSecurely, downloadFileSecurely } from "../../utils/openFileSecurely";

const isTrue = (val) => val === true || val === "true" || val === 1;

const GetRFQByID = ({ id, onClose, onDelete }) => {
    const [rfq, setRfq] = useState(null);
    const [responses, setResponses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showResponseModal, setShowResponseModal] = useState(false);
    const [selectedResponse, setSelectedResponse] = useState(null);
    const [selectedCDQuota, setSelectedCDQuota] = useState(null);
    const [showEstimationModal, setShowEstimationModal] = useState(false);
    const [showEstimationDetails, setShowEstimationDetails] = useState(false);
    const [showCDQuotationModal, setShowCDQuotationModal] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [deleteConfirmText, setDeleteConfirmText] = useState("");
    const [isDeleting, setIsDeleting] = useState(false);

    const [showEditModal, setShowEditModal] = useState(false);

    const [showStatusModal, setShowStatusModal] = useState(false);
    const [newStatus, setNewStatus] = useState("");
    const [statusReason, setStatusReason] = useState("");
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
    const [showDescription, setShowDescription] = useState(true);
    const [showFullDescription, setShowFullDescription] = useState(false);
    const [activeTab, setActiveTab] = useState(
        sessionStorage.getItem("userRole") === "ESTIMATOR" || sessionStorage.getItem("userRole") === "ESTIMATION_HEAD"
            ? "cdSent"
            : "responses"
    );
    const [followups, setFollowups] = useState([]);
    const [selectedFollowUp, setSelectedFollowUp] = useState(null);
    const [isLoadingFollowUpDetails, setIsLoadingFollowUpDetails] = useState(false);
    const [showFollowupFiles, setShowFollowupFiles] = useState(true);
    const [followUpDescription, setFollowUpDescription] = useState("");
    const [followUpFiles, setFollowUpFiles] = useState([]);
    const [isSubmittingFollowUp, setIsSubmittingFollowUp] = useState(false);
    const [showFollowUpForm, setShowFollowUpForm] = useState(false);
    const [responseTypeFilter, setResponseTypeFilter] = useState("ALL");

    const dispatch = useDispatch();
    const extractResponsesArray = (res) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (Array.isArray(res.data)) return res.data;
        if (Array.isArray(res.responses)) return res.responses;
        if (Array.isArray(res.data?.responses)) return res.data.responses;
        if (Array.isArray(res.data?.data)) return res.data.data;
        if (typeof res === "object" && res !== null) {
            const arrayVal = Object.values(res).find((v) => Array.isArray(v));
            if (Array.isArray(arrayVal)) return arrayVal;
        }
        return [];
    };

    const fetchResponses = async () => {
        try {
            const cleanId = typeof id === "object" && id !== null ? (id.id || id._id) : id;
            if (!cleanId) return;
            const respRes = await Service.getRFQResponses(cleanId);
            const fetchedResponses = extractResponsesArray(respRes);
            setResponses(fetchedResponses);
        } catch (err) {
            console.error("Error fetching RFQ responses independently:", err);
            setResponses([]);
        }
    };

    const fetchRfq = async () => {
        try {
            const cleanId = typeof id === "object" && id !== null ? (id.id || id._id) : id;
            if (!cleanId) return;

            setLoading(true);
            const response = await Service.GetRFQbyId(cleanId);
            const rfqData = response.data || response;
            
            if (rfqData) {
                delete rfqData.responses;
                setRfq(rfqData);
            }
            
            fetchResponses();
        } catch {
            setError("Failed to load RFQ");
        } finally {
            setLoading(false);
        }
    };

    const fetchFollowups = async () => {
        try {
            const cleanId = typeof id === "object" && id !== null ? (id.id || id._id) : id;
            if (!cleanId) return;
            const fuRes = await Service.getRFQFollowups(cleanId);
            const fetchedFollowups = extractResponsesArray(fuRes);
            setFollowups(fetchedFollowups || []);
        } catch (err) {
            console.error("Error fetching RFQ followups:", err);
            setFollowups([]);
        }
    };

    const handleFollowUpRowClick = async (row) => {
        setSelectedFollowUp(row);
        try {
            setIsLoadingFollowUpDetails(true);
            const followupId = row.id || row._id;
            const details = await Service.getRFQFollowupsById(followupId);
            const detailData = details?.data || details || row;
            setSelectedFollowUp(detailData);
        } catch (err) {
            console.error("Failed to fetch followup details:", err);
        } finally {
            setIsLoadingFollowUpDetails(false);
        }
    };

    const handleCDQuotationModal = () => {
        setShowCDQuotationModal(true);
    };
    const handleCDQuotationModalClose = () => {
        setShowCDQuotationModal(false);
    };

    useEffect(() => {
        if (id) {
            fetchRfq();
            fetchResponses();
            fetchFollowups();
        } else {
            setLoading(false);
            setError("No RFQ ID provided");
        }
    }, [id]);

    // Sync selected response for real-time updates in modal
    useEffect(() => {
        if (selectedResponse && responses.length > 0) {
            const updated = responses.find(r => r.id === selectedResponse.id);
            if (updated) setSelectedResponse(updated);
        }
    }, [responses]);

    const handleDelete = async () => {
        console.log(
            "handleDelete called with text:",
            deleteConfirmText,
            "and ID:",
            id,
        );
        if (deleteConfirmText !== "DELETE") {
            console.log("Confirmation text mismatch");
            return;
        }

        try {
            setIsDeleting(true);
            console.log("Calling Service.DeleteRFQById...");
            const res = await Service.DeleteRFQById(id);
            console.log("Service.DeleteRFQById response:", res);
            dispatch(deleteRFQ(id));
            toast.success("RFQ deleted successfully");
            if (onDelete) {
                onDelete();
            } else {
                onClose();
            }
        } catch (err) {
            console.error("Delete failed:", err);
            toast.error("Failed to delete RFQ");
        } finally {
            setIsDeleting(false);
            setShowDeleteModal(false);
            setDeleteConfirmText("");
        }
    };

    const handleStatusUpdate = async () => {
        if (!newStatus) {
            toast.error("Please select a status");
            return;
        }
        if (!statusReason) {
            toast.error("Please provide a reason");
            return;
        }

        try {
            setIsUpdatingStatus(true);
            const payload = {
                wbtStatus: newStatus,
                status: newStatus,
                reason: statusReason,
            };
            const fabricatorName = rfq?.fabricator?.fabName || rfq?.sender?.fabricator?.fabName || rfq?.fabricatorName || "";
            const rfqProjectName = rfq?.projectName || "";
            await Service.UpdateRFQById(id, payload, fabricatorName, rfqProjectName);
            toast.success("RFQ status updated successfully");
            window.dispatchEvent(new Event("dashboard-refresh"));
            window.dispatchEvent(new Event("rfq-updated"));
            setShowStatusModal(false);
            setNewStatus("");
            setStatusReason("");
            fetchRfq(); // Refresh data
        } catch (err) {
            console.error("Status update failed:", err);
            toast.error("Failed to update RFQ status");
        } finally {
            setIsUpdatingStatus(false);
        }
    };
    const handleFollowUpSubmit = async (e) => {
        e.preventDefault();
        if (!followUpDescription.trim()) {
            toast.error("Please enter a message");
            return;
        }

        try {
            setIsSubmittingFollowUp(true);
            const formData = new FormData();
            formData.append("description", followUpDescription);
            if (followUpFiles.length > 0) {
                followUpFiles.forEach((file) => {
                    formData.append("files", file);
                });
            }

            const fabricatorName = rfq?.fabricator?.fabName || rfq?.sender?.fabricator?.fabName || rfq?.fabricatorName || "";
            const rfqProjectName = rfq?.projectName || "";
            await Service.addRFQFollowups(formData, id, fabricatorName, rfqProjectName);
            toast.success("Follow-up added successfully");
            window.dispatchEvent(new Event("dashboard-refresh"));
            window.dispatchEvent(new Event("rfq-updated"));
            setFollowUpDescription("");
            setFollowUpFiles([]);
            setShowFollowUpForm(false);
            fetchRfq(); // Refresh data
            fetchFollowups();
        } catch (err) {
            console.error("Follow-up submission failed:", err);
            toast.error("Failed to add follow-up");
        } finally {
            setIsSubmittingFollowUp(false);
        }
    };

    if (loading) {
        return (
            <div className="fixed inset-0 z-[10001] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
                <div className="bg-white rounded-2xl shadow-2xl border flex flex-col items-center justify-center border-gray-100 overflow-hidden animate-in fade-in zoom-in duration-200 w-full max-w-sm mx-auto h-[200px] relative">
                    <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
                    <Loader2 className="w-10 h-10 text-primary animate-spin mb-4" />
                    <p className="text-gray-700 font-bold uppercase tracking-widest text-xs">Synchronizing details...</p>
                </div>
            </div>
        );
    }

    if (error || !rfq) {
        return (
            <div className="fixed inset-0 z-[10001] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
                <div className="bg-white rounded-2xl shadow-2xl border flex flex-col items-center justify-center border-gray-100 overflow-hidden animate-in fade-in zoom-in duration-200 w-full max-w-sm mx-auto h-[200px] relative">
                    <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
                    <AlertCircle className="w-6 h-6 mb-2 text-red-600" />
                    <p className="text-red-600">{error || "RFQ not found"}</p>
                </div>
            </div>
        );
    }

    const userRole = sessionStorage.getItem("userRole");

    const responseColumns = [
        {
            accessorKey: "createdByRole",
            header: "From",
            cell: ({ row }) => {
                const user = row.original.user;
                const displayName = user
                    ? `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.username
                    : row.original.createdByRole === "CLIENT"
                        ? "Client"
                        : "WBT Team";
                return (
                    <span className="font-bold text-black text-sm">
                        {displayName}
                    </span>
                );
            }
        },
        {
            accessorKey: "description",
            header: "Message",
            cell: ({ row }) => {
                const plainText = truncateWords(row.original.description, 20);
                const type = row.original.type || row.original.Type;
                return (
                    <div className="flex flex-col max-w-[200px]">
                        <p className="truncate text-sm font-bold text-black">{plainText}</p>
                        <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-black font-bold uppercase tracking-wider">
                                {row.original.files?.length || 0} Attachments
                            </span>
                            {type && (
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider leading-none ${type.toUpperCase() === "DETAILING"
                                        ? "bg-blue-50 text-blue-700 border border-blue-200"
                                        : "bg-purple-50 text-purple-700 border border-purple-200"
                                    }`}>
                                    {type}
                                </span>
                            )}
                        </div>
                    </div>
                );
            },
        },
        {
            accessorKey: "createdAt",
            header: "Created",
            cell: ({ row }) => (
                <span className="text-black text-xs font-bold uppercase tracking-widest leading-none">
                    {new Date(row.original.createdAt).toLocaleDateString("en-US", {
                        day: '2-digit',
                        month: "2-digit"
                    })}
                    {" : "}
                    <span className="text-xs">
                        {new Date(row.original.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                </span>
            ),
        },
        {
            accessorKey: "status",
            header: "Status",
            cell: ({ row }) => (
                <span
                    className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest ${row.original.status === "OPEN"
                        ? "bg-green-100 text-green-700"
                        : "bg-yellow-100 text-yellow-700"
                        }`}
                >
                    {row.original.status}
                </span>
            ),
        },
    ];

    const cdQuotasColumns = [
        {
            accessorKey: "connectionDesigner",
            header: "Connection Designer",
            cell: ({ row }) => {
                const name = row.original.connectionDesigner?.name || row.original.name || "—";
                return <span className="font-bold text-gray-900 text-sm">{name}</span>;
            },
        },
        {
            accessorKey: "description",
            header: "Description",
            cell: ({ row }) => {
                const plainText = (row.original.description || "").replace(/<[^>]*>/g, "");
                const truncated = truncateWords(plainText, 20);
                return <span className="text-gray-700 text-sm">{truncated || "—"}</span>;
            },
        },
        {
            accessorKey: "bidprice",
            header: "Bid Price",
            cell: ({ row }) => <span className="font-bold text-gray-700 text-sm">${row.original.bidprice || "0"}</span>,
        },
        {
            accessorKey: "mainSteelPrice",
            header: "Main Steel Price",
            cell: ({ row }) => <span className="font-bold text-gray-700 text-sm">${row.original.mainSteelPrice || "0"}</span>,
        },
        {
            accessorKey: "miscSteelPrice",
            header: "Misc Steel Price",
            cell: ({ row }) => <span className="font-bold text-gray-700 text-sm">${row.original.miscSteelPrice || "0"}</span>,
        },

        {
            accessorKey: "createdAt",
            header: "Created",
            cell: ({ row }) => (
                <span className="text-gray-800 text-xs font-bold uppercase tracking-widest leading-none">
                    {new Date(row.original.createdAt).toLocaleDateString("en-US", {
                        day: '2-digit',
                        month: "2-digit"
                    })}
                </span>
            ),
        },
        {
            accessorKey: "status",
            header: "Status",
            cell: ({ row }) => {
                const isApproved = row.original.approvalStatus;
                return (
                    <span
                        className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest ${isApproved ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}
                    >
                        {isApproved ? "Approved" : "Pending"}
                    </span>
                );
            },
        },
    ];

    const followUpColumns = [
        {
            accessorKey: "createdByRole",
            header: "From",
            cell: ({ row }) => {
                const fu = row.original;
                const isClient = fu.createdByRole === "CLIENT";
                const displayName = isClient
                    ? rfq?.sender?.fabricator?.fabName || "Client"
                    : fu.user
                        ? `${fu.user.firstName || ""} ${fu.user.lastName || ""}`.trim() || fu.user.username
                        : "WBT Team";
                return (
                    <div className="flex flex-col">
                        <span className="font-bold text-black text-sm">{displayName}</span>
                        <span className={`text-[10px] w-fit px-1.5 py-0.5 rounded-sm font-semibold uppercase tracking-wider mt-0.5 ${isClient
                            ? "bg-green-50 text-green-700 border border-green-200/30"
                            : "bg-blue-50 text-blue-700 border border-blue-200/30"
                            }`}>
                            {isClient ? "Client" : "WBT Team"}
                        </span>
                    </div>
                );
            }
        },
        {
            accessorKey: "description",
            header: "Message",
            cell: ({ row }) => {
                const htmlText = row.original.description || "";
                const plainText = htmlText.replace(/<[^>]*>/g, "");
                const truncated = truncateWords(plainText, 20);
                return (
                    <div className="flex flex-col max-w-[200px]">
                        <p className="truncate text-sm font-bold text-black" title={plainText}>{truncated || "—"}</p>
                        <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-black font-bold uppercase tracking-wider">
                                {row.original.files?.length || 0} Attachments
                            </span>
                        </div>
                    </div>
                );
            },
        },
        {
            accessorKey: "createdAt",
            header: "Created",
            cell: ({ row }) => (
                <span className="text-black text-xs font-bold uppercase tracking-widest leading-none">
                    {new Date(row.original.createdAt).toLocaleDateString("en-US", {
                        day: '2-digit',
                        month: "2-digit"
                    })}
                    {" : "}
                    <span className="text-xs">
                        {new Date(row.original.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                </span>
            ),
        },
    ];

    const hasMultipleTypes = (() => {
        const types = (responses || [])
            .map((res) => (res.type || res.Type || "").toUpperCase())
            .filter((t) => t === "DETAILING" || t === "MTO");
        return new Set(types).size > 1;
    })();

    return (
        <div className="fixed inset-0 z-[10001] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 font-roboto text-sm">
            <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden animate-in fade-in zoom-in duration-200 w-full max-w-[95vw] mx-auto flex flex-col h-[95vh]">
                {/* Header */}
                <div className="flex-none p-4 sm:p-6 border-b border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-3 sm:gap-5">
                        <h3 className="text-lg sm:text-2xl font-bold text-black uppercase tracking-tight break-words overflow-hidden max-w-[280px] sm:max-w-xl">
                            {rfq?.projectName}
                        </h3>
                        <span
                            className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest border border-black shrink-0 ${rfq?.status === "RECEIVED"
                                ? "bg-orange-100 text-black"
                                : "bg-green-100 text-black"
                                }`}
                        >
                            {rfq?.status}
                        </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                        {/* EDIT RFQ */}
                        {userRole !== "CLIENT" && (
                            <>
                                <button
                                    onClick={() => setShowEditModal(true)}
                                    className="flex-1 sm:flex-none px-6 py-1.5 bg-green-50 text-black border-2 border-green-700/80 rounded-lg hover:bg-green-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm active:scale-95"
                                >
                                    Edit
                                </button>

                                <button
                                    onClick={() => setShowStatusModal(true)}
                                    className="flex-1 sm:flex-none px-6 py-1.5 bg-green-50 text-black border-2 border-green-700/80 rounded-lg hover:bg-green-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm active:scale-95"
                                >
                                    Status
                                </button>
                            </>
                        )}
                        <button
                            onClick={onClose}
                            className="px-6 py-1.5 bg-red-50 text-black border-2 border-red-700/80 rounded-lg hover:bg-red-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm"
                        >
                            Close
                        </button>

                        {/* DELETE RFQ */}
                        {/* <Button
                  type="button"
                  variant="destructive"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowDeleteModal(true);
                  }}
                  className="flex-1 sm:flex-none px-3 py-1 text-white rounded-md transition text-sm"
                >
                  Delete
                </Button> */}
                    </div>

                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6">
                    <div className="grid grid-cols-1 gap-4 sm:gap-6">
                        {/* ---------------- RIGHT COLUMN — RESPONSES & CD QUOTAS ---------------- */}
                        <div className="bg-gray-100 p-4 sm:p-8 rounded-3xl border border-black shadow-sm space-y-6 sm:space-y-8 flex flex-col min-h-0">
                            {/* Header + Add Response Button */}
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-gray-300 pb-4">
                                <div className="flex flex-wrap gap-3 items-center">
                                    {userRole !== "ESTIMATOR" && userRole !== "ESTIMATION_HEAD" && (
                                        <button
                                            onClick={() => setActiveTab("responses")}
                                            className={`px-6 py-1.5 border-2 rounded-lg font-bold text-sm uppercase tracking-tight shadow-sm transition-all ${activeTab === "responses"
                                                ? "bg-green-50 text-black border-green-700/80"
                                                : "bg-white text-gray-500 border-gray-300 hover:bg-green-50/40 hover:border-green-700/30 hover:text-black"
                                                }`}
                                        >
                                            Responses
                                        </button>
                                    )}
                                    {(userRole === "ESTIMATOR" || userRole === "ESTIMATION_HEAD" || userRole === "ADMIN" || userRole === "OPERATION_EXECUTIVE" || userRole === "DEPUTY_MANAGER") && (
                                        <button
                                            onClick={() => setActiveTab("cdSent")}
                                            className={`px-6 py-1.5 border-2 rounded-lg font-bold text-sm uppercase tracking-tight shadow-sm transition-all ${activeTab === "cdSent"
                                                ? "bg-green-50 text-black border-green-700/80"
                                                : "bg-white text-gray-500 border-gray-300 hover:bg-green-50/40 hover:border-green-700/30 hover:text-black"
                                                }`}
                                        >
                                            Sent to CD
                                        </button>
                                    )}

                                    {activeTab === "responses" && hasMultipleTypes && (
                                        <div className="flex items-center bg-white border border-gray-300 rounded-lg p-0.5 ml-2 shadow-sm">
                                            {["ALL", "DETAILING", "MTO"].map((type) => (
                                                <button
                                                    key={type}
                                                    type="button"
                                                    onClick={() => setResponseTypeFilter(type)}
                                                    className={`px-4 py-1 text-xs font-bold rounded-md transition-all uppercase ${responseTypeFilter === type
                                                            ? "bg-[#6bbd45] text-white"
                                                            : "text-gray-500 hover:text-black bg-transparent"
                                                        }`}
                                                >
                                                    {type}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {activeTab === "responses" && (userRole === "ADMIN" ||
                                    userRole === "DEPUTY_MANAGER" ||
                                    userRole === "OPERATION_EXECUTIVE" ||
                                    userRole === "ESTIMATION_HEAD") && (
                                        <button
                                            onClick={() => setShowResponseModal(true)}
                                            className="px-6 py-1.5 bg-green-50 text-black border-2 border-green-700/80 rounded-lg hover:bg-green-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm whitespace-nowrap"
                                        >
                                            + Add Response
                                        </button>
                                    )}
                            </div>

                            <div className="flex-1 overflow-auto">
                                {activeTab === "responses" && (
                                    <>
                                        {showResponseModal && (
                                            <ResponseModal
                                                rfqId={id}
                                                onClose={() => setShowResponseModal(false)}
                                                onSuccess={fetchRfq}
                                            />
                                        )}

                                        {/* ---- RESPONSE TABLE ---- */}
                                        {(() => {
                                            const filteredResponses = (responses || []).filter((res) => {
                                                if (responseTypeFilter === "ALL") return true;
                                                const type = (res.type || res.Type || "").toUpperCase();
                                                return type === responseTypeFilter;
                                            });
                                            return filteredResponses.length ? (
                                                <DataTable
                                                    columns={responseColumns}
                                                    data={filteredResponses}
                                                    onRowClick={(row) => setSelectedResponse(row)}
                                                />
                                            ) : (
                                                <p className="text-black italic font-bold p-4 text-center">
                                                    {responses?.length ? "No responses match the selected type." : "No responses yet."}
                                                </p>
                                            );
                                        })()}
                                    </>
                                )}

                                {activeTab === "cdSent" && (
                                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300 font-roboto">
                                        <div className="space-y-4">
                                            <div className="flex items-center gap-2">
                                                <User size={16} className="text-black" />
                                                <h4 className="text-sm font-bold text-black uppercase tracking-wider">Recipients</h4>
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                {rfq?.connectionDesignerRFQ?.length ? (
                                                    rfq.connectionDesignerRFQ.map((cd) => (
                                                        <div key={cd.id} className="px-3 py-1.5 bg-white border border-black rounded-xl text-sm font-bold text-black shadow-sm">
                                                            {cd.name}
                                                        </div>
                                                    ))
                                                ) : (
                                                    <p className="text-sm text-black italic">No recipients assigned</p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="space-y-4 pt-4 border-t border-gray-200">
                                            <div className="flex items-center gap-2">
                                                <Layout size={16} className="text-black" />
                                                <h4 className="text-sm font-bold text-black uppercase tracking-wider">Sent Package Description</h4>
                                            </div>
                                            <div
                                                className="bg-white p-5 rounded-2xl border border-black prose prose-sm max-w-none text-sm font-medium text-black"
                                                dangerouslySetInnerHTML={{ __html: rfq?.CDDescription || "No description provided" }}
                                            />
                                        </div>

                                        <div className="space-y-4 pt-4 border-t border-gray-200">
                                            <div className="flex items-center gap-2">
                                                <Paperclip size={16} className="text-black" />
                                                <h4 className="text-sm font-bold text-black uppercase tracking-wider">Sent Attachments</h4>
                                            </div>
                                            <RenderFiles
                                                files={rfq?.CDAttachments || []}
                                                table="rFQ"
                                                parentId={rfq?.id}
                                                formatDate={(date) => new Date(date).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })}
                                            />
                                        </div>

                                        {userRole !== "ESTIMATOR" && userRole !== "ESTIMATION_HEAD" && (
                                            <div className="space-y-4 pt-4 border-t border-gray-200">
                                                <div className="flex items-center gap-2">
                                                    <Layout size={16} className="text-black" />
                                                    <h4 className="text-sm font-bold text-black uppercase tracking-wider">CD Quotes</h4>
                                                </div>
                                                {rfq?.CDQuotas?.length ? (
                                                    <DataTable
                                                        columns={cdQuotasColumns}
                                                        data={rfq.CDQuotas}
                                                        onRowClick={(row) => setSelectedCDQuota(row)}
                                                    />
                                                ) : (
                                                    <p className="text-black italic font-bold p-4 text-center">No CD Quotas available.</p>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                        {/* ---------------- LEFT COLUMN — RFQ DETAILS ---------------- */}
                        <div className="bg-gray-100 p-4 sm:p-8 rounded-3xl border border-black shadow-sm space-y-6 sm:space-y-8">


                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <Info label="Subject" value={rfq?.subject || ""} />
                                <Info label="Project Number" value={rfq?.projectNumber || ""} />
                                <Info label="Status" value={rfq?.status || ""} />
                                <Info label="Tools" value={rfq?.tools || "N/A"} />
                                <Info
                                    label="Due Date"
                                    value={
                                        rfq?.estimationDate
                                            ? new Date(rfq.estimationDate).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })
                                            : "N/A"
                                    }
                                />
                                {userRole !== "ESTIMATOR" && userRole !== "ESTIMATION_HEAD" && (
                                    <Info label="Bid Amount (USD)" value={rfq?.bidPrice ?? "—"} />
                                )}
                                {(() => {
                                    const approvedQuota = rfq?.CDQuotas?.find(q => q.approvalStatus === true);
                                    if (approvedQuota) {
                                        const cdName = rfq?.connectionDesignerRFQ?.find(cd => cd.id === approvedQuota.connectionDesignerId)?.name;
                                        return <Info label="Connection Designer" value={cdName || "N/A"} />;
                                    }
                                    return null;
                                })()}
                            </div>
                            {/* Description */}
                            <div className="space-y-2">
                                <button
                                    onClick={() => {
                                        setShowDescription((prev) => !prev);
                                        setShowFullDescription(false);
                                    }}
                                    className="text-sm font-bold text-black uppercase tracking-wider hover:underline transition-colors flex items-center gap-1"
                                >
                                    {showDescription ? 'Hide Description' : 'Show Description'}
                                </button>
                                {showDescription && (
                                    (() => {
                                        const description = rfq?.description || "No description provided";
                                        const preview = truncateWords(description, 20);
                                        const hasMore = preview.split(/\s+/).length > 20;

                                        return (
                                            <div className="text-black bg-white p-4 rounded-xl border border-black prose prose-sm max-w-none text-sm font-medium break-words overflow-hidden">
                                                {showFullDescription || !hasMore ? (
                                                    <div dangerouslySetInnerHTML={{ __html: description }} />
                                                ) : (
                                                    <p>{preview}</p>
                                                )}
                                                {hasMore && (
                                                    <button
                                                        onClick={() => setShowFullDescription((prev) => !prev)}
                                                        className="text-sm font-bold text-black uppercase tracking-wider hover:underline"
                                                    >
                                                        {showFullDescription ? "Show less" : "Show more"}
                                                    </button>
                                                )}
                                            </div>
                                        );
                                    })()
                                )}
                            </div>

                            {/* ---------------- FOLLOW-UPS SECTION ---------------- */}
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h4 className="text-sm font-bold text-black flex items-center gap-2 uppercase tracking-wider">
                                        <MessageSquare className="w-4 h-4" /> RFQ Follow-ups
                                    </h4>
                                    <button
                                        onClick={() => setShowFollowUpForm(!showFollowUpForm)}
                                        className="px-6 py-1.5 bg-green-50 text-black border-2 border-green-700/80 rounded-lg hover:bg-green-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm"
                                    >
                                        {showFollowUpForm ? "Cancel" : "+ Add Follow-up"}
                                    </button>
                                </div>

                                {/* Follow-up Form */}
                                {showFollowUpForm && (
                                    <form
                                        onSubmit={handleFollowUpSubmit}
                                        className="bg-white p-4 rounded-2xl border border-black shadow-sm space-y-4 animate-in slide-in-from-top-2 duration-200"
                                    >
                                        <RichTextEditor
                                            value={followUpDescription}
                                            onChange={setFollowUpDescription}
                                            placeholder="Type your follow-up message..."
                                        />
                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-black uppercase tracking-widest">
                                                Attachments
                                            </label>
                                            <MultipleFileUpload
                                                onFilesChange={setFollowUpFiles}
                                                initialFiles={followUpFiles}
                                            />
                                        </div>
                                        <div className="flex justify-end">
                                            <button
                                                type="submit"
                                                disabled={isSubmittingFollowUp}
                                                className="px-6 py-1.5 bg-green-50 text-black border-2 border-green-700/80 rounded-lg hover:bg-green-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm flex items-center gap-2 disabled:opacity-50"
                                            >
                                                {isSubmittingFollowUp ? (
                                                    <Loader2 className="w-3 h-3 animate-spin" />
                                                ) : (
                                                    <Send className="w-3 h-3" />
                                                )}
                                                {isSubmittingFollowUp ? "Sending..." : "Post Follow-up"}
                                            </button>
                                        </div>
                                    </form>
                                )}

                                {/* Follow-ups List */}
                                <div className="space-y-4">
                                    {followups && followups.length > 0 ? (
                                        <div className="mt-4">
                                            <DataTable
                                                columns={followUpColumns}
                                                data={followups}
                                                onRowClick={handleFollowUpRowClick}
                                            />
                                        </div>
                                    ) : (
                                        <div className="p-8 text-center bg-gray-50 rounded-xl border border-dashed border-gray-300">
                                            <p className="text-sm font-bold text-gray-400 uppercase tracking-wider">
                                                No follow-ups recorded yet
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Scopes */}
                            <div className="space-y-4">
                                <ScopeList
                                    title="Connection Design Scope"
                                    icon={<Settings className="w-4 h-4" />}
                                    items={[
                                        { label: "Connection Design", value: rfq?.connectionDesign },
                                        { label: "Misc Design", value: rfq?.miscDesign },
                                        { label: "Customer Design", value: rfq?.customerDesign },
                                        {
                                            label: !isTrue(rfq?.customerDesign) && rfq?.sender?.fabricator?.fabName
                                                ? `Connection design by ${rfq.sender.fabricator.fabName}`
                                                : "Connection Design by WBT",
                                            value: !isTrue(rfq?.customerDesign) && (isTrue(rfq?.connectionDesign) || isTrue(rfq?.miscDesign))
                                        }
                                    ]}
                                />

                                <ScopeList
                                    title="Detailing Scope"
                                    icon={<Layout className="w-4 h-4" />}
                                    items={[
                                        { label: "Detailing Main", value: rfq?.detailingMain },
                                        { label: "Detailing Misc", value: rfq?.detailingMisc }
                                    ]}
                                />

                                <ScopeList
                                    title="Material Take-off"
                                    icon={<Layout className="w-4 h-4" />}
                                    items={[
                                        { label: "MTO - Manual", value: rfq?.MTOManual },
                                        { label: "MTO - Stick Model", value: isTrue(rfq?.MTOStickModel) || isTrue(rfq?.mtoStickModelEnabled) || isTrue(rfq?.isMTOStickModel) }
                                    ]}
                                />

                                {(rfq?.MTOValue || rfq?.MTOStickModel || rfq?.MTOManualModel) && (
                                    <div className="p-4 bg-[#6bbd45]/5 rounded-xl border border-[#6bbd45]/20 overflow-hidden">
                                        <div
                                            className="prose prose-sm max-w-none text-xs text-black font-bold leading-relaxed break-words"
                                            dangerouslySetInnerHTML={{ __html: rfq?.MTOValue || rfq?.MTOStickModel || rfq?.MTOManualModel }}
                                        />
                                    </div>
                                )}
                            </div>


                            {/* Files */}
                            <RenderFiles
                                files={rfq?.files || []}
                                table="rFQ"
                                parentId={rfq?.id}
                                formatDate={(date) => new Date(date).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })}
                            />
                            {userRole !== "CLIENT" && (
                                <div className="flex flex-col gap-3 pt-2">
                                    {rfq?.estimations && rfq.estimations.length > 0 ? (
                                        <button
                                            onClick={() => setShowEstimationDetails(true)}
                                            className="w-full px-6 py-1.5 bg-green-50 text-black border-2 border-green-700/80 rounded-lg hover:bg-green-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm text-center"
                                        >
                                            View Estimation Details
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => setShowEstimationModal(true)}
                                            className="w-full px-6 py-1.5 bg-green-50 text-black border-2 border-green-700/80 rounded-lg hover:bg-green-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm text-center"
                                        >
                                            Raise For Estimation
                                        </button>
                                    )}
                                    <button
                                        onClick={() => handleCDQuotationModal()}
                                        className="w-full px-6 py-1.5 bg-green-50 text-black border-2 border-green-700/80 rounded-lg hover:bg-green-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm text-center"
                                    >
                                        Raise for Connection Designer Quotation
                                    </button>
                                </div>
                            )}
                        </div>


                    </div>
                </div>
                {selectedFollowUp && (
                    <div className="fixed inset-0 z-[10003] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                        <div className="bg-white rounded-none shadow-2xl border border-gray-300 w-full max-w-3xl max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
                            {isLoadingFollowUpDetails ? (
                                <div className="p-12 flex flex-col items-center justify-center">
                                    <Loader2 className="w-8 h-8 text-primary animate-spin mb-4" />
                                    <p className="text-gray-700 font-bold uppercase tracking-widest text-xs">Loading details...</p>
                                </div>
                            ) : (
                                <>
                                    {/* Header */}
                                    <div className="px-6 py-5 flex justify-between items-center bg-[#fcfdfc] border-b border-black/10 shrink-0">
                                        <div className="flex items-center gap-3">
                                            <h2 className="text-xl sm:text-2xl font-black text-black uppercase tracking-tight">
                                                FOLLOW-UP DETAILS
                                            </h2>
                                        </div>
                                        <button
                                            onClick={() => setSelectedFollowUp(null)}
                                            className="px-6 py-1.5 bg-white text-black border border-red-600 font-bold text-xs sm:text-sm uppercase tracking-tight hover:bg-red-50"
                                        >
                                            CLOSE
                                        </button>
                                    </div>
                                    
                                    {/* Content Body */}
                                    <div className="overflow-y-auto flex-1 p-6 custom-scrollbar space-y-6">
                                        <div className="space-y-4">
                                            {/* Top Row: Sender & Date */}
                                            <div className="flex justify-between items-center pb-1">
                                                <div className="font-bold text-black uppercase text-sm">
                                                    {selectedFollowUp.createdByRole === "CLIENT"
                                                        ? rfq?.sender?.fabricator?.fabName || "Client"
                                                        : selectedFollowUp.user
                                                            ? `${selectedFollowUp.user.firstName || ""} ${selectedFollowUp.user.lastName || ""}`.trim() || selectedFollowUp.user.username
                                                            : "WBT Team"}
                                                </div>
                                                <div className="text-[11px] text-gray-500 font-bold uppercase">
                                                    {new Date(selectedFollowUp.createdAt).toLocaleString("en-US", {
                                                        month: '2-digit', day: '2-digit', year: 'numeric',
                                                        hour: '2-digit', minute: '2-digit'
                                                    })}
                                                </div>
                                            </div>
                                            
                                            {/* Message Block */}
                                            <div 
                                                className="bg-[#f8f9fa] p-4 text-sm text-gray-800 font-semibold break-words uppercase"
                                                dangerouslySetInnerHTML={{ __html: selectedFollowUp.description }}
                                            />
                                            
                                            {/* Attachments Section */}
                                            {selectedFollowUp.files?.length > 0 && (
                                                <div className="border border-gray-200 rounded-sm">
                                                    <div 
                                                        className="p-3 bg-white flex justify-between items-center cursor-pointer hover:bg-gray-50 transition-colors"
                                                        onClick={() => setShowFollowupFiles(!showFollowupFiles)}
                                                    >
                                                        <div className="flex items-center">
                                                            <div className="w-1 h-4 bg-[#6bbd45] mr-3 rounded-full"></div>
                                                            <span className="font-black text-black text-xs uppercase tracking-wider mr-3">ATTACHMENTS</span>
                                                            <span className="text-[9px] font-bold text-[#6bbd45] uppercase tracking-wider border border-green-200/50 px-2 py-0.5 rounded-sm bg-green-50/50">
                                                                {selectedFollowUp.files.length} {selectedFollowUp.files.length === 1 ? 'FILE' : 'FILES'}
                                                            </span>
                                                        </div>
                                                        <div className="bg-gray-50 p-1 rounded-sm border border-gray-200">
                                                            {showFollowupFiles ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                                                        </div>
                                                    </div>
                                                    {showFollowupFiles && (
                                                        <div className="p-4 bg-white border-t border-gray-100">
                                                            <RenderFiles
                                                                files={selectedFollowUp.files}
                                                                table="followups"
                                                                parentId={selectedFollowUp.id || selectedFollowUp._id}
                                                                rfqId={id}
                                                                formatDate={(date) => new Date(date).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })}
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                )}

                {showCDQuotationModal && (
                    <QuotationRaise
                        rfqId={id}
                        onClose={() => handleCDQuotationModalClose()}
                        onSuccess={fetchRfq} // refresh after submit
                    />
                )}

                {selectedResponse && (
                    <ResponseDetailsModal
                        response={selectedResponse}
                        onClose={() => setSelectedResponse(null)}
                        onSuccess={fetchRfq}
                    />
                )}

                {selectedCDQuota && (
                    <ConnectionDesignerQuotaByID
                        id={selectedCDQuota.id}
                        onClose={() => setSelectedCDQuota(null)}
                    />
                )}

                {showEstimationDetails && rfq?.estimations?.[0]?.id && (
                    <GetEstimationByID
                        id={rfq.estimations[0].id}
                        onClose={() => setShowEstimationDetails(false)}
                    />
                )}

                {/* Estimation Modal */}
                {showEstimationModal && (
                    <div className="fixed inset-0 z-[10002] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto relative">
                            <AddEstimation
                                initialRfqId={id}
                                onSuccess={() => {
                                    setShowEstimationModal(false);
                                    // Optionally refresh RFQ or show success message
                                }}
                                onClose={() => setShowEstimationModal(false)}
                            />
                        </div>
                    </div>
                )}

                {/* Delete Confirmation Modal */}
                {showDeleteModal && (
                    <div className="fixed inset-0 z-[10002] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                        <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in duration-200">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xl  text-red-600 flex items-center gap-2">
                                    <Trash2 size={24} /> Delete RFQ
                                </h3>
                                <button
                                    onClick={() => setShowDeleteModal(false)}
                                    className="px-4 py-2 bg-red-50 border border-red-600 text-black font-bold text-xs uppercase tracking-widest rounded-lg hover:bg-red-100 transition-all"
                                >
                                    Close
                                </button>
                            </div>
                            <p className="text-gray-600 mb-6">
                                Are you sure you want to delete this RFQ? This action cannot be
                                undone.
                                <br />
                                <span className="font-semibold text-sm mt-2 block">
                                    Please type <span className="text-red-600">DELETE</span> to
                                    confirm:
                                </span>
                            </p>
                            <input
                                type="text"
                                value={deleteConfirmText}
                                onChange={(e) => setDeleteConfirmText(e.target.value)}
                                placeholder="Type DELETE here"
                                className="w-full px-4 py-2 border rounded-lg mb-6 focus:ring-2 focus:ring-red-500 outline-none transition-all"
                            />
                            <div className="flex gap-3">
                                <Button
                                    onClick={() => setShowDeleteModal(false)}
                                    className="flex-1 bg-gray-100 text-gray-700 hover:bg-gray-200"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="button"
                                    onClick={handleDelete}
                                    disabled={deleteConfirmText !== "DELETE" || isDeleting}
                                    className={`flex-1 ${deleteConfirmText === "DELETE"
                                        ? "bg-red-600 hover:bg-red-700"
                                        : "bg-red-300 cursor-not-allowed"
                                        } text-white`}
                                >
                                    {isDeleting ? "Deleting..." : "Confirm Delete"}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Status Change Modal */}
                {showStatusModal && (
                    <div className="fixed inset-0 z-[10002] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                        <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in duration-200">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xl  text-blue-600 flex items-center gap-2">
                                    Change RFQ Status
                                </h3>
                                <button
                                    onClick={() => setShowStatusModal(false)}
                                    className="px-4 py-2 bg-red-50 border border-red-600 text-black font-bold text-xs uppercase tracking-widest rounded-lg hover:bg-red-100 transition-all"
                                    aria-label="Close"
                                >
                                    Close
                                </button>
                            </div>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        New Status
                                    </label>
                                    <select
                                        value={newStatus}
                                        onChange={(e) => setNewStatus(e.target.value)}
                                        className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                                    >
                                        <option value="">Select Status</option>
                                        <option value="OPEN">OPEN</option>
                                        <option value="IN_PROGRESS">IN_PROGRESS</option>
                                        <option value="CLOSED">CLOSED</option>
                                        <option value="AWARDED">AWARDED</option>
                                        <option value="RE_APPROVED">RE_APPROVED</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Reason for Change
                                    </label>
                                    <textarea
                                        value={statusReason}
                                        onChange={(e) => setStatusReason(e.target.value)}
                                        placeholder="Enter reason..."
                                        rows={3}
                                        className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none"
                                    />
                                </div>
                            </div>
                            <div className="flex gap-3 mt-6">
                                <Button
                                    onClick={() => setShowStatusModal(false)}
                                    className="flex-1 bg-gray-100 text-gray-700 hover:bg-gray-200"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="button"
                                    onClick={handleStatusUpdate}
                                    disabled={isUpdatingStatus}
                                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                                >
                                    {isUpdatingStatus ? "Updating..." : "Update Status"}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Edit RFQ Modal */}
                {showEditModal && (
                    <EditRFQByID
                        id={id}
                        onSuccess={() => {
                            setShowEditModal(false);
                            fetchRfq();
                        }}
                        onDelete={() => {
                            setShowEditModal(false);
                            if (onDelete) {
                                onDelete();
                            } else {
                                onClose();
                            }
                        }}
                        onCancel={() => setShowEditModal(false)}
                    />
                )}
            </div>
        </div>
    );
};

const Info = ({ label, value }) => (
    <div className="flex justify-between items-center gap-4 py-2 border-b border-black/5 last:border-0">
        <p className="text-black text-sm font-bold uppercase tracking-wider">
            {label}:
        </p>
        <p className="text-black text-sm font-bold uppercase tracking-tight text-right">{value}</p>
    </div>
);

const ScopeList = ({ title, icon, items, className = "" }) => {
    const activeItems = items.filter(item => isTrue(item.value));

    if (activeItems.length === 0) return null;

    return (
        <div className={`p-4 bg-white rounded-2xl border border-black shadow-sm space-y-4 animate-in fade-in zoom-in duration-200 ${className}`}>
            <h4 className="text-sm font-bold text-black flex items-center gap-2 uppercase tracking-wider">
                {icon} {title}
            </h4>
            <div className="flex flex-wrap gap-2">
                {activeItems.map((item, idx) => (
                    <Scope key={idx} label={item.label} enabled={true} />
                ))}
            </div>
        </div>
    );
};

const Scope = ({ label, enabled }) => (
    <div
        className={`px-4 py-1.5 rounded-full border border-black text-xs font-bold uppercase tracking-wider shadow-sm transition-all ${enabled
            ? "bg-green-100 text-black"
            : "bg-gray-100 text-black/40"
            }`}
    >
        {label}
    </div>
);

export default GetRFQByID;
