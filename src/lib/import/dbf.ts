export type DbfRecord = Record<string, string>;

/** Reads a dBase III file, the format of the old system. Every value comes back as trimmed text. */
export function readDbf(buffer: ArrayBuffer): DbfRecord[] {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (bytes.length < 32 || (bytes[0] & 0x07) !== 3) throw new Error("not a dbf file");
  const text = new TextDecoder("windows-1252");
  const headerSize = view.getUint16(8, true);
  const recordSize = view.getUint16(10, true);
  const count = view.getUint32(4, true);

  const fields: { name: string; start: number; size: number }[] = [];
  let start = 1; // the first byte of each record says whether it was deleted
  for (let at = 32; at < headerSize && bytes[at] !== 0x0d; at += 32) {
    const name = text.decode(bytes.subarray(at, at + 11)).split("\0")[0];
    fields.push({ name, start, size: bytes[at + 16] });
    start += bytes[at + 16];
  }
  if (headerSize + count * recordSize > bytes.length) throw new Error("truncated dbf file");

  const records: DbfRecord[] = [];
  for (let i = 0; i < count; i++) {
    const offset = headerSize + i * recordSize;
    if (bytes[offset] === 0x2a) continue;
    records.push(
      Object.fromEntries(
        fields.map(({ name, start, size }) => [
          name,
          text.decode(bytes.subarray(offset + start, offset + start + size)).replaceAll("\0", "").trim(),
        ]),
      ),
    );
  }
  return records;
}
