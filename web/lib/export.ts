/**
 * Export utilities for CSV and Excel
 */

export interface ExportData {
  headers: string[];
  rows: (string | number | null)[][];
}

/**
 * Convert data to CSV format
 */
export function toCSV(data: ExportData): string {
  const { headers, rows } = data;
  
  // Escape CSV values
  const escapeCSV = (value: string | number | null): string => {
    if (value === null || value === undefined) return '';
    const str = String(value);
    // If contains comma, quote, or newline, wrap in quotes and escape quotes
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  // Create CSV header
  const csvHeader = headers.map(escapeCSV).join(',');
  
  // Create CSV rows
  const csvRows = rows.map(row => 
    row.map(escapeCSV).join(',')
  );

  return [csvHeader, ...csvRows].join('\n');
}

/**
 * Download CSV file
 */
export function downloadCSV(data: ExportData, filename: string = 'export.csv'): void {
  const csv = toCSV(data);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  
  if (link.download !== undefined) {
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

/**
 * Convert data to Excel (XLSX) format using SheetJS-like structure
 * Note: For full Excel support, you'd need a library like xlsx
 * This is a simplified version that creates a TSV (tab-separated) file
 * that Excel can open
 */
export function toExcel(data: ExportData): string {
  const { headers, rows } = data;
  
  // Excel uses tab-separated values
  const tsvHeader = headers.join('\t');
  const tsvRows = rows.map(row => 
    row.map(cell => {
      if (cell === null || cell === undefined) return '';
      // Escape tabs and newlines
      return String(cell).replace(/\t/g, ' ').replace(/\n/g, ' ');
    }).join('\t')
  );

  return [tsvHeader, ...tsvRows].join('\n');
}

/**
 * Download Excel file (TSV format)
 */
export function downloadExcel(data: ExportData, filename: string = 'export.xls'): void {
  const excel = toExcel(data);
  const blob = new Blob([excel], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const link = document.createElement('a');
  
  if (link.download !== undefined) {
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

/**
 * Format date for export
 */
export function formatDateForExport(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

/**
 * Format datetime for export
 */
export function formatDateTimeForExport(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

