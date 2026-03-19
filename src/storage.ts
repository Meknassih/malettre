import { open, mkdir, type FileHandle } from 'node:fs/promises';
import path from 'node:path';
import { dataDir } from './config.js';

export async function getAppData(name: string): Promise<Buffer | null> {
  let filehandle: FileHandle | null = null,
    buf: Buffer | null = null,
    readError = false;
  const filepath = path.join(dataDir, name);

  try {
    filehandle = await open(filepath, "r");
    const { size } = await filehandle.stat();
    buf = Buffer.alloc(size);
    let rres = await filehandle.read(buf);
    console.log(`${path} read, ${rres.bytesRead} bytes`);
  } catch (err) {
    readError = true;
  } finally {
    await filehandle?.close();
    filehandle = null;
  }

  if (!readError && buf && buf.byteLength > 0)
    return buf;
  else
    return null;
}

export async function writeAppData(relpath: string[], data: Buffer | string): Promise<number | undefined> {
  let filehandle: FileHandle | null = null,
    writeError = null,
    wres: { bytesWritten: number, buffer: Buffer<ArrayBufferLike> } | null = null;
  if (!relpath || !relpath.length || relpath.length < 1) {
    throw new Error(`Writing to invalid relpath ${JSON.stringify(relpath)}`);
  }
  const filepath = path.join(dataDir, ...relpath);
  console.debug("convert data to buffer")
  if (!Buffer.isBuffer(data)) {
    data = Buffer.from(data);
  }

  try {
    const enclosingDir = path.join(dataDir, ...(relpath.toSpliced(relpath.length - 1, 1)));
    await mkdir(enclosingDir, { recursive: true });
    filehandle = await open(filepath, "w");
    wres = await filehandle.write(data);
    console.log(`${filepath} written, ${wres.bytesWritten} bytes`);
  } catch (err) {
    writeError = err;
  } finally {
    await filehandle?.close();
    filehandle = null;
  }

  if (!writeError)
    return wres?.bytesWritten;
  else
    throw writeError;
}
