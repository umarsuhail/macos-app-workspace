// Writes a ZIP archive as a stream, one file at a time, so a whole project can download
// without holding every image in memory. Files are stored as they are (images are
// already compressed). Names are UTF-8, and a repeated name gets " (2)" before its
// extension.
export type ZipEntry = { name: string; date: Date; read: () => Promise<Uint8Array> };

const TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosTime(d: Date) {
  const year = Math.min(Math.max(d.getFullYear(), 1980), 2107);
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

export function uniqueNames(names: string[]) {
  const used = new Set<string>();
  return names.map(original => {
    let name = original;
    const dot = original.lastIndexOf(".");
    const base = dot > 0 ? original.slice(0, dot) : original;
    const ext = dot > 0 ? original.slice(dot) : "";
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base} (${n})${ext}`;
    used.add(name.toLowerCase());
    return name;
  });
}

/** Total bytes a ZIP of these sizes would need fits the classic (non-ZIP64) format. */
export const fitsZip = (sizes: number[]) => sizes.length < 0xffff && sizes.reduce((a, b) => a + b + 200, 22) < 0xffffffff;

export function zipStream(entries: ZipEntry[]): ReadableStream<Uint8Array> {
  const names = uniqueNames(entries.map(e => e.name));
  const central: Uint8Array[] = [];
  let offset = 0;
  let index = 0;
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (index < entries.length) {
        const entry = entries[index];
        const name = encoder.encode(names[index]);
        index++;
        const data = await entry.read();
        const crc = crc32(data);
        const { time, date } = dosTime(entry.date);
        const local = new DataView(new ArrayBuffer(30));
        local.setUint32(0, 0x04034b50, true);
        local.setUint16(4, 20, true);
        local.setUint16(6, 0x0800, true); // UTF-8 names
        local.setUint16(8, 0, true); // stored
        local.setUint16(10, time, true);
        local.setUint16(12, date, true);
        local.setUint32(14, crc, true);
        local.setUint32(18, data.length, true);
        local.setUint32(22, data.length, true);
        local.setUint16(26, name.length, true);
        local.setUint16(28, 0, true);
        const header = new DataView(new ArrayBuffer(46));
        header.setUint32(0, 0x02014b50, true);
        header.setUint16(4, 20, true);
        header.setUint16(6, 20, true);
        header.setUint16(8, 0x0800, true);
        header.setUint16(10, 0, true);
        header.setUint16(12, time, true);
        header.setUint16(14, date, true);
        header.setUint32(16, crc, true);
        header.setUint32(20, data.length, true);
        header.setUint32(24, data.length, true);
        header.setUint16(28, name.length, true);
        header.setUint32(42, offset, true);
        central.push(new Uint8Array(header.buffer), name);
        controller.enqueue(new Uint8Array(local.buffer));
        controller.enqueue(name);
        controller.enqueue(data);
        offset += 30 + name.length + data.length;
        return;
      }
      const size = central.reduce((n, part) => n + part.length, 0);
      for (const part of central) controller.enqueue(part);
      const end = new DataView(new ArrayBuffer(22));
      end.setUint32(0, 0x06054b50, true);
      end.setUint16(8, entries.length, true);
      end.setUint16(10, entries.length, true);
      end.setUint32(12, size, true);
      end.setUint32(16, offset, true);
      controller.enqueue(new Uint8Array(end.buffer));
      controller.close();
    },
  });
}
