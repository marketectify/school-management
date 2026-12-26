// Reads an Excel (.xlsx) or CSV file in the browser. Returns rows of plain text.
export function readCsv(text) {
  const first = text.split(/\r?\n/, 1)[0], split = [',', ';', '\t'].map(mark => [first.split(mark).length, mark]).sort((a, b) => b[0] - a[0])[0][1];
  const rows = [[]]; let cell = '', quoted = false; const clean = text.replace(/^\ufeff/, '');
  for (let i = 0; i < clean.length; i++) { const c = clean[i];
    if (quoted) { if (c === '"' && clean[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === split) { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); }
    else cell += c; }
  rows.at(-1).push(cell.replace(/\r$/, '')); return rows;
}
async function unzip(buffer) {
  const view = new DataView(buffer), names = new TextDecoder(); let end = buffer.byteLength - 22; while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--; if (end < 0) throw new Error('This is not an Excel file.');
  const files = {}; let at = view.getUint32(end + 16, true);
  for (let i = 0; i < view.getUint16(end + 10, true); i++) { const method = view.getUint16(at + 10, true), size = view.getUint32(at + 20, true), length = view.getUint16(at + 28, true), start = view.getUint32(at + 42, true); const name = names.decode(new Uint8Array(buffer, at + 46, length));
    files[name] = async () => { const from = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true), bytes = new Uint8Array(buffer, from, size); return method ? new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : names.decode(bytes); };
    at += 46 + length + view.getUint16(at + 30, true) + view.getUint16(at + 32, true); }
  return files;
}
const parse = text => new DOMParser().parseFromString(text, 'text/xml');
const all = (node, name) => [...node.getElementsByTagNameNS('*', name)];
async function readXlsx(buffer) {
  const files = await unzip(buffer), sheet = Object.keys(files).filter(name => /^xl\/worksheets\/sheet\d+\.xml$/.test(name)).sort((a, b) => a.length - b.length || a.localeCompare(b))[0]; if (!sheet) throw new Error('No sheet was found in this file.');
  const shared = files['xl/sharedStrings.xml'] ? all(parse(await files['xl/sharedStrings.xml']()), 'si').map(item => all(item, 't').filter(node => node.parentNode.localName !== 'rPh').map(node => node.textContent).join('')) : [];
  return all(parse(await files[sheet]()), 'row').map(row => { const out = []; for (const cell of all(row, 'c')) { const letters = (cell.getAttribute('r') ?? '').replace(/\d/g, ''); const index = letters ? [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1 : out.length; const type = cell.getAttribute('t'), value = all(cell, 'v')[0]?.textContent ?? ''; if (index > 200) continue;
    out[index] = type === 's' ? shared[Number(value)] ?? '' : type === 'inlineStr' ? all(cell, 't').map(node => node.textContent).join('') : value; } return Array.from(out, value => value ?? ''); });
}
export async function readSheet(file) {
  if (file.size > 5e6) throw new Error('Choose a file up to 5 MB.');
  const rows = /\.xlsx$/i.test(file.name) ? await readXlsx(await file.arrayBuffer()) : /\.xls$/i.test(file.name) ? (() => { throw new Error('Save this old Excel file as .xlsx or .csv first.'); })() : readCsv(await file.text());
  return rows.map(row => row.map(value => String(value).trim())).filter(row => row.some(Boolean));
}
