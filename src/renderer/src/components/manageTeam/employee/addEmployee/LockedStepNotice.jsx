import { Lock } from "lucide-react";

const LockedStepNotice = ({ title, message, buttonLabel, onAction }) => (
  <div className="p-8 bg-amber-50 border border-amber-300 flex flex-col items-start gap-3">
    <div className="flex items-center gap-2 text-black font-bold text-sm uppercase">
      <Lock className="w-4 h-4 text-amber-700" />
      <span>{title}</span>
    </div>
    <p className="text-sm text-gray-700">{message}</p>
    <button
      type="button"
      onClick={onAction}
      className="px-5 py-2 bg-green-50 text-black border-2 border-green-700/80 hover:bg-green-100 font-bold text-xs uppercase tracking-tight cursor-pointer"
    >
      {buttonLabel}
    </button>
  </div>
);

export default LockedStepNotice;
