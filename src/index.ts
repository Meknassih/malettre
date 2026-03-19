import { Command } from 'commander';
import { Eta } from 'eta';
import path from 'node:path';
import { open, constants as fsconst, FileHandle } from 'node:fs/promises';

const eta = new Eta({ views: path.join(import.meta.dirname,"..", "templates")});

const program = new Command();
program
  .name("malettre")
  .description("Formats and structures a letter with french standards read to print.")
  .version("1.0.0")
  .option("-o --output [outPath]", "path to the output file", "letter.html")
  .argument("<inPath>", "path to MD file containing main content of the letter")
  .action(async (path: string, options) => {
    const res = eta.render("./layout.eta", {
      title: "Ma lettre de test",
      body: "Corps de ma lettre de test."
    });
    let filehandle: FileHandle;
    try {
      filehandle = await open(options.output, "w");
      const wres = await filehandle.write(res);
      console.log(`${options.output} written, ${wres.bytesWritten} bytes`);
    } catch (err) {
      console.error("Failed to write to", options.output);
      throw new Error(err);
    } finally {
      await filehandle?.close();
    }
  });

program.parse();
    
