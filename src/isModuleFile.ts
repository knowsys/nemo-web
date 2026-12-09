/**
 * Returns whether an input file is a module, which `@use` reads: one whose name ends in `.rls`
 */
export function isModuleFile(resource: string) {
  return resource.endsWith(".rls");
}
