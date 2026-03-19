import { Command } from 'commander';
import { Eta } from 'eta';
import path from 'node:path';
import { open, mkdir, type FileHandle } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import markdownit from 'markdown-it';
import * as prompt from '@clack/prompts';
import envPaths from 'env-paths';

const paths = envPaths("malettre");
const dataDir = paths.data;

const eta = new Eta({
  views: path.join(import.meta.dirname, "..", "templates"),
  // Disable escaping to render HTML tags
  autoEscape: false
});

const md = markdownit({
  // Enable HTML tags in source
  html: true,
  // Use '/' to close single tags (<br />).
  // This is only for full CommonMark compatibility.
  xhtmlOut: true,
  // Convert '\n' in paragraphs into <br>
  breaks: true,
  // Autoconvert URL-like text to links
  linkify: true,
  // Enable some language-neutral replacement + quotes beautification
  // For the full list of replacements, see https://github.com/markdown-it/markdown-it/blob/master/lib/rules_core/replacements.mjs
  typographer: true,
});

let sender = {
  fullname: "",
  org: "",
  street: "",
  zip: "",
  city: "",
  country: "",
  email: "",
  phone: ""
}, recipient = {
  fullname: "",
  org: "",
  street: "",
  zip: "",
  city: "",
  country: "",
  email: "",
  phone: ""
}, letter = {
  date: new Date(),
  subject: "",
  hasSignatureField: true,
  preSign: "",
  postSign: "",
};

async function getAppData(name: string): Promise<Buffer | null> {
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

async function writeAppData(relpath: string[], data: Buffer | string): Promise<number | undefined> {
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

async function saveSender(label: string) {
  const relPath = ["senders", `${label}.json`];
  if (existsSync(path.join(dataDir, ...relPath))) {
    const shouldOverwrite = await prompt.confirm({
      message: "A sender with the same label exists, overwrite?"
    });
    if (!shouldOverwrite) {
      const newLabel = await prompt.text({
        message: "Provide a new label",
        validate: (v) => {
          if (v == "" || v === label) return "Provide another label";
        }
      });
      if (prompt.isCancel(newLabel)) {
        prompt.log.warn("Cancel saving sender");
        return null;
      }
      relPath[1] = `${newLabel}.json`;
    }
  }
  return await writeAppData(relPath, JSON.stringify(sender, null, 2));
}

const program = new Command();
program
  .name("malettre")
  .description("Formats and structures a letter with french standards read to print.")
  .version("1.0.0")
  .option("-o --output [outPath]", "path to the output file", "letter.html")
  .option("-t --title [title]", "output document title", "Lettre")
  .argument("<inPath>", "path to MD file containing main content of the letter")
  .action(async (path: string, options) => {
    sender = await prompt.group({
      fullname: () => prompt.text({
        message: "Sender full name",
      }),
      org: () => prompt.text({
        message: "Sender organization/company",
      }),
      street: () => prompt.text({
        message: "Sender street (eg: 1 Rue de l'Exemple)",
      }),
      zip: () => prompt.text({
        message: "Sender ZIP code",
      }),
      city: () => prompt.text({
        message: "Sender city",
      }),
      country: () => prompt.text({
        message: "Sender country",
        initialValue: "France"
      }),
      email: () => prompt.text({
        message: "Sender email",
      }),
      phone: () => prompt.text({
        message: "Sender phone",
      }),
    });
    const shouldSaveSender = await prompt.confirm({ message: "Save this sender?" });
    if (shouldSaveSender) {
      const senderLabel = await prompt.text({
        message: "Save sender as",
        initialValue: sender.fullname.replaceAll(' ', '_')
      });
      if (prompt.isCancel(senderLabel)) {
        prompt.log.warn("Cancel saving sender");
      } else {
        console.debug("call saveSender")
        try {
          await saveSender(senderLabel);
        } catch (err) {
          prompt.log.error("Failed to save sender");
          if (err instanceof Error)
            prompt.log.error(`${err.message}`)
        }
      }
    }
    let mdtext: Buffer | null = null,
      filehandle: FileHandle | null = null;
    let readError = false;
    try {
      filehandle = await open(path, "r");
      const { size } = await filehandle.stat();
      mdtext = Buffer.alloc(size);
      let rres = await filehandle.read(mdtext);
      console.log(`${path} read, ${rres.bytesRead} bytes`);
    } catch (err) {
      readError = true;
    } finally {
      await filehandle?.close();
      filehandle = null;
    }
    if (readError) program.error(`Failed to read ${path}`, { exitCode: 1, code: "fs.read.input" });

    let body = "";
    try {
      body = md.render(mdtext!.toString());
    } catch (err) {
      program.error("Failed to parse Markdown", { exitCode: 2, code: "md.render" });
    }

    let htmlout = "";
    try {
      htmlout = eta.render("./layout.eta", {
        title: options.title,
        body
      });
    } catch (err) {
      program.error("Failed to render HTML", { exitCode: 3, code: "eta.render" });
    }

    let writeError = false;
    try {
      filehandle = await open(options.output, "w");
      const wres = await filehandle.write(htmlout);
      console.log(`${options.output} written, ${wres.bytesWritten} bytes`);
    } catch (err) {
      writeError = true;
    } finally {
      await filehandle?.close();
      filehandle = null;
    }
    if (writeError) program.error(`Failed to write ${options.output}`, { exitCode: 4, code: "fs.write.output" });
  });

program.parse();

