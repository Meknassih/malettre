import { open, mkdir, type FileHandle, readdir } from 'node:fs/promises';
import path from 'node:path';
import { dataDir } from './config.js';

export async function getAppData(relpath: string[]): Promise<Buffer | null> {
  let filehandle: FileHandle | null = null,
    buf: Buffer | null = null,
    readError = false;
  if (!relpath || !relpath.length || relpath.length < 1) {
    throw new Error(`Invalid relpath ${JSON.stringify(relpath)}`);
  }
  const filepath = path.join(dataDir, ...relpath);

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
    throw new Error(`Invalid relpath ${JSON.stringify(relpath)}`);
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

export async function lsAppData(relpath: string[]) {
  const dirpath = path.join(dataDir, ...relpath);
  let entries: string[] = [];
  try {
    entries = await readdir(dirpath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
      throw err;
    }
  }
  return entries;
}
