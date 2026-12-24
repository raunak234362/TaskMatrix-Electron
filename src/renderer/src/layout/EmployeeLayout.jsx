import { useState } from "react";
import { AddEmployee, AllEmployee } from "../components";
import Modal from "../components/ui/Modal";

const EmployeeLayout = () => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const rawRole = sessionStorage.getItem("userRole") || "";
  const userRole = rawRole.toUpperCase().trim().replace(/[\s-]+/g, "_");

  return (
    <div className="w-full overflow-y-hidden overflow-x-hidden">
      <div className="flex flex-col w-full h-full">
        <div className="px-3 py-2 bg-white/95 flex flex-col md:flex-row items-center justify-end gap-4">
          <div className="flex flex-row gap-3 items-end justify-end">
            {(userRole === "ADMIN" || userRole === "HUMAN_RESOURCE") && (
              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="px-1.5 md:px-4 py-2 border-2 rounded-none transition-all cursor-pointer text-xs font-bold uppercase tracking-widest shadow-sm bg-green-50 text-black border-green-700/80 hover:bg-green-100"
              >
                + Add Employee
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-2 bg-white">
          <AllEmployee key={refreshKey} />
        </div>
      </div>

      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        hideHeader={true}
      >
        <AddEmployee
          onClose={() => setIsAddModalOpen(false)}
          onEmployeeCreated={() => setRefreshKey((k) => k + 1)}
          onSuccess={() => {
            setRefreshKey((k) => k + 1);
            setIsAddModalOpen(false);
          }}
        />
      </Modal>
    </div>
  );
};

export default EmployeeLayout;
