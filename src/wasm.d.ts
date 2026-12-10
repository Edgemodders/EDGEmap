// A WebAssembly file bundled as its bytes (esbuild's `binary` loader).
declare module "*.wasm" {
  const bytes: Uint8Array;
  export default bytes;
}
