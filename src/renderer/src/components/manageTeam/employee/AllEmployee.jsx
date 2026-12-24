import { useState, useMemo, useEffect } from "react";
import { toast } from "react-toastify";
import { Search, Filter } from "lucide-react";
import DataTable from "../../ui/table";
import GetEmployeeByID from "./GetEmployeeByID";
import { useSelector } from "react-redux";
import Service from "../../../api/Service";

const AllEmployee = () => {
  const isTrue = (val) => val === undefined || val === null || val === true || val === "true" || val === 1;
  const [employees, setEmployees] = useState([]);
  const [employeeID, setEmployeeID] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);



  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        setLoading(true);
        const response = await Service.FetchAllEmployee();
        let data = [];
        if (Array.isArray(response)) {
          data = response;
        } else if (Array.isArray(response?.data?.employees)) {
          data = response.data.employees;
        } else if (Array.isArray(response?.employees)) {
          data = response.employees;
        } else if (Array.isArray(response?.data)) {
          data = response.data;
        }
        setEmployees(data);
      } catch (err) {
        console.error(err);
        setError("Failed to load employees");
      } finally {
        setLoading(false);
      }
    };
    fetchEmployees();
  }, []);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRole, setSelectedRole] = useState("All");
  const [selectedDesignation, setSelectedDesignation] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState("Active");

  const roles = useMemo(() => {
    const r = new Set((employees || []).map((emp) => emp.role).filter(Boolean));
    return ["All", ...Array.from(r).sort()];
  }, [employees]);

  const designations = useMemo(() => {
    const d = new Set((employees || []).map((emp) => emp.designation).filter(Boolean));
    return ["All", ...Array.from(d).sort()];
  }, [employees]);

  const handleDelete = async (selectedRows) => {
    try {
      const ids = selectedRows.map((emp) => emp.id);
      setEmployees((prev) => prev.filter((emp) => !ids?.includes(emp.id)));
      toast.success(`${selectedRows.length} employee(s) deleted`);
    } catch (err) {
      console.log(err);
      toast.error("Failed to delete employees");
    }
  };

  const handleRowClick = (row) => {
    setEmployeeID(row.id);
  };

  // Filter by username, full name, email, designation, or role
  const filteredEmployees = useMemo(() => {
    let list = employees || [];

    // Role filter
    if (selectedRole !== "All") {
      list = list.filter((emp) => emp.role === selectedRole);
    }

    // Designation filter
    if (selectedDesignation !== "All") {
      list = list.filter((emp) => emp.designation === selectedDesignation);
    }

    // Status filter
    if (selectedStatus !== "All") {
      const targetActive = selectedStatus === "Active";
      list = list.filter((emp) => {
        const isActive = isTrue(emp.isActive);
        return isActive === targetActive;
      });
    }

    if (!searchTerm.trim()) return list;

    const q = searchTerm.toLowerCase();
    return list.filter((emp) => {
      const fullName = [emp?.firstName, emp?.middleName, emp?.lastName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const empCode = (emp?.employeeProfile?.employeeCode || emp?.employeeCode || "").toLowerCase();
      const deptName = (emp?.department?.name || "").toLowerCase();
      return (
        emp?.username?.toLowerCase().includes(q) ||
        fullName.includes(q) ||
        empCode.includes(q) ||
        deptName.includes(q) ||
        emp?.email?.toLowerCase().includes(q) ||
        emp?.designation?.toLowerCase().includes(q) ||
        emp?.role?.toLowerCase().includes(q)
      );
    });
  }, [employees, searchTerm, selectedRole, selectedDesignation, selectedStatus]);

  const columns = [
    {
      accessorKey: "username",
      header: "Username",
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="uppercase font-bold text-black">
            {row.original.username ? String(row.original.username).toUpperCase() : "—"}
          </span>
          {(row.original.employeeProfile?.employeeCode || row.original.employeeCode) && (
            <span className="text-[11px] font-semibold text-gray-500 uppercase">
              {row.original.employeeProfile?.employeeCode || row.original.employeeCode}
            </span>
          )}
        </div>
      ),
    },
    {
      accessorFn: (r) =>
        [r?.firstName, r?.middleName, r?.lastName].filter(Boolean).join(" "),
      header: "Full Name",
      id: "fullName",
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-semibold text-black">
            {[row.original?.firstName, row.original?.middleName, row.original?.lastName]
              .filter(Boolean)
              .join(" ") || "—"}
          </span>
          {row.original?.email && (
            <span className="text-xs text-gray-500">{row.original.email}</span>
          )}
        </div>
      ),
    },
    {
      accessorKey: "role",
      header: "Role",
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-bold text-black/80 uppercase tracking-tight text-xs">
            {row.original.role || "—"}
          </span>
          {row.original.department?.name && (
            <span className="text-[11px] font-semibold text-gray-500">
              {row.original.department.name}
            </span>
          )}
        </div>
      ),
    },
    { accessorKey: "designation", header: "Designation" },
    {
      accessorKey: "isActive",
      header: "Status",
      cell: ({ row }) => {
        const active = isTrue(row.original.isActive);
        return (
          <span
            className={`px-3 py-1 rounded-none text-[11px] font-bold uppercase tracking-wider border ${
              active
                ? "bg-green-50 text-green-800 border-green-600/60"
                : "bg-red-50 text-red-800 border-red-600/60"
            }`}
          >
            {active ? "Active" : "Inactive"}
          </span>
        );
      },
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center p-20 bg-white rounded-none border border-black shadow-soft">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-black/5 border-t-black"></div>
          <span className="text-black font-black uppercase tracking-widest text-xs">Loading employees...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-12 text-center bg-red-50 rounded-none border border-red-100">
        <p className="text-red-600 font-bold">{error}</p>
      </div>
    );
  }

  return (
    <div className="bg-[#fcfdfc] rounded-none shadow-sm border border-gray-200 overflow-hidden mt-4">

      {/* Search and Filters */}
      <div className="px-6 pt-5 pb-4 border-b border-gray-100 bg-white flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[240px] max-w-sm group">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/40 group-focus-within:text-green-700 transition-colors"
          />
          <input
            type="text"
            placeholder="Search by code, username, name, email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-9 h-[38px] bg-white border border-black rounded-none text-sm font-medium text-black placeholder:text-black/40 focus:outline-none focus:border-green-700 transition-all"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-black/40 hover:text-black transition-colors text-lg leading-none cursor-pointer"
            >
              ×
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Role Filter */}
          <div className="flex items-center gap-2 px-3 h-[38px] bg-white border border-black rounded-none text-xs font-bold uppercase tracking-wider text-black">
            <Filter size={14} className="text-green-700 shrink-0" />
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="bg-transparent text-xs font-bold uppercase tracking-wider text-black focus:outline-none cursor-pointer"
            >
              <option value="All">All Roles</option>
              {roles.filter(r => r !== "All").map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          {/* Designation Filter */}
          <div className="flex items-center gap-2 px-3 h-[38px] bg-white border border-black rounded-none text-xs font-bold uppercase tracking-wider text-black">
            <select
              value={selectedDesignation}
              onChange={(e) => setSelectedDesignation(e.target.value)}
              className="bg-transparent text-xs font-bold uppercase tracking-wider text-black focus:outline-none cursor-pointer"
            >
              <option value="All">All Designations</option>
              {designations.filter(d => d !== "All").map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-2 px-3 h-[38px] bg-white border border-black rounded-none text-xs font-bold uppercase tracking-wider text-black">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-transparent text-xs font-bold uppercase tracking-wider text-black focus:outline-none cursor-pointer"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>

        {(searchTerm || selectedRole !== "All" || selectedDesignation !== "All" || selectedStatus !== "All") && (
          <span className="ml-auto px-3 py-1 bg-green-50 border border-green-600/50 text-xs font-bold text-green-800 uppercase tracking-wider whitespace-nowrap">
            {filteredEmployees.length} result{filteredEmployees.length !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      <div className="p-6 bg-white">
        <DataTable
          columns={columns}
          data={filteredEmployees}
          onRowClick={handleRowClick}
          detailComponent={({ row, close }) => <GetEmployeeByID id={row.id} onClose={close} />}
          onDelete={handleDelete}
          pageSizeOptions={[25]}
        />
      </div>
    </div>
  );
};

export default AllEmployee;
