// CSV import/export utilities for transactions

export interface TransactionCSV {
  date: string
  type: 'income' | 'expense'
  amount: number
  category: string
  description: string
}

export interface ImportResult {
  success: boolean
  transactions: TransactionCSV[]
  errors: string[]
  warnings: string[]
}

// Export transactions to CSV
export function exportTransactionsToCSV(transactions: any[]): string {
  if (transactions.length === 0) return ''

  // CSV header
  const headers = ['Date', 'Type', 'Amount', 'Category', 'Description']

  // Convert transactions to CSV rows
  const rows = transactions.map(transaction => [
    transaction.date,
    transaction.type,
    transaction.amount.toFixed(2),
    transaction.categories?.name || '',
    transaction.description || ''
  ])

  // Combine headers and rows
  const csvContent = [headers, ...rows]
    .map(row => row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(','))
    .join('\n')

  return csvContent
}

// Download CSV file
export function downloadCSV(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')

  if (link.download !== undefined) {
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', filename)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }
}

// Parse CSV content to transactions
export function parseCSV(csvContent: string): TransactionCSV[] {
  const lines = csvContent.split('\n').filter(line => line.trim() !== '')
  if (lines.length < 2) return []

  // Skip header row
  const dataLines = lines.slice(1)

  return dataLines.map((line, index) => {
    // Split by comma but handle quoted fields
    const fields: string[] = []
    let current = ''
    let inQuotes = false

    for (let i = 0; i < line.length; i++) {
      const char = line[i]

      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          // Escaped quote
          current += '"'
          i++ // Skip next quote
        } else {
          // Toggle quote state
          inQuotes = !inQuotes
        }
      } else if (char === ',' && !inQuotes) {
        // Field separator
        fields.push(current.trim())
        current = ''
      } else {
        current += char
      }
    }

    // Add the last field
    fields.push(current.trim())

    // Remove surrounding quotes and unescape
    const cleanFields = fields.map(field => {
      if (field.startsWith('"') && field.endsWith('"')) {
        return field.slice(1, -1).replace(/""/g, '"')
      }
      return field
    })

    return {
      date: cleanFields[0] || '',
      type: (cleanFields[1]?.toLowerCase() as 'income' | 'expense') || 'expense',
      amount: parseFloat(cleanFields[2]) || 0,
      category: cleanFields[3] || '',
      description: cleanFields[4] || ''
    }
  })
}

// Validate parsed transactions
export function validateTransactions(transactions: TransactionCSV[]): ImportResult {
  const errors: string[] = []
  const warnings: string[] = []
  const validTransactions: TransactionCSV[] = []

  transactions.forEach((transaction, index) => {
    const rowNum = index + 2 // +2 because we skip header and arrays are 0-indexed

    // Validate date
    if (!transaction.date) {
      errors.push(`Row ${rowNum}: Date is required`)
      return
    }

    const date = new Date(transaction.date)
    if (isNaN(date.getTime())) {
      errors.push(`Row ${rowNum}: Invalid date format. Use YYYY-MM-DD`)
      return
    }

    // Validate type
    if (!['income', 'expense'].includes(transaction.type)) {
      errors.push(`Row ${rowNum}: Type must be 'income' or 'expense'`)
      return
    }

    // Validate amount
    if (isNaN(transaction.amount) || transaction.amount <= 0) {
      errors.push(`Row ${rowNum}: Amount must be a positive number`)
      return
    }

    // Validate category (optional but warn if empty)
    if (!transaction.category.trim()) {
      warnings.push(`Row ${rowNum}: Category is empty - transaction will be uncategorized`)
    }

    // Create validated transaction
    validTransactions.push({
      ...transaction,
      date: date.toISOString().split('T')[0], // Normalize to YYYY-MM-DD
      amount: Math.round(transaction.amount * 100) / 100, // Round to 2 decimal places
      category: transaction.category.trim(),
      description: transaction.description.trim()
    })
  })

  return {
    success: errors.length === 0,
    transactions: validTransactions,
    errors,
    warnings
  }
}

// Read file as text
export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target?.result as string)
    reader.onerror = (e) => reject(new Error('Failed to read file'))
    reader.readAsText(file)
  })
}