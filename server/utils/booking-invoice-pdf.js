function pdfText(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, "?")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrap(value, maxLength = 66) {
  const words = String(value ?? "").split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    if (line && `${line} ${word}`.length > maxLength) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

export function createBookingInvoicePdf({ booking, studio, hostName, hostEmail }) {
  const amount = Number(booking.totalPrice) || (Number(booking.pricePerHour) || 0) * (Number(booking.hours) || 1);
  const lines = [
    { text: "STUDIOSPACE", size: 22, bold: true, gap: 36 },
    { text: "BOOKING RECEIPT", size: 11, bold: true, color: "0.42 0.30 0.62", gap: 30 },
    { text: `Booking reference: ${String(booking._id)}`, size: 10, gap: 24 },
    { text: "SESSION DETAILS", size: 9, bold: true, color: "0.42 0.30 0.62", gap: 20 },
    { text: `Studio: ${studio?.name || booking.studioName || booking.studioId}`, size: 11, gap: 19 },
    { text: `Host: ${hostName || "Studio host"}${hostEmail ? ` (${hostEmail})` : ""}`, size: 10, gap: 18 },
    { text: `Guest: ${booking.name || "Guest"}${booking.email ? ` (${booking.email})` : ""}`, size: 10, gap: 18 },
    { text: `Date: ${booking.date || "Not provided"}`, size: 10, gap: 18 },
    { text: `Time: ${booking.startTime || "--:--"} - ${booking.endTime || "--:--"} (${booking.hours || 1} hour${Number(booking.hours) === 1 ? "" : "s"})`, size: 10, gap: 18 },
    { text: "PAYMENT SUMMARY", size: 9, bold: true, color: "0.42 0.30 0.62", gap: 24 },
    { text: `Hourly rate: USD $${Number(booking.pricePerHour) || 0}`, size: 10, gap: 18 },
    ...(Number(booking.securityDeposit) > 0
      ? [{ text: `Security deposit: USD $${Number(booking.securityDeposit).toFixed(2)}`, size: 10, gap: 18 }]
      : []),
    { text: `Session total: USD $${amount.toFixed(2)}`, size: 13, bold: true, gap: 31 },
    { text: "Status: Confirmed", size: 10, color: "0.12 0.48 0.32", gap: 30 },
    { text: "Thank you for creating with StudioSpace.", size: 10, color: "0.38 0.38 0.42", gap: 17 },
    { text: "Keep this receipt with your session details.", size: 9, color: "0.48 0.48 0.52", gap: 0 },
  ];

  const commands = ["0.07 0.06 0.09 rg", "0 0 612 792 re f", "0.16 0.13 0.20 rg", "38 38 536 716 re f", "0.52 0.39 0.73 RG", "1 w", "58 700 m 554 700 l S"];
  let y = 662;
  for (const line of lines) {
    const wrapped = wrap(line.text);
    for (const text of wrapped) {
      const font = line.bold ? "F2" : "F1";
      const color = line.color || "0.94 0.93 0.96";
      commands.push(`BT ${color} rg /${font} ${line.size} Tf 58 ${y} Td (${pdfText(text)}) Tj ET`);
      y -= line.size + 7;
    }
    y -= line.gap;
  }

  const stream = commands.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 6 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream, "ascii")} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
  ];

  let document = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index += 1) {
    offsets.push(Buffer.byteLength(document, "ascii"));
    document += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(document, "ascii");
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index < offsets.length; index += 1) {
    document += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(document, "ascii");
}
