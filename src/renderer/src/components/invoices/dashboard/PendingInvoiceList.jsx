
import DataTable from "../../ui/table";
import GetInvoiceById from "../GetInvoiceById";


const PendingInvoiceList = ({ invoices }) => {
  const pendingInvoices = invoices.filter(
    (inv) => !inv.paymentStatus || inv.paymentStatus === "Pending",
  );

  const columns = [
    {
      accessorKey: "invoiceNumber",
      header: "Invoice #",
      cell: ({ row }) => (
        <span className="font-medium text-gray-800">
          {row.getValue("invoiceNumber") || `#${row.index + 1000}`}
        </span>
      ),
    },
    {
      accessorKey: "customerName",
      header: "Client",
    },
    {
      accessorKey: "invoiceDate",
      header: "Issued Date",
      cell: ({ row }) => {
        const date = row.getValue("invoiceDate");
        return date ? new Date(date).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }) : "N/A";
      },
    },
    {
      accessorKey: "dueDate",
      header: "Due Date",
      cell: ({ row }) => {
        const date = row.original.dueDate || row.original.invoiceDate; // Fallback
        if (!date) return "N/A";
        // Check overdue
        const isOverdue = new Date(date) < new Date();
        return (
          <span
            className={isOverdue ? "text-red-500 font-medium" : "text-gray-600"}
          >
            {new Date(date).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })}
          </span>
        );
      },
    },
    {
      accessorKey: "totalInvoiceValue",
      header: "Amount",
      cell: ({ row }) => {
        const amount = parseFloat(row.getValue("totalInvoiceValue"));
        const currency = row.original.currencyType || "USD";
        return (
          <span className="font-semibold text-gray-800">
            {new Intl.NumberFormat("en-US", {
              style: "currency",
              currency: currency,
            }).format(amount)}
          </span>
        );
      },
    },
    {
      accessorKey: "paymentStatus",
      header: "Status",
      cell: ({ row }) => {
        // Logic for overdue based on date if status is pending
        const date = row.original.dueDate || row.original.invoiceDate;
        const isOverdue = date && new Date(date) < new Date();

        if (isOverdue) {
          return (
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-600 border border-red-100">
              Overdue
            </span>
          );
        }

        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-yellow-50 text-yellow-600 border border-yellow-100">
            Pending
          </span>
        );
      },
    },

  ];

  return (
    <div className="bg-[#f4f9f1] p-6 rounded-3xl border border-black shadow-sm h-full">
      <div className="flex items-center justify-between mb-8">
        <h3 className="text-sm font-bold text-black uppercase tracking-widest">Pending Invoices</h3>
        <button className="px-6 py-1.5 bg-green-50 text-black border-2 border-green-700/80 rounded-lg hover:bg-green-100 transition-all font-bold text-sm uppercase tracking-tight shadow-sm">
          View All
        </button>
      </div>

      {/* Table Container */}
      <div className="group">
        <DataTable
          columns={columns}
          data={pendingInvoices}
          detailComponent={({ row, close }) => (
            <GetInvoiceById id={row.id} close={close} />
          )}

        />
      </div>
    </div>
  );
};

export default PendingInvoiceList;
