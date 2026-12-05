import * as htmlToImage from "html-to-image";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

/**
 * Modern High-Fidelity Certificate Printer & Exporter Engine
 */

export interface ExportOptions {
  studentName?: string;
  serialNumber?: string;
  qualityScale?: number; // Default 3 for 300 DPI ultra-HD
}

/**
 * Renders the certificate DOM element to a high-resolution canvas element
 */
async function captureCertificateCanvas(
  element: HTMLElement,
  scale: number = 3
): Promise<HTMLCanvasElement> {
  // Ensure custom web fonts (like Amiri, Cairo, Tajawal) are fully loaded before capturing
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  try {
    // Primary renderer: html-to-image (Uses browser native rendering engine, supports oklch & Tailwind v4)
    const canvas = await htmlToImage.toCanvas(element, {
      pixelRatio: scale,
      backgroundColor: "#ffffff",
      cacheBust: true,
      fontEmbedCSS: "", // Avoid cross-origin stylesheet CORS errors when reading google fonts / cdn cssRules
      style: {
        transform: "none",
        borderRadius: "0px",
        boxShadow: "none",
      },
      filter: (node) => {
        if (node instanceof HTMLElement && node.classList.contains("print:hidden")) {
          return false;
        }
        return true;
      },
    });
    return canvas;
  } catch (err) {
    console.warn("html-to-image capture fallback triggered:", err);

    // Secondary fallback renderer: html2canvas with oklch sanitization
    return await html2canvas(element, {
      scale,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#ffffff",
      logging: false,
      imageTimeout: 15000,
      windowWidth: 1414,
      windowHeight: 1000,
      onclone: (clonedDoc) => {
        const clonedElement = clonedDoc.querySelector(".printable-certificate") as HTMLElement;
        if (clonedElement) {
          clonedElement.style.transform = "none";
          clonedElement.style.borderRadius = "0px";
          clonedElement.style.boxShadow = "none";
        }
        // Sanitize oklch colors in cloned stylesheets to prevent html2canvas color parser crash
        const styleNodes = clonedDoc.querySelectorAll("style");
        styleNodes.forEach((styleNode) => {
          if (styleNode.textContent && styleNode.textContent.includes("oklch")) {
            styleNode.textContent = styleNode.textContent.replace(/oklch\([^)]+\)/g, "#0f172a");
          }
        });
      },
    });
  }
}

/**
 * Exports the certificate directly as a high-fidelity vector PDF (A4 Landscape)
 */
export async function downloadCertificatePDF(
  elementOrId: HTMLElement | string,
  options: ExportOptions = {}
): Promise<void> {
  const element = typeof elementOrId === "string" 
    ? document.getElementById(elementOrId) || document.querySelector(elementOrId)
    : elementOrId;

  if (!element) {
    throw new Error("لم يتم العثور على عنصر الشهادة للطباعة والتصدير");
  }

  const canvas = await captureCertificateCanvas(element as HTMLElement, options.qualityScale || 3);
  const imgData = canvas.toDataURL("image/png", 1.0);

  // Create A4 Landscape PDF (297mm x 210mm)
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pdfWidth = pdf.internal.pageSize.getWidth(); // 297mm
  const pdfHeight = pdf.internal.pageSize.getHeight(); // 210mm

  pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight, undefined, "FAST");

  const cleanName = (options.studentName || "المتدرب").replace(/[^\w\s\u0600-\u06FF]/gi, "_");
  const fileName = `شهادة_تأهيل_${cleanName}_${options.serialNumber || "معتمدة"}.pdf`;

  pdf.save(fileName);
}

/**
 * Downloads the certificate as an ultra-HD PNG image
 */
export async function downloadCertificateImage(
  elementOrId: HTMLElement | string,
  options: ExportOptions = {}
): Promise<void> {
  const element = typeof elementOrId === "string" 
    ? document.getElementById(elementOrId) || document.querySelector(elementOrId)
    : elementOrId;

  if (!element) {
    throw new Error("لم يتم العثور على عنصر الشهادة للتصدير كصورة");
  }

  const canvas = await captureCertificateCanvas(element as HTMLElement, options.qualityScale || 3);
  const link = document.createElement("a");
  const cleanName = (options.studentName || "المتدرب").replace(/[^\w\s\u0600-\u06FF]/gi, "_");
  link.download = `شهادة_تأهيل_${cleanName}_${options.serialNumber || "معتمدة"}.png`;
  link.href = canvas.toDataURL("image/png", 1.0);
  link.click();
}

/**
 * Triggers an isolated, HD print popup window containing ONLY the high-res certificate image
 */
export async function printCertificateHD(
  elementOrId: HTMLElement | string,
  options: ExportOptions = {}
): Promise<void> {
  const element = typeof elementOrId === "string" 
    ? document.getElementById(elementOrId) || document.querySelector(elementOrId)
    : elementOrId;

  if (!element) {
    throw new Error("لم يتم العثور على عنصر الشهادة للطباعة المتقدمة");
  }

  const canvas = await captureCertificateCanvas(element as HTMLElement, options.qualityScale || 3);
  const imgData = canvas.toDataURL("image/png", 1.0);

  const printWindow = window.open("", "_blank", "width=1200,height=850");
  if (!printWindow) {
    // Fallback if popup blocked
    window.print();
    return;
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html dir="rtl" lang="ar">
      <head>
        <meta charset="utf-8">
        <title>طباعة شهادة اعتماد رسمية - ${options.studentName || ''}</title>
        <style>
          @page {
            size: A4 landscape;
            margin: 0;
          }
          html, body {
            margin: 0;
            padding: 0;
            width: 100vw;
            height: 100vh;
            background: #ffffff;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          img {
            width: 100vw;
            height: 100vh;
            object-fit: contain;
            display: block;
          }
        </style>
      </head>
      <body>
        <img src="${imgData}" onload="window.focus(); setTimeout(() => { window.print(); window.close(); }, 300);" />
      </body>
    </html>
  `);
  printWindow.document.close();
}
