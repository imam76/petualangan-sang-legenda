/** Naskah cerita `.ink` diimpor sebagai `StoryDef` yang sudah dikompilasi (tools/ink.ts). */
declare module '*.ink' {
  const story: import('../core/content').StoryDef;
  export default story;
}
