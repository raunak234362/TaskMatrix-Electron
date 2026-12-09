import React, { useState } from "react";
import { X, CheckCircle2, AlertCircle, Clock, Play, Pause, Square } from "lucide-react";
import { toast } from "react-toastify";
import Service from "../../../api/Service";
import { Button } from "../../ui/button";

const UpdateStatusModal = ({ taskId, currentStatus, hasUnacknowledgedComments, onClose, refresh }) => {
    const [isSubmitting, setIsSubmitting] = useState(false);

    const statusOptions = [
        { label: "Assigned", value: "ASSIGNED", icon: <Clock className="w-4 h-4" /> },
        { label: "In Progress", value: "IN_PROGRESS", icon: <Play className="w-4 h-4" /> },
        { label: "On Break", value: "BREAK", icon: <Pause className="w-4 h-4" /> },
        { label: "Completed", value: "COMPLETED", icon: <CheckCircle2 className="w-4 h-4" /> },
        { label: "Pending", value: "PENDING", icon: <AlertCircle className="w-4 h-4" /> },
        { label: "Absent", value: "ABSENT", icon: <AlertCircle className="w-4 h-4" /> },
        { label: "Wrong Allocation", value: "WRONG_ALLOCATION", icon: <AlertCircle className="w-4 h-4" /> },
        { label: "User Fault", value: "USER_FAULT", icon: <AlertCircle className="w-4 h-4" /> },
        { label: "Technical Issue", value: "TECHNICAL_ISSUE", icon: <AlertCircle className="w-4 h-4" /> },
        { label: "Rework", value: "REWORK", icon: <AlertCircle className="w-4 h-4" /> },
    ];

    const handleUpdate = async (newStatus) => {
        if (newStatus === currentStatus) return;
        try {
            setIsSubmitting(true);
            await Service.UpdateTaskById(taskId.toString(), { status: newStatus });
            toast.success(`Status updated to ${newStatus}`);
            window.dispatchEvent(new Event('task-updated'));
            refresh?.();
            onClose();
        } catch (error) {
            console.error("Error updating status:", error);
            toast.error("Failed to update status");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <div className="bg-white h-[50vh] overflow-y-auto rounded-2xl shadow-2xl w-full max-w-md border border-gray-200 overflow-hidden animate-in fade-in zoom-in duration-200">
                <div className="bg-white px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                    <h3 className="text-lg font-black text-black tracking-tight uppercase">Update Task Status</h3>
                    <button
                        onClick={onClose}
                        className="px-6 py-1.5 bg-red-50 text-black border-2 border-red-700/80 rounded-lg hover:bg-red-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm"
                    >
                        Close
                    </button>
                </div>

                <div className="p-6 overflow-y-auto h-[35vh]">
                    <p className="text-sm text-slate-500 mb-6 font-medium uppercase tracking-wider">Select New Status</p>
                    <div className="grid grid-cols-1 gap-3">
                        {statusOptions.map((option) => (
                            <button
                                key={option.value}
                                disabled={isSubmitting || (option.value === "COMPLETED" && hasUnacknowledgedComments)}
                                onClick={() => handleUpdate(option.value)}
                                title={option.value === "COMPLETED" && hasUnacknowledgedComments ? "Cannot mark as completed with unacknowledged comments" : undefined}
                                className={`flex items-center justify-between px-4 py-3 rounded-xl border-2 transition-all duration-200 ${currentStatus === option.value
                                    ? "border-green-600 bg-green-50 text-green-700"
                                    : "border-slate-100 hover:border-green-200 hover:bg-slate-50 text-slate-700 font-medium"
                                    } ${(option.value === "COMPLETED" && hasUnacknowledgedComments) ? "opacity-50 cursor-not-allowed" : ""}`}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`p-2 rounded-lg ${currentStatus === option.value ? "bg-green-100" : "bg-slate-100"}`}>
                                        {option.icon}
                                    </div>
                                    <span className="">{option.label}</span>
                                </div>
                                {currentStatus === option.value && (
                                    <CheckCircle2 className="w-5 h-5 text-green-600" />
                                )}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="bg-white px-6 py-4 flex justify-end gap-3 border-t border-gray-200">
                    <button
                        onClick={onClose}
                        disabled={isSubmitting}
                        className="px-6 py-2 bg-gray-50 border border-gray-300 hover:bg-gray-100 text-black rounded-lg text-[10px] font-black uppercase tracking-[0.2em] transition-all disabled:opacity-50"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
};

export default UpdateStatusModal;
