/* eslint-disable react/prop-types */
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { Filter, ChevronDown } from "lucide-react";

const DateFilter = ({ dateFilter: propDateFilter, filter, setDateFilter: propSetDateFilter, onChange, align = "auto" }) => {
    const dateFilter = propDateFilter || filter || { type: 'all', year: new Date().getFullYear(), month: new Date().getMonth() };
    const setDateFilter = propSetDateFilter || onChange || (() => {});
    const [showFilterDropdown, setShowFilterDropdown] = useState(false);
    const [alignRight, setAlignRight] = useState(align === "right");
    const containerRef = useRef(null);
    const dropdownRef = useRef(null);

    const months = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
    ];

    const currentYear = new Date().getFullYear();
    const years = Array.from({ length: 10 }, (_, i) => currentYear - i);

    const [localDateFilter, setLocalDateFilter] = useState(dateFilter);

    // Sync local state when dropdown is opened
    useEffect(() => {
        if (showFilterDropdown) {
            setLocalDateFilter(dateFilter);
        }
    }, [showFilterDropdown, dateFilter]);

    // Keep dropdown inside the viewport horizontally
    useLayoutEffect(() => {
        if (!showFilterDropdown) return;

        const updateAlignment = () => {
            if (align === "right") {
                setAlignRight(true);
                return;
            }
            if (align === "left") {
                setAlignRight(false);
                return;
            }
            const containerRect = containerRef.current?.getBoundingClientRect();
            const dropdownWidth = dropdownRef.current?.offsetWidth || 288;
            if (!containerRect) return;

            const overflowsRight = containerRect.left + dropdownWidth > window.innerWidth - 12;
            const fitsOnLeft = containerRect.right - dropdownWidth >= 12;
            setAlignRight(overflowsRight && fitsOnLeft);
        };

        updateAlignment();
        window.addEventListener("resize", updateAlignment);
        return () => window.removeEventListener("resize", updateAlignment);
    }, [showFilterDropdown, align]);

    return (
        <div ref={containerRef} className="relative z-50">
            <button
                className="flex items-center gap-2 px-4 py-2 text-xs bg-green-50 text-black font-bold rounded-none border-2 border-gray-200 hover:border-black transition-all uppercase tracking-widest cursor-pointer"
                onClick={() => setShowFilterDropdown((prev) => !prev)}
                type="button"
            >
                <Filter size={14} />
                {!dateFilter || dateFilter.type === "all"
                    ? "All Time"
                    : dateFilter.type === "month"
                        ? `${months[dateFilter.month]} ${dateFilter.year}`
                        : dateFilter.type === "week"
                            ? `Week of ${dateFilter.weekStart ? new Date(dateFilter.weekStart).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }) : ''}`
                            : dateFilter.type === "range"
                                ? `${months[dateFilter.startMonth]} - ${months[dateFilter.endMonth]} ${dateFilter.year}`
                                : dateFilter.type === "dateRange"
                                    ? `${dateFilter.startDate ? new Date(dateFilter.startDate).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }) : ''} - ${dateFilter.endDate ? new Date(dateFilter.endDate).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }) : ''}`
                                    : dateFilter.type === "specificDate"
                                        ? `${dateFilter.date ? new Date(dateFilter.date).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }) : ''}`
                                        : `Year ${dateFilter.year || currentYear}`}
                <ChevronDown size={14} />
            </button>

            {showFilterDropdown && (
                <div
                    ref={dropdownRef}
                    className={`absolute ${alignRight ? "right-0" : "left-0"} mt-2 w-72 max-w-[calc(100vw-2rem)] bg-white rounded-none shadow-lg border-2 border-black z-50`}
                    onClick={(e) => e.stopPropagation()} // ✅ prevent auto-close on inside click
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                >
                    <div className="p-3">
                                {/* Filter Type */}
                                <div className="mb-3">
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Filter Type
                                    </label>
                                    <select
                                        className="w-full p-2 border border-gray-300 rounded-md text-sm"
                                        value={localDateFilter?.type}
                                        onChange={(e) =>
                                            setLocalDateFilter({ ...localDateFilter, type: e.target.value })
                                        }
                                    >
                                        <option value="all">All Time</option>
                                        <option value="month">By Month</option>
                                        <option value="week">By Week</option>
                                        <option value="year">By Year</option>
                                        <option value="dateRange">Date Range</option>
                                        <option value="range">Month Range</option>
                                        <option value="specificDate">Specific Date</option>
                                    </select>
                                </div>

                                {(localDateFilter?.type === "month" ||
                                    localDateFilter?.type === "year" ||
                                    localDateFilter?.type === "range") && (
                                        <div className="mb-3">
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Year
                                            </label>
                                            <select
                                                className="w-full p-2 border border-gray-300 rounded-md text-sm"
                                                value={localDateFilter.year || ""}
                                                onChange={(e) =>
                                                    setLocalDateFilter({
                                                        ...localDateFilter,
                                                        year: Number(e.target.value),
                                                    })
                                                }
                                            >
                                                <option value="">Select Year</option>
                                                {years.map((year) => (
                                                    <option key={year} value={year}>
                                                        {year}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                {localDateFilter?.type === "week" && (
                                    <div className="mb-3">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Week Starting
                                        </label>
                                        <input
                                            type="date"
                                            className="w-full p-2 border border-gray-300 rounded-md text-sm"
                                            value={
                                                localDateFilter.weekStart
                                                    ? new Date(localDateFilter.weekStart)
                                                        .toISOString()
                                                        .split("T")[0]
                                                    : ""
                                            }
                                            onChange={(e) => {
                                                const date = new Date(e.target.value);
                                                const dayOfWeek = date.getDay();
                                                const diff = date.getDate() - dayOfWeek;
                                                const weekStart = new Date(date.setDate(diff));
                                                const weekEnd = new Date(weekStart);
                                                weekEnd.setDate(weekEnd.getDate() + 6);
                                                setLocalDateFilter({
                                                    ...localDateFilter,
                                                    weekStart: weekStart.getTime(),
                                                    weekEnd: weekEnd.getTime(),
                                                });
                                            }}
                                        />
                                    </div>
                                )}

                                {localDateFilter?.type === "month" && (
                                    <div className="mb-3">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Month
                                        </label>
                                        <select
                                            className="w-full p-2 border border-gray-300 rounded-md text-sm"
                                            value={localDateFilter.month || ""}
                                            onChange={(e) =>
                                                setLocalDateFilter({
                                                    ...localDateFilter,
                                                    month: Number(e.target.value),
                                                })
                                            }
                                        >
                                            <option value="">Select Month</option>
                                            {months.map((month, index) => (
                                                <option key={month} value={index}>
                                                    {month}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                {localDateFilter?.type === "range" && (
                                    <>
                                        <div className="mb-3">
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Start Month
                                            </label>
                                            <select
                                                className="w-full p-2 border border-gray-300 rounded-md text-sm"
                                                value={localDateFilter.startMonth || ""}
                                                onChange={(e) =>
                                                    setLocalDateFilter({
                                                        ...localDateFilter,
                                                        startMonth: Number(e.target.value),
                                                    })
                                                }
                                            >
                                                <option value="">Select Start</option>
                                                {months.map((month, index) => (
                                                    <option key={month} value={index}>
                                                        {month}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="mb-3">
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                End Month
                                            </label>
                                            <select
                                                className="w-full p-2 border border-gray-300 rounded-md text-sm"
                                                value={localDateFilter.endMonth || ""}
                                                onChange={(e) =>
                                                    setLocalDateFilter({
                                                        ...localDateFilter,
                                                        endMonth: Number(e.target.value),
                                                    })
                                                }
                                            >
                                                <option value="">Select End</option>
                                                {months.map((month, index) => (
                                                    <option key={month} value={index}>
                                                        {month}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </>
                                )}

                                {localDateFilter?.type === "dateRange" && (
                                    <>
                                        <div className="mb-3">
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Start Date
                                            </label>
                                            <input
                                                type="date"
                                                className="w-full p-2 border border-gray-300 rounded-md text-sm"
                                                value={
                                                    localDateFilter.startDate
                                                        ? new Date(localDateFilter.startDate)
                                                            .toISOString()
                                                            .split("T")[0]
                                                        : ""
                                                }
                                                onChange={(e) =>
                                                    setLocalDateFilter({
                                                        ...localDateFilter,
                                                        startDate: new Date(e.target.value).toISOString(),
                                                    })
                                                }
                                            />
                                        </div>
                                        <div className="mb-3">
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                End Date
                                            </label>
                                            <input
                                                type="date"
                                                className="w-full p-2 border border-gray-300 rounded-md text-sm"
                                                value={
                                                    localDateFilter.endDate
                                                        ? new Date(localDateFilter.endDate)
                                                            .toISOString()
                                                            .split("T")[0]
                                                        : ""
                                                }
                                                onChange={(e) =>
                                                    setLocalDateFilter({
                                                        ...localDateFilter,
                                                        endDate: new Date(e.target.value).toISOString(),
                                                    })
                                                }
                                            />
                                        </div>
                                    </>
                                )}

                                {/* Specific Date Input */}
                                {localDateFilter?.type === "specificDate" && (
                                    <div className="mb-3">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Select Date
                                        </label>
                                        <input
                                            type="date"
                                            className="w-full p-2 border border-gray-300 rounded-md text-sm"
                                            value={
                                                localDateFilter.date
                                                    ? new Date(localDateFilter.date)
                                                        .toISOString()
                                                        .split("T")[0]
                                                    : ""
                                            }
                                            onChange={(e) =>
                                                setLocalDateFilter({
                                                    ...localDateFilter,
                                                    date: new Date(e.target.value).toISOString(),
                                                })
                                            }
                                        />
                                    </div>
                                )}

                                {/* ✅ Apply Button */}
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDateFilter(localDateFilter);
                                        setShowFilterDropdown(false);
                                    }}
                                    className="mt-4 w-full bg-green-50 text-black border-2 border-green-700/80 rounded-none font-bold text-xs uppercase tracking-wider hover:bg-green-100 py-2 cursor-pointer transition-all"
                                >
                                    Apply
                                </button>
                            </div>
                        </div>
                    )}
        </div>
    );
};

export default DateFilter;
