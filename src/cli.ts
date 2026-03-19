import { Command } from 'commander';
import { open, type FileHandle } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import * as prompt from '@clack/prompts';
import { eta, md, dataDir } from './config.js';
import { writeAppData } from './storage.js';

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

export const program = new Command();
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
