import { Command } from 'commander';
import { Eta } from 'eta';
import path from 'node:path';

const eta = new Eta({ views: path.join(import.meta.dirname,"..", "templates")});

const program = new Command();
program
  .name("malettre")
  .description("Formats and structures a letter with french standards read to print.")
  .version("1.0.0")
  .argument("<path>", "path to MD file containing main content of the letter")
  .action((path: string) => {
    const res = eta.render("./layout.eta", {
      title: "Ma lettre de test",
      body: "Corps de ma lettre de test."
    });
    console.log(res);
  });

program.parse();
    
