// Stops before closing punctuation, so "(https://a.b)." links only the address.
const LINK = /(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]])/gi;

/** Splits text into plain parts and http(s) links. No other scheme ever becomes a link. */
export const splitLinks = (text: string) =>
  text
    .split(LINK)
    .map((part, i) => ({ text: part, isLink: i % 2 === 1 }))
    .filter((p) => p.text);
