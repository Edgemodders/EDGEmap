// A .reds file imported as its text (esbuild's text loader): the framework's script, which Add to
// Project writes into a project.
declare module "*.reds" {
  const text: string;
  export default text;
}
