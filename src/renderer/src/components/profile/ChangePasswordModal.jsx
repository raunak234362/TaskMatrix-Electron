import React, { useState } from "react";
import { X, Lock, Loader2 } from "lucide-react";
import Button from "../fields/Button";
import { toast } from "react-toastify";
import AuthService from "../../api/auth";


const ChangePasswordModal = ({
    id,
    onClose,
    onSuccess,
}) => {
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);

        if (!currentPassword || !newPassword || !confirmPassword) {
            setError("Please fill in all fields");
            return;
        }

        if (newPassword !== confirmPassword) {
            setError("Passwords do not match");
            return;
        }

        if (newPassword.length < 6) {
            setError("Password must be at least 6 characters long");
            return;
        }

        try {
            setLoading(true);
            await AuthService.updatePassword({
                currentPassword,
                newPassword
            });

            toast.success("Password changed successfully");
            onSuccess();
            onClose();
        } catch (err) {
            console.error("Change password error:", err);
            setError(
                err.response?.data?.message || "Failed to change password. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-none border border-gray-200 shadow-2xl w-full max-w-lg overflow-hidden relative animate-in fade-in zoom-in-95 duration-200">
                <div className="flex items-start justify-between gap-4 pt-6 px-6 pb-4 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-green-100 rounded-full text-green-600 shrink-0">
                            <Lock className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold text-gray-900 uppercase tracking-tight">
                                Change Password
                            </h2>
                            <p className="text-sm text-gray-500">
                                Enter a new secure password
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-6 py-1.5 bg-red-50 text-black border-2 border-red-700/80 rounded-none hover:bg-red-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm cursor-pointer shrink-0"
                    >
                        Close
                    </button>
                </div>

                <div className="p-6">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <div className="bg-red-50 text-red-600 text-sm p-3 rounded-none border border-red-200">
                                {error}
                            </div>
                        )}

                        <div>
                            <label className="block text-sm font-semibold text-black mb-1">
                                Current Password
                            </label>
                            <input
                                type="password"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                className="w-full px-3 py-2 border border-black rounded-none focus:outline-hidden focus:ring-2 focus:ring-green-500 transition-all font-mono"
                                placeholder="••••••••"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-black mb-1">
                                New Password
                            </label>
                            <input
                                type="password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                className="w-full px-3 py-2 border border-black rounded-none focus:outline-hidden focus:ring-2 focus:ring-green-500 transition-all font-mono"
                                placeholder="••••••••"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-black mb-1">
                                Confirm Password
                            </label>
                            <input
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                className="w-full px-3 py-2 border border-black rounded-none focus:outline-hidden focus:ring-2 focus:ring-green-500 transition-all font-mono"
                                placeholder="••••••••"
                            />
                        </div>

                        <div className="flex justify-end pt-3">
                            <Button
                                type="submit"
                                disabled={loading}
                                className="px-6 py-2 bg-green-600 text-white hover:bg-green-700 rounded-none disabled:opacity-70 flex items-center gap-2 font-bold text-sm uppercase tracking-tight cursor-pointer"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" /> Changing...
                                    </>
                                ) : (
                                    "Change Password"
                                )}
                            </Button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default ChangePasswordModal;
