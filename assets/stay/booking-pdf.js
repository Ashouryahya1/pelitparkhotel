// Loaded only on request. Canvas uses the site's fonts and the browser's
// shaping for Arabic, Georgian and mixed-direction guest names. The HTML
// remains available for accessible reading and selectable-text printing.
const width = 794, height = 1123;
const ink = "#102833", green = "#135949", muted = "#53676c", gold = "#bc935f", border = "#cfdad7";
const body = "DM, Arabic, Kartuli, Arial, sans-serif";

export function drawConfirmation(canvas, d, logo) {
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.save();
  ctx.scale(canvas.width / width, canvas.height / height);
  const pos = x => d.rtl ? width - x : x;
  const direction = d.rtl ? "rtl" : "ltr";
  const font = (size, bold) => (bold ? "700 " : "400 ") + size + "px " + body;
  function text(value, x, y, size, color, max, bold = false, align = "start", dir = direction) {
    ctx.font = font(size, bold);
    ctx.direction = dir;
    ctx.textAlign = align === "center" ? align : (align === "start") === d.rtl ? "right" : "left";
    ctx.fillStyle = color;
    ctx.fillText(value, pos(x), y, max);
  }
  function block(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(d.rtl ? width - x - w : x, y, w, h);
  }
  function wrap(value, max, size, bold) {
    ctx.font = font(size, bold);
    const lines = [];
    let line = "";
    for (const word of value.split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (line && ctx.measureText(next).width > max) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }

  block(0, 0, width, height, "#ffffff");
  block(0, 0, width, 148, ink);
  block(0, 148, width, 4, gold);
  if (logo) ctx.drawImage(logo, d.rtl ? 47 : 599, 27, 148, 91);
  else text(d.hotel.name, 744, 80, 22, "#ead4ad", 195, true, "end", "ltr");
  ctx.strokeStyle = "#a6dbc5";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pos(59), 36, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pos(59) - 5, 36);
  ctx.lineTo(pos(59) - 1, 40);
  ctx.lineTo(pos(59) + 5, 32);
  ctx.stroke();
  text(d.status, 79, 42, 16, "#a6dbc5", 430, true);
  text(d.title, 48, 86, 33, "white", 483, true);
  text(d.issued, 48, 120, 15, "#e0e8e7", 490);

  text(d.guestLabel, 48, 190, 15, muted, 400);
  const names = wrap(d.guest, 414, 21, true);
  const nameDir = /^[^\p{L}]*[\u0590-\u08ff]/u.test(d.guest) ? "rtl" : "ltr";
  names.forEach((part, i) => text(part, 48, 222 + i * 23, 21, ink, 414, true, "start", nameDir));
  text(d.number, 746, 190, 15, muted, 248, false, "end");
  text(d.reference, 746, 224, 26, green, 248, true, "end", "ltr");

  const top = 254 + (names.length - 1) * 23;
  block(48, top, 698, 1, border);
  block(396, top + 20, 1, 69, border);
  for (const [i, entry] of d.dates.entries()) {
    const x = i ? 420 : 48;
    text(entry.label, x, top + 34, 15, muted, 305);
    text(entry.value, x, top + 65, 21, ink, 316, true);
    text(entry.time, x, top + 92, 17, green, 305, true, "start", "ltr");
  }
  text(d.localTime, 48, top + 119, 14, muted, 650);
  block(48, top + 137, 698, 1, border);
  for (const [i, [key, value]] of d.rows.entries()) {
    const x = i % 2 ? 420 : 48;
    const y = top + 170 + Math.floor(i / 2) * 63;
    text(key, x, y, 14, muted, 310);
    text(value, x, y + 26, 18, ink, 323, true);
  }

  const due = top + 289;
  block(48, due, 698, 99, "#ebf5ef");
  block(48, due, 4, 99, green);
  text(d.totalLabel + " · " + d.payment, 69, due + 39, 18, green, 383, true);
  text(d.total, 724, due + 40, 25, green, 254, true, "end", "ltr");
  text(d.paidLabel, 69, due + 74, 15, muted, 364);
  text(d.paid, 724, due + 74, 16, ink, 245, false, "end", "ltr");

  text(d.conditions, 48, due + 148, 22, ink, 650, true);
  const start = due + 184;
  let size = 16, paragraphs;
  while (size >= 12) {
    paragraphs = d.terms.map(term => wrap(term, 670, size, false));
    if (start + paragraphs.flat().length * size * 1.52 + paragraphs.length * 9 < 994) break;
    size--;
  }
  if (size < 12) throw new Error("Use the print layout for long text");
  let y = start;
  for (const lines of paragraphs) {
    block(49, y - 9, 6, 6, gold);
    for (const line of lines) {
      text(line, 70, y, size, "#263f47", 671);
      y += size * 1.52;
    }
    y += 9;
  }
  block(48, 988, 698, 1, border);
  block(365, 987, 64, 3, gold);
  text(d.hotel.name, 397, 1025, 18, ink, 670, true, "center", "ltr");
  text(d.hotel.address, 397, 1052, 14, muted, 690, false, "center", "ltr");
  text(d.hotel.phone + "     ·     " + d.hotel.email, 397, 1078, 15, green, 680, true, "center", "ltr");
  ctx.restore();
}

// One A4 page with a high-resolution JPEG. Only fixed PDF instructions
// and binary image data enter the file, no interpolated guest strings.
export function imagePdf(jpeg, w, h) {
  const encoder = new TextEncoder();
  const parts = [], offsets = [0];
  let length = 0;
  function append(value) {
    const data = typeof value === "string" ? encoder.encode(value) : value;
    parts.push(data);
    length += data.length;
  }
  function object(value, stream) {
    offsets.push(length);
    append((offsets.length - 1) + " 0 obj\n<< " + value);
    if (stream) {
      append(" /Length " + stream.length + " >>\nstream\n");
      append(stream);
      append("\nendstream");
    } else append(" >>");
    append("\nendobj\n");
  }
  append("%PDF-1.4\n%âãÏÓ\n");
  object("/Type /Catalog /Pages 2 0 R");
  object("/Type /Pages /Count 1 /Kids [3 0 R]");
  object("/Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Doc 4 0 R >> >> /Contents 5 0 R");
  object("/Type /XObject /Subtype /Image /Width " + w + " /Height " + h +
    " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode", jpeg);
  object("", encoder.encode("q\n595.28 0 0 841.89 0 0 cm\n/Doc Do\nQ"));
  const xref = length;
  append("xref\n0 " + offsets.length + "\n0000000000 65535 f \n");
  for (const n of offsets.slice(1)) append(String(n).padStart(10, "0") + " 00000 n \n");
  append("trailer\n<< /Size " + offsets.length + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n");
  return new Blob(parts, { type: "application/pdf" });
}

export async function downloadConfirmation(d, logo, stillOpen) {
  await document.fonts.ready;
  if (!stillOpen()) return;
  const canvas = document.createElement("canvas");
  canvas.width = width * 2;
  canvas.height = height * 2;
  drawConfirmation(canvas, d, logo.complete && logo.naturalWidth ? logo : null);
  const image = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", .96));
  if (image?.type !== "image/jpeg") throw new Error("JPEG unavailable");
  const file = imagePdf(new Uint8Array(await image.arrayBuffer()), canvas.width, canvas.height);
  if (!stillOpen()) return;
  const link = document.createElement("a");
  const url = URL.createObjectURL(file);
  link.download = "Pelit-Park-" + d.reference + ".pdf";
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
