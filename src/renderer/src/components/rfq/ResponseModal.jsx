import React, { useState, useEffect, useRef } from "react";
import { useForm, Controller } from "react-hook-form";
import { toast } from "react-toastify";
import MultipleFileUpload from "../fields/MultipleFileUpload";
import Service from "../../api/Service";
import {
  CheckCircle2,
  Eye,
  FilePlus2,
  Loader2,
  Pencil,
} from "lucide-react";

import mainLogo from "../../assets/logo.png";
import tandSLogo from "../../assets/TAndS.png";
import aiscLogo from "../../assets/AISC.png";
import Button from "../fields/Button";
import RichTextEditor from "../fields/RichTextEditor";
import Select from "../fields/Select";
import Input from "../fields/input";
import {
  ProposalEditorModal,
  ProposalPreviewModal,
} from "./ProposalModals";
import {
  buildStandaloneProposalDocument,
  generateProposalPdfFile,
} from "./proposalPdfUtils";


const ResponseModal = ({
  rfqId,
  onClose,
  onSuccess,
}) => {
  const { register, handleSubmit, control, reset, setValue, getValues, watch } =
    useForm({
      defaultValues: {
        status: "OPEN",
        type: "DETAILING"
      }
    });

  const selectedType = watch("type");

  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [rfqDetails, setRfqDetails] = useState(null);
  const [resolvedLogos, setResolvedLogos] = useState({
    main: mainLogo,
    tandS: tandSLogo,
    aisc: aiscLogo,
  });

  useEffect(() => {
    let active = true;
    const toDataUri = async (src) => {
      if (!src || String(src).startsWith("data:")) return src;
      try {
        const res = await fetch(src);
        const blob = await res.blob();
        return await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () =>
            resolve(typeof reader.result === "string" ? reader.result : src);
          reader.onerror = () => resolve(src);
          reader.readAsDataURL(blob);
        });
      } catch {
        return src;
      }
    };

    Promise.all([
      toDataUri(mainLogo),
      toDataUri(tandSLogo),
      toDataUri(aiscLogo),
    ]).then(([main, tandS, aisc]) => {
      if (active) setResolvedLogos({ main, tandS, aisc });
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const fetchRfqDetails = async () => {
      try {
        const res = await Service.GetRFQbyId(rfqId);
        if (res?.data) {
          setRfqDetails(res.data);
        }
      } catch (error) {
        console.error("Error fetching RFQ details in response modal:", error);
      }
    };
    if (rfqId) {
      fetchRfqDetails();
    }
  }, [rfqId]);

  const [estimations, setEstimations] = useState([]);
  const [selectedEstimationId, setSelectedEstimationId] = useState("");
  const [selectedEstimation, setSelectedEstimation] = useState(null);
  const [proposalHtml, setProposalHtml] = useState("");
  const [hasCustomProposalEdits, setHasCustomProposalEdits] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const lastAutoCoverRef = useRef("");
  const [pricingItems, setPricingItems] = useState([
    { label: "Main Steel Detailing", price: "", weeks: "", selected: false },
    { label: "Misc Steel Detailing", price: "", weeks: "", selected: false },
    {
      label: "Main & Misc Steel Detailing",
      price: "",
      weeks: "",
      selected: false,
    },
    { label: "Main Steel Design", price: "", weeks: "", selected: false },
    { label: "Misc Steel Design", price: "", weeks: "", selected: false },
  ]);

  useEffect(() => {
    const fetchEstimations = async () => {
      try {
        const res = await Service.AllEstimation();
        const allEst = Array.isArray(res?.data)
          ? res.data
          : res?.data?.data || [];
        // Filter estimations by rfqId
        const filtered = allEst.filter(
          (est) => String(est.rfqId) === String(rfqId),
        );
        setEstimations(filtered);
      } catch (error) {
        console.error("Error fetching estimations:", error);
      }
    };
    fetchEstimations();
  }, [rfqId]);

  const generateProposalHtml = (est, items) => {
    if (!est) return "";

    const now = new Date();
    const formattedFullDate = now.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const shortDate = now.toLocaleDateString("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "numeric",
    });

    const projectName =
      est.projectName || rfqDetails?.projectName || "SAMPLE PROJECT";
    const estimationNum =
      est.estimationNumber || rfqDetails?.projectNumber || "EST";
    const proposalId = `WBT/${estimationNum}/${now.getFullYear()}/VER 1.0`;

    const currency = est.fabricators?.currencyType || "USD";
    const currencySymbol = currency === "INR" ? "₹" : "$";

    const fabricatorName =
      est.fabricators?.fabName ||
      est.fabricatorName ||
      rfqDetails?.fabricator?.fabName ||
      rfqDetails?.sender?.fabricator?.fabName ||
      rfqDetails?.fabricatorName ||
      "Client Organization";

    const branch =
      est.fabricators?.branches?.find((b) => b.isHeadquarters) ||
      est.fabricators?.branches?.[0] ||
      rfqDetails?.fabricator?.branches?.find((b) => b.isHeadquarters) ||
      rfqDetails?.fabricator?.branches?.[0] ||
      null;

    const firstPoc =
      est.fabricators?.pointOfContact?.[0] ||
      rfqDetails?.fabricator?.pointOfContact?.[0] ||
      null;

    const senderName = rfqDetails?.sender
      ? [rfqDetails.sender.firstName, rfqDetails.sender.lastName]
          .filter(Boolean)
          .join(" ") ||
        rfqDetails.sender.name ||
        ""
      : "";

    const pocName = firstPoc
      ? [firstPoc.firstName, firstPoc.lastName].filter(Boolean).join(" ") ||
        firstPoc.name ||
        ""
      : "";

    const clientContact =
      branch?.contactPerson ||
      est.fabricators?.contactPerson ||
      est.contactPerson ||
      senderName ||
      pocName ||
      rfqDetails?.contactPerson ||
      "Estimating / Project Management";

    const branchStreet = branch?.address || "";
    const branchCityStateZip = [
      branch?.city,
      [branch?.state, branch?.zipCode].filter(Boolean).join(" "),
    ]
      .filter(Boolean)
      .join(", ");

    // Page 1 Header (Formal Letterhead)
    const page1HeaderHtml = `
      <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #e5e7eb; padding-bottom: 10px; margin-bottom: 14px; width: 100%; box-sizing: border-box;">
        <div style="display: flex; gap: 26px; font-size: 11px; line-height: 1.45; color: #6b7280; padding-top: 4px;">
          <div>
            <div>1209 Orange Street</div>
            <div>Wilmington, DE 19801</div>
          </div>
          <div>
            <div>612.605.5833</div>
            <div style="color: #6bbd45; font-weight: 600;">www.whiteboardtec.com</div>
          </div>
        </div>
        <div style="display: flex; align-items: center; gap: 10px;">
          <img src="${resolvedLogos.main}" alt="Whiteboard Technologies" style="height: 54px; width: auto; object-fit: contain;" />
          <img src="${resolvedLogos.tandS}" alt="T&amp;S" style="height: 42px; width: auto; object-fit: contain;" />
          <img src="${resolvedLogos.aisc}" alt="AISC" style="height: 46px; width: auto; object-fit: contain;" />
        </div>
      </div>
    `;

    // Running Header for Pages 2+
    const runningHeaderHtml = `
      <div style="font-size: 11.5px; line-height: 1.4; color: #374151; margin-bottom: 14px; text-transform: none;">
        <div style="font-weight: 500;">${projectName}</div>
        <div>${shortDate}</div>
      </div>
    `;

    // Extract discrete items from mixed legacy array / JSON / rich text HTML
    const extractScopeItems = (data) => {
      if (!data) return [];
      if (Array.isArray(data)) {
        return data.map((i) => String(i || "").trim()).filter(Boolean);
      }
      if (typeof data !== "string") return [];
      const trimmed = data.trim();
      if (!trimmed) return [];

      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((i) => String(i || "").trim()).filter(Boolean);
        }
      } catch {
        // Parse as HTML or plain newline-delimited lines
      }

      const cleaned = trimmed
        .replace(/<span[^>]*>/gi, "")
        .replace(/<\/span>/gi, "");

      const liMatches = [...cleaned.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)];
      if (liMatches.length > 0) {
        const out = [];
        liMatches.forEach((m) => {
          const inner = m[1].replace(/<br\s*\/?>/gi, "\n").trim();
          const lines = inner
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean);
          if (lines.length > 1) out.push(...lines);
          else if (inner) out.push(inner);
        });
        return out.filter(Boolean);
      }

      const pMatches = [...cleaned.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)];
      if (pMatches.length > 0) {
        const out = [];
        pMatches.forEach((m) => {
          const inner = m[1].replace(/<br\s*\/?>/gi, "\n").trim();
          const lines = inner
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean);
          out.push(...lines);
        });
        return out.filter(Boolean);
      }

      return cleaned
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, " ")
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
    };

    const renderScopeListHtml = (listItems) => {
      if (!listItems || listItems.length === 0) {
        return '<p style="margin: 2px 0 0 0; font-size: 12px; line-height: 1.45; color: #4b5563; text-transform: none;">None specified.</p>';
      }
      return `<ul style="list-style-type: disc; margin: 2px 0 0 0; padding-left: 18px; font-size: 12px; line-height: 1.45; color: #374151; text-transform: none;">${listItems
        .map(
          (item) =>
            `<li style="margin-bottom: 3px; word-wrap: break-word; overflow-wrap: break-word; text-transform: none;">${item}</li>`,
        )
        .join("")}</ul>`;
    };

    const estimateItemLines = (htmlItem) => {
      const plain = String(htmlItem || "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      return Math.max(1, Math.ceil(plain.length / 36)) + 0.35;
    };

    const takeScopeChunk = (list, startIndex, maxLines) => {
      if (startIndex >= list.length) return { chunk: [], nextIndex: startIndex };
      const chunk = [];
      let used = 0;
      let idx = startIndex;
      while (idx < list.length) {
        const w = estimateItemLines(list[idx]);
        if (chunk.length > 0 && used + w > maxLines) break;
        chunk.push(list[idx]);
        used += w;
        idx += 1;
        if (used >= maxLines) break;
      }
      return { chunk, nextIndex: idx };
    };

    const inclusionItems = extractScopeItems(est.inclusions);
    const exclusionItems = extractScopeItems(est.exclusions);

    const selectedItems = items.filter((item) => item.selected);
    const tableRows = selectedItems
      .map(
        (item) => `
      <tr>
        <td style="border: 1px solid #d1d5db; padding: 5px 8px; font-weight: 600; color: #111827; font-size: 12px; line-height: 1.45; text-transform: none;">${item.label}</td>
        <td style="border: 1px solid #d1d5db; padding: 5px 8px; text-align: right; font-weight: 600; color: #111827; font-size: 12px; line-height: 1.45; text-transform: none;">${currencySymbol} ${item.price || "—"} ${currency}</td>
        <td style="border: 1px solid #d1d5db; padding: 5px 8px; text-align: center; color: #374151; font-size: 12px; line-height: 1.45; text-transform: none;">${item.weeks ? `${item.weeks} weeks` : "—"}</td>
      </tr>
    `,
      )
      .join("");

    const sectionHeadingStyle =
      "font-size: 13px; font-weight: 700; text-transform: uppercase; color: #111827; margin: 12px 0 5px 0; letter-spacing: 0.25px;";

    const page2ClauseStyle =
      "font-size: 12px; line-height: 1.45; color: #1f2937; text-align: justify; margin-bottom: 7px; text-transform: none;";
    const page3ClauseStyle =
      "font-size: 12px; line-height: 1.45; color: #1f2937; text-align: justify; margin-bottom: 7px; text-transform: none;";

    const renderSubClause = (marker, title, body, indentPx = 18, markerWidth = 16) => `
      <div style="display: flex; align-items: flex-start; gap: 6px; margin-bottom: 6px; padding-left: ${indentPx}px; font-size: 12px; line-height: 1.45; color: #1f2937; text-align: justify; text-transform: none;">
        <span style="min-width: ${markerWidth}px; flex-shrink: 0; font-weight: 600; text-transform: none;">${marker}</span>
        <div style="flex: 1; text-transform: none;">${title ? `<strong style="color: #111827;">${title}</strong> ` : ""}${body}</div>
      </div>
    `;

    const renderPage = ({ pageNumber, totalPages, headerHtml, bodyHtml, breakBefore = false }) => `
      <div
        class="proposal-page"
        style="width: 210mm; min-height: 297mm; height: auto; background: #ffffff; padding: 16mm 20mm 22mm 20mm; box-shadow: 0 2px 12px rgba(0,0,0,0.12); font-family: 'Segoe UI', Arial, sans-serif; font-size: 12px; color: #1f2937; box-sizing: border-box; overflow: visible; position: relative; text-transform: none; letter-spacing: normal; ${breakBefore ? "page-break-before: always; break-before: page;" : ""}"
      >
        ${headerHtml}
        <div style="text-transform: none;">${bodyHtml}</div>
        <div style="position: absolute; bottom: 10mm; left: 0; right: 0; text-align: center; font-size: 11px; color: #374151; text-transform: none;">
          Page ${pageNumber} of ${totalPages}
        </div>
      </div>
    `;

    const compensationScheduleHtml = `
      <!-- COMPENSATION & SCHEDULE -->
      <div class="proposal-upper" style="${sectionHeadingStyle}">COMPENSATION &amp; SCHEDULE</div>
      <table style="width: 100%; border-collapse: collapse; margin: 5px 0 8px 0; border: 1px solid #d1d5db;">
        <thead>
          <tr style="background: #f9fafb; color: #111827; font-size: 11px; text-transform: uppercase;">
            <th class="proposal-upper" style="border: 1px solid #d1d5db; padding: 5px 8px; text-align: left; width: 48%; text-transform: uppercase;">Scope Items</th>
            <th class="proposal-upper" style="border: 1px solid #d1d5db; padding: 5px 8px; text-align: right; width: 26%; text-transform: uppercase;">Price (${currency})</th>
            <th class="proposal-upper" style="border: 1px solid #d1d5db; padding: 5px 8px; text-align: center; width: 26%; text-transform: uppercase;">Approx. Duration</th>
          </tr>
        </thead>
        <tbody>
          ${
            tableRows ||
            `<tr><td colspan="3" style="border: 1px solid #d1d5db; padding: 6px 8px; text-align: center; font-size: 12px; color: #6b7280; text-transform: none;">No pricing items selected</td></tr>`
          }
        </tbody>
      </table>

      <p style="margin: 0 0 6px 0; font-size: 12px; line-height: 1.45; color: #1f2937; text-align: justify; text-transform: none;">
        <strong>Billing Cycle:</strong> <strong>80%</strong> upon submission of shop drawings for approval and <strong>20%</strong> upon submission of shop drawings for fabrication. Extra work outside the original scope shall be billed at <strong>$50/hour</strong>.
      </p>
      <p style="margin: 0; font-size: 12px; line-height: 1.45; color: #1f2937; text-align: justify; text-transform: none;">
        If you have any questions regarding this proposal, please contact Rajeshwari at <a href="mailto:raj@whiteboardtec.com" style="color: #6bbd45; text-decoration: underline; text-transform: none;">raj@whiteboardtec.com</a> or <strong>612-605-5833</strong>. We look forward to working with <strong>${fabricatorName}</strong> on this project.
      </p>
    `;

    const page1IntroHtml = `
      <!-- Date & Client Address Block -->
      <div style="font-size: 12px; line-height: 1.45; color: #1f2937; margin-bottom: 10px; text-transform: none;">
        <div style="margin-bottom: 6px;">${formattedFullDate}</div>
        <div>
          <div>${clientContact}</div>
          <div style="font-weight: 700; color: #111827;">${fabricatorName}</div>
          ${branchStreet ? `<div>${branchStreet}</div>` : ""}
          ${branchCityStateZip ? `<div>${branchCityStateZip}</div>` : ""}
        </div>
      </div>

      <!-- Subject & Proposal ID Line -->
      <div style="display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; text-transform: none;">
        <div style="font-size: 12.5px; color: #111827;"><strong>Re: ${projectName}</strong></div>
        <div style="font-size: 11px; color: #4b5563;">Proposal ID: ${proposalId}</div>
      </div>

      <!-- Salutation & Intro Paragraph -->
      <div style="font-size: 12px; line-height: 1.45; color: #1f2937; margin-bottom: 8px; text-transform: none;">
        <div style="margin-bottom: 4px;">Dear ${clientContact},</div>
        <p style="margin: 0; font-size: 12px; line-height: 1.45; text-align: justify;">
          We are pleased to propose the following Agreement to provide structural steel detailing services on the above-referenced project. This agreement can be accepted within 30 days of the date hereof.
        </p>
      </div>

      <!-- DESCRIPTION OF PROJECT -->
      <div class="proposal-upper" style="${sectionHeadingStyle}">DESCRIPTION OF PROJECT</div>
      <p style="margin: 0 0 8px 0; font-size: 12px; line-height: 1.45; color: #1f2937; text-align: justify; text-transform: none;">
        Whiteboard Technologies LLC ("WBT") will perform structural steel detailing activities for the <strong>${projectName}</strong> project in accordance with applicable AISC and NISD industry standards, based on the contract drawings and specifications provided by <strong>${fabricatorName}</strong>.
      </p>

      <!-- SCOPE OF SERVICES -->
      <div class="proposal-upper" style="${sectionHeadingStyle}">SCOPE OF SERVICES</div>
      <p style="margin: 0 0 8px 0; font-size: 12px; line-height: 1.45; color: #1f2937; text-align: justify; text-transform: none;">
        Standard deliverables delivered electronically via FTP include: Erection Drawings, Shop Drawings, Embed Plans, ABMs (columns &amp; beams), DSTV/KSS CNC files, Bolt Lists, and an ISO View of the 3D job model.
      </p>
    `;

    // Dynamically lay out Page 1 (+ Scope continuation pages if N inclusions/exclusions exceed Page 1)
    const totalIncLines = inclusionItems.reduce((sum, item) => sum + estimateItemLines(item), 0);
    const totalExcLines = exclusionItems.reduce((sum, item) => sum + estimateItemLines(item), 0);
    const maxScopeLinesWithComp = Math.max(7, Math.floor((315 - selectedItems.length * 30) / 21));

    const frontPages = [];

    if (totalIncLines <= maxScopeLinesWithComp && totalExcLines <= maxScopeLinesWithComp) {
      // Standard case: everything fits cleanly on Page 1 (preserving 4-page layout)
      frontPages.push({
        headerHtml: page1HeaderHtml,
        breakBefore: false,
        bodyHtml: `
          ${page1IntroHtml}
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 8px; align-items: start;">
            <div style="min-width: 0;">
              <div style="font-size: 12px; font-weight: 700; color: #111827; margin-bottom: 3px; border-bottom: 1px solid #e5e7eb; padding-bottom: 2px;">Inclusions:</div>
              ${renderScopeListHtml(inclusionItems)}
            </div>
            <div style="min-width: 0;">
              <div style="font-size: 12px; font-weight: 700; color: #111827; margin-bottom: 3px; border-bottom: 1px solid #e5e7eb; padding-bottom: 2px;">Exclusions:</div>
              ${renderScopeListHtml(exclusionItems)}
            </div>
          </div>
          ${compensationScheduleHtml}
        `,
      });
    } else {
      // Long Inclusions/Exclusions case: split across Page 1 and clean continuation sheet(s)
      const page1ScopeMaxLines = 22;
      const firstInc = takeScopeChunk(inclusionItems, 0, page1ScopeMaxLines);
      const firstExc = takeScopeChunk(exclusionItems, 0, page1ScopeMaxLines);

      let incIdx = firstInc.nextIndex;
      let excIdx = firstExc.nextIndex;

      frontPages.push({
        headerHtml: page1HeaderHtml,
        breakBefore: false,
        bodyHtml: `
          ${page1IntroHtml}
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 8px; align-items: start;">
            <div style="min-width: 0;">
              <div style="font-size: 12px; font-weight: 700; color: #111827; margin-bottom: 3px; border-bottom: 1px solid #e5e7eb; padding-bottom: 2px;">Inclusions:</div>
              ${renderScopeListHtml(firstInc.chunk)}
            </div>
            <div style="min-width: 0;">
              <div style="font-size: 12px; font-weight: 700; color: #111827; margin-bottom: 3px; border-bottom: 1px solid #e5e7eb; padding-bottom: 2px;">Exclusions:</div>
              ${renderScopeListHtml(firstExc.chunk)}
            </div>
          </div>
        `,
      });

      let placedComp = false;
      const contPageMaxLines = 36;

      while (incIdx < inclusionItems.length || excIdx < exclusionItems.length) {
        const nextInc = takeScopeChunk(inclusionItems, incIdx, contPageMaxLines);
        const nextExc = takeScopeChunk(exclusionItems, excIdx, contPageMaxLines);
        const usedLines = Math.max(
          nextInc.chunk.reduce((s, item) => s + estimateItemLines(item), 0),
          nextExc.chunk.reduce((s, item) => s + estimateItemLines(item), 0),
        );

        incIdx = nextInc.nextIndex;
        excIdx = nextExc.nextIndex;

        const isLastScopePage =
          incIdx >= inclusionItems.length && excIdx >= exclusionItems.length;
        const canFitComp =
          isLastScopePage && usedLines <= Math.max(6, Math.floor((620 - selectedItems.length * 30) / 21));

        if (canFitComp) placedComp = true;

        frontPages.push({
          headerHtml: runningHeaderHtml,
          breakBefore: true,
          bodyHtml: `
            <div class="proposal-upper" style="${sectionHeadingStyle} margin-top: 0;">SCOPE OF SERVICES (CONTINUED)</div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 10px; align-items: start;">
              <div style="min-width: 0;">
                ${nextInc.chunk.length > 0 ? `<div style="font-size: 12px; font-weight: 700; color: #111827; margin-bottom: 3px; border-bottom: 1px solid #e5e7eb; padding-bottom: 2px;">Inclusions (cont.):</div>${renderScopeListHtml(nextInc.chunk)}` : ""}
              </div>
              <div style="min-width: 0;">
                ${nextExc.chunk.length > 0 ? `<div style="font-size: 12px; font-weight: 700; color: #111827; margin-bottom: 3px; border-bottom: 1px solid #e5e7eb; padding-bottom: 2px;">Exclusions (cont.):</div>${renderScopeListHtml(nextExc.chunk)}` : ""}
              </div>
            </div>
            ${canFitComp ? compensationScheduleHtml : ""}
          `,
        });
      }

      if (!placedComp) {
        frontPages.push({
          headerHtml: runningHeaderHtml,
          breakBefore: true,
          bodyHtml: compensationScheduleHtml,
        });
      }
    }

    const page2Body = `
      <!-- Signature Block -->
      <div style="font-size: 12px; line-height: 1.45; color: #1f2937; margin-bottom: 12px; text-transform: none;">
        <div style="margin-bottom: 24px;">Sincerely,</div>
        <div style="font-weight: 700; color: #111827;">Rajeshwari Vishal Khandappanavar</div>
        <div>President, Whiteboard Technologies LLC</div>
      </div>

      <!-- Acceptance Section -->
      <div style="margin-bottom: 12px; text-transform: none;">
        <div style="font-size: 16px; color: #6bbd45; font-weight: 500; margin-bottom: 10px;">Acceptance</div>
        <div style="display: flex; justify-content: space-between; align-items: flex-start; font-size: 12px; color: #1f2937;">
          <div style="width: 58%;">
            <div style="display: flex; align-items: flex-end; gap: 6px;">
              <span>Signature:</span>
              <span style="flex: 1; border-bottom: 1px solid #374151; height: 14px; display: inline-block;"></span>
            </div>
            <div style="text-align: center; padding-left: 56px; margin-top: 3px; font-size: 11px;">
              ${clientContact} — ${fabricatorName}
            </div>
          </div>
          <div style="width: 36%;">
            <div style="display: flex; align-items: flex-end; gap: 6px;">
              <span>Date:</span>
              <span style="flex: 1; border-bottom: 1px solid #374151; height: 14px; display: inline-block;"></span>
            </div>
          </div>
        </div>
        <div style="font-size: 11px; line-height: 1.4; font-style: italic; color: #374151; margin-top: 6px;">
          By signing above, the Client and Whiteboard Technologies LLC ("WBT") acknowledge that they have read, understood, and agree to the Contract Provisions below as part of the Agreement.
        </div>
      </div>

      <!-- CONTRACT PROVISIONS (Clauses 1-9) -->
      <div class="proposal-upper" style="font-size: 14.5px; color: #6bbd45; font-weight: 600; text-transform: uppercase; margin: 10px 0 6px 0;">
        CONTRACT PROVISIONS
      </div>
      <ol start="1" style="margin: 0; padding-left: 18px; list-style-type: decimal; font-size: 12px; line-height: 1.45; color: #1f2937; text-transform: none;">
        <li style="${page2ClauseStyle}">
          <strong>Contract Provisions (Entire Agreement):</strong> The following Contract Provisions, together with the accompanying Proposal, constitute the complete and integrated agreement ("Agreement") between the parties. This Agreement may only be amended, supplemented, or waived by a written instrument signed by both parties referencing the modification. In the event of any inconsistency between these Contract Provisions and any other document (including any purchase order, requisition, or notice to proceed), these Contract Provisions shall control.
        </li>
        <li style="${page2ClauseStyle}">
          <strong>Original Subcontract Bid Documents &amp; Scope:</strong> The full and complete extent of the original subcontract bid documents is provided at the time of bidding, and the complete original subcontract work scope is defined in this Proposal. All Purchase Orders and payments shall be remitted to Whiteboard Technologies LLC, 1209 Orange Street, Wilmington, DE 19801.
        </li>
        <li style="${page2ClauseStyle}">
          <strong>Schedule &amp; Timely RFI Responses:</strong> Upon receipt of a signed Purchase Order or executed Agreement, WBT will perform detailing activities and deliver drawings per the schedule set forth herein. The delivery schedule is contingent upon complete design documents and timely answers to Requests for Information (RFIs). Client shall address and answer all RFIs within <strong>48 hours</strong> to maintain schedule; delays in RFI responses will extend delivery dates proportionally.
        </li>
        <li style="${page2ClauseStyle}">
          <strong>Extra Work &amp; Change Orders:</strong> Extra Work is work considered as such under the NISD Industry Standard, Chapter 3, including design revisions, addenda, and out-of-scope changes. Extra Work shall be billed at a rate of <strong>$50.00/hour</strong> (or a mutually agreed lump sum) and shall be paid in the same manner and time frame as the original Agreement.
        </li>
        <li style="${page2ClauseStyle}">
          <strong>Cancellation or Delay:</strong> If the project is canceled or delayed through no fault of WBT, WBT will be paid for all material and labor expenditures incurred plus a reasonable profit on all work authorized by the Client and complete as of the stoppage or delay.
        </li>
        <li style="${page2ClauseStyle}">
          <strong>Standard of Care:</strong> WBT shall perform its services under this Agreement with the degree of care and skill ordinarily exercised by reasonably prudent structural steel detailing professionals performing similar work under similar circumstances in accordance with AISC and NISD standards. All services are provided without any other warranty, express or implied.
        </li>
        <li style="${page2ClauseStyle}">
          <strong>Approval &amp; Fabrication Verification:</strong> Approval shop drawings shall be reviewed and returned by the Client and Engineer of Record prior to release for fabrication. Prior to fabrication, the Client remains responsible for verifying critical field dimensions, project criteria, and conformance with approved drawings.
        </li>
        <li style="${page2ClauseStyle}">
          <strong>Backcharges:</strong> In the event of detailing errors or omissions confirmed in writing by WBT, WBT agrees to pay valid backcharges strictly capped at <strong>6% of the total steel detailing price</strong> on this job. The Client agrees to hold WBT and its officers harmless from any litigation, excess labor, taxes, insurance, material costs, or transportation exceeding this cap.
        </li>
        <li style="${page2ClauseStyle}">
          <strong>Suspension or Termination of Services:</strong> Either party may terminate this Agreement for cause upon at least <strong>seven (7) calendar days' written notice</strong> specifying a material failure to perform, unauthorized assignment, or suspension exceeding ninety (90) days. Upon termination or suspension, the Client shall pay WBT for all services performed and expenses incurred up to the effective termination date.
        </li>
      </ol>
    `;

    const page3Body = `
      <ol start="10" style="margin: 0; padding-left: 18px; list-style-type: decimal; font-size: 12px; line-height: 1.45; color: #1f2937; text-transform: none;">
        <li style="${page3ClauseStyle}">
          <strong>Changes or Delays:</strong> The parties acknowledge that the initially agreed-upon scope of services and associated fee are based on conditions known at contracting and may require adjustment as the project progresses. If the project scope or WBT's services change due to unforeseen circumstances or Client request, the parties shall negotiate in good faith an equitable modification to fee and schedule. Schedules and fees are likewise subject to equitable adjustment for delays beyond WBT's reasonable control, including delayed Client approvals or RFIs, acts of God, labor disputes, epidemics, utility failures, or regulatory actions.
        </li>
        <li style="${page3ClauseStyle}">
          <strong>Limitation of Liability:</strong> To the fullest extent permitted by law, the total aggregate liability of WBT and its officers, directors, employees, agents, and subconsultants to the Client (and anyone claiming by, through, or under the Client) for any and all injuries, claims, losses, backcharges, or damages arising out of or relating to this Agreement or services provided by WBT, regardless of legal theory, <strong>shall not exceed 6% of the total detailing fee</strong> paid under this Agreement. The Client and WBT agree that this limitation is a reasonable allocation of risk and forms an essential part of WBT's fee.
        </li>
        <li style="${page3ClauseStyle}">
          <strong>Indemnification:</strong> WBT agrees to indemnify and hold harmless the Client, including the Client's officers and employees, from and against third-party claims for property damage or bodily injury solely to the extent caused by the <strong>gross negligence</strong> or willful misconduct of WBT in performing its services, subject to Section 11. Conversely, the Client shall defend, indemnify, and hold harmless WBT and its officers, employees, affiliates, and subcontractors from and against any claims, damages, losses, or liabilities asserted by any third party resulting from the negligence, improper fabrication or erection, intentional misconduct, or breach of this Agreement by the Client or Client's agents.
        </li>
        <li style="${page3ClauseStyle}">
          <strong>Conflicts of Interest:</strong> WBT will make reasonable efforts to identify potential conflicts of interest prior to commencing services. The Client acknowledges that WBT may perform detailing services for other fabricators or industry participants, and that such relationships do not constitute an actionable conflict of interest provided WBT safeguards Client's project files and confidential information.
        </li>
        <li style="${page3ClauseStyle}">
          <strong>Payment Terms:</strong> Payment to WBT is the express obligation of the Client and is not dependent upon "the condition precedent" of Client receiving funds from other sources. Invoices are issued per progress billing (80% approval / 20% fabrication) and are due <strong>Net 30 days</strong> from the invoice date. Any amount past due will accrue a late service charge of <strong>1.5% per month</strong> (18% per annum). If the Client disputes any portion of an invoice, the Client must notify WBT in writing within <strong>15 days</strong> of the invoice date stating the basis of dispute and pay all undisputed amounts when due. If payment is not received within 30 days, WBT may, upon <strong>three (3) days' written notice</strong>, suspend services and withhold deliverables until all past-due invoices are paid, and Client agrees to reimburse WBT for reasonable attorneys' fees and collection costs.
        </li>
        <li style="${page3ClauseStyle}">
          <strong>Reimbursable Expenses:</strong> Electronic FTP delivery of all standard deliverables is included in the base fee. Any physical plotting, specialized reproductions, courier deliveries, permit fees, or Client-requested travel approved in advance shall be reimbursed by Client at <strong>cost plus ten percent (10%)</strong>, itemized on the applicable invoice.
        </li>
        <li style="font-size: 12px; line-height: 1.45; color: #1f2937; text-align: justify; margin-bottom: 5px; text-transform: none;">
          <strong>Miscellaneous Provisions:</strong>
        </li>
      </ol>
      ${renderSubClause(
        "a.",
        "Governing Law and Venue:",
        "This Agreement shall be governed by and interpreted in accordance with the laws of the <strong>State of Delaware</strong>, without regard to conflict-of-law principles. Any legal action or proceeding arising out of or relating to this Agreement or the services provided shall be brought exclusively in the state or federal courts located in Delaware, and each party consents to personal jurisdiction and venue in those courts.",
        20,
        18,
      )}
    `;

    const page4Body = `
      ${renderSubClause(
        "b.",
        "Severability (Invalid Terms):",
        "If any provision of this Agreement is found to be illegal, invalid, or unenforceable by a court of competent jurisdiction, that provision shall be deemed modified to the minimum extent necessary to make it enforceable (if possible) or, if necessary, struck from the Agreement. The invalidity of such provision shall not affect the validity or enforceability of the remaining provisions of this Agreement, which shall remain in full force and effect.",
        16,
        14,
      )}
      ${renderSubClause(
        "c.",
        "Dispute Resolution and Mediation:",
        "In the event of any dispute arising out of or relating to this Agreement or the services provided, the parties agree to first negotiate in good faith through representatives with decision-making authority. If the parties are unable to resolve the dispute through direct negotiations within <strong>fifteen (15) business days</strong>, they shall endeavor to resolve the dispute through <strong>non-binding mediation</strong> with a mutually acceptable mediator before pursuing any other legal remedy. Each party shall bear its own mediation costs and share mediator fees equally.",
        16,
        14,
      )}
      ${renderSubClause(
        "I.",
        "<em>Survival and Exceptions:</em>",
        "The obligation to mediate disputes shall survive the completion or termination of this Agreement. However, no party shall be required to mediate any claim or dispute where the amount in controversy is less than Ten Thousand Dollars (USD $10,000), or an action to collect unpaid fees. Additionally, where a statute of limitations is about to expire or injunctive relief is necessary, a party may file suit to preserve its legal rights while making a good-faith effort to mediate promptly.",
        38,
        24,
      )}
      ${renderSubClause(
        "II.",
        "<em>Limitations Period:</em>",
        "To the fullest extent permitted by law, <strong>any claim or cause of action by the Client against WBT arising out of this Agreement or the services provided must be commenced within six (6) months</strong> after the cause of action has accrued, or it shall be forever barred. This contractual limitation period expressly supersedes any longer period otherwise provided under statute or law.",
        38,
        24,
      )}
      ${renderSubClause(
        "III.",
        "<em>Claims Under the Agreement:</em>",
        "All actions or claims by the Client against WBT shall be pursued <strong>solely under the terms of this Agreement.</strong> The Client agrees that any liability or dispute regarding WBT's services must be determined by the terms and conditions of this Agreement, and any claim or proceeding brought against WBT in respect of services rendered shall be deemed merged into and subject to the limitations and conditions of this Agreement.",
        38,
        24,
      )}
      ${renderSubClause(
        "d.",
        "Reliance on Information Provided:",
        "WBT shall be entitled to rely, without independent verification, on the accuracy and completeness of all structural drawings, specifications, design loads, reports, and materials provided by the Client or Client's engineers, contractors, or agents. WBT shall not be liable for any errors or inaccuracies in its deliverables resulting from inaccurate, incomplete, or late information provided by Client or third parties.",
        16,
        14,
      )}
      ${renderSubClause(
        "e.",
        "Certifications:",
        "The Client shall not request, and WBT shall not be required to sign, any document that would result in WBT certifying, guaranteeing, or warranting the existence of conditions or outcomes that WBT cannot ascertain or directly control, including shop fabrication quality or field erection tolerances beyond WBT's detailing scope.",
        16,
        14,
      )}
      ${renderSubClause(
        "f.",
        "Assignment and Third-Party Rights:",
        "Neither party may assign or transfer its interests or obligations under this Agreement to any other person or entity without the prior written consent of the other party, which shall not be unreasonably withheld. This Agreement is intended solely for the benefit of the signatory parties and their permitted successors and assigns. <strong>No third-party beneficiaries</strong> are intended, and WBT's services are performed exclusively for Client.",
        16,
        14,
      )}
      ${renderSubClause(
        "g.",
        "Waiver of Consequential Damages:",
        "The Client and WBT mutually agree to waive any claim against each other for <strong>incidental, indirect, or consequential damages</strong> arising out of or relating to this Agreement or the project, including loss of use, loss of profits, loss of business, shop downtime, crane or erection delay charges, or loss of reputation, regardless of the legal theory asserted.",
        16,
        14,
      )}
      ${renderSubClause(
        "h.",
        "Non-Solicitation of Employees:",
        "During this Agreement and for <strong>twelve (12) months</strong> after it is completed or terminated, neither party shall, directly or indirectly, solicit for employment or hire any employee of the other party who performed services in connection with this Agreement without prior written consent (excluding general public advertisements). If either party breaches this provision, it shall pay the other party liquidated damages equal to thirty percent (30%) of the individual's annual base salary at departure, and Section 16.g shall not apply thereto.",
        16,
        14,
      )}
    `;

    const allPages = [
      ...frontPages,
      { headerHtml: runningHeaderHtml, breakBefore: true, bodyHtml: page2Body },
      { headerHtml: runningHeaderHtml, breakBefore: true, bodyHtml: page3Body },
      { headerHtml: runningHeaderHtml, breakBefore: true, bodyHtml: page4Body },
    ];

    const totalPages = allPages.length;

    return `
      <div
        class="proposal-doc-wrapper"
        style="background: #e5e7eb; padding: 16px 0; display: flex; flex-direction: column; align-items: center; gap: 24px; overflow-x: auto; box-sizing: border-box; font-family: 'Segoe UI', Arial, sans-serif; font-size: 12px; color: #1f2937; text-transform: none; letter-spacing: normal;"
      >
        ${allPages
          .map((page, index) =>
            renderPage({
              pageNumber: index + 1,
              totalPages,
              headerHtml: page.headerHtml,
              bodyHtml: page.bodyHtml,
              breakBefore: page.breakBefore,
            }),
          )
          .join("")}
      </div>
    `;
  };

  const getProposalId = (est) => {
    if (!est) return "";
    const estimationNum =
      est.estimationNumber || rfqDetails?.projectNumber || "EST";
    return `WBT/${estimationNum}/${new Date().getFullYear()}/VER 1.0`;
  };

  const buildCoverMessage = (est) => {
    const projectName =
      est?.projectName || rfqDetails?.projectName || "this project";
    const proposalId = getProposalId(est);
    return `<p>Please find attached our formal proposal for <strong>${projectName}</strong> (Proposal ID: <strong>${proposalId}</strong>). Let us know if you have any questions.</p>`;
  };

  const handleEstimationChange = async (estId) => {
    setSelectedEstimationId(estId);
    if (!estId) {
      setSelectedEstimation(null);
      setProposalHtml("");
      setHasCustomProposalEdits(false);
      if (getValues("description") === lastAutoCoverRef.current) {
        setValue("description", "");
        lastAutoCoverRef.current = "";
      }
      return;
    }

    try {
      const res = await Service.GetEstimationById(estId);
      const est = res?.data;
      if (!est) return;

      setSelectedEstimation(est);
      const nextProposalHtml = generateProposalHtml(est, pricingItems);
      setProposalHtml(nextProposalHtml);
      setHasCustomProposalEdits(false);

      const currentDesc = String(getValues("description") || "");
      const plainDesc = currentDesc.replace(/<[^>]+>/g, "").trim();
      if (!plainDesc || currentDesc === lastAutoCoverRef.current) {
        const coverNote = buildCoverMessage(est);
        setValue("description", coverNote, { shouldValidate: true });
        lastAutoCoverRef.current = coverNote;
      }
    } catch (error) {
      console.error("Error fetching estimation details:", error);
    }
  };

  const handlePricingItemChange = (
    index,
    field,
    value,
  ) => {
    const updatedItems = [...pricingItems];
    updatedItems[index] = { ...updatedItems[index], [field]: value };
    setPricingItems(updatedItems);

    if (selectedEstimation) {
      const nextProposalHtml = generateProposalHtml(
        selectedEstimation,
        updatedItems,
      );
      setProposalHtml(nextProposalHtml);
      setHasCustomProposalEdits(false);
    }
  };

  const handlePrint = () => {
    if (!proposalHtml) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.warning("Popup blocked. Please allow popups to print the proposal.");
      return;
    }

    const standaloneDoc = buildStandaloneProposalDocument(
      proposalHtml,
      `Proposal - ${selectedEstimation?.projectName || "Print"}`,
      window.location.href,
    ).replace(
      "</body>",
      `<script>
        window.onload = () => {
          setTimeout(() => {
            window.print();
            window.close();
          }, 500);
        };
      </script></body>`,
    );

    printWindow.document.write(standaloneDoc);
    printWindow.document.close();
  };

  const handleGenerateAndAttachPdf = async () => {
    if (!proposalHtml || isGeneratingPdf) return;
    try {
      setIsGeneratingPdf(true);
      const pdfFile = await generateProposalPdfFile({
        html: proposalHtml,
        estimationNumber:
          selectedEstimation?.estimationNumber ||
          rfqDetails?.projectNumber ||
          "EST",
        projectName:
          selectedEstimation?.projectName ||
          rfqDetails?.projectName ||
          "Project",
      });
      setFiles((prev) => [
        pdfFile,
        ...prev.filter((file) => !file?.isGeneratedProposal),
      ]);
      toast.success(`Attached ${pdfFile.name} to response files.`);
    } catch (error) {
      console.error("Failed to generate proposal PDF:", error);
      toast.error(error?.message || "Failed to generate proposal PDF.");
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Submit Handler
  const onSubmit = async (data) => {
    let success = false;
    try {
      setLoading(true);

      const userId = sessionStorage.getItem("userId") || ""; // assuming userId stored in session
      const userRole = sessionStorage.getItem("userRole")?.toLowerCase() || "";

      const payload = {
        ...data,
        rfqId,
        userId,
        parentResponseId: data.parentResponseId || "",
        files,
      };
      console.log(payload);

      // Convert to FormData
      const formData = new FormData();
      formData.append("rfqId", payload.rfqId);
      formData.append("subject", payload.subject || "");
      formData.append("description", payload.description);
      formData.append("status", "OPEN");
      formData.append("wbtStatus", "OPEN");
      formData.append("type", payload.type || "");
      formData.append("userRole", userRole ?? "");
      formData.append("userId", userId ?? "");

      if (payload.link) formData.append("link", payload.link);

      formData.append(
        "totalTonnageWithConnection",
        payload.totalTonnageWithConnection || "",
      );
      formData.append(
        "totalTonnageWithoutConnection",
        payload.totalTonnageWithoutConnection || "",
      );
      formData.append("PageNumbers", payload.PageNumbers || "");

      if (files.length > 0) {
        files.forEach((file) => formData.append("files", file));
      }

      const fabricatorName = rfqDetails?.fabricator?.fabName || rfqDetails?.sender?.fabricator?.fabName || rfqDetails?.fabricatorName || "";
      const rfqProjectName = rfqDetails?.projectName || "";
      await Service.addResponse(formData, rfqId, fabricatorName, rfqProjectName);

      reset();
      setFiles([]);
      setSelectedEstimationId("");
      setSelectedEstimation(null);
      setProposalHtml("");
      setHasCustomProposalEdits(false);
      lastAutoCoverRef.current = "";
      success = true;
    } catch (err) {
      console.error("Response submission failed:", err);
      toast.error(err?.response?.data?.message || "Failed to submit response");
    } finally {
      setLoading(false);
    }

    if (success) {
      toast.success("Response added successfully!");
      window.dispatchEvent(new Event("dashboard-refresh"));
      window.dispatchEvent(new Event("rfq-updated"));
      onSuccess();
      onClose();
    }
  };

  const activeProposalId = getProposalId(selectedEstimation);
  const attachedProposalFile = files.find((f) => f?.isGeneratedProposal);

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[10002] p-4">
      <div className="bg-white shadow-2xl rounded-2xl border border-gray-200 w-[90%] max-w-7xl relative overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-black shrink-0 bg-white">
          <div className="flex items-center gap-4">
            <div className="w-2 h-8 bg-[#6bbd45] rounded-full" />
            <h2 className="text-2xl text-black uppercase">Add Response</h2>
          </div>
          <button
            onClick={onClose}
            className="px-8 py-2 bg-red-50 text-black border-2 border-red-700/80 rounded-lg hover:bg-red-100 transition-all text-sm uppercase shadow-sm"
          >
            Close
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-8 custom-scrollbar">
          <form className="space-y-10" onSubmit={handleSubmit(onSubmit)}>
            
            {/* Proposal Selection Section */}
            <section className="space-y-6">
              <div className="flex items-center gap-4 border-b border-black pb-4">
                <div className="w-1.5 h-6 bg-[#6bbd45] rounded-full" />
                <h3 className="text-lg text-black uppercase">Proposal Details</h3>
              </div>
              
              <div className="space-y-2">
                <label className="block text-xs text-black uppercase">
                  Select Estimation for Proposal
                </label>
                <Select
                  name="estimationId"
                  options={estimations.map((est) => ({
                    label: `${est.estimationNumber} - ${est.projectName}`,
                    value: est.id,
                  }))}
                  value={selectedEstimationId}
                  onChange={(_, val) => handleEstimationChange(val)}
                  placeholder="Select an estimation..."
                  className="border border-black rounded-lg h-14 bg-white"
                />
              </div>

              {/* Clean Proposal Action Bar */}
              {selectedEstimationId && proposalHtml && (
                <div className="bg-green-50/60 border border-[#6bbd45] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase text-gray-600">
                        Active Proposal:
                      </span>
                      <span className="px-2.5 py-0.5 bg-white border border-black/20 rounded text-xs font-black text-black uppercase">
                        {activeProposalId}
                      </span>
                      {hasCustomProposalEdits && (
                        <span className="px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded text-[10px] font-bold uppercase">
                          Edited
                        </span>
                      )}
                    </div>
                    {attachedProposalFile ? (
                      <p className="text-xs font-semibold text-green-800 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#6bbd45] shrink-0" />
                        Attached PDF: {attachedProposalFile.name}
                      </p>
                    ) : (
                      <p className="text-xs text-gray-600">
                        Preview or edit the 4-page proposal, then click{" "}
                        <strong>Generate &amp; Attach as PDF</strong> before submitting.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsPreviewOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-black border border-black rounded-lg hover:bg-gray-50 transition-all text-xs font-bold uppercase cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      View Full Proposal (PDF Preview)
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsEditorOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-black border border-black rounded-lg hover:bg-gray-50 transition-all text-xs font-bold uppercase cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                      Edit Proposal
                    </button>

                    <button
                      type="button"
                      onClick={handleGenerateAndAttachPdf}
                      disabled={isGeneratingPdf}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#6bbd45] text-white border border-green-700 rounded-lg hover:bg-green-700 transition-all text-xs font-bold uppercase cursor-pointer disabled:opacity-60 shadow-sm"
                    >
                      {isGeneratingPdf ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <FilePlus2 className="w-4 h-4" />
                      )}
                      {isGeneratingPdf
                        ? "Generating PDF..."
                        : "Generate & Attach as PDF"}
                    </button>
                  </div>
                </div>
              )}

              {/* Pricing Items Selection */}
              {selectedEstimationId && (
                <div className="bg-white p-6 rounded-xl border border-black space-y-6">
                  <h3 className="text-sm text-black uppercase border-b border-black/10 pb-2">
                    Select Pricing Items
                  </h3>
                  <div className="grid grid-cols-1 gap-6">
                    {pricingItems.map((item, index) => (
                      <div key={item.label} className="space-y-4">
                        <label className="flex items-center gap-4 cursor-pointer group">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={(e) =>
                              handlePricingItemChange(index, "selected", e.target.checked)
                            }
                            className="w-5 h-5 accent-[#6bbd45] border-2 border-black rounded cursor-pointer"
                          />
                          <span className="text-sm text-black uppercase group-hover:text-[#6bbd45] transition-colors">
                            {item.label}
                          </span>
                        </label>

                        {item.selected && (
                          <div className="ml-9 flex gap-6 items-center animate-in fade-in slide-in-from-left-4 duration-300">
                            <div className="flex-1 space-y-2">
                              <label className="block text-[10px] text-black uppercase opacity-60">Price ({selectedEstimation?.fabricators?.currencyType || "USD"})</label>
                              <Input
                                type="number"
                                value={item.price}
                                onChange={(e) => handlePricingItemChange(index, "price", e.target.value)}
                                placeholder="0.00"
                                className="h-12 border-black"
                              />
                            </div>
                            <div className="flex-1 space-y-2">
                              <label className="block text-[10px] text-black uppercase opacity-60">Approx. Duration (Weeks)</label>
                              <Input
                                type="number"
                                value={item.weeks}
                                onChange={(e) => handlePricingItemChange(index, "weeks", e.target.value)}
                                placeholder="0"
                                className="h-12 border-black"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Message Content Section */}
            <section className="space-y-6">
              <div className="flex items-center gap-4 border-b border-black pb-4">
                <div className="w-1.5 h-6 bg-[#6bbd45] rounded-full" />
                <h3 className="text-lg text-black uppercase">Message Content</h3>
              </div>
              
              <div className="space-y-2">
                <label className="block text-xs text-black uppercase">
                  Subject *
                </label>
                <Controller
                  name="subject"
                  control={control}
                  rules={{ required: "Subject is required" }}
                  render={({ field }) => (
                    <Input
                      type="text"
                      {...field}
                      value={field.value || ""}
                      className="h-14 border-black"
                    />
                  )}
                />
              </div>
  <div className="md:col-span-2 space-y-2">
                  <label className="block text-xs text-black uppercase">
                    Type
                  </label>
                  <Controller
                    name="type"
                    control={control}
                    defaultValue=""
                    render={({ field }) => (
                      <Select
                        name="type"
                        options={[
                          { label: "SELECT TYPE", value: "" },
                          { label: "MTO", value: "MTO" },
                          { label: "DETAILING", value: "DETAILING" }
                        ]}
                        value={field.value}
                        onChange={(_, val) => field.onChange(val)}
                        placeholder="Select Type"
                        className="border border-black rounded-lg h-14 bg-white"
                      />
                    )}
                  />
                </div>
              <div className="space-y-2">
                <label className="block text-xs text-black uppercase">
                  Message *
                </label>
                <div className="border border-black rounded-lg overflow-hidden bg-white">
                  <Controller
                    name="description"
                    control={control}
                    rules={{ required: "Message is required" }}
                    render={({ field }) => (
                      <RichTextEditor
                        value={field.value || ""}
                        onChange={field.onChange}
                        placeholder="Type your response..."
                      />
                    )}
                  />
                </div>
              </div>
            </section>

            {/* Metrics Section */}
            <section className="space-y-6">
              {selectedType !== "DETAILING" && (
                <div className="flex items-center gap-4 border-b border-black pb-4">
                  <div className="w-1.5 h-6 bg-[#6bbd45] rounded-full" />
                  <h3 className="text-lg text-black uppercase">Tonnage & Documentation</h3>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {selectedType !== "DETAILING" && (
                  <>
                    <div className="space-y-2">
                      <label className="block text-xs text-black uppercase">
                        Total Tonnage (With Connection)
                      </label>
                      <Input
                        {...register("totalTonnageWithConnection")}
                        placeholder="e.g. 150 MT"
                        className="h-14 border-black"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs text-black uppercase">
                        Total Tonnage (Without Connection)
                      </label>
                      <Input
                        {...register("totalTonnageWithoutConnection")}
                        placeholder="e.g. 130 MT"
                        className="h-14 border-black"
                      />
                    </div>
                    <div className="md:col-span-2 space-y-2">
                      <label className="block text-xs text-black uppercase">
                        Page Numbers
                      </label>
                      <div className="border border-black rounded-lg overflow-hidden bg-white">
                        <Controller
                          name="PageNumbers"
                          control={control}
                          render={({ field }) => (
                            <RichTextEditor
                              value={field.value || ""}
                              onChange={field.onChange}
                              placeholder="e.g. 1-12"
                              height={150}
                            />
                          )}
                        />
                      </div>
                    </div>
                  </>
                )}

              
              </div>
            </section>

            {/* Attachments Section */}
            <section className="space-y-6">
              <div className="flex items-center gap-4 border-b border-black pb-4">
                <div className="w-1.5 h-6 bg-[#6bbd45] rounded-full" />
                <h3 className="text-lg text-black uppercase">Attachments & Links</h3>
              </div>

              <div className="space-y-2">
                <label className="block text-xs text-black uppercase">
                  Optional Link
                </label>
                <Input
                  {...register("link")}
                  placeholder="Paste URL if any"
                  className="h-14 border-black"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs text-black uppercase">
                  Attach Files
                </label>
                <div className="bg-white rounded-lg border border-black p-4">
                  <Controller
                    name="files"
                    control={control}
                    render={() => (
                      <MultipleFileUpload
                        onFilesChange={setFiles}
                        initialFiles={files}
                      />
                    )}
                  />
                </div>
              </div>
            </section>

            {/* Form Footer */}
            <div className="pt-10 flex justify-center border-t border-black/10">
              <button
                type="submit"
                disabled={loading}
                className="w-full max-w-2xl py-5 bg-green-50 text-black border-2 border-green-700/80 rounded-lg text-sm uppercase hover:bg-green-100 transition-all duration-500 shadow-xl active:scale-95 flex items-center justify-center gap-4 disabled:opacity-50"
              >
                {loading ? "Processing..." : "Submit Response"}
              </button>
            </div>
          </form>
        </div>
      </div>

      <ProposalPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        proposalHtml={proposalHtml}
        proposalId={activeProposalId}
        onPrint={handlePrint}
      />

      <ProposalEditorModal
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        initialHtml={proposalHtml}
        proposalId={activeProposalId}
        onSave={(updatedHtml) => {
          setProposalHtml(updatedHtml);
          setHasCustomProposalEdits(true);
          setIsEditorOpen(false);
          toast.success(
            "Proposal changes saved. Click 'Generate & Attach as PDF' to update the attachment.",
          );
        }}
        onResetToTemplate={() => {
          const fresh = generateProposalHtml(selectedEstimation, pricingItems);
          setProposalHtml(fresh);
          setHasCustomProposalEdits(false);
          toast.info("Proposal reset to estimation template.");
          return fresh;
        }}
      />
    </div>
  );
};

export default ResponseModal;
