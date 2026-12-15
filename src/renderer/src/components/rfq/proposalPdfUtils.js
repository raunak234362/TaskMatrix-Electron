import html2canvas from "html2canvas";
import jsPDF from "jspdf";

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;

export const sanitizePdfFilenamePart = (val, fallback) =>
  String(val || fallback || "")
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "") || fallback;

export const buildProposalPdfFilename = (estimationNumber, projectName) => {
  const estPart = sanitizePdfFilenamePart(estimationNumber, "EST");
  const projPart = sanitizePdfFilenamePart(projectName, "Project");
  const estWithPrefix = estPart.toUpperCase().startsWith("WBT")
    ? estPart
    : `WBT-${estPart}`;
  return `Proposal_${estWithPrefix}_${projPart}.pdf`;
};

const toFiniteNumber = (val) => {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
};

/**
 * Resolve billing cycle percentages (approvalPercentage / fabricatPercentage)
 * and extra-work hourly rate (COPerHourPrice) from candidate fabricator objects.
 */
export const resolveFabricatorBillingTerms = (sources = []) => {
  const validSources = Array.isArray(sources) ? sources.filter(Boolean) : [];

  let approvalPct = 80;
  let fabricatPct = 20;

  for (const src of validSources) {
    const rawApp = toFiniteNumber(src?.approvalPercentage);
    const rawFab = toFiniteNumber(src?.fabricatPercentage);
    if ((rawApp !== null && rawApp > 0) || (rawFab !== null && rawFab > 0)) {
      if (rawApp !== null && rawFab === null) {
        approvalPct = rawApp;
        fabricatPct = rawApp <= 100 ? Number((100 - rawApp).toFixed(2)) : 0;
      } else if (rawFab !== null && rawApp === null) {
        fabricatPct = rawFab;
        approvalPct = rawFab <= 100 ? Number((100 - rawFab).toFixed(2)) : 0;
      } else {
        approvalPct = rawApp ?? 0;
        fabricatPct = rawFab ?? 0;
      }
      break;
    }
  }

  let coPerHourPrice = 50;
  for (const src of validSources) {
    const rawCo = toFiniteNumber(src?.COPerHourPrice);
    if (rawCo !== null && rawCo > 0) {
      coPerHourPrice = rawCo;
      break;
    }
  }

  const formatCompact = (val) =>
    Number.isInteger(val) ? String(val) : String(Number(val.toFixed(2)));

  return {
    approvalPercentage: approvalPct,
    fabricatPercentage: fabricatPct,
    approvalPctText: formatCompact(approvalPct),
    fabricatPctText: formatCompact(fabricatPct),
    coPerHourPrice,
    coRateShortText: formatCompact(coPerHourPrice),
    coRateTwoDecimalsText: coPerHourPrice.toFixed(2),
  };
};

export const formatCompactPct = (val, fallback = "") => {
  if (val === null || val === undefined || String(val).trim() === "") {
    return fallback;
  }
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(2)));
};

/**
 * Build the Billing Cycle HTML sentence for Proposal Terms & Conditions.
 * Omits the fabrication segment when only Approval % is selected.
 */
export const buildBillingCycleHtml = ({
  mode = "both",
  approvalPctText = "80",
  fabricatPctText = "20",
} = {}) => {
  const approvalPart = `<strong>${approvalPctText}%</strong> upon submission of shop drawings for approval`;
  return mode === "both"
    ? `${approvalPart} and <strong>${fabricatPctText}%</strong> upon submission of shop drawings for fabrication.`
    : `${approvalPart}.`;
};

/**
 * Build the separate Extra Work Rate HTML sentence for Proposal Terms & Conditions.
 */
export const buildExtraWorkRateHtml = ({
  currencySymbol = "$",
  coRateShortText = "50",
} = {}) =>
  `Extra work outside the original scope shall be billed at <strong>${currencySymbol}${coRateShortText}/hour</strong>.`;

export const escapeHtmlText = (str) =>
  String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/**
 * Resolve the linked contracting/account name from a fabricator or fetched account record.
 * Falls back to "Whiteboard Technologies LLC" when no account name is present.
 */
export const resolveFabricatorAccountName = (
  sources = [],
  accountData = null,
  fallback = "Whiteboard Technologies LLC",
) => {
  const validSources = Array.isArray(sources) ? sources.filter(Boolean) : [];
  const accountObjects = [
    accountData,
    ...validSources.flatMap((src) => [
      src?.account,
      src?.bankAccount,
      src?.accountInfo,
      src?.bankAccountInfo,
    ]),
  ].filter((obj) => obj && typeof obj === "object" && !Array.isArray(obj));

  for (const acct of accountObjects) {
    const candidate = [
      acct?.accountName,
      acct?.account_name,
      acct?.beneficiaryName,
      acct?.accountHolderName,
      acct?.account_holder_name,
      acct?.name,
      acct?.beneficiaryInfo,
    ].find((val) => typeof val === "string" && val.trim());
    if (candidate) return candidate.trim();
  }

  for (const src of validSources) {
    const candidate = [
      src?.accountName,
      src?.account_name,
      src?.beneficiaryName,
    ].find((val) => typeof val === "string" && val.trim());
    if (candidate) return candidate.trim();
  }

  return fallback;
};

/**
 * Format the contracting party label shown in the Acceptance acknowledgement clause.
 */
export const formatAcceptanceAccountLabel = (accountName) => {
  const name =
    String(accountName || "").trim() || "Whiteboard Technologies LLC";
  const escaped = escapeHtmlText(name);
  if (/\("?wbt"?\)/i.test(name)) {
    return escaped;
  }
  return /whiteboard|\bwbt\b/i.test(name) ? `${escaped} ("WBT")` : escaped;
};

const hasVisibleText = (html) => {
  const plain = String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > 0;
};

const normalizeInlineListHtml = (rawHtml) => {
  const normalized = String(rawHtml || "")
    .replace(/<\/p>\s*<p[^>]*>/gi, "<br />")
    .replace(/<\/?p[^>]*>/gi, "")
    .replace(/\r?\n/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return hasVisibleText(normalized) ? normalized : "";
};

const extractInnerListItems = (listHtml, listType) => {
  const items = [];
  const liMatches = [...String(listHtml || "").matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)];
  for (const match of liMatches) {
    const cleanedLi = normalizeInlineListHtml(match[1]);
    if (cleanedLi) {
      items.push({ html: cleanedLi, listType });
    }
  }
  return items;
};

/**
 * Parse mixed estimation inclusions/exclusions (array, JSON array, HTML with ul/ol/p/div/br, or plain text)
 * into ordered block tokens. Never splits a single <li> on <br> or newlines into new bullet pointers,
 * and never forces bullets onto plain <p>/<div>/<br> lines unless inside <ul>/<ol>.
 */
export const extractScopeBlocks = (data) => {
  if (!data) return [];
  if (Array.isArray(data)) {
    return data
      .map((item) => normalizeInlineListHtml(item))
      .filter(Boolean)
      .map((html) => ({ html, listType: "ul" }));
  }
  if (typeof data !== "string") return [];
  const trimmed = data.trim();
  if (!trimmed) return [];

  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => normalizeInlineListHtml(item))
        .filter(Boolean)
        .map((html) => ({ html, listType: "ul" }));
    }
  } catch {
    // Parse as HTML or plain text
  }

  const cleaned = trimmed.replace(/<span[^>]*>/gi, "").replace(/<\/span>/gi, "");

  if (/<(?:ul|ol|li|p|div|h[1-6])\b/i.test(cleaned)) {
    const blocks = [];
    const blockRegex =
      /(<ul\b[^>]*>[\s\S]*?<\/ul>|<ol\b[^>]*>[\s\S]*?<\/ol>|<li\b[^>]*>[\s\S]*?<\/li>|<div\b[^>]*>[\s\S]*?<\/div>|<p\b[^>]*>[\s\S]*?<\/p>|<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>)/gi;

    let lastIdx = 0;
    let match;
    while ((match = blockRegex.exec(cleaned)) !== null) {
      const gap = cleaned.slice(lastIdx, match.index);
      if (hasVisibleText(gap)) {
        const inlineGap = gap.replace(/\r?\n/g, " ").trim();
        blocks.push({ html: inlineGap, listType: null });
      }
      lastIdx = blockRegex.lastIndex;

      const token = match[0];
      if (/^<ul\b/i.test(token)) {
        blocks.push(...extractInnerListItems(token, "ul"));
      } else if (/^<ol\b/i.test(token)) {
        blocks.push(...extractInnerListItems(token, "ol"));
      } else if (/^<li\b/i.test(token)) {
        const inner = token.replace(/^<li\b[^>]*>|<\/li>$/gi, "");
        const cleanedLi = normalizeInlineListHtml(inner);
        if (cleanedLi) blocks.push({ html: cleanedLi, listType: "ul" });
      } else if (/^<div\b/i.test(token)) {
        const inner = token.replace(/^<div\b[^>]*>|<\/div>$/gi, "");
        if (/<(?:ul|ol|li|p|div|h[1-6])\b/i.test(inner)) {
          blocks.push(...extractScopeBlocks(inner));
        } else {
          const cleanedDiv = inner.replace(/\r?\n/g, " ").trim();
          if (hasVisibleText(cleanedDiv)) {
            blocks.push({ html: cleanedDiv, listType: null });
          }
        }
      } else if (/^<p\b/i.test(token)) {
        const inner = token.replace(/^<p\b[^>]*>|<\/p>$/gi, "");
        if (/<(?:ul|ol)\b/i.test(inner)) {
          blocks.push(...extractScopeBlocks(inner));
        } else {
          const cleanedP = inner.replace(/\r?\n/g, " ").trim();
          if (hasVisibleText(cleanedP)) {
            blocks.push({ html: cleanedP, listType: null });
          }
        }
      } else {
        const inner = token.replace(/^<h[1-6]\b[^>]*>|<\/h[1-6]>$/gi, "");
        const cleanedH = inner.replace(/\r?\n/g, " ").trim();
        if (hasVisibleText(cleanedH)) {
          blocks.push({
            html: /^<strong\b/i.test(cleanedH) ? cleanedH : `<strong>${cleanedH}</strong>`,
            listType: null,
          });
        }
      }
    }

    const tail = cleaned.slice(lastIdx);
    if (hasVisibleText(tail)) {
      blocks.push({ html: tail.replace(/\r?\n/g, " ").trim(), listType: null });
    }
    return blocks;
  }

  return cleaned
    .replace(/<br\s*\/?>/gi, "\n")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => hasVisibleText(line))
    .map((html) => ({ html, listType: null }));
};

const normalizeScopeText = (value) =>
  String(value ?? "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(?:p|div|li)>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();

const getScopeItemText = (item) => {
  if (typeof item === "string" || typeof item === "number") {
    return normalizeScopeText(item);
  }
  if (item && typeof item === "object") {
    return normalizeScopeText(item.text ?? item.html ?? item.label ?? "");
  }
  return "";
};

const isScopeGroup = (value) =>
  value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  (typeof value.category === "string" || Array.isArray(value.items));

/**
 * Normalize legacy flat scope values and the grouped proposal format to category groups.
 */
export const extractScopeGroups = (data, defaultCategory = "") => {
  let parsedData = data;
  if (typeof data === "string") {
    try {
      parsedData = JSON.parse(data);
    } catch {
      parsedData = data;
    }
  }

  const groups = Array.isArray(parsedData)
    ? parsedData
    : Array.isArray(parsedData?.groups)
      ? parsedData.groups
      : isScopeGroup(parsedData)
        ? [parsedData]
        : null;

  if (groups?.some(isScopeGroup)) {
    return groups
      .filter(isScopeGroup)
      .map((group, index) => ({
        category: normalizeScopeText(group.category),
        items: (Array.isArray(group.items) ? group.items : [])
          .map(getScopeItemText)
          .filter(Boolean),
      }));
  }

  const flatItems = Array.isArray(parsedData)
    ? parsedData.map(getScopeItemText).filter(Boolean)
    : extractScopeBlocks(data)
        .map((block) => getScopeItemText(block?.html ?? block))
        .filter(Boolean);

  return flatItems.length > 0
    ? [{ category: defaultCategory, items: flatItems }]
    : [];
};

export const flattenScopeGroups = (groups) =>
  (Array.isArray(groups) ? groups : []).flatMap((group, groupIndex) => {
    const category = normalizeScopeText(group?.category);
    const items = Array.isArray(group?.items) ? group.items : [];
    return items
      .map(getScopeItemText)
      .filter(Boolean)
      .map((text, itemIndex) => ({
        html: escapeHtmlText(text),
        listType: "ul",
        ...(category
          ? {
              category,
              groupIndex,
              firstInGroup: itemIndex === 0,
            }
          : {}),
      }));
  });

export const estimateScopeBlockPx = (block) => {
  const html = typeof block === "string" ? block : block?.html || "";
  const segments = String(html)
    .replace(/<br\s*\/?>/gi, "\n")
    .split(/\r?\n/);

  let wrappedLines = 0;
  for (const seg of segments) {
    const plain = seg
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    wrappedLines += Math.max(1, Math.ceil(plain.length / 72));
  }
  return Math.max(1, wrappedLines) * 18.85 + 4;
};

export const renderScopeBlocksHtml = (blocks) => {
  if (!blocks || blocks.length === 0) {
    return '<p style="margin: 2px 0 0 0; font-size: 13px; line-height: 1.45; color: #4b5563; text-transform: none;">None specified.</p>';
  }

  if (blocks.some((block) => block?.category)) {
    const out = [];
    let i = 0;
    while (i < blocks.length) {
      const first = blocks[i];
      const groupItems = [];
      while (
        i < blocks.length &&
        blocks[i]?.groupIndex === first?.groupIndex &&
        blocks[i]?.category === first?.category
      ) {
        groupItems.push(blocks[i]);
        i += 1;
      }

      const plainItems = groupItems.map((item) =>
        String(item.html || "").replace(/<[^>]+>/g, "").trim(),
      );
      const useColumns =
        plainItems.length >= 4 && plainItems.every((item) => item.length <= 60);
      const continuation = !first.firstInGroup;
      const listItems = groupItems
        .map(
          (item) =>
            `<li style="margin: 0 0 4px 0; word-wrap: break-word; overflow-wrap: break-word; text-transform: none;">${item.html}</li>`,
        )
        .join("");

      out.push(`
        <section class="scope-category" style="margin: 0 0 8px 0; break-inside: avoid; page-break-inside: avoid;">
          <div class="scope-category-heading" style="font-size: 13px; line-height: 1.35; font-weight: 700; color: #111827; margin-bottom: 3px; break-after: avoid; page-break-after: avoid;">
            ${escapeHtmlText(first.category)}${continuation ? " (cont.)" : ""}:
          </div>
          <ul style="list-style-type: disc; margin: 0; padding-left: 20px; font-size: 13px; line-height: 1.45; color: #374151; text-transform: none; ${useColumns ? "display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 24px;" : ""}">
            ${listItems}
          </ul>
        </section>
      `);
    }
    return out.join("");
  }

  const out = [];
  let i = 0;
  while (i < blocks.length) {
    const current = blocks[i];
    if (current?.listType === "ul" || current?.listType === "ol") {
      const listType = current.listType;
      const listStyleType = listType === "ol" ? "decimal" : "disc";
      const listItems = [];
      while (i < blocks.length && blocks[i]?.listType === listType) {
        listItems.push(
          `<li style="margin-bottom: 4px; word-wrap: break-word; overflow-wrap: break-word; text-transform: none;">${blocks[i].html}</li>`,
        );
        i += 1;
      }
      out.push(
        `<${listType} style="list-style-type: ${listStyleType}; margin: 2px 0 4px 0; padding-left: 22px; font-size: 13px; line-height: 1.45; color: #374151; text-transform: none;">${listItems.join("")}</${listType}>`,
      );
    } else {
      const html = typeof current === "string" ? current : current?.html || "";
      out.push(
        `<div style="margin: 0 0 4px 0; font-size: 13px; line-height: 1.45; color: #374151; word-wrap: break-word; overflow-wrap: break-word; text-transform: none;">${html}</div>`,
      );
      i += 1;
    }
  }

  return out.join("");
};

export const buildStandaloneProposalDocument = (
  proposalHtml,
  title = "Proposal",
  baseHref = typeof window !== "undefined" ? window.location.href : "",
) => `
  <html>
    <head>
      ${baseHref ? `<base href="${baseHref}" />` : ""}
      <title>${title}</title>
      <style>
        @page { size: A4 portrait; margin: 0; }
        html, body {
          margin: 0;
          padding: 0;
          background: #ffffff;
          font-family: 'Segoe UI', Arial, sans-serif;
          color: #1f2937;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .proposal-doc-wrapper,
        .proposal-doc-wrapper * {
          text-transform: none;
          letter-spacing: normal;
        }
        .proposal-upper {
          text-transform: uppercase !important;
        }
        .proposal-doc-wrapper {
          background: #ffffff !important;
          padding: 0 !important;
          margin: 0 !important;
          gap: 0 !important;
          display: block !important;
          overflow: visible !important;
        }
        .proposal-page {
          box-shadow: none !important;
          margin: 0 auto !important;
          width: 210mm !important;
          min-height: 297mm !important;
          height: 297mm !important;
          box-sizing: border-box !important;
          overflow: visible !important;
        }
        .proposal-page:first-child {
          page-break-before: auto !important;
          break-before: auto !important;
        }
        .proposal-page:last-child {
          page-break-after: auto !important;
          break-after: auto !important;
        }
        @media print {
          .scope-category {
            break-inside: avoid;
            page-break-inside: avoid;
          }
          .scope-category-heading {
            break-after: avoid;
            page-break-after: avoid;
          }
        }
      </style>
    </head>
    <body>
      ${proposalHtml}
    </body>
  </html>
`;

/**
 * Render an isolated multi-page HTML proposal into a multi-page A4 PDF File object
 * safe across Desktop Electron and Web / iPadOS Safari.
 */
export async function generateProposalPdfFile({
  html,
  estimationNumber,
  projectName,
}) {
  if (!html || !String(html).trim()) {
    throw new Error("Proposal content is empty");
  }

  const standaloneHtml = buildStandaloneProposalDocument(
    html,
    projectName ? `Proposal - ${projectName}` : "Proposal",
  );

  const frame = document.createElement("iframe");
  frame.style.cssText =
    "position:fixed;left:-10000px;top:0;width:820px;height:1200px;border:0;background:#ffffff;";

  const htmlUrl = URL.createObjectURL(
    new Blob([standaloneHtml], { type: "text/html" }),
  );
  const frameReady = new Promise((resolve, reject) => {
    frame.onload = resolve;
    frame.onerror = reject;
    frame.src = htmlUrl;
  });

  document.body.appendChild(frame);

  try {
    await frameReady;
    const frameDoc = frame.contentDocument;
    if (!frameDoc) {
      throw new Error("Unable to render proposal HTML document");
    }

    await frameDoc.fonts?.ready;
    await Promise.all(
      Array.from(frameDoc.images, async (img) => {
        try {
          if (!img.complete) {
            await new Promise((res) => {
              img.onload = res;
              img.onerror = res;
            });
          }
          await img.decode();
        } catch {
          // Leave fallback layout if image decode fails
        }
      }),
    );

    const pages = Array.from(frameDoc.querySelectorAll(".proposal-page"));
    const targets =
      pages.length > 0
        ? pages
        : [frameDoc.querySelector(".proposal-doc-wrapper") || frameDoc.body];

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });

    let addedPdfPages = 0;

    for (const pageEl of targets) {
      const rect = pageEl.getBoundingClientRect();
      const captureWidth = Math.max(
        Math.ceil(rect.width),
        pageEl.scrollWidth || 794,
      );
      const captureHeight = Math.max(
        Math.ceil(rect.height),
        pageEl.scrollHeight || 1123,
      );

      const canvas = await html2canvas(pageEl, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
        allowTaint: true,
        logging: false,
        width: captureWidth,
        height: captureHeight,
        windowWidth: captureWidth,
        onclone: (clonedDocument) => {
          const captureStyles = clonedDocument.createElement("style");
          captureStyles.textContent = `
            .proposal-page table,
            .proposal-page th,
            .proposal-page td {
              border-width: 0.5px !important;
            }
          `;
          clonedDocument.head.appendChild(captureStyles);
        },
      });

      const renderedHeightMm = (canvas.height * A4_WIDTH_MM) / canvas.width;

      if (renderedHeightMm <= A4_HEIGHT_MM + 2) {
        if (addedPdfPages > 0) pdf.addPage("a4", "portrait");
        pdf.addImage(
          canvas.toDataURL("image/png"),
          "PNG",
          0,
          0,
          A4_WIDTH_MM,
          Math.min(A4_HEIGHT_MM, renderedHeightMm),
        );
        addedPdfPages += 1;
      } else {
        // Slice extra-tall pages cleanly into sequential A4 sheets so nothing gets cut off
        const sliceHeightPx = Math.floor(
          (canvas.width * A4_HEIGHT_MM) / A4_WIDTH_MM,
        );
        let offsetY = 0;
        while (offsetY < canvas.height) {
          const chunkHeight = Math.min(sliceHeightPx, canvas.height - offsetY);
          const sliceCanvas = document.createElement("canvas");
          sliceCanvas.width = canvas.width;
          sliceCanvas.height = chunkHeight;
          const ctx = sliceCanvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
          ctx.drawImage(
            canvas,
            0,
            offsetY,
            canvas.width,
            chunkHeight,
            0,
            0,
            canvas.width,
            chunkHeight,
          );

          const chunkHeightMm = (chunkHeight * A4_WIDTH_MM) / canvas.width;
          if (addedPdfPages > 0) pdf.addPage("a4", "portrait");
          pdf.addImage(
            sliceCanvas.toDataURL("image/png"),
            "PNG",
            0,
            0,
            A4_WIDTH_MM,
            chunkHeightMm,
          );
          addedPdfPages += 1;
          offsetY += chunkHeight;
        }
      }
    }

    const pdfBlob = pdf.output("blob");
    const filename = buildProposalPdfFilename(estimationNumber, projectName);
    const pdfFile = new File([pdfBlob], filename, {
      type: "application/pdf",
      lastModified: Date.now(),
    });
    pdfFile.isGeneratedProposal = true;
    return pdfFile;
  } finally {
    frame.remove();
    URL.revokeObjectURL(htmlUrl);
  }
}
