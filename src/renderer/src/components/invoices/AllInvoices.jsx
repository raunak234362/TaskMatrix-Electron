import { useEffect, useState, useMemo } from "react";
import Service from "../../api/Service";

import DataTable from "../ui/table";
import GetInvoiceById from "./GetInvoiceById";

const INVOICE_TYPES = [
  { label: "All", value: "ALL" },
  { label: "Approval", value: "APPROVAL" },
  { label: "Fabrication", value: "FABRICATION" },
  { label: "MTO", value: "MTO" },
  { label: "Change Order", value: "CHANGE_ORDER" },
];

const AllInvoices = () => {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeType, setActiveType] = useState("ALL");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    const fetchInvoices = async () => {
      try {
        const res = await Service.GetAllInvoice();
        setInvoices(Array.isArray(res) ? res : res?.data || []);
      } catch (error) {
        console.error("Error fetching invoices:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchInvoices();
  }, []);

  // Count per type for badge display
  const countByType = useMemo(() => {
    const counts = { ALL: invoices.length };
    INVOICE_TYPES.slice(1).forEach(({ value }) => {
      counts[value] = invoices.filter((inv) => inv.type === value).length;
    });
    return counts;
  }, [invoices]);

  // Filtered data based on active tab
  const filteredInvoices = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (activeType !== "ALL" && inv.type !== activeType) return false;
      if (query) {
        const searchableValues = [
          inv.invoiceNumber,
          inv.fabricator?.fabName,
          inv.fabricatorName,
          inv.customerName,
          inv.jobName
        ];
        if (!searchableValues.some((value) => String(value || "").toLowerCase().includes(query))) return false;
      }

      if (dateFrom || dateTo) {
        const invoiceDate = new Date(inv.invoiceDate);
        if (Number.isNaN(invoiceDate.getTime())) return false;
        const invoiceDay = new Date(invoiceDate.getFullYear(), invoiceDate.getMonth(), invoiceDate.getDate());
        if (dateFrom) {
          const from = new Date(`${dateFrom}T00:00:00`);
          if (invoiceDay < from) return false;
        }
        if (dateTo) {
          const to = new Date(`${dateTo}T00:00:00`);
          if (invoiceDay > to) return false;
        }
      }
      return true;
    });
  }, [invoices, activeType, searchQuery, dateFrom, dateTo]);

  const columns = [
    {
      accessorKey: "invoiceNumber",
      header: "Invoice #",
    },
    {
      accessorKey: "customerName",
      header: "Customer",
    },
    {
      accessorKey: "jobName",
      header: "Job Name",
    },
    {
      accessorKey: "type",
      header: "Type",
      cell: ({ row }) => {
        const type = row.getValue("type");
        const typeLabel = INVOICE_TYPES.find((t) => t.value === type)?.label || type || "—";
        const colorMap = {
          APPROVAL: "bg-blue-50 text-blue-700 border-blue-100",
          FABRICATION: "bg-purple-50 text-purple-700 border-purple-100",
          MTO: "bg-orange-50 text-orange-700 border-orange-100",
          CHANGE_ORDER: "bg-cyan-50 text-cyan-700 border-cyan-100",
        };
        return (
          <span
            className={`px-2 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
              colorMap[type] || "bg-gray-100 text-gray-600 border-gray-200"
            }`}
          >
            {typeLabel}
          </span>
        );
      },
    },
    {
      accessorKey: "invoiceDate",
      header: "Date",
      cell: ({ row }) => {
        const date = row.getValue("invoiceDate");
        return date ? new Date(date).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }) : "N/A";
      },
    },
    {
      accessorKey: "totalInvoiceValue",
      header: "Total",
      cell: ({ row }) => {
        const amount = parseFloat(row.getValue("totalInvoiceValue"));
        const currency = row.original.currencyType || "USD";
        return new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: currency,
        }).format(amount);
      },
    },
    {
      accessorKey: "paymentStatus",
      header: "Status",
      cell: ({ row }) => {
        const status = row.getValue("paymentStatus");
        return (
          <span
            className={`px-2 py-1 rounded-full text-xs font-medium ${
              status
                ? "bg-green-100 text-green-700"
                : "bg-yellow-100 text-yellow-700"
            }`}
          >
            {status ? "Paid" : "Pending"}
          </span>
        );
      },
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-500"></div>
      </div>
    );
  }

  return (
    <div className="bg-white p-4 rounded-2xl shadow-sm">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-700">All Invoices</h2>
        <span className="text-xs text-gray-400 font-medium">
          {filteredInvoices.length} invoice{filteredInvoices.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Type Filter Tabs */}
      <div className="flex flex-wrap gap-2 mb-5">
        {INVOICE_TYPES.map(({ label, value }) => {
          const isActive = activeType === value;
          const count = countByType[value] ?? 0;

          return (
            <button
              key={value}
              onClick={() => setActiveType(value)}
              className={`flex items-center gap-2 px-6 py-1.5 border-2 rounded-lg font-bold text-sm uppercase tracking-tight shadow-sm transition-all duration-300 active:scale-95 cursor-pointer ${
                isActive
                  ? "bg-green-50 text-black border-green-700/80"
                  : "bg-white text-gray-500 border-gray-300 hover:bg-green-50/40 hover:border-green-700/30 hover:text-black"
              }`}
            >
              {label}
              <span
                className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-black ${
                  isActive
                    ? "bg-green-700/20 text-black"
                    : "bg-gray-100 text-gray-500"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
        <label className="min-w-[240px] flex-1">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-600">Search invoice #, fabricator, customer, or job name</span>
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Type an invoice number, fabricator, customer, or job name..."
            className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
          />
        </label>
        <label>
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-600">From</span>
          <input
            type="date"
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(event) => setDateFrom(event.target.value)}
            className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
          />
        </label>
        <label>
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-600">To</span>
          <input
            type="date"
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(event) => setDateTo(event.target.value)}
            className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
          />
        </label>
        {(searchQuery || dateFrom || dateTo) && (
          <button
            type="button"
            onClick={() => { setSearchQuery(""); setDateFrom(""); setDateTo(""); }}
            className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100"
          >
            Clear filters
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={filteredInvoices}
        onRowClick={(row) => setSelectedInvoiceId(row._id || row.id)}
      />

      {selectedInvoiceId && (
        <GetInvoiceById
          id={selectedInvoiceId}
          onClose={() => setSelectedInvoiceId(null)}
        />
      )}
    </div>
  );
};

export default AllInvoices;
