import { zipSync, strToU8 } from 'fflate'

/* ===========================================================================
   GENERATOR OOXML RINGAN (tanpa pustaka berat)
   Membangun berkas .xlsx dan .docx langsung dari XML + zip `fflate`,
   agar ukuran bundle serverless tetap kecil (PRD: 100% free tier).
   =========================================================================== */

export function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // Buang karakter kontrol yang ilegal di XML
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
}

/* =========================================================================
   XLSX
   ========================================================================= */

export type CellValue = string | number | null | undefined

export interface SheetSpec {
  name: string
  /** Baris judul besar di atas tabel (opsional) */
  heading?: string[]
  /** Header kolom tabel */
  header: string[]
  rows: CellValue[][]
  /** Lebar kolom dalam karakter */
  widths?: number[]
}

function colLetter(n: number): string {
  let s = ''
  let x = n
  while (x >= 0) {
    s = String.fromCharCode((x % 26) + 65) + s
    x = Math.floor(x / 26) - 1
  }
  return s
}

/** Style index: 0 normal, 1 judul, 2 header tabel, 3 sel bertepi, 4 angka bertepi */
function cellXml(ref: string, v: CellValue, style: number): string {
  if (v === null || v === undefined || v === '') {
    return `<c r="${ref}" s="${style}"/>`
  }
  if (typeof v === 'number' && Number.isFinite(v)) {
    return `<c r="${ref}" s="${style === 3 ? 4 : style}"><v>${v}</v></c>`
  }
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`
}

function sheetXml(spec: SheetSpec): string {
  const lines: string[] = []
  let r = 1

  for (const h of spec.heading ?? []) {
    lines.push(`<row r="${r}">${cellXml(`A${r}`, h, 1)}</row>`)
    r++
  }
  if (spec.heading?.length) {
    lines.push(`<row r="${r}"/>`)
    r++
  }

  lines.push(
    `<row r="${r}">${spec.header.map((h, i) => cellXml(`${colLetter(i)}${r}`, h, 2)).join('')}</row>`,
  )
  r++

  for (const row of spec.rows) {
    lines.push(
      `<row r="${r}">${row.map((v, i) => cellXml(`${colLetter(i)}${r}`, v, 3)).join('')}</row>`,
    )
    r++
  }

  const cols = (spec.widths ?? spec.header.map(h => Math.max(10, Math.min(48, h.length + 4))))
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('')

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="${(spec.heading?.length ?? 0) + ((spec.heading?.length ?? 0) ? 1 : 0) + 1}" topLeftCell="A${(spec.heading?.length ?? 0) + ((spec.heading?.length ?? 0) ? 1 : 0) + 2}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${cols}</cols>
<sheetData>${lines.join('')}</sheetData>
</worksheet>`
}

const XLSX_STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="4">
  <font><sz val="11"/><name val="Calibri"/></font>
  <font><b/><sz val="14"/><color rgb="FF111827"/><name val="Calibri"/></font>
  <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  <font><sz val="11"/><color rgb="FF111827"/><name val="Calibri"/></font>
</fonts>
<fills count="3">
  <fill><patternFill patternType="none"/></fill>
  <fill><patternFill patternType="gray125"/></fill>
  <fill><patternFill patternType="solid"><fgColor rgb="FF10B981"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
  <border><left/><right/><top/><bottom/><diagonal/></border>
  <border>
    <left style="thin"><color rgb="FFE5E7EB"/></left>
    <right style="thin"><color rgb="FFE5E7EB"/></right>
    <top style="thin"><color rgb="FFE5E7EB"/></top>
    <bottom style="thin"><color rgb="FFE5E7EB"/></bottom>
    <diagonal/>
  </border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
  <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
  <xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
  <xf numFmtId="0" fontId="3" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
  <xf numFmtId="0" fontId="3" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`

export function buildXlsx(sheets: SheetSpec[]): Uint8Array {
  const files: Record<string, Uint8Array> = {}

  files['[Content_Types].xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n')}
</Types>`)

  files['_rels/.rels'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`)

  files['xl/workbook.xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>
</workbook>`)

  files['xl/_rels/workbook.xml.rels'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('\n')}
<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`)

  files['xl/styles.xml'] = strToU8(XLSX_STYLES)

  sheets.forEach((s, i) => {
    files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(sheetXml(s))
  })

  return zipSync(files, { level: 6 })
}

/* =========================================================================
   DOCX
   ========================================================================= */

export type DocBlock =
  | { type: 'title'; text: string }
  | { type: 'subtitle'; text: string }
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'keyvalue'; items: [string, string][] }
  | { type: 'table'; header: string[]; rows: CellValue[][]; widths?: number[] }
  | { type: 'spacer' }

function runs(text: string, opts: { bold?: boolean; size?: number; color?: string } = {}): string {
  const sz = opts.size ?? 22 // half-points → 11pt
  return `<w:r><w:rPr>${opts.bold ? '<w:b/>' : ''}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>`
    + `${opts.color ? `<w:color w:val="${opts.color}"/>` : ''}`
    + `<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/></w:rPr>`
    + `<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`
}

function para(text: string, opts: { bold?: boolean; size?: number; color?: string; align?: string; spaceAfter?: number } = {}): string {
  return `<w:p><w:pPr>${opts.align ? `<w:jc w:val="${opts.align}"/>` : ''}`
    + `<w:spacing w:after="${opts.spaceAfter ?? 120}"/></w:pPr>${runs(text, opts)}</w:p>`
}

function tableCell(v: CellValue, width: number, opts: { bold?: boolean; fill?: string; align?: string } = {}): string {
  return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>`
    + `${opts.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${opts.fill}"/>` : ''}`
    + `<w:vAlign w:val="center"/></w:tcPr>`
    + `<w:p><w:pPr><w:spacing w:after="0"/>${opts.align ? `<w:jc w:val="${opts.align}"/>` : ''}</w:pPr>`
    + runs(String(v ?? ''), { bold: opts.bold, size: 18, color: opts.bold && opts.fill ? 'FFFFFF' : undefined })
    + `</w:p></w:tc>`
}

function tableXml(header: string[], rows: CellValue[][], widths?: number[]): string {
  const total = 9360
  const w = widths?.length === header.length
    ? widths.map(x => Math.round((x / widths.reduce((a, b) => a + b, 0)) * total))
    : header.map(() => Math.round(total / header.length))

  const head = `<w:tr><w:trPr><w:tblHeader/></w:trPr>`
    + header.map((h, i) => tableCell(h, w[i]!, { bold: true, fill: '10B981', align: 'center' })).join('')
    + `</w:tr>`

  const body = rows.map(r =>
    `<w:tr>${r.map((v, i) => tableCell(v, w[i] ?? w[0]!, {
      align: typeof v === 'number' ? 'center' : undefined,
    })).join('')}</w:tr>`,
  ).join('')

  return `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/>`
    + `<w:tblW w:w="${total}" w:type="dxa"/>`
    + `<w:tblBorders>`
    + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
      .map(s => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="E5E7EB"/>`).join('')
    + `</w:tblBorders></w:tblPr>${head}${body}</w:tbl><w:p><w:pPr><w:spacing w:after="160"/></w:pPr></w:p>`
}

export function buildDocx(blocks: DocBlock[]): Uint8Array {
  const body = blocks.map((b) => {
    switch (b.type) {
      case 'title': return para(b.text, { bold: true, size: 32, align: 'center', spaceAfter: 60 })
      case 'subtitle': return para(b.text, { size: 22, align: 'center', color: '6B7280', spaceAfter: 240 })
      case 'heading': return para(b.text, { bold: true, size: 24, color: '059669', spaceAfter: 120 })
      case 'paragraph': return para(b.text)
      case 'keyvalue': return tableXml(['Keterangan', 'Isi'], b.items.map(([k, v]) => [k, v]), [30, 70])
      case 'table': return tableXml(b.header, b.rows, b.widths)
      case 'spacer': return `<w:p><w:pPr><w:spacing w:after="160"/></w:pPr></w:p>`
    }
  }).join('')

  const files: Record<string, Uint8Array> = {}

  files['[Content_Types].xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`)

  files['_rels/.rels'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`)

  files['word/_rels/document.xml.rels'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`)

  files['word/styles.xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults>
<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/></w:style>
</w:styles>`)

  files['word/document.xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>${body}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr>
</w:body></w:document>`)

  return zipSync(files, { level: 6 })
}
