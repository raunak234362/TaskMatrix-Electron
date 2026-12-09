import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Loader2, Paperclip, Printer, RotateCcw, Save, X, ZoomIn } from "lucide-react";
import RichTextEditor from "../fields/RichTextEditor";

const A4_PIXEL_WIDTH = 794; // 210mm at 96dpi

const ZOOM_OPTIONS = [
  { id: "0.75", label: "75%" },
  { id: "1", label: "100%" },
  { id: "fit", label: "Fit Width" },
];

export const ProposalPreviewModal = ({
  isOpen,
  onClose,
  proposalHtml,
  proposalId,
  onPrint,
  onSavePdf,
  onAttachSavedPdf,
  canAttachSavedPdf = false,
  isSavingPdf = false,
}) => {
  const [zoomMode, setZoomMode] = useState("1");
  const [fitScale, setFitScale] = useState(1);
  const [stageHeight, setStageHeight] = useState(null);
  const viewportRef = useRef(null);
  const stageRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    const updateMetrics = () => {
      const vp = viewportRef.current;
      const stage = stageRef.current;
      if (vp) {
        const availableWidth = Math.max(320, vp.clientWidth - 48);
        setFitScale(
          Number(Math.min(1.25, Math.max(0.35, availableWidth / A4_PIXEL_WIDTH)).toFixed(3)),
        );
      }
      if (stage) {
        setStageHeight(stage.scrollHeight);
      }
    };

    updateMetrics();
    const ro = new ResizeObserver(updateMetrics);
    if (viewportRef.current) ro.observe(viewportRef.current);
    if (stageRef.current) ro.observe(stageRef.current);
    window.addEventListener("resize", updateMetrics);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateMetrics);
    };
  }, [isOpen, proposalHtml]);

  if (!isOpen) return null;

  const scale = zoomMode === "fit" ? fitScale : Number(zoomMode) || 1;
  const scaledWidthPx = Math.round(A4_PIXEL_WIDTH * scale);
  const scaledHeightPx = stageHeight ? Math.ceil(stageHeight * scale) : undefined;

  return createPortal(
    <div
      className="fixed inset-0 z-[10010] bg-black/75 backdrop-blur-xs flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Proposal PDF Preview"
    >
      {/* Top Toolbar */}
      <div className="bg-white border-b border-gray-300 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-6 bg-[#6bbd45] rounded-full" />
          <div>
            <h3 className="text-sm sm:text-base font-bold text-black uppercase tracking-wide">
              Proposal Preview
            </h3>
            {proposalId && (
              <p className="text-[11px] font-semibold text-gray-500 uppercase">
                {proposalId}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Zoom Controls */}
          <div className="inline-flex items-center border border-gray-300 bg-gray-50 p-0.5 rounded-lg">
            <ZoomIn className="w-3.5 h-3.5 text-gray-500 mx-2 shrink-0" />
            {ZOOM_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setZoomMode(opt.id)}
                className={`px-3 py-1.5 text-xs font-bold uppercase rounded-md transition-colors cursor-pointer ${
                  zoomMode === opt.id
                    ? "bg-black text-white"
                    : "text-gray-700 hover:bg-gray-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-green-50 text-black border-2 border-[#6bbd45] rounded-lg hover:bg-green-100 text-xs font-bold uppercase cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>

          <button
            type="button"
            onClick={onSavePdf || onPrint}
            disabled={isSavingPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white text-black border-2 border-[#6bbd45] rounded-lg hover:bg-green-50 text-xs font-bold uppercase cursor-pointer disabled:opacity-60"
          >
            {isSavingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {isSavingPdf ? "Saving PDF..." : "Save PDF"}
          </button>

          {canAttachSavedPdf && (
            <button
              type="button"
              onClick={onAttachSavedPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white text-black border border-black rounded-lg hover:bg-gray-50 text-xs font-bold uppercase cursor-pointer"
            >
              <Paperclip className="w-4 h-4" />
              Attach Saved PDF
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-50 text-black border border-red-600 rounded-lg hover:bg-red-100 text-xs font-bold uppercase cursor-pointer"
          >
            <X className="w-4 h-4" />
            Close
          </button>
        </div>
      </div>

      {/* Paginated A4 Sheet Canvas */}
      <div
        ref={viewportRef}
        className="flex-1 overflow-auto bg-[#e5e7eb] p-4 sm:p-6 custom-scrollbar"
      >
        <style>{`
          .proposal-modal-preview .proposal-doc-wrapper {
            background: transparent !important;
            padding: 0 !important;
            overflow: visible !important;
          }
          .proposal-modal-preview .proposal-page {
            max-width: none !important;
          }
        `}</style>
        <div
          style={{
            width: `${scaledWidthPx}px`,
            height: scaledHeightPx ? `${scaledHeightPx}px` : "auto",
            margin: "0 auto",
            position: "relative",
          }}
        >
          <div
            ref={stageRef}
            className="proposal-modal-preview"
            style={{
              width: `${A4_PIXEL_WIDTH}px`,
              transform: scale === 1 ? undefined : `scale(${scale})`,
              transformOrigin: "top left",
            }}
            dangerouslySetInnerHTML={{ __html: proposalHtml }}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
};

export const ProposalEditorModal = ({
  isOpen,
  onClose,
  initialHtml,
  proposalId,
  onSave,
  onResetToTemplate,
}) => {
  const [draftHtml, setDraftHtml] = useState(initialHtml || "");
  const [editorKey, setEditorKey] = useState(0);
  const editorContainerRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setDraftHtml(initialHtml || "");
      setEditorKey((k) => k + 1);
    }
  }, [isOpen, initialHtml]);

  if (!isOpen) return null;

  const handleSaveClick = () => {
    const liveDomHtml =
      editorContainerRef.current?.querySelector(".jodit-wysiwyg")?.innerHTML;
    const latestHtml =
      typeof liveDomHtml === "string" && liveDomHtml.trim()
        ? liveDomHtml
        : draftHtml;
    onSave(latestHtml);
  };

  const handleResetClick = () => {
    const freshHtml = onResetToTemplate();
    if (typeof freshHtml === "string") {
      setDraftHtml(freshHtml);
      setEditorKey((k) => k + 1);
    }
  };

  const editorHeight =
    typeof window !== "undefined" ? Math.max(520, window.innerHeight - 175) : 560;

  return createPortal(
    <div
      className="fixed inset-0 z-[10010] bg-black/75 backdrop-blur-xs flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Edit Proposal Document"
    >
      {/* Top Toolbar */}
      <div className="bg-white border-b border-gray-300 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-6 bg-[#6bbd45] rounded-full" />
          <div>
            <h3 className="text-sm sm:text-base font-bold text-black uppercase tracking-wide">
              Edit Proposal
            </h3>
            {proposalId && (
              <p className="text-[11px] font-semibold text-gray-500 uppercase">
                {proposalId}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={handleResetClick}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-gray-100 text-black border border-gray-400 rounded-lg hover:bg-gray-200 text-xs font-bold uppercase cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Template
          </button>

          <button
            type="button"
            onClick={handleSaveClick}
            className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#6bbd45] text-white border border-green-700 rounded-lg hover:bg-green-700 text-xs font-bold uppercase cursor-pointer shadow-sm"
          >
            <Save className="w-4 h-4" />
            Save Changes
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-50 text-black border border-red-600 rounded-lg hover:bg-red-100 text-xs font-bold uppercase cursor-pointer"
          >
            <X className="w-4 h-4" />
            Cancel
          </button>
        </div>
      </div>

      {/* Full-Screen Editor Body */}
      <div className="flex-1 overflow-y-auto bg-gray-100 p-4 sm:p-6 custom-scrollbar proposal-modal-editor">
        <style>{`
          .proposal-modal-editor .jodit-wysiwyg {
            background: #e5e7eb !important;
            padding: 0 !important;
            font-family: 'Segoe UI', Arial, sans-serif;
            font-size: 12px;
            line-height: 1.45;
            color: #1f2937;
          }
          .proposal-modal-editor .proposal-doc-wrapper {
            background: #e5e7eb !important;
            padding: 16px 0 !important;
            overflow: visible !important;
          }
          .proposal-modal-editor .proposal-page {
            max-width: none !important;
            margin: 0 auto !important;
          }
        `}</style>
        <div
          ref={editorContainerRef}
          className="max-w-5xl mx-auto bg-white border border-gray-300 rounded-lg overflow-hidden shadow-sm"
        >
          <RichTextEditor
            key={editorKey}
            className="proposal-editor-richtext"
            value={draftHtml}
            onChange={setDraftHtml}
            height={editorHeight}
            placeholder="Edit proposal HTML content..."
          />
        </div>
      </div>
    </div>,
    document.body,
  );
};
