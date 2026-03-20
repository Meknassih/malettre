import { Command } from 'commander';
import { open, type FileHandle } from 'node:fs/promises';
import { promptForRecipient, promptForSender } from './prompts.js';
import { Letter } from './Letter.js';
import { eta, md } from './config.js';

export const program = new Command();
program
  .name("malettre")
  .description("Formats and structures a letter with french standards read to print.")
  .version("1.0.0")
  .option("-o --output [outPath]", "path to the output file", "letter.html")
  .option("-t --title [title]", "output document title", "Lettre")
  .argument("<inPath>", "path to MD file containing main content of the letter")
  .action(async (path: string, options) => {
    const letter = new Letter();

    letter.sender = await promptForSender();
    letter.recipient = await promptForRecipient();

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
