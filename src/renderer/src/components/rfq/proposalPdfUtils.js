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
          min-height: 296mm !important;
          height: auto !important;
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
      });

      const renderedHeightMm = (canvas.height * A4_WIDTH_MM) / canvas.width;

      if (renderedHeightMm <= A4_HEIGHT_MM + 2) {
        if (addedPdfPages > 0) pdf.addPage("a4", "portrait");
        pdf.addImage(
          canvas.toDataURL("image/jpeg", 0.92),
          "JPEG",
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
            sliceCanvas.toDataURL("image/jpeg", 0.92),
            "JPEG",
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
