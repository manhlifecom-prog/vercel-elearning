import { existsSync } from "node:fs";
import { extname, resolve as resolvePath } from "node:path";
import { pathToFileURL } from "node:url";

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const candidate = resolvePath(process.cwd(), "src", specifier.slice(2));
    const file = extname(candidate) ? candidate : `${candidate}.ts`;
    if (existsSync(file)) return { shortCircuit: true, url: pathToFileURL(file).href };
  }
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && !extname(specifier)) return nextResolve(`${specifier}.ts`, context);
    throw error;
  }
}
