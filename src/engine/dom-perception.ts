/**
 * AgentSurfer - Zero-API DOM Perception Engine
 * 
 * Extracts clean structured intelligence directly from raw HTML without
 * depending on centralized or paid Web2 APIs.
 */

import {
  ExtractedLink,
  ExtractedPageData,
  ExtractedTable,
} from "../types/index.js";

export class DomPerceptionEngine {
  /**
   * Parses raw HTML string into structured page data.
   */
  public parseHtml(url: string, rawHtml: string): ExtractedPageData {
    const title = this.extractTitle(rawHtml);
    const metaTags = this.extractMetaTags(rawHtml);
    const tables = this.extractTables(rawHtml);
    const links = this.extractLinks(rawHtml, url);
    const textContent = this.extractCleanText(rawHtml);
    const isPaywalled = this.detectPaywall(rawHtml);

    return {
      url,
      title,
      textContent,
      tables,
      links,
      metaTags,
      isPaywalled,
      extractedAt: Date.now(),
    };
  }

  private extractTitle(html: string): string {
    const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    return match ? match[1].trim() : "Untitled Web Resource";
  }

  private extractMetaTags(html: string): Record<string, string> {
    const tags: Record<string, string> = {};
    const metaRegex = /<meta\s+[^>]*?(?:name|property)=["']([^"']+)["'][^>]*?content=["']([^"']+)["'][^>]*>/gi;
    let match;
    while ((match = metaRegex.exec(html)) !== null) {
      tags[match[1]] = match[2];
    }
    return tags;
  }

  private extractTables(html: string): ExtractedTable[] {
    const tables: ExtractedTable[] = [];
    const tableRegex = /<table[^>]*>([\s\S]*?)<\/table>/gi;
    let tableMatch;

    while ((tableMatch = tableRegex.exec(html)) !== null) {
      const tableContent = tableMatch[1];
      const headers: string[] = [];
      const rows: string[][] = [];

      // Extract headers
      const thRegex = /<th[^>]*>([\s\S]*?)<\/th>/gi;
      let thMatch;
      while ((thMatch = thRegex.exec(tableContent)) !== null) {
        headers.push(this.stripHtml(thMatch[1]).trim());
      }

      // Extract rows
      const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
      let trMatch;
      while ((trMatch = trRegex.exec(tableContent)) !== null) {
        const trContent = trMatch[1];
        const rowCells: string[] = [];
        const tdRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
        let tdMatch;
        while ((tdMatch = tdRegex.exec(trContent)) !== null) {
          rowCells.push(this.stripHtml(tdMatch[1]).trim());
        }
        if (rowCells.length > 0) {
          rows.push(rowCells);
        }
      }

      tables.push({
        headers: headers.length > 0 ? headers : rows[0] || [],
        rows: headers.length > 0 ? rows : rows.slice(1),
        rowCount: rows.length,
      });
    }

    return tables;
  }

  private extractLinks(html: string, baseUrl: string): ExtractedLink[] {
    const links: ExtractedLink[] = [];
    const aRegex = /<a\s+[^>]*?href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let match;

    while ((match = aRegex.exec(html)) !== null && links.length < 50) {
      const href = match[1];
      const text = this.stripHtml(match[2]).trim();
      if (href && !href.startsWith("#") && !href.startsWith("javascript:")) {
        try {
          const absoluteUrl = new URL(href, baseUrl).toString();
          links.push({ text: text || absoluteUrl, url: absoluteUrl });
        } catch {
          // ignore malformed URLs
        }
      }
    }

    return links;
  }

  private extractCleanText(html: string): string {
    // Remove scripts, styles, noscript
    const clean = html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
      .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, "");

    const text = this.stripHtml(clean);
    return text.replace(/\s+/g, " ").trim().substring(0, 5000);
  }

  private detectPaywall(html: string): boolean {
    const paywallPatterns = [
      /paywall/i,
      /subscribe\s+to\s+continue/i,
      /access\s+restricted/i,
      /members\s+only/i,
      /http\s*402/i,
      /payment\s+required/i,
    ];
    return paywallPatterns.some((p) => p.test(html));
  }

  private stripHtml(str: string): string {
    return str.replace(/<[^>]*>?/gm, "");
  }
}
