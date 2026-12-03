/** Vite's `?raw` imports: the file's text as a string. Used by tests that read the docs. */
declare module '*?raw' {
  const text: string;
  export default text;
}
