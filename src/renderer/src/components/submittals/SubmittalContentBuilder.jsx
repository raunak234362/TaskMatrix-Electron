import { useEffect, useMemo, useState } from "react";
import { Plus, X, FileText, RotateCcw, Eye, EyeOff, Trash2 } from "lucide-react";
import RichTextEditor from "../fields/RichTextEditor";

const escapeHtml = (str) =>
  String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const getTodayShortDate = () => {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const yy = String(now.getFullYear()).slice(-2);
  return `${mm}/${dd}/${yy}`;
};

const getSectionConfigs = () => {
  const todayShort = getTodayShortDate();
  return [
    {
      key: "drawings",
      label: "Drawings",
      headerBg: "#8fd967",
      bodyBg: "#f7fcf4",
      defaults: ["Detail sheets (00)", "Erection sheets (00)", "Gather sheets (00)"],
      placeholder: "Add drawing item (e.g. Detail sheets (02))...",
    },
    {
      key: "modelFiles",
      label: "Model, Fabrication & Other Files",
      headerBg: "#bfbfbf",
      bodyBg: "#f5f5f5",
      defaults: [
        `Latest model dated: ${todayShort}`,
        "DWG",
        "3D PDF",
        "KISS",
        "XML",
        "Tekla PowerFab",
        "Material summary",
        "Bolt List",
      ],
      placeholder: "Add model/fabrication file item...",
    },
    {
      key: "documentation",
      label: "Documentation",
      headerBg: "#c8f2c8",
      bodyBg: "#f7fcf4",
      defaults: ["Drawing log", "Drawing transmittal"],
      placeholder: "Add documentation item...",
    },
  ];
};

const getDefaultSections = () => {
  const configs = getSectionConfigs();
  return {
    drawings: [...configs[0].defaults],
    modelFiles: [...configs[1].defaults],
    documentation: [...configs[2].defaults],
  };
};

const parsePasteLines = (text) =>
  String(text || "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[•\-*]\s*/, "").trim())
    .filter(Boolean);

const formatDisplayDate = (isoOrStr) => {
  if (!isoOrStr) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrStr)) {
    const [yyyy, mm, dd] = isoOrStr.split("-");
    return `${mm}/${dd}/${yyyy.slice(-2)}`;
  }
  return isoOrStr;
};

const buildDescriptionHtml = ({
  greeting,
  sections,
  projectStatus,
  comingNextTr,
  comingNextDate,
}) => {
  const cleanGreeting = String(greeting || "").trim();
  const hasAnySectionItems = Object.values(sections).some((list) =>
    list.some((item) => String(item || "").trim().length > 0)
  );
  const cleanStatus = String(projectStatus || "").trim();
  const cleanNextTr = String(comingNextTr || "").trim();
  const cleanNextDate = formatDisplayDate(String(comingNextDate || "").trim());

  if (!cleanGreeting && !hasAnySectionItems && !cleanStatus && !cleanNextTr && !cleanNextDate) {
    return "";
  }

  const parts = [];

  if (cleanGreeting) {
    parts.push(`<p style="margin: 0 0 10px 0; color: #000000;">${escapeHtml(cleanGreeting)}</p>`);
  }

  if (hasAnySectionItems) {
    const configs = getSectionConfigs();
    const rowsHtml = configs
      .map((cfg) => {
        const items = (sections[cfg.key] || [])
          .map((item) => String(item || "").trim())
          .filter(Boolean);

        const listHtml =
          items.length > 0
            ? `<ul style="margin: 0; padding-left: 20px; list-style-type: disc; color: #000000;">${items
                .map((item) => `<li style="margin-bottom: 2px;">${escapeHtml(item)}</li>`)
                .join("")}</ul>`
            : `<span style="color: #6b7280;">—</span>`;

        return `
          <tr>
            <td style="width: 38%; background-color: ${cfg.headerBg}; border: 1px solid #000000; padding: 10px 14px; text-align: center; vertical-align: middle; font-weight: 700; color: #000000;">
              ${escapeHtml(cfg.label)}
            </td>
            <td style="width: 62%; background-color: ${cfg.bodyBg}; border: 1px solid #000000; padding: 10px 16px; vertical-align: middle; color: #000000;">
              ${listHtml}
            </td>
          </tr>
        `;
      })
      .join("");

    parts.push(`
      <table style="width: 100%; border-collapse: collapse; border: 1px solid #000000; margin-top: 6px; margin-bottom: 12px; font-size: 14px;">
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    `);
  }

  if (cleanStatus || cleanNextTr || cleanNextDate) {
    const footerLines = [];
    if (cleanStatus) {
      footerLines.push(
        `<div style="margin-bottom: 4px;"><strong style="color: #000000;">Current Project Status:</strong> <u style="color: #000000;">${escapeHtml(cleanStatus)}</u></div>`
      );
    }
    if (cleanNextTr || cleanNextDate) {
      const nextPieces = [
        cleanNextTr ? `[${escapeHtml(cleanNextTr)}]` : "",
        cleanNextDate ? `[${escapeHtml(cleanNextDate)}]` : "",
      ]
        .filter(Boolean)
        .join(" ");
      footerLines.push(
        `<div><strong style="color: #000000;">Coming Next:</strong> <strong style="color: #000000;">${nextPieces}</strong></div>`
      );
    }
    parts.push(
      `<div style="margin-top: 10px; font-size: 14px; line-height: 1.6; color: #000000;">${footerLines.join("")}</div>`
    );
  }

  return parts.join("");
};

const buildNotesHtml = (heading, items) => {
  const cleanItems = (items || []).map((item) => String(item || "").trim()).filter(Boolean);
  if (cleanItems.length === 0) return "";
  const cleanHeading = String(heading || "").trim();
  const headingHtml = cleanHeading
    ? `<div style="font-weight: 700; color: #000000; margin-bottom: 6px;">${escapeHtml(cleanHeading)}</div>`
    : "";
  return `<div style="font-size: 14px; color: #000000; line-height: 1.6;">${headingHtml}<ul style="margin: 0; padding-left: 20px; list-style-type: disc; color: #000000;">${cleanItems
    .map((item) => `<li style="margin-bottom: 2px;">${escapeHtml(item)}</li>`)
    .join("")}</ul></div>`;
};

const BulletItemsEditor = ({
  items,
  onChange,
  placeholder = "Add bullet item...",
}) => {
  const [draft, setDraft] = useState("");

  const commitDraft = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onChange([...items, trimmed]);
    setDraft("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commitDraft();
    }
  };

  const handlePaste = (e) => {
    const text = e.clipboardData?.getData("text");
    if (text && text.includes("\n")) {
      e.preventDefault();
      const lines = parsePasteLines(text);
      if (lines.length > 0) {
        onChange([...items, ...lines]);
        setDraft("");
      }
    }
  };

  const updateItem = (idx, nextValue) => {
    const next = [...items];
    next[idx] = nextValue;
    onChange(next);
  };

  const removeItem = (idx) => {
    onChange(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-1.5">
      {items.length > 0 && (
        <ul className="space-y-1.5">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-center gap-2">
              <span className="text-black font-bold select-none text-base leading-none">•</span>
              <input
                type="text"
                value={item}
                onChange={(e) => updateItem(idx, e.target.value)}
                className="flex-1 px-2.5 py-1 bg-white border border-gray-300 text-sm text-black focus:outline-none focus:border-[#6bbd45]"
              />
              <button
                type="button"
                onClick={() => removeItem(idx)}
                title="Delete bullet"
                className="p-1 text-gray-500 hover:text-red-600 transition cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Inline Add Input */}
      <div className="flex items-center gap-2 pt-0.5">
        <span className="text-gray-400 font-bold select-none text-base leading-none">•</span>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={commitDraft}
          onPaste={handlePaste}
          placeholder={placeholder}
          className="flex-1 px-2.5 py-1 bg-white border border-dashed border-gray-400 text-sm text-black placeholder:text-gray-400 focus:outline-none focus:border-solid focus:border-[#6bbd45]"
        />
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            commitDraft();
          }}
          className="px-2.5 py-1 bg-white border border-black text-xs font-medium text-black hover:bg-[#f4f9f0] transition inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Add
        </button>
      </div>
    </div>
  );
};

export const SubmittalDescriptionBuilder = ({
  value,
  onChange,
  greetingText = "",
  suggestedNextTr = "",
  resetTrigger = 0,
}) => {
  const sectionConfigs = useMemo(() => getSectionConfigs(), []);
  const [mode, setMode] = useState(value && !value.includes("<table") ? "richtext" : "structured");
  const [showPreview, setShowPreview] = useState(false);

  const [greeting, setGreeting] = useState(greetingText);
  const [sections, setSections] = useState(() => getDefaultSections());
  const [projectStatus, setProjectStatus] = useState("20% approval/reapproval/fabrication");
  const [comingNextTr, setComingNextTr] = useState("");
  const [comingNextDate, setComingNextDate] = useState("");

  // Sync recipient greeting when recipients change
  useEffect(() => {
    setGreeting(greetingText);
  }, [greetingText]);

  // Reset structured state when form is submitted
  useEffect(() => {
    if (resetTrigger > 0) {
      setGreeting("");
      setSections(getDefaultSections());
      setProjectStatus("20% approval/reapproval/fabrication");
      setComingNextTr("");
      setComingNextDate("");
      setShowPreview(false);
    }
  }, [resetTrigger]);

  // Emit formatted HTML whenever structured fields change
  useEffect(() => {
    if (mode !== "structured") return;
    const html = buildDescriptionHtml({
      greeting,
      sections,
      projectStatus,
      comingNextTr,
      comingNextDate,
    });
    onChange(html);
  }, [mode, greeting, sections, projectStatus, comingNextTr, comingNextDate]);

  const handleResetDefaults = () => {
    setSections(getDefaultSections());
    setProjectStatus("20% approval/reapproval/fabrication");
  };

  const handleClearAll = () => {
    setSections({ drawings: [], modelFiles: [], documentation: [] });
    setProjectStatus("");
    setComingNextTr("");
    setComingNextDate("");
    if (mode === "richtext") onChange("");
  };

  return (
    <div className="space-y-3">
      {/* Label & Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-medium text-black">Description</label>
        <div className="flex flex-wrap items-center gap-2">
          {mode === "structured" && (
            <>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="px-2.5 py-1 bg-[#f4f9f0] border border-[#6bbd45] text-xs font-medium text-black hover:bg-[#d5e7c3] transition inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#579d39]" />
                Reset Defaults
              </button>
              <button
                type="button"
                onClick={() => setShowPreview((p) => !p)}
                className="px-2.5 py-1 bg-white border border-gray-300 text-xs font-medium text-black hover:bg-gray-50 transition inline-flex items-center gap-1 cursor-pointer"
              >
                {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showPreview ? "Hide Preview" : "Preview"}
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="px-2.5 py-1 bg-white border border-gray-300 text-xs font-medium text-black hover:bg-gray-50 transition inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setMode((m) => (m === "structured" ? "richtext" : "structured"))}
            className="px-2.5 py-1 bg-white border border-black text-xs font-medium text-black hover:bg-gray-50 transition inline-flex items-center gap-1 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            {mode === "structured" ? "Switch to Rich Text" : "Use Structured Table"}
          </button>
        </div>
      </div>

      {mode === "richtext" ? (
        <RichTextEditor
          value={value || ""}
          onChange={onChange}
          placeholder="Enter submittal description..."
        />
      ) : (
        <div className="space-y-3 border border-black bg-white p-4">
          {/* Optional Greeting */}
          <div>
            <label className="block text-xs font-medium text-black mb-1">
              Greeting (optional)
            </label>
            <input
              type="text"
              value={greeting}
              onChange={(e) => setGreeting(e.target.value)}
              placeholder="e.g. Dear Client Name,"
              className="w-full px-3 py-1.5 bg-white border border-gray-300 text-sm text-black placeholder:text-gray-400 focus:outline-none focus:border-[#6bbd45]"
            />
          </div>

          {/* 3-Row Table Editor with editable real bullets */}
          <div className="overflow-x-auto border border-black">
            <table className="w-full border-collapse text-sm">
              <tbody>
                {sectionConfigs.map((cfg, index) => (
                  <tr key={cfg.key} className={index > 0 ? "border-t border-black" : ""}>
                    <td
                      style={{ backgroundColor: cfg.headerBg }}
                      className="w-48 sm:w-56 border-r border-black px-4 py-3 text-center align-middle font-bold text-black text-sm"
                    >
                      {cfg.label}
                    </td>
                    <td
                      style={{ backgroundColor: cfg.bodyBg }}
                      className="px-4 py-3 align-middle text-black"
                    >
                      <BulletItemsEditor
                        items={sections[cfg.key]}
                        onChange={(nextItems) =>
                          setSections((prev) => ({ ...prev, [cfg.key]: nextItems }))
                        }
                        placeholder={cfg.placeholder}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Below Table: Current Project Status & Coming Next */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-medium text-black mb-1">
                Current Project Status
              </label>
              <input
                type="text"
                value={projectStatus}
                onChange={(e) => setProjectStatus(e.target.value)}
                placeholder="e.g. 20% approval/reapproval/fabrication"
                className="w-full px-3 py-2 bg-white border border-black text-sm text-black placeholder:text-gray-400 focus:outline-none focus:border-[#6bbd45]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-black mb-1">
                Coming Next
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={comingNextTr}
                  onChange={(e) => setComingNextTr(e.target.value)}
                  placeholder={suggestedNextTr || "TR#002"}
                  className="w-full px-3 py-2 bg-white border border-black text-sm text-black placeholder:text-gray-400 focus:outline-none focus:border-[#6bbd45]"
                />
                <input
                  type="date"
                  value={comingNextDate}
                  onChange={(e) => setComingNextDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-black text-sm text-black focus:outline-none focus:border-[#6bbd45]"
                />
              </div>
            </div>
          </div>

          {/* Live Preview */}
          {showPreview && (
            <div className="pt-2 border-t border-gray-200">
              <p className="text-xs font-medium text-gray-600 mb-2">Overview Preview</p>
              <div
                className="p-4 bg-white border border-gray-300 text-sm text-black overflow-x-auto"
                dangerouslySetInnerHTML={{
                  __html: value || "<span class='text-gray-400'>Nothing added yet.</span>",
                }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const SubmittalNotesBuilder = ({
  value,
  onChange,
  currentTr = "",
  resetTrigger = 0,
}) => {
  const defaultHeading = currentTr ? `Submittal Notes for ${currentTr}:` : "Submittal Notes:";
  const [mode, setMode] = useState(value && !value.includes("<ul") ? "richtext" : "bullets");
  const [notesHeading, setNotesHeading] = useState(defaultHeading);
  const [headingEdited, setHeadingEdited] = useState(false);
  const [notesItems, setNotesItems] = useState([]);

  // Keep heading synced with subject TR# unless user customized it manually
  useEffect(() => {
    if (!headingEdited) {
      setNotesHeading(currentTr ? `Submittal Notes for ${currentTr}:` : "Submittal Notes:");
    }
  }, [currentTr, headingEdited]);

  useEffect(() => {
    if (resetTrigger > 0) {
      setNotesItems([]);
      setHeadingEdited(false);
      setNotesHeading(currentTr ? `Submittal Notes for ${currentTr}:` : "Submittal Notes:");
    }
  }, [resetTrigger, currentTr]);

  useEffect(() => {
    if (mode !== "bullets") return;
    onChange(buildNotesHtml(notesHeading, notesItems));
  }, [mode, notesHeading, notesItems]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-medium text-black">Submittals Notes</label>
        <button
          type="button"
          onClick={() => setMode((m) => (m === "bullets" ? "richtext" : "bullets"))}
          className="px-2.5 py-1 bg-white border border-black text-xs font-medium text-black hover:bg-gray-50 transition inline-flex items-center gap-1 cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5" />
          {mode === "bullets" ? "Switch to Rich Text" : "Use Bullet Notes"}
        </button>
      </div>

      {mode === "richtext" ? (
        <RichTextEditor
          value={value || ""}
          onChange={onChange}
          placeholder="Enter submittal notes..."
        />
      ) : (
        <div className="border border-black bg-white p-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-black mb-1">
              Transmittal Notes Heading
            </label>
            <input
              type="text"
              value={notesHeading}
              onChange={(e) => {
                setHeadingEdited(true);
                setNotesHeading(e.target.value);
              }}
              placeholder="e.g. Submittal Notes for TR#006:"
              className="w-full px-3 py-1.5 bg-white border border-gray-300 text-sm font-semibold text-black placeholder:text-gray-400 focus:outline-none focus:border-[#6bbd45]"
            />
          </div>

          <BulletItemsEditor
            items={notesItems}
            onChange={setNotesItems}
            placeholder="Type a note bullet for this transmittal and press Enter..."
          />
        </div>
      )}
    </div>
  );
};
