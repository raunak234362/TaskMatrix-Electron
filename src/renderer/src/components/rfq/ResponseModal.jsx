import React, { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { useForm, Controller } from "react-hook-form";
import { toast } from "react-toastify";
import MultipleFileUpload from "../fields/MultipleFileUpload";
import Service from "../../api/Service";
import {
  CheckCircle2,
  Eye,
  Paperclip,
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
  buildBillingCycleHtml,
  buildExtraWorkRateHtml,
  buildProposalPdfFilename,
  buildStandaloneProposalDocument,
  escapeHtmlText,
  estimateScopeBlockPx,
  extractScopeGroups,
  flattenScopeGroups,
  formatAcceptanceAccountLabel,
  formatCompactPct,
  renderScopeBlocksHtml,
  resolveFabricatorAccountName,
  resolveFabricatorBillingTerms,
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
  const selectedSubject = watch("subject");

  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [canAttachSavedPdf, setCanAttachSavedPdf] = useState(false);
  const [lastSavedProposalFile, setLastSavedProposalFile] = useState(null);
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const savedProposalPdfInputRef = useRef(null);
  const [rfqDetails, setRfqDetails] = useState(null);
  const [fabData, setFabData] = useState(null);
  const [fabAccountData, setFabAccountData] = useState(null);
  const accountLookupCacheRef = useRef(new Map());
  const reduxFabricators = useSelector(
    (state) => state.fabricatorInfo?.fabricatorData || [],
  );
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
    let active = true;
    const fetchRfqDetails = async () => {
      try {
        const res = await Service.GetRFQbyId(rfqId);
        if (res?.data && active) {
          setRfqDetails(res.data);
          const rfqFabId =
            res.data?.fabricatorId ||
            res.data?.fabricator?.id ||
            res.data?.fabricator?._id ||
            res.data?.sender?.fabricatorId ||
            res.data?.sender?.fabricator?.id ||
            res.data?.sender?.fabricator?._id;
          if (rfqFabId) {
            try {
              const fabRes = await Service.GetFabricatorByID(rfqFabId);
              if (active && fabRes?.data) {
                setFabData(fabRes.data);
              }
            } catch (fabErr) {
              console.error("Error fetching fabricator data:", fabErr);
            }
          }
        }
      } catch (error) {
        console.error("Error fetching RFQ details in response modal:", error);
      }
    };
    if (rfqId) {
      fetchRfqDetails();
    }
    return () => {
      active = false;
    };
  }, [rfqId]);

  const [estimations, setEstimations] = useState([]);
  const [selectedEstimationId, setSelectedEstimationId] = useState("");
  const [selectedEstimation, setSelectedEstimation] = useState(null);
  const [proposalHtml, setProposalHtml] = useState("");
  const [hasCustomProposalEdits, setHasCustomProposalEdits] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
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
  const [billingCycleMode, setBillingCycleMode] = useState("both");
  const [billingCycleValues, setBillingCycleValues] = useState({
    approvalPercentage: "",
    fabricatPercentage: "",
    coPerHourPrice: "",
  });
  const [hasCustomBillingCycle, setHasCustomBillingCycle] = useState(false);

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

  const getFabricatorCandidates = (est, overrideFab = fabData) => {
    const fabId =
      overrideFab?.id ||
      overrideFab?._id ||
      est?.fabricatorId ||
      est?.fabricators?.id ||
      est?.fabricators?._id ||
      est?.fabricator?.id ||
      est?.fabricator?._id ||
      rfqDetails?.fabricatorId ||
      rfqDetails?.fabricator?.id ||
      rfqDetails?.sender?.fabricator?.id ||
      rfqDetails?.sender?.fabricatorId;

    const fabName =
      overrideFab?.fabName ||
      est?.fabricators?.fabName ||
      est?.fabricator?.fabName ||
      est?.fabricatorName ||
      rfqDetails?.fabricator?.fabName ||
      rfqDetails?.sender?.fabricator?.fabName ||
      rfqDetails?.fabricatorName ||
      "";

    const matchedReduxFab = reduxFabricators.find((f) => {
      const fId = f?.id ?? f?._id;
      if (fabId && fId !== undefined && String(fId) === String(fabId)) return true;
      if (fabName && f?.fabName && f.fabName.toLowerCase().trim() === fabName.toLowerCase().trim()) {
        return true;
      }
      return false;
    });

    return [
      overrideFab,
      fabData,
      matchedReduxFab,
      est?.fabricators,
      est?.fabricator,
      rfqDetails?.fabricator,
      rfqDetails?.sender?.fabricator,
    ].filter(Boolean);
  };

  const extractAccountRecord = (res, targetAccountId) => {
    const raw = res?.data?.data ?? res?.data ?? res;
    if (Array.isArray(raw)) {
      if (targetAccountId) {
        const matched = raw.find(
          (item) => String(item?._id || item?.id) === String(targetAccountId),
        );
        if (matched) return matched;
      }
      return raw[0] || null;
    }
    if (raw && typeof raw === "object" && Object.keys(raw).length > 0) {
      return raw;
    }
    return null;
  };

  const fetchLinkedFabricatorAccount = async (candidates) => {
    const valid = Array.isArray(candidates) ? candidates.filter(Boolean) : [];
    const inlineAccount = valid
      .flatMap((c) => [c?.account, c?.bankAccount, c?.accountInfo, c?.bankAccountInfo])
      .find((obj) => obj && typeof obj === "object" && !Array.isArray(obj));

    const accountId =
      valid
        .map(
          (c) =>
            c?.accountId ||
            c?.account_id ||
            c?.bankAccountId ||
            c?.account?._id ||
            c?.account?.id ||
            c?.bankAccount?._id ||
            c?.bankAccount?.id,
        )
        .find(Boolean) || "";
    const fabId =
      valid
        .map((c) => c?.id || c?._id || c?.fabricatorId || c?.fabricatorID)
        .find(Boolean) || "";

    if (!accountId && !fabId) {
      return inlineAccount || null;
    }

    const lookupKey = `${accountId}::${fabId}`;
    if (accountLookupCacheRef.current.has(lookupKey)) {
      return accountLookupCacheRef.current.get(lookupKey);
    }

    const lookupPromise = (async () => {
      let response = null;
      if (accountId) {
        try {
          response = await Service.GetAccountById(accountId);
        } catch (err1) {
          console.warn("GetAccountById with accountId failed:", err1);
        }
      }
      if (!response && fabId) {
        try {
          response = await Service.GetAccountById(fabId);
        } catch (err2) {
          console.warn("GetAccountById with fabId failed:", err2);
        }
      }
      if (!response && accountId) {
        try {
          response = await Service.GetBankAccountById(accountId);
        } catch (err3) {
          console.warn("GetBankAccountById failed:", err3);
        }
      }
      if (!response && accountId) {
        try {
          const allRes = await Service.GetBankAccounts();
          const allRaw = allRes?.data?.data ?? allRes?.data ?? allRes;
          const list = Array.isArray(allRaw) ? allRaw : [];
          const matched = list.find(
            (acct) => String(acct?._id || acct?.id) === String(accountId),
          );
          if (matched) response = { data: matched };
        } catch (err4) {
          console.warn("GetBankAccounts lookup failed:", err4);
        }
      }

      return extractAccountRecord(response, accountId) || inlineAccount || null;
    })();

    accountLookupCacheRef.current.set(lookupKey, lookupPromise);
    return lookupPromise;
  };

  const resolveDefaultBillingConfig = (est, overrideFab = fabData) => {
    const terms = resolveFabricatorBillingTerms(
      getFabricatorCandidates(est, overrideFab),
    );
    return {
      mode: terms.fabricatPercentage > 0 ? "both" : "approval",
      approvalPercentage: terms.approvalPctText,
      fabricatPercentage: terms.fabricatPctText,
      coPerHourPrice: terms.coRateShortText,
    };
  };

  const generateProposalHtml = (
    est,
    items,
    overrideFab = fabData,
    overrideBilling = null,
    overrideAccount = fabAccountData,
    overrideSubject = null,
  ) => {
    if (!est) return "";

    const fabSources = getFabricatorCandidates(est, overrideFab);
    const primaryFab = fabSources[0] || null;
    const acceptanceAccountHtml = formatAcceptanceAccountLabel(
      resolveFabricatorAccountName(fabSources, overrideAccount),
    );
    const {
      approvalPctText: defaultApprovalPctText,
      fabricatPctText: defaultFabricatPctText,
      coRateShortText: defaultCoRateText,
    } = resolveFabricatorBillingTerms(fabSources);

    const activeBilling = overrideBilling || {
      mode: billingCycleMode,
      approvalPercentage: billingCycleValues.approvalPercentage,
      fabricatPercentage: billingCycleValues.fabricatPercentage,
      coPerHourPrice: billingCycleValues.coPerHourPrice,
    };
    const billingMode = activeBilling.mode === "approval" ? "approval" : "both";
    const resolvedApprovalPctText = formatCompactPct(
      activeBilling.approvalPercentage,
      defaultApprovalPctText,
    );
    const resolvedFabricatPctText = formatCompactPct(
      activeBilling.fabricatPercentage,
      defaultFabricatPctText,
    );
    const resolvedCoRateText = formatCompactPct(
      activeBilling.coPerHourPrice,
      defaultCoRateText,
    );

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
    const proposalId = `WBT/${estimationNum}/${now.getFullYear()}`;

    const currency =
      est.fabricators?.currencyType ||
      primaryFab?.currencyType ||
      rfqDetails?.fabricator?.currencyType ||
      "USD";
    const currencySymbol = currency === "INR" ? "₹" : "$";

    const fabricatorName =
      est.fabricators?.fabName ||
      primaryFab?.fabName ||
      est.fabricatorName ||
      rfqDetails?.fabricator?.fabName ||
      rfqDetails?.sender?.fabricator?.fabName ||
      rfqDetails?.fabricatorName ||
      "Client Organization";

    const branch =
      est.fabricators?.branches?.find((b) => b.isHeadquarters) ||
      est.fabricators?.branches?.[0] ||
      primaryFab?.branches?.find((b) => b.isHeadquarters) ||
      primaryFab?.branches?.[0] ||
      rfqDetails?.fabricator?.branches?.find((b) => b.isHeadquarters) ||
      rfqDetails?.fabricator?.branches?.[0] ||
      null;

    const firstPoc =
      est.fabricators?.pointOfContact?.[0] ||
      primaryFab?.pointOfContact?.[0] ||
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

    const rawSubject =
      overrideSubject !== null ? overrideSubject : getValues("subject");
    const trimmedSubject = String(rawSubject || "").trim();
    const normalizedProject = String(projectName || "").trim().toLowerCase();
    const normalizedSubject = trimmedSubject.toLowerCase();
    const reLineText = !trimmedSubject
      ? projectName
      : normalizedProject && normalizedSubject.includes(normalizedProject)
        ? trimmedSubject
        : `${trimmedSubject}${/[:\-–—]$/.test(trimmedSubject) ? " " : " - "}${projectName}`;

    // Page 1 Header (Clean 3-column Letterhead matching reference layout)
    const page1HeaderHtml = `
      <div style="display: flex; justify-content: space-between; align-items: center; padding-bottom: 10px; margin-bottom: 14px; width: 100%; box-sizing: border-box;">
        <div style="display: flex; gap: 36px; font-size: 13px; line-height: 1.45; color: #4b5563; padding-top: 4px; text-transform: none;">
          <div>
            <div>19904 64th Ave</div>
            <div>Corcoran, MN 55340</div>
          </div>
          <div>
            <div>612-605-5833</div>
            <div style="color: #6bbd45; font-weight: 500;">www.whiteboardtec.com</div>
          </div>
        </div>
        <div style="display: flex; align-items: center; gap: 10px;">
          <img src="${resolvedLogos.main}" alt="Whiteboard Technologies" style="height: 88px; width: auto; object-fit: contain;" />
        </div>
      </div>
    `;

    // Compact running header on Pages 2+ matching reference layout
    const runningHeaderHtml = `
      <div style="font-size: 13px; line-height: 1.35; color: #374151; margin-bottom: 14px; text-transform: none;">
        <div style="font-weight: 500;">${escapeHtmlText(projectName)}</div>
        <div>${shortDate}</div>
      </div>
    `;

    const takeScopeChunk = (list, startIndex, maxPx) => {
      if (startIndex >= list.length) {
        return { chunk: [], nextIndex: startIndex, usedPx: 0 };
      }
      const chunk = [];
      let usedPx = 0;
      let idx = startIndex;
      while (idx < list.length) {
        const startsCategory =
          Boolean(list[idx].category) &&
          (idx === startIndex ||
            list[idx].groupIndex !== list[idx - 1]?.groupIndex);
        const itemPx =
          estimateScopeBlockPx(list[idx]) + (startsCategory ? 22 : 0);
        if (chunk.length > 0 && usedPx + itemPx > maxPx) break;
        chunk.push(list[idx]);
        usedPx += itemPx;
        idx += 1;
        if (usedPx >= maxPx) break;
      }
      return { chunk, nextIndex: idx, usedPx };
    };

    const effectiveScopeGroups = {
      inclusions: extractScopeGroups(est.inclusions),
      exclusions: extractScopeGroups(est.exclusions),
    };
    const inclusionItems = flattenScopeGroups(effectiveScopeGroups.inclusions);
    const exclusionItems = flattenScopeGroups(effectiveScopeGroups.exclusions);

    const selectedItems = items.filter((item) => item.selected);
    const pricingItemLines = selectedItems
      .map(
        (item) => `
          <p style="margin: 0 0 8px 0; font-size: 13px; line-height: 1.45; color: #374151; text-transform: none;">
            The price for <strong style="color: #111827;">${escapeHtmlText(item.label)}</strong> is ${currencySymbol} ${escapeHtmlText(item.price || "—")} ${escapeHtmlText(currency)}, and the duration is ${item.weeks ? `${escapeHtmlText(item.weeks)} weeks` : "not specified"}.
          </p>
        `,
      )
      .join("");

    const sectionHeadingStyle =
      "font-size: 13px; font-weight: 700; text-transform: uppercase; color: #111827; margin: 12px 0 5px 0; letter-spacing: 0.25px;";

    const renderPage = ({ pageNumber, totalPages, headerHtml, bodyHtml, breakBefore = false }) => `
      <div
        class="proposal-page"
        style="width: 210mm; min-height: 297mm; height: auto; background: #ffffff; padding: 16mm 20mm 24mm 20mm; box-shadow: 0 2px 12px rgba(0,0,0,0.12); font-family: 'Segoe UI', Arial, sans-serif; font-size: 13px; color: #1f2937; box-sizing: border-box; overflow: visible; position: relative; text-transform: none; letter-spacing: normal; ${breakBefore ? "page-break-before: always; break-before: page;" : ""}"
      >
        ${headerHtml}
        <div style="text-transform: none;">${bodyHtml}</div>
        <div style="position: absolute; bottom: 8mm; left: 20mm; right: 20mm; display: flex; align-items: flex-end; justify-content: center; text-transform: none;">
          <div style="font-size: 13px; color: #374151; line-height: 1.2; text-align: center; text-transform: none;">
            Page ${pageNumber} of ${totalPages}
          </div>
          <div style="position: absolute; right: 0; bottom: 0; display: flex; align-items: center; gap: 8px;">
            <img src="${resolvedLogos.tandS}" alt="T&amp;S" style="height: 48px; width: auto; object-fit: contain;" />
            <img src="${resolvedLogos.aisc}" alt="AISC" style="height: 42px; width: auto; object-fit: contain;" />
          </div>
        </div>
      </div>
    `;

    const compensationScheduleHtml = `
      <!-- COMPENSATION & SCHEDULE -->
      <div class="proposal-upper" style="${sectionHeadingStyle}">COMPENSATION</div>
      <div style="margin: 8px 0 12px 0;">
        ${
          pricingItemLines ||
          `<div style="font-size: 13px; line-height: 1.45; color: #6b7280; text-transform: none;">No pricing items selected</div>`
        }
      </div>
    `;

    const standardDeliverablesHtml = `
      <!-- OUR STANDARD DELIVERABLES -->
      <div class="proposal-upper" style="${sectionHeadingStyle} margin-top: 8px;">OUR STANDARD DELIVERABLES</div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 6px; align-items: start;">
        <ul style="list-style-type: disc; margin: 2px 0 0 0; padding-left: 18px; font-size: 13px; line-height: 1.45; color: #374151; text-transform: none;">
          <li style="margin-bottom: 2px; text-transform: none;">Erection drawings</li>
          <li style="margin-bottom: 2px; text-transform: none;">Shop drawings.</li>
          <li style="margin-bottom: 2px; text-transform: none;">Embed plan</li>
          <li style="margin-bottom: 2px; text-transform: none;">ABMs for columns, beam</li>
        </ul>
        <ul style="list-style-type: disc; margin: 2px 0 0 0; padding-left: 18px; font-size: 13px; line-height: 1.45; color: #374151; text-transform: none;">
          <li style="margin-bottom: 2px; text-transform: none;">DSTV, KSS files</li>
          <li style="margin-bottom: 2px; text-transform: none;">Bolt lists</li>
          <li style="margin-bottom: 2px; text-transform: none;">ISO View of the job model</li>
        </ul>
      </div>
      <p style="margin: 10px 0 0 0; font-size: 13px; line-height: 1.45; color: #1f2937; text-align: justify; text-transform: none;">
        If you have any questions regarding this proposal, please contact Rajeshwari at your convenience by email at <a href="mailto:raj@whiteboardtec.com" style="color: #6bbd45; text-decoration: underline; text-transform: none;">raj@whiteboardtec.com</a> or by phone at <strong>612-605-5833</strong>. We look forward to working with you on this project.
      </p>
    `;

    const page1IntroHtml = `
      <!-- Date & Client Address Block -->
      <div style="font-size: 13px; line-height: 1.42; color: #1f2937; margin-bottom: 10px; text-transform: none;">
        <div style="margin-bottom: 10px;">${formattedFullDate}</div>
        <div>
          <div>${escapeHtmlText(clientContact)}</div>
          <div style="font-weight: 600; color: #111827;">${escapeHtmlText(fabricatorName)}</div>
          ${branchStreet ? `<div>${escapeHtmlText(branchStreet)}</div>` : ""}
          ${branchCityStateZip ? `<div>${escapeHtmlText(branchCityStateZip)}</div>` : ""}
        </div>
      </div>

      <!-- Re: Subject & Proposal ID Line -->
      <div style="display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; text-transform: none;">
        <div style="font-size: 13px; color: #111827;"><strong>Re: ${escapeHtmlText(reLineText)}</strong></div>
        <div style="font-size: 13px; color: #4b5563;">Proposal ID: ${escapeHtmlText(proposalId)}</div>
      </div>

      <!-- Salutation & Intro Paragraph -->
      <div style="font-size: 13px; line-height: 1.45; color: #1f2937; margin-bottom: 10px; text-transform: none;">
        <div style="margin-bottom: 2px;">Dear ${escapeHtmlText(clientContact)},</div>
        <p style="margin: 0; font-size: 13px; line-height: 1.45; text-align: justify;">
          We are pleased to propose the following Agreement to provide structural steel detailing services on the above-referenced project. This agreement can be accepted within 30 days of the date hereof.
        </p>
      </div>

      ${compensationScheduleHtml}
    `;

    // Dynamically lay out Page 1 (Compensation & Schedule above Scope of Work, followed by Our Standard Deliverables below Scope of Work)
    const estimateScopeListPx = (list) =>
      list.reduce(
        (sum, item, index) =>
          sum +
          estimateScopeBlockPx(item) +
          (item.category &&
          (index === 0 || item.groupIndex !== list[index - 1]?.groupIndex)
            ? 22
            : 0),
        0,
      );
    const totalIncPx = estimateScopeListPx(inclusionItems);
    const totalExcPx = estimateScopeListPx(exclusionItems);
    const compRowCount = Math.max(1, selectedItems.length);
    const deliverablesBlockPx = 160;
    const page1AvailScopeOnlyPx = Math.max(0, 496 - compRowCount * 30);
    const page1AvailScopeWithDeliverablesPx = Math.max(0, page1AvailScopeOnlyPx - deliverablesBlockPx);

    const frontPages = [];

    if (
      totalIncPx + totalExcPx <= page1AvailScopeWithDeliverablesPx
    ) {
      // Standard case: Compensation & Schedule, Scope of Work, and Standard Deliverables all fit cleanly on Page 1
      frontPages.push({
        headerHtml: page1HeaderHtml,
        breakBefore: false,
        bodyHtml: `
          ${page1IntroHtml}
          <!-- SCOPE OF WORK -->
          <div class="proposal-upper" style="${sectionHeadingStyle}">SCOPE OF WORK</div>
          <div style="display: block; margin-bottom: 8px;">
            <div style="min-width: 0; margin-bottom: 10px;">
              <div style="font-size: 13px; line-height: 1.2; font-weight: 700; color: #111827; margin-bottom: 4px;">Inclusions:</div>
              ${renderScopeBlocksHtml(inclusionItems)}
            </div>
            <div style="min-width: 0;">
              <div style="font-size: 13px; line-height: 1.2; font-weight: 700; color: #111827; margin-bottom: 4px;">Exclusions:</div>
              ${renderScopeBlocksHtml(exclusionItems)}
            </div>
          </div>
          ${standardDeliverablesHtml}
        `,
      });
    } else {
      // Overflow case: place Scope of Work below Compensation on Page 1, continue if needed, then place Standard Deliverables below Scope of Work
      let incIdx = 0;
      let excIdx = 0;
      let startedScopeOnPage1 = page1AvailScopeOnlyPx >= 84;
      let hasRenderedInclusions = false;
      let hasRenderedExclusions = false;

      if (startedScopeOnPage1) {
        const firstInc = takeScopeChunk(inclusionItems, 0, page1AvailScopeOnlyPx);
        const firstIncUsedPx = firstInc.usedPx;
        const exclusionsAvailPx =
          firstInc.nextIndex >= inclusionItems.length
            ? Math.max(
                0,
                page1AvailScopeOnlyPx -
                  firstIncUsedPx -
                    (firstInc.chunk.length > 0 ? 24 : 0) -
                    (exclusionItems.length > 0 ? 24 : 0),
              )
            : 0;
        const firstExc =
          exclusionsAvailPx > 0
            ? takeScopeChunk(exclusionItems, 0, exclusionsAvailPx)
            : { chunk: [], nextIndex: 0 };
        incIdx = firstInc.nextIndex;
        excIdx = firstExc.nextIndex;
        hasRenderedInclusions = firstInc.chunk.length > 0;
        hasRenderedExclusions = firstExc.chunk.length > 0;

        frontPages.push({
          headerHtml: page1HeaderHtml,
          breakBefore: false,
          bodyHtml: `
            ${page1IntroHtml}
            <!-- SCOPE OF WORK -->
            <div class="proposal-upper" style="${sectionHeadingStyle}">SCOPE OF WORK</div>
            <div style="display: block; margin-bottom: 8px;">
              ${
                firstInc.chunk.length > 0 || exclusionItems.length === 0
                  ? `<div style="min-width: 0; margin-bottom: 10px;">
                      <div style="font-size: 13px; line-height: 1.2; font-weight: 700; color: #111827; margin-bottom: 4px;">Inclusions:</div>
                      ${renderScopeBlocksHtml(firstInc.chunk)}
                    </div>`
                  : ""
              }
              ${
                firstExc.chunk.length > 0
                  ? `<div style="min-width: 0;">
                      <div style="font-size: 13px; line-height: 1.2; font-weight: 700; color: #111827; margin-bottom: 4px;">Exclusions:</div>
                      ${renderScopeBlocksHtml(firstExc.chunk)}
                    </div>`
                  : ""
              }
            </div>
          `,
        });
      } else {
        frontPages.push({
          headerHtml: page1HeaderHtml,
          breakBefore: false,
          bodyHtml: page1IntroHtml,
        });
      }

      let placedDeliverables = false;
      const contPageMaxScopePx = 860;

      while (incIdx < inclusionItems.length || excIdx < exclusionItems.length) {
        const nextInc = takeScopeChunk(inclusionItems, incIdx, contPageMaxScopePx);
        const inclusionUsedPx = nextInc.usedPx;
        incIdx = nextInc.nextIndex;

        const exclusionsAvailPx =
          incIdx >= inclusionItems.length
            ? Math.max(
                0,
                contPageMaxScopePx -
                  inclusionUsedPx -
                  (nextInc.chunk.length > 0 ? 24 : 0) -
                  (excIdx < exclusionItems.length ? 24 : 0),
              )
            : 0;
        const nextExc =
          exclusionsAvailPx > 0
            ? takeScopeChunk(exclusionItems, excIdx, exclusionsAvailPx)
            : { chunk: [], nextIndex: excIdx };
        const exclusionUsedPx = nextExc.usedPx;
        excIdx = nextExc.nextIndex;

        const sectionTitle = startedScopeOnPage1 ? "" : "SCOPE OF WORK";
        startedScopeOnPage1 = true;
        const isLastScopePage =
          incIdx >= inclusionItems.length && excIdx >= exclusionItems.length;
        const sectionHeadingsPx =
          (nextInc.chunk.length > 0 ? 24 : 0) +
          (nextExc.chunk.length > 0 ? 24 : 0);
        const usedPx = inclusionUsedPx + exclusionUsedPx + sectionHeadingsPx;
        const canFitDeliverables =
          isLastScopePage && usedPx <= contPageMaxScopePx - deliverablesBlockPx - 20;
        if (canFitDeliverables) placedDeliverables = true;

        const incHeading = hasRenderedInclusions
          ? "Inclusions (cont.):"
          : "Inclusions:";
        const excHeading = hasRenderedExclusions
          ? "Exclusions (cont.):"
          : "Exclusions:";
        if (nextInc.chunk.length > 0) hasRenderedInclusions = true;
        if (nextExc.chunk.length > 0) hasRenderedExclusions = true;

        frontPages.push({
          headerHtml: runningHeaderHtml,
          breakBefore: true,
          bodyHtml: `
            ${sectionTitle ? `<div class="proposal-upper" style="${sectionHeadingStyle} margin-top: 0;">${sectionTitle}</div>` : ""}
            ${
              nextInc.chunk.length > 0
                ? `<div style="display: block; margin-bottom: 10px;">
                    <div style="font-size: 13px; line-height: 1.2; font-weight: 700; color: #111827; margin-bottom: 4px;">${incHeading}</div>
                    ${renderScopeBlocksHtml(nextInc.chunk)}
                  </div>`
                : ""
            }
            ${
              nextExc.chunk.length > 0
                ? `<div style="display: block; margin-bottom: 10px;">
                    <div style="font-size: 13px; line-height: 1.2; font-weight: 700; color: #111827; margin-bottom: 4px;">${excHeading}</div>
                    ${renderScopeBlocksHtml(nextExc.chunk)}
                  </div>`
                : ""
            }
            ${canFitDeliverables ? standardDeliverablesHtml : ""}
          `,
        });
      }

      if (!placedDeliverables) {
        frontPages.push({
          headerHtml: runningHeaderHtml,
          breakBefore: true,
          bodyHtml: standardDeliverablesHtml,
        });
      }
    }

    const provisionItemStyle =
      "font-size: 13px; line-height: 1.38; color: #1f2937; text-align: justify; margin-bottom: 6px; text-transform: none;";

    const contractAcceptancePageBody = `
      <div style="break-inside: avoid; page-break-inside: avoid;">
        <!-- Signature Block -->
        <div style="font-size: 13px; line-height: 1.4; color: #1f2937; margin-bottom: 14px; text-transform: none;">
          <div style="margin-bottom: 14px;">Sincerely,</div>
          <div style="font-weight: 700; font-size: 13px; color: #111827;">Rajeshwari Vishal Khandappanavar</div>
          <div style="color: #4b5563;">President, Whiteboard Technologies</div>
        </div>

        <!-- Acceptance Section -->
        <div style="margin-bottom: 14px; text-transform: none;">
          <div style="font-size: 13px; color: #6bbd45; font-weight: 500; margin-bottom: 10px;">Acceptance</div>
          <div style="display: flex; justify-content: space-between; align-items: flex-start; font-size: 13px; color: #1f2937;">
            <div style="width: 56%;">
              <div style="display: flex; align-items: flex-end; gap: 6px;">
                <span>Signature:</span>
                <span style="flex: 1; border-bottom: 1px solid #374151; height: 14px; display: inline-block;"></span>
              </div>
              <div style="text-align: center; padding-left: 56px; margin-top: 3px; font-size: 13px;">${escapeHtmlText(clientContact)} — ${escapeHtmlText(fabricatorName)}</div>
            </div>
            <div style="width: 36%;">
              <div style="display: flex; align-items: flex-end; gap: 6px;">
                <span>Date:</span>
                <span style="flex: 1; border-bottom: 1px solid #374151; height: 14px; display: inline-block;"></span>
              </div>
            </div>
          </div>
          <div style="font-size: 13px; line-height: 1.35; font-style: italic; color: #374151; margin-top: 6px;">
            By signing above, the Client and ${acceptanceAccountHtml} acknowledge that they have read, understood, and agree to the Contract Provisions set forth below as part of the Agreement.
          </div>
        </div>
      </div>

      <!-- CONTRACT PROVISIONS (Existing Proposal Terms and Conditions) -->
      <div class="proposal-upper" style="font-size: 13px; color: #6bbd45; font-weight: 700; text-transform: uppercase; margin: 0 0 8px 0; letter-spacing: 0.3px;">
        CONTRACT PROVISIONS
      </div>
      <ol style="margin: 0; padding-left: 16px; list-style-type: decimal; font-size: 13px; line-height: 1.38; color: #1f2937; text-transform: none;">
        <li style="${provisionItemStyle}">
          <strong>Original Subcontract Bid Documents:</strong> The full and complete extent of the original subcontract bid documents is given at the time of bidding.
        </li>
        <li style="${provisionItemStyle}">
          <strong>Original Subcontract Scope:</strong> The full and complete extent of the original subcontract work scope is given above in this proposal.
        </li>
        <li style="${provisionItemStyle}">
          <strong>Billing Cycle:</strong> ${buildBillingCycleHtml({
            mode: billingMode,
            approvalPctText: resolvedApprovalPctText,
            fabricatPctText: resolvedFabricatPctText,
          })}
        </li>
        <li style="${provisionItemStyle}">
          <strong>Extra Work Rate:</strong> ${buildExtraWorkRateHtml({
            currencySymbol,
            coRateShortText: resolvedCoRateText,
          })}
        </li>
        <li style="${provisionItemStyle}">
          <strong>Purchase Orders &amp; Payments:</strong> All Purchase Orders and Payments should be made to Whiteboard Technologies LLC, 1209 Orange Street, Wilmington, DE 19801.
        </li>
        <li style="${provisionItemStyle}">
          <strong>Cancellation or Delay:</strong> If the project is canceled or delayed, the steel detailing firm will be paid for all material and labor expenditures plus a reasonable profit on all work that has been authorized by the Buyer and is complete as of the stoppage.
        </li>
        <li style="${provisionItemStyle}">
          <strong>Terms of Payment:</strong> Payment to the Steel Detailing firm is the express obligation of the Buyer and is not dependent upon &ldquo;the condition precedent&rdquo; of the Buyer receiving funds from other sources. Invoices will be submitted when the drawings are submitted for approval. Payment is to be made within 30 days after the Buyer&apos;s receipt of such invoice. Final payment shall be due within 30 days after substantial completion of the work by the detailing firm, less the value of any uncompleted work. An amount past due by these terms and conditions will be subject to a 14% per month service charge.
        </li>
        <li style="${provisionItemStyle}">
          <strong>Extra Work:</strong> Extra Work is to be considered which is defined in the NISD Industry Standard, Chapter 3. Charges for Extra Work shall be paid in the same manner and time frame as the original agreement.
        </li>
        <li style="${provisionItemStyle}">
          <strong>Backcharges:</strong> In the event of detailing errors and omissions, confirmed by the detailing firm, the detailing firm agrees to pay charges limited to 6% of the steel detailing price on this job. The buyer agrees to hold the detailing firm and its officers harmless of any litigation, the cost of direct labor, taxes, insurance and material costs and transportation needed to correct the deficiency. The detailing firm liability for damage to the buyer for any cause whatsoever and regardless of the form of action shall not exceed 6% of the amount paid by the buyer.
        </li>
        <li style="${provisionItemStyle}">
          <strong>Schedule &amp; Delivery:</strong> Upon receipt of signed Purchase Order Whiteboard Technologies will perform detailing activities and deliver drawings as per the schedule above. The delivery schedule can be adjusted to suit customer needs. The delivery schedule is contingent on complete and correct design documents, drawings and specifications, and timely receipt of RFI answers (we require the RFI&apos;s to be addressed and answered within 48 hours to maintain the schedule; any delay in the RFI response will affect the delivery schedule). The delivery schedule may change if changes or revisions by customer are made during the project.
        </li>
      </ol>
    `;

    const allPages = [
      ...frontPages,
      { headerHtml: runningHeaderHtml, breakBefore: true, bodyHtml: contractAcceptancePageBody },
    ];

    const totalPages = allPages.length;

    return `
      <div
        class="proposal-doc-wrapper"
        style="background: #e5e7eb; padding: 16px 0; display: flex; flex-direction: column; align-items: center; gap: 24px; overflow-x: auto; box-sizing: border-box; font-family: 'Segoe UI', Arial, sans-serif; font-size: 13px; color: #1f2937; text-transform: none; letter-spacing: normal;"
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

  useEffect(() => {
    let active = true;
    const candidates = getFabricatorCandidates(selectedEstimation, fabData);
    fetchLinkedFabricatorAccount(candidates).then((resolvedAcct) => {
      if (active) {
        setFabAccountData(resolvedAcct);
      }
    });
    return () => {
      active = false;
    };
  }, [fabData, selectedEstimation, rfqDetails, reduxFabricators]);

  useEffect(() => {
    if (!selectedEstimation) return;
    const activeBilling = hasCustomBillingCycle
      ? {
          mode: billingCycleMode,
          approvalPercentage: billingCycleValues.approvalPercentage,
          fabricatPercentage: billingCycleValues.fabricatPercentage,
          coPerHourPrice: billingCycleValues.coPerHourPrice,
        }
      : resolveDefaultBillingConfig(selectedEstimation, fabData);

    if (!hasCustomBillingCycle) {
      setBillingCycleMode(activeBilling.mode);
      setBillingCycleValues({
        approvalPercentage: activeBilling.approvalPercentage,
        fabricatPercentage: activeBilling.fabricatPercentage,
        coPerHourPrice: activeBilling.coPerHourPrice,
      });
    }

    if (!hasCustomProposalEdits) {
      setProposalHtml(
        generateProposalHtml(
          selectedEstimation,
          pricingItems,
          fabData,
          activeBilling,
          fabAccountData,
          selectedSubject,
        ),
      );
    }
  }, [
    fabData,
    fabAccountData,
    rfqDetails,
    resolvedLogos,
    selectedSubject,
  ]);

  const handleEstimationChange = async (estId) => {
    setSelectedEstimationId(estId);
    setLastSavedProposalFile(null);
    setCanAttachSavedPdf(false);
    if (!estId) {
      setSelectedEstimation(null);
      setProposalHtml("");
      setHasCustomProposalEdits(false);
      setLastSavedProposalFile(null);
      setCanAttachSavedPdf(false);
      setBillingCycleMode("both");
      setBillingCycleValues({
        approvalPercentage: "",
        fabricatPercentage: "",
        coPerHourPrice: "",
      });
      setHasCustomBillingCycle(false);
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

      let activeFab = fabData;
      const estFabId =
        est?.fabricatorId ||
        est?.fabricators?.id ||
        est?.fabricators?._id ||
        est?.fabricator?.id ||
        est?.fabricator?._id;
      const currentFabId = activeFab?.id || activeFab?._id;
      if (estFabId && (!currentFabId || String(currentFabId) !== String(estFabId))) {
        try {
          const fabRes = await Service.GetFabricatorByID(estFabId);
          if (fabRes?.data) {
            activeFab = fabRes.data;
            setFabData(fabRes.data);
          }
        } catch (fabErr) {
          console.error("Error fetching estimation fabricator data:", fabErr);
        }
      }

      const initialBilling = resolveDefaultBillingConfig(est, activeFab);
      setBillingCycleMode(initialBilling.mode);
      setBillingCycleValues({
        approvalPercentage: initialBilling.approvalPercentage,
        fabricatPercentage: initialBilling.fabricatPercentage,
        coPerHourPrice: initialBilling.coPerHourPrice,
      });
      setHasCustomBillingCycle(false);

      const activeAccount = await fetchLinkedFabricatorAccount(
        getFabricatorCandidates(est, activeFab),
      );
      setFabAccountData(activeAccount);

      setSelectedEstimation(est);
      const nextProposalHtml = generateProposalHtml(
        est,
        pricingItems,
        activeFab,
        initialBilling,
        activeAccount,
        null,
      );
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

  const regenerateProposalWithBilling = (nextBilling, nextItems = pricingItems) => {
    if (!selectedEstimation) return;
    const nextProposalHtml = generateProposalHtml(
      selectedEstimation,
      nextItems,
      fabData,
      nextBilling,
      fabAccountData,
      selectedSubject,
    );
    setProposalHtml(nextProposalHtml);
    setHasCustomProposalEdits(false);
  };

  const handleBillingCycleModeChange = (nextMode) => {
    setBillingCycleMode(nextMode);
    setHasCustomBillingCycle(true);
    regenerateProposalWithBilling({
      mode: nextMode,
      approvalPercentage: billingCycleValues.approvalPercentage,
      fabricatPercentage: billingCycleValues.fabricatPercentage,
      coPerHourPrice: billingCycleValues.coPerHourPrice,
    });
  };

  const handleBillingCycleValueChange = (field, value) => {
    const updatedValues = { ...billingCycleValues, [field]: value };
    setBillingCycleValues(updatedValues);
    setHasCustomBillingCycle(true);
    regenerateProposalWithBilling({
      mode: billingCycleMode,
      ...updatedValues,
    });
  };

  const handlePricingItemChange = (
    index,
    field,
    value,
  ) => {
    const updatedItems = [...pricingItems];
    updatedItems[index] = { ...updatedItems[index], [field]: value };
    setPricingItems(updatedItems);

    regenerateProposalWithBilling(
      {
        mode: billingCycleMode,
        approvalPercentage: billingCycleValues.approvalPercentage,
        fabricatPercentage: billingCycleValues.fabricatPercentage,
        coPerHourPrice: billingCycleValues.coPerHourPrice,
      },
      updatedItems,
    );
  };

  const handlePrint = () => {
    if (!proposalHtml) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.warning("Popup blocked. Please allow popups to print the proposal.");
      return;
    }

    printWindow.addEventListener(
      "afterprint",
      () => {
        setCanAttachSavedPdf(true);
        toast.info("Print dialog closed. You can attach the saved PDF from the preview.");
        printWindow.close();
      },
      { once: true },
    );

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
          }, 500);
        };
      </script></body>`,
    );

    printWindow.document.write(standaloneDoc);
    printWindow.document.close();
  };

  const attachProposalFileObject = (file) => {
    if (!file) return;
    file.isGeneratedProposal = true;
    setFiles((prev) => [
      file,
      ...prev.filter((existing) => !existing?.isGeneratedProposal),
    ]);
    setCanAttachSavedPdf(false);
    setIsPreviewOpen(false);
    toast.success(`Attached ${file.name} to response files.`);
  };

  const handleSaveProposalPdf = async () => {
    if (!proposalHtml || isSavingPdf) return;
    if (
      selectedEstimationId &&
      String(billingCycleValues.coPerHourPrice ?? "").trim() === ""
    ) {
      toast.error("Please enter Extra Work Rate (/hour).");
      return;
    }

    if (typeof window.api?.saveProposalPdf === "function") {
      try {
        setIsSavingPdf(true);
        const standaloneDoc = buildStandaloneProposalDocument(
          proposalHtml,
          `Proposal - ${selectedEstimation?.projectName || rfqDetails?.projectName || "Proposal"}`,
          window.location.href,
        );
        const suggestedFilename = buildProposalPdfFilename(
          selectedEstimation?.estimationNumber || rfqDetails?.projectNumber || "EST",
          selectedEstimation?.projectName || rfqDetails?.projectName || "Project",
        );

        const result = await window.api.saveProposalPdf({
          html: standaloneDoc,
          filename: suggestedFilename,
        });

        if (result?.canceled) return;
        if (!result?.success || !result?.base64) {
          throw new Error(result?.error || "Failed to save proposal PDF.");
        }

        const binaryStr = window.atob(result.base64);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i += 1) {
          bytes[i] = binaryStr.charCodeAt(i);
        }

        const pdfFile = new File(
          [bytes],
          result.fileName || suggestedFilename,
          { type: "application/pdf" },
        );
        pdfFile.isGeneratedProposal = true;

        setLastSavedProposalFile(pdfFile);
        setCanAttachSavedPdf(true);
        if (result.filePath && navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(result.filePath).catch(() => {});
        }
        toast.success(
          `Saved ${pdfFile.name} & copied path to clipboard. Click Attach Saved PDF or close preview to attach.`,
        );
      } catch (error) {
        console.error("Failed to save proposal PDF:", error);
        toast.error(error?.message || "Failed to save proposal PDF.");
      } finally {
        setIsSavingPdf(false);
      }
      return;
    }

    handlePrint();
  };

  const handleAttachSavedProposalPdf = () => {
    if (lastSavedProposalFile && !attachedProposalFile) {
      attachProposalFileObject(lastSavedProposalFile);
      return;
    }
    savedProposalPdfInputRef.current?.click();
  };

  const handleSavedProposalPdfSelected = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Please choose a PDF file.");
      return;
    }

    attachProposalFileObject(file);
  };

  // Submit Handler
  const onSubmit = async (data) => {
    if (selectedEstimationId && String(billingCycleValues.coPerHourPrice ?? "").trim() === "") {
      toast.error("Please enter Extra Work Rate (/hour).");
      return;
    }
    let success = false;
    try {
      setLoading(true);
      const submissionFiles = files;

      const userId = sessionStorage.getItem("userId") || ""; // assuming userId stored in session
      const userRole = sessionStorage.getItem("userRole")?.toLowerCase() || "";

      const payload = {
        ...data,
        rfqId,
        userId,
        parentResponseId: data.parentResponseId || "",
        files: submissionFiles,
      };
      console.log(payload);

      // Convert to FormData
      const rawSubject = String(payload.subject || "").trim();
      const resolvedProjectName = String(
        selectedEstimation?.projectName || rfqDetails?.projectName || "",
      ).trim();
      const fullSubject =
        resolvedProjectName &&
        rawSubject &&
        !rawSubject.toLowerCase().includes(resolvedProjectName.toLowerCase())
          ? `${rawSubject}${/[:\-–—]$/.test(rawSubject) ? " " : " - "}${resolvedProjectName}`
          : rawSubject || resolvedProjectName;

      const formData = new FormData();
      formData.append("rfqId", payload.rfqId);
      formData.append("subject", fullSubject);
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

      if (submissionFiles.length > 0) {
        submissionFiles.forEach((file) => formData.append("files", file));
      }

      const fabricatorName = rfqDetails?.fabricator?.fabName || rfqDetails?.sender?.fabricator?.fabName || rfqDetails?.fabricatorName || "";
      const rfqProjectName = rfqDetails?.projectName || "";
      await Service.addResponse(formData, rfqId, fabricatorName, rfqProjectName);

      reset();
      setFiles([]);
      setSelectedEstimationId("");
      setSelectedEstimation(null);
      setFabAccountData(null);
      accountLookupCacheRef.current.clear();
      setProposalHtml("");
      setHasCustomProposalEdits(false);
      setLastSavedProposalFile(null);
      setCanAttachSavedPdf(false);
      setBillingCycleMode("both");
      setBillingCycleValues({
        approvalPercentage: "",
        fabricatPercentage: "",
        coPerHourPrice: "",
      });
      setHasCustomBillingCycle(false);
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

  const activeProjectName = String(
    selectedEstimation?.projectName || rfqDetails?.projectName || "",
  ).trim();
  const activeProposalId = getProposalId(selectedEstimation);
  const attachedProposalFile = files.find((f) => f?.isGeneratedProposal);
  const activeFabSources = selectedEstimation
    ? getFabricatorCandidates(selectedEstimation, fabData)
    : [];
  const activeBillingTerms = resolveFabricatorBillingTerms(activeFabSources);
  const activeCurrencySymbol =
    (selectedEstimation?.fabricators?.currencyType ||
      activeFabSources[0]?.currencyType ||
      rfqDetails?.fabricator?.currencyType ||
      "USD") === "INR"
      ? "₹"
      : "$";
  const previewBillingHtml = buildBillingCycleHtml({
    mode: billingCycleMode,
    approvalPctText: formatCompactPct(
      billingCycleValues.approvalPercentage,
      activeBillingTerms.approvalPctText,
    ),
    fabricatPctText: formatCompactPct(
      billingCycleValues.fabricatPercentage,
      activeBillingTerms.fabricatPctText,
    ),
  });
  const previewExtraWorkRateHtml = buildExtraWorkRateHtml({
    currencySymbol: activeCurrencySymbol,
    coRateShortText: formatCompactPct(
      billingCycleValues.coPerHourPrice,
      activeBillingTerms.coRateShortText,
    ),
  });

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
            {/* Response Details Section */}
            <section className="space-y-6">
              <div className="flex items-center gap-4 border-b border-black pb-4">
                <div className="w-1.5 h-6 bg-[#6bbd45] rounded-full" />
                <h3 className="text-lg text-black uppercase">Response Details</h3>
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
                    <div className="flex items-center w-full h-14 border border-black rounded-md bg-white px-3 gap-2 focus-within:ring-2 focus-within:ring-blue-500 focus-within:ring-offset-2 transition duration-200">
                      <input
                        type="text"
                        {...field}
                        value={field.value || ""}
                        placeholder={
                          activeProjectName
                            ? "Write prefix before project name (e.g. PROPOSAL FOR DESIGN AND DETAILING:)"
                            : "Enter subject..."
                        }
                        className="flex-1 min-w-0 bg-transparent text-sm text-gray-700 placeholder-gray-400 focus:outline-none"
                      />
                      {activeProjectName && (
                        <span className="shrink-0 px-3 py-1 rounded bg-gray-100 border border-gray-300 text-xs font-semibold text-black uppercase whitespace-nowrap">
                          {activeProjectName}
                        </span>
                      )}
                    </div>
                  )}
                />
              </div>

              <div className="space-y-2">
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
                        { label: "DETAILING", value: "DETAILING" },
                      ]}
                      value={field.value}
                      onChange={(_, val) => field.onChange(val)}
                      placeholder="Select Type"
                      className="border border-black rounded-lg h-14 bg-white"
                    />
                  )}
                />
              </div>
            </section>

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
                    ) : lastSavedProposalFile ? (
                      <p className="text-xs font-semibold text-green-800 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#6bbd45] shrink-0" />
                        Saved PDF ready: {lastSavedProposalFile.name}. Click{" "}
                        <strong>Attach Saved PDF</strong> to attach it.
                      </p>
                    ) : (
                      <p className="text-xs text-gray-600">
                        Open <strong>View Full Proposal (PDF Preview)</strong>, click{" "}
                        <strong>Save PDF</strong> or <strong>Print</strong> to save it,
                        then close the preview and click <strong>Attach PDF</strong>.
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
                      onClick={handleAttachSavedProposalPdf}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#6bbd45] text-white border border-green-700 rounded-lg hover:bg-green-700 transition-all text-xs font-bold uppercase cursor-pointer shadow-sm"
                    >
                      <Paperclip className="w-4 h-4" />
                      {attachedProposalFile
                        ? "Replace Attached PDF"
                        : lastSavedProposalFile
                          ? "Attach Saved PDF"
                          : "Attach PDF"}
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

              {/* Billing Cycle Selection */}
              {selectedEstimationId && (
                <div className="bg-white p-6 rounded-xl border border-black space-y-5">
                  <div className="border-b border-black/10 pb-2">
                    <h3 className="text-sm text-black uppercase">
                      Billing Cycle
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label
                      className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                        billingCycleMode === "approval"
                          ? "border-[#6bbd45] bg-green-50/70"
                          : "border-black/20 hover:border-black/50 bg-white"
                      }`}
                    >
                      <input
                        type="radio"
                        name="billingCycleMode"
                        value="approval"
                        checked={billingCycleMode === "approval"}
                        onChange={() => handleBillingCycleModeChange("approval")}
                        className="w-4 h-4 accent-[#6bbd45] cursor-pointer"
                      />
                      <span className="text-sm font-medium text-black uppercase">
                        Approval %
                      </span>
                    </label>

                    <label
                      className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                        billingCycleMode === "both"
                          ? "border-[#6bbd45] bg-green-50/70"
                          : "border-black/20 hover:border-black/50 bg-white"
                      }`}
                    >
                      <input
                        type="radio"
                        name="billingCycleMode"
                        value="both"
                        checked={billingCycleMode === "both"}
                        onChange={() => handleBillingCycleModeChange("both")}
                        className="w-4 h-4 accent-[#6bbd45] cursor-pointer"
                      />
                      <span className="text-sm font-medium text-black uppercase">
                        Approval % &amp; Fabrication %
                      </span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-[10px] text-black uppercase opacity-60">
                        Approval (%) <span className="text-red-500">*</span>
                      </label>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        required
                        value={billingCycleValues.approvalPercentage}
                        onChange={(e) =>
                          handleBillingCycleValueChange(
                            "approvalPercentage",
                            e.target.value,
                          )
                        }
                        placeholder={activeBillingTerms.approvalPctText}
                        className="h-12 border-black"
                      />
                    </div>

                    {billingCycleMode === "both" && (
                      <div className="space-y-2 animate-in fade-in slide-in-from-left-4 duration-300">
                        <label className="block text-[10px] text-black uppercase opacity-60">
                          Fabrication (%) <span className="text-red-500">*</span>
                        </label>
                        <Input
                          type="number"
                          min="0"
                          max="100"
                          required
                          value={billingCycleValues.fabricatPercentage}
                          onChange={(e) =>
                            handleBillingCycleValueChange(
                              "fabricatPercentage",
                              e.target.value,
                            )
                          }
                          placeholder={activeBillingTerms.fabricatPctText}
                          className="h-12 border-black"
                        />
                      </div>
                    )}
                  </div>

                  <div
                    className="text-xs text-black/80 bg-gray-50 border border-black/15 rounded-lg px-4 py-3 leading-relaxed"
                    dangerouslySetInnerHTML={{
                      __html: `<strong>BILLING CYCLE:</strong> ${previewBillingHtml}`,
                    }}
                  />
                </div>
              )}

              {/* Extra Work Rate Selection */}
              {selectedEstimationId && (
                <div className="bg-white p-6 rounded-xl border border-black space-y-5">
                  <div className="border-b border-black/10 pb-2">
                    <h3 className="text-sm text-black uppercase">
                      Extra Work Rate
                    </h3>
                  </div>

                  <div className="space-y-2 max-w-md">
                    <label className="block text-[10px] text-black uppercase opacity-60">
                      Extra Work Rate ({activeCurrencySymbol}/hour) <span className="text-red-500">*</span>
                    </label>
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={billingCycleValues.coPerHourPrice}
                      onChange={(e) =>
                        handleBillingCycleValueChange(
                          "coPerHourPrice",
                          e.target.value,
                        )
                      }
                      placeholder={activeBillingTerms.coRateShortText}
                      className="h-12 border-black"
                    />
                  </div>

                  <div
                    className="text-xs text-black/80 bg-gray-50 border border-black/15 rounded-lg px-4 py-3 leading-relaxed"
                    dangerouslySetInnerHTML={{
                      __html: `<strong>EXTRA WORK RATE:</strong> ${previewExtraWorkRateHtml}`,
                    }}
                  />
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
        onSavePdf={handleSaveProposalPdf}
        onAttachSavedPdf={handleAttachSavedProposalPdf}
        canAttachSavedPdf={canAttachSavedPdf}
        isSavingPdf={isSavingPdf}
      />

      <input
        ref={savedProposalPdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={handleSavedProposalPdfSelected}
      />

      <ProposalEditorModal
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        initialHtml={proposalHtml}
        proposalId={activeProposalId}
        onSave={(updatedHtml) => {
          setProposalHtml(updatedHtml);
          setHasCustomProposalEdits(true);
          setLastSavedProposalFile(null);
          setIsEditorOpen(false);
          toast.success(
            "Proposal changes saved. Open preview to save PDF and attach it.",
          );
        }}
        onResetToTemplate={() => {
          const fresh = generateProposalHtml(
            selectedEstimation,
            pricingItems,
            fabData,
            null,
            fabAccountData,
            selectedSubject,
          );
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
