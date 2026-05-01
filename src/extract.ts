import { Readability } from "@mozilla/readability";

export type ExtractPayload = {
  url: string;
  title: string;
  text: string;
  excerpt?: string;
};

export function extractJDPage(): ExtractPayload {
  const url = location.href;
  const title = document.title;
  try {
    const clone = document.cloneNode(true) as Document;
    const article = new Readability(clone).parse();
    if (article?.textContent && article.textContent.length > 200) {
      return {
        url,
        title,
        text: article.textContent,
        excerpt: article.excerpt ?? undefined,
      };
    }
  } catch {
    /* fall through */
  }
  const text = document.body?.innerText ?? "";
  return { url, title, text: text.slice(0, 50000) };
}
