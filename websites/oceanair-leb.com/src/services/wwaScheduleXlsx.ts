import { existsSync, readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import path from 'node:path';
import { PATHS } from '../config/paths.js';

const LOGO_PNG_PATH = path.join(PATHS.root, 'proposals', 'revised', 'assets', 'logo.png');

export interface ScheduleXlsxRow {
  routing?: string;
  vesselVoyage?: string;
  cutoff?: string;
  etd?: string;
  eta?: string;
  portOfLoading?: string;
  ttCutoffPod?: string | number;
  ttPolPod?: string | number;
  ttPolCfs?: string | number;
  ttCutoffCfs?: string | number;
}

export interface ScheduleXlsxInput {
  originLabel?: string;
  destinationLabel?: string;
  fromDate?: string;
  toDate?: string;
  rows: ScheduleXlsxRow[];
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

interface ZipEntry {
  name: string;
  data: string | Buffer;
}

function buildZip(entries: ZipEntry[]): Buffer {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const raw = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, "utf8");
    const compressed = deflateRawSync(raw, { level: 6 });
    const crc = crc32(raw);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    localParts.push(local, compressed);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    centralParts.push(central);
    offset += local.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function xmlEsc(v: unknown): string {
  const raw = v === null || v === undefined ? '' : typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || typeof v === 'bigint' ? String(v) : '';
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function colLetter(idx: number): string {
  let n = idx + 1;
  let out = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function strCell(ref: string, text: string, style: number): string {
  return `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${xmlEsc(text)}</t></is></c>`;
}

function numOrStrCell(ref: string, val: unknown, style: number): string {
  const s =
    val === null || val === undefined
      ? ''
      : typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean' || typeof val === 'bigint'
        ? String(val).trim()
        : '';
  if (/^\d+(\.\d+)?$/.test(s)) {
    return `<c r="${ref}" s="${style}"><v>${s}</v></c>`;
  }
  return strCell(ref, s || "—", style);
}

const HEADERS = [
  "Direct / Transshipment",
  "Vessel/Voyage",
  "Cut-off Date/Time",
  "ETD",
  "ETA CFS",
  "Port of Loading",
  "Transit Time Cut-Off Origin CFS to Port Of Discharge",
  "Transit Time Port of Loading to Port of Discharge",
  "Transit Time Port of Loading to CFS Destination",
  "Transit Time Cut-Off Origin CFS to CFS Destination",
];

const COL_WIDTHS = [20, 32, 26, 16, 16, 22, 16, 16, 16, 16];

export function buildScheduleXlsx({ originLabel, destinationLabel, fromDate, toDate, rows }: ScheduleXlsxInput): Buffer {
  const logoBuf = existsSync(LOGO_PNG_PATH) ? readFileSync(LOGO_PNG_PATH) : null;
  const count = Array.isArray(rows) ? rows.length : 0;

  const sheetRows = [];
  // Rows 1-4 reserved for the Oceanair logo banner
  for (let r = 1; r <= 4; r += 1) {
    sheetRows.push(`<row r="${r}" ht="20" customHeight="1"/>`);
  }
  sheetRows.push(`<row r="5" ht="24" customHeight="1">${strCell("A5", "Sailing Schedule", 1)}</row>`);
  sheetRows.push(`<row r="6" ht="19" customHeight="1">${strCell("A6", `Origin: ${originLabel || ""}`, 2)}</row>`);
  sheetRows.push(`<row r="7" ht="19" customHeight="1">${strCell("A7", `Destination: ${destinationLabel || ""}`, 2)}</row>`);
  sheetRows.push(
    `<row r="8" ht="19" customHeight="1">${strCell(
      "A8",
      `Displaying ${count} vessel${count === 1 ? "" : "s"} based on searching cutoff dates between ${fromDate || ""} and ${toDate || ""}.`,
      2
    )}</row>`
  );
  sheetRows.push(`<row r="9" ht="10" customHeight="1"/>`);

  const headerCells = HEADERS.map((h, i) => strCell(`${colLetter(i)}10`, h, 3)).join("");
  sheetRows.push(`<row r="10" ht="46" customHeight="1">${headerCells}</row>`);

  (Array.isArray(rows) ? rows : []).forEach((row, idx) => {
    const rNum = 11 + idx;
    const isAlt = idx % 2 === 1;
    const sText = isAlt ? 6 : 4;
    const sNum = isAlt ? 7 : 5;
    const cells = [
      strCell(`A${rNum}`, row.routing || "Direct", sText),
      strCell(`B${rNum}`, row.vesselVoyage || "—", sText),
      strCell(`C${rNum}`, row.cutoff || "—", sText),
      strCell(`D${rNum}`, row.etd || "—", sText),
      strCell(`E${rNum}`, row.eta || "—", sText),
      strCell(`F${rNum}`, row.portOfLoading || "—", sText),
      numOrStrCell(`G${rNum}`, row.ttCutoffPod, sNum),
      numOrStrCell(`H${rNum}`, row.ttPolPod, sNum),
      numOrStrCell(`I${rNum}`, row.ttPolCfs, sNum),
      numOrStrCell(`J${rNum}`, row.ttCutoffCfs, sNum),
    ].join("");
    sheetRows.push(`<row r="${rNum}" ht="28" customHeight="1">${cells}</row>`);
  });

  const colsXml = COL_WIDTHS.map(
    (w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`
  ).join("");

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetViews><sheetView workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="18"/>
  <cols>${colsXml}</cols>
  <sheetData>${sheetRows.join("")}</sheetData>
  <mergeCells count="4">
    <mergeCell ref="A5:J5"/>
    <mergeCell ref="A6:J6"/>
    <mergeCell ref="A7:J7"/>
    <mergeCell ref="A8:J8"/>
  </mergeCells>
  <pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
  <pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>
  ${logoBuf ? '<drawing r:id="rId1"/>' : ""}
</worksheet>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="4">
    <font><sz val="10"/><color rgb="FF12263A"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FF062A46"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF334E68"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF062A46"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF2F7FB"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCFDCE7"/></left>
      <right style="thin"><color rgb="FFCFDCE7"/></right>
      <top style="thin"><color rgb="FFCFDCE7"/></top>
      <bottom style="thin"><color rgb="FFCFDCE7"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="8">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  ${logoBuf ? '<Default Extension="png" ContentType="image/png"/>' : ""}
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${logoBuf ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ""}
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Sailing Schedule" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const entries: ZipEntry[] = [
    { name: "[Content_Types].xml", data: contentTypesXml },
    { name: "_rels/.rels", data: relsXml },
    { name: "xl/workbook.xml", data: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", data: workbookRelsXml },
    { name: "xl/styles.xml", data: stylesXml },
    { name: "xl/worksheets/sheet1.xml", data: sheetXml },
  ];

  if (logoBuf) {
    // 226px x 74px -> EMUs (1px = 9525 EMU): 2152650 x 704850
    const drawingXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <xdr:oneCellAnchor>
    <xdr:from><xdr:col>0</xdr:col><xdr:colOff>40000</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>40000</xdr:rowOff></xdr:from>
    <xdr:ext cx="2152650" cy="704850"/>
    <xdr:pic>
      <xdr:nvPicPr>
        <xdr:cNvPr id="2" name="Oceanair Logo"/>
        <xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr>
      </xdr:nvPicPr>
      <xdr:blipFill>
        <a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId1"/>
        <a:stretch><a:fillRect/></a:stretch>
      </xdr:blipFill>
      <xdr:spPr>
        <a:xfrm><a:off x="0" y="0"/><a:ext cx="2152650" cy="704850"/></a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
      </xdr:spPr>
    </xdr:pic>
    <xdr:clientData/>
  </xdr:oneCellAnchor>
</xdr:wsDr>`;

    const drawingRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/logo.png"/>
</Relationships>`;

    const sheetRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`;

    entries.push(
      { name: "xl/worksheets/_rels/sheet1.xml.rels", data: sheetRelsXml },
      { name: "xl/drawings/drawing1.xml", data: drawingXml },
      { name: "xl/drawings/_rels/drawing1.xml.rels", data: drawingRelsXml },
      { name: "xl/media/logo.png", data: logoBuf }
    );
  }

  return buildZip(entries);
}

