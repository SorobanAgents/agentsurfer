/**
 * AgentSurfer Table Exporter & Interactive DOM Tree Utilities
 * Provides deterministic sorting, search filtering, and JSON/TSV serialization
 * for extracted web tables.
 */

export interface DomInspectorTable {
  headers: string[];
  rows: string[][];
}

export function filterTableRows(table: DomInspectorTable, query: string): string[][] {
  const q = query.trim().toLowerCase();
  if (!q) return [...table.rows];
  return table.rows.filter((row) =>
    row.some((cell) => cell.toLowerCase().includes(q))
  );
}

export function sortTableRows(
  rows: string[][],
  columnIndex: number,
  ascending: boolean = true
): string[][] {
  return [...rows].sort((a, b) => {
    const va = a[columnIndex] ?? "";
    const vb = b[columnIndex] ?? "";
    const na = Number.parseFloat(va.replace(/[^0-9.-]/g, ""));
    const nb = Number.parseFloat(vb.replace(/[^0-9.-]/g, ""));
    let cmp: number;
    if (Number.isFinite(na) && Number.isFinite(nb)) {
      cmp = na - nb;
    } else {
      cmp = va.localeCompare(vb);
    }
    return ascending ? cmp : -cmp;
  });
}

export function tableToJson(table: DomInspectorTable): string {
  const objects = table.rows.map((row) => {
    const obj: Record<string, string> = {};
    table.headers.forEach((h, i) => {
      obj[h] = row[i] ?? "";
    });
    return obj;
  });
  return JSON.stringify(objects, null, 2);
}

export function tableToTsv(table: DomInspectorTable): string {
  const escape = (v: string) => v.replace(/[\t\r\n]+/g, " ");
  const lines = [
    table.headers.map(escape).join("\t"),
    ...table.rows.map((r) => r.map(escape).join("\t")),
  ];
  return lines.join("\n");
}
