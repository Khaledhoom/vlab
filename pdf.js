// ===== Report as a real PDF file, made in the browser: the open report (with the trainee's edits) is laid out on A4 canvas
// pages — the browser shapes Arabic and mixes directions itself — and the pages are written into a PDF as images.
const PDF_W = 1240, PDF_H = 1754, PDF_M = 90;          // A4 at 150 dpi; margin

function pdfImage(src) {
  return new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
}
function pdfSvgSrc(el) {                               // the board drawing as a stand-alone SVG image
  const c = el.cloneNode(true); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c));
}

class PdfPages {
  constructor(rtl) { this.rtl = rtl; this.pages = []; this.add(); }
  add() {
    const cv = document.createElement('canvas'); cv.width = PDF_W; cv.height = PDF_H;
    const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, PDF_W, PDF_H); x.fillStyle = '#111'; x.textBaseline = 'top';
    x.direction = this.rtl ? 'rtl' : 'ltr';
    this.pages.push(cv); this.x = x; this.y = PDF_M;
  }
  room(h) { if (this.y + h > PDF_H - PDF_M - 30) this.add(); }
  font(px, bold) { this.x.font = `${bold ? 700 : 400} ${px}px Tahoma, Arial, sans-serif`; }
  wrap(text, w) {
    const out = []; let line = '';
    for (const word of String(text).replace(/\s+/g, ' ').trim().split(' ')) {
      const t = line ? line + ' ' + word : word;
      if (this.x.measureText(t).width <= w || !line) line = t; else { out.push(line); line = word; }
    }
    if (line) out.push(line);
    return out;
  }
  textAt(s, x0, w, y) {                               // one line inside the box [x0, x0+w], aligned to the reading start
    this.x.direction = this.rtl && /[\u0600-\u06ff]/.test(s) ? 'rtl' : 'ltr';   // values and units read left to right
    this.x.textAlign = this.rtl ? 'right' : 'left'; this.x.fillText(s, this.rtl ? x0 + w : x0, y);
  }
  para(text, px = 22, bold = false, gap = 10) {
    if (!String(text).trim()) return;
    this.font(px, bold); const lh = Math.round(px * 1.5);
    for (const l of this.wrap(text, PDF_W - 2 * PDF_M)) { this.room(lh); this.textAt(l, PDF_M, PDF_W - 2 * PDF_M, this.y); this.y += lh; }
    this.y += gap;
  }
  heading(text, px) {
    this.room(px * 3); this.y += 8; this.para(text, px, true, 4);
    this.x.fillStyle = '#1f3c6d'; this.x.fillRect(PDF_M, this.y, PDF_W - 2 * PDF_M, 2); this.x.fillStyle = '#111'; this.y += 14;
  }
  list(items) { items.forEach(t => this.para('• ' + t, 21, false, 4)); this.y += 6; }
  image(im, maxW = PDF_W - 2 * PDF_M, maxH = 820, up = 2) {
    if (!im || !im.width) return;
    const s = Math.min(maxW / im.width, maxH / im.height, up), w = im.width * s, h = im.height * s;
    this.room(h + 10); const x0 = this.rtl ? PDF_W - PDF_M - w : PDF_M;
    this.x.drawImage(im, x0, this.y, w, h); this.y += h + 16;
  }
  table(rows) {                                       // rows of cell texts; the first row is a header when marked
    if (!rows.length) return;
    this.font(19); const n = Math.max(...rows.map(r => r.cells.length)), W = PDF_W - 2 * PDF_M, pad = 8, lh = 27;
    const need = Array.from({ length: n }, (_, i) => Math.max(60, ...rows.map(r => Math.min(this.x.measureText(r.cells[i] || '').width, 420))));
    const sum = need.reduce((a, b) => a + b, 0), cw = need.map(v => v / sum * W);
    for (const r of rows) {
      this.font(19, r.head); const lines = r.cells.map((c, i) => this.wrap(c, cw[i] - 2 * pad)), h = Math.max(1, ...lines.map(l => l.length)) * lh + 2 * pad;
      this.room(h);
      let x = this.rtl ? PDF_W - PDF_M : PDF_M;
      for (let i = 0; i < n; i++) {
        const x0 = this.rtl ? x - cw[i] : x;
        if (r.head) { this.x.fillStyle = '#eef1f5'; this.x.fillRect(x0, this.y, cw[i], h); this.x.fillStyle = '#111'; }
        this.x.strokeStyle = '#bbc'; this.x.lineWidth = 1.2; this.x.strokeRect(x0, this.y, cw[i], h);
        (lines[i] || []).forEach((l, k) => this.textAt(l, x0 + pad, cw[i] - 2 * pad, this.y + pad + k * lh));
        x = this.rtl ? x - cw[i] : x + cw[i];
      }
      this.y += h;
    }
    this.y += 16;
  }
  footer(text) {
    this.pages.forEach((cv, i) => {
      const x = cv.getContext('2d'); x.font = '400 17px Tahoma, Arial, sans-serif'; x.fillStyle = '#555'; x.textBaseline = 'top';
      x.textAlign = 'center'; x.direction = 'ltr'; x.fillText(`${text} — ${i + 1} / ${this.pages.length}`, PDF_W / 2, PDF_H - PDF_M + 20);
    });
  }
}

async function pdfLayout(root, P) {                   // walks the report's own elements, in order
  for (const el of root.children) {
    if (el.classList.contains('noprint') || el.classList.contains('rfoot')) continue;
    const tag = el.tagName;
    if (el.classList.contains('rhead')) {
      const logo = await pdfImage(el.querySelector('img').src);
      if (logo) { const s = Math.min(300 / logo.width, 160 / logo.height), w = logo.width * s, h = logo.height * s; P.x.drawImage(logo, P.rtl ? PDF_W - PDF_M - w : PDF_M, P.y, w, h); }
      const keep = P.y; P.font(22, true); P.x.textAlign = P.rtl ? 'right' : 'left';
      el.lastElementChild.innerText.split('\n').forEach((l, i) => { P.x.fillText(l, P.rtl ? PDF_W - PDF_M - 330 : PDF_M + 330, keep + 20 + i * 36); });
      P.y = keep + 175; P.x.fillStyle = '#1f3c6d'; P.x.fillRect(PDF_M, P.y, PDF_W - 2 * PDF_M, 5); P.x.fillStyle = '#111'; P.y += 26;
    } else if (tag === 'H2') P.heading(el.innerText, 34);
    else if (tag === 'H3' || tag === 'H4') P.heading(el.innerText, 27);
    else if (tag === 'TABLE') P.table([...el.rows].map(r => ({ head: !!r.querySelector('th'), cells: [...r.cells].map(c => c.innerText.trim()) })));
    else if (tag === 'UL' || tag === 'OL') P.list([...el.children].map(li => li.innerText.trim()));
    else if (tag === 'IMG') P.image(await pdfImage(el.src), 700, 520);
    else if (el.classList.contains('rsvg') && el.querySelector('svg')) P.image(await pdfImage(pdfSvgSrc(el.querySelector('svg'))), PDF_W - 2 * PDF_M, 820, 8);   // vector: scale freely
    else if (tag === 'DIV' && el.children.length) await pdfLayout(el, P);
    else P.para(el.innerText);
  }
}

async function pdfBytes(pages) {                       // a minimal PDF 1.4: one JPEG image per A4 page
  const enc = new TextEncoder(), parts = [], offs = [];
  let size = 0;
  const put = b => { const u = typeof b === 'string' ? enc.encode(b) : b; parts.push(u); size += u.length; };
  const obj = (n, body) => { offs[n] = size; put(`${n} 0 obj\n`); body(); put('\nendobj\n'); };
  const n = pages.length, kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, () => put('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => put(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`));
  for (let i = 0; i < n; i++) {
    const p = 3 + i * 3, jpg = new Uint8Array(await (await new Promise(r => pages[i].toBlob(r, 'image/jpeg', 0.9))).arrayBuffer());
    const draw = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
    obj(p, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${p + 2} 0 R >> >> /Contents ${p + 1} 0 R >>`));
    obj(p + 1, () => put(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`));
    obj(p + 2, () => { put(`<< /Type /XObject /Subtype /Image /Width ${PDF_W} /Height ${PDF_H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); put(jpg); put('\nendstream'); });
  }
  const xref = size, total = 3 + n * 3;
  put(`xref\n0 ${total}\n0000000000 65535 f \n` + offs.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
  put(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

async function reportPDF() {
  const ar = S.lang === 'ar', root = $('#report');
  if (!root.classList.contains('show')) report();
  toast(ar ? 'جارٍ إعداد ملف PDF…' : 'Preparing the PDF…');
  try {
    const P = new PdfPages(ar); await pdfLayout(root, P); P.footer(IDENT.copyright);
    await saveFile(`report_${S.board}.pdf`, await pdfBytes(P.pages), t('report'));
  } catch (e) { toast((ar ? 'تعذّر إنشاء PDF: ' : 'Could not make the PDF: ') + (e.message || e)); }
}
