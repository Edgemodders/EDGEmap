// A .css file imported as its text (esbuild's text loader): media/buttons.css, EDGEfx's file taken as it is.
declare module "*.css" {
  const text: string;
  export default text;
}
