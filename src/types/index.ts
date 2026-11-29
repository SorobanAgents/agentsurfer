export interface ExtractedTable {
  headers: string[];
  rows: string[][];
  rowCount: number;
}

export interface ExtractedLink {
  text: string;
  url: string;
}

export interface ExtractedPageData {
  url: string;
  title: string;
  textContent: string;
  tables: ExtractedTable[];
  links: ExtractedLink[];
  metaTags: Record<string, string>;
  isPaywalled: boolean;
  paywallStatus?: number;
  extractedAt: number;
}

export interface SurferTaskExecution {
  taskId: string;
  targetUrl: string;
  status: "SUCCESS" | "PAYWALL_RESOLVED" | "EXTRACTION_COMPLETE" | "FAILED";
  extractedData: ExtractedPageData;
  equivalentApiCostUsd: number; // e.g. $5.00
  actualSurferCostStroops: number; // e.g. 100 stroops (0.00001 XLM = $0.0000012)
  savingsPct: string; // "99.999%"
  onChainAttestationHash?: string;
}
