import { Eta } from 'eta';
import path from 'node:path';
import markdownit from 'markdown-it';
import envPaths from 'env-paths';

export const paths = envPaths("malettre");
export const dataDir = paths.data;

// Different path in dev vs build environment
const views = import.meta.dirname.endsWith("src") ?
  path.join(import.meta.dirname, "..", "templates") :
  path.join(import.meta.dirname, "templates");
export const eta = new Eta({
  views,
  // Disable escaping to render HTML tags
  autoEscape: false
});

export const md = markdownit({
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
