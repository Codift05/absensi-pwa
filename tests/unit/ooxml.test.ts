import { strFromU8, unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { buildDocx, buildXlsx, esc } from '~~/server/utils/ooxml'

describe('ooxml generator', () => {
  it('meng-escape karakter XML spesial dan menghapus control chars ilegal', () => {
    expect(esc(`A & B < C > "D" 'E'\u0000\u0007`)).toBe('A &amp; B &lt; C &gt; &quot;D&quot; &apos;E&apos;')
    expect(esc(null)).toBe('')
  })

  it('membangun arsip .xlsx valid yang bisa di-unzip dengan sheet & sel yang benar', () => {
    const headers = Array.from({ length: 28 }, (_, i) => `Kolom ${i + 1}`)
    const row = headers.map((_, i) => (i === 0 ? 'Budi & Ani <3' : i))

    const bytes = buildXlsx([
      {
        name: 'Rekap Triwulan Yang Sangat Panjang Sekali Namanya',
        heading: ['LAPORAN KSE'],
        header: headers,
        rows: [row],
      },
    ])

    const files = unzipSync(bytes)
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining([
        '[Content_Types].xml',
        '_rels/.rels',
        'xl/workbook.xml',
        'xl/_rels/workbook.xml.rels',
        'xl/styles.xml',
        'xl/worksheets/sheet1.xml',
      ]),
    )

    const workbookXml = strFromU8(files['xl/workbook.xml']!)
    expect(workbookXml).toContain('name="Rekap Triwulan Yang Sangat Panj"')

    const sheetXml = strFromU8(files['xl/worksheets/sheet1.xml']!)
    expect(sheetXml).toContain('LAPORAN KSE')
    expect(sheetXml).toContain('Budi &amp; Ani &lt;3')
    // Kolom ke-27 (index 26) harus menjadi AA dan ke-28 menjadi AB
    expect(sheetXml).toContain('r="AA3"')
    expect(sheetXml).toContain('r="AB4"')
  })

  it('membangun arsip .docx valid yang berisi seluruh jenis blok dokumen', () => {
    const bytes = buildDocx([
      { type: 'title', text: 'Laporan Observasi & Rekomendasi' },
      { type: 'subtitle', text: 'PSKSE UNSRAT' },
      { type: 'heading', text: '1. Identitas' },
      { type: 'paragraph', text: 'Ringkasan <periode>' },
      { type: 'keyvalue', items: [['Total Beswan', '63']] },
      { type: 'table', header: ['Nama', 'Poin'], rows: [['Ani', 25]] },
      { type: 'spacer' },
    ])

    const files = unzipSync(bytes)
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining([
        '[Content_Types].xml',
        '_rels/.rels',
        'word/_rels/document.xml.rels',
        'word/styles.xml',
        'word/document.xml',
      ]),
    )

    const docXml = strFromU8(files['word/document.xml']!)
    expect(docXml).toContain('Laporan Observasi &amp; Rekomendasi')
    expect(docXml).toContain('Ringkasan &lt;periode&gt;')
    expect(docXml).toContain('Total Beswan')
    expect(docXml).toContain('Ani')
    expect(docXml).toContain('25')
  })
})
