"use client"

import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Download, Upload, FileText, AlertTriangle, CheckCircle, XCircle, ExternalLink } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import {
  exportTransactionsToCSV,
  downloadCSV,
  parseCSV,
  validateTransactions,
  readFileAsText,
  type TransactionCSV,
  type ImportResult
} from "@/lib/csv-utils"
import { useBudget } from "@/lib/budget-context"
import { createTransaction } from "@/lib/actions/transactions"
import { useTransition } from "react"

interface Category {
  id: string
  name: string
  type: "income" | "expense"
  color: string
}

interface CsvImportExportProps {
  categories: Category[]
  onImportComplete?: () => void
}

export function CsvImportExport({ categories, onImportComplete }: CsvImportExportProps) {
  const { refreshBudget } = useBudget()
  const [isExporting, setIsExporting] = useState(false)
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false)
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [importProgress, setImportProgress] = useState(0)
  const [importResult, setImportResult] = useState<ImportResult | null>(null)
  const [pendingTransactions, setPendingTransactions] = useState<TransactionCSV[]>([])
  const [isPending, startTransition] = useTransition()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleExport = async () => {
    setIsExporting(true)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        alert('Please log in to export transactions')
        return
      }

      const { data: transactions, error } = await supabase
        .from('transactions')
        .select('*, categories(name, color)')
        .eq('user_id', user.id)
        .order('date', { ascending: false })

      if (error) {
        alert('Failed to fetch transactions for export')
        return
      }

      if (!transactions || transactions.length === 0) {
        alert('No transactions to export')
        return
      }

      const csvContent = exportTransactionsToCSV(transactions)
      const filename = `transactions_${new Date().toISOString().split('T')[0]}.csv`
      downloadCSV(csvContent, filename)

    } catch (error) {
      console.error('Export error:', error)
      alert('Failed to export transactions')
    } finally {
      setIsExporting(false)
    }
  }

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.name.toLowerCase().endsWith('.csv')) {
      alert('Please select a CSV file')
      return
    }

    try {
      const csvContent = await readFileAsText(file)
      const parsedTransactions = parseCSV(csvContent)
      const validationResult = validateTransactions(parsedTransactions)

      setImportResult(validationResult)
      setPendingTransactions(validationResult.transactions)
      setIsConfirmDialogOpen(true)

    } catch (error) {
      console.error('File read error:', error)
      alert('Failed to read the CSV file')
    }
  }

  const handleImportConfirm = async () => {
    if (!importResult?.success || pendingTransactions.length === 0) return

    setIsConfirmDialogOpen(false)
    setIsImporting(true)
    setImportProgress(0)

    let successCount = 0
    const errors: string[] = []

    for (let i = 0; i < pendingTransactions.length; i++) {
      const transaction = pendingTransactions[i]

      // Find category ID by name
      const category = categories.find(c =>
        c.name.toLowerCase() === transaction.category.toLowerCase() &&
        c.type === transaction.type
      )

      // Create FormData for server action
      const formData = new FormData()
      formData.append("type", transaction.type)
      formData.append("amount", transaction.amount.toString())
      formData.append("category_id", category?.id || "")
      formData.append("description", transaction.description)
      formData.append("date", transaction.date)

      try {
        const result = await createTransaction(formData)

        if (result.success) {
          successCount++
        } else {
          errors.push(`Row ${i + 2}: ${result.error}`)
        }
      } catch (error) {
        errors.push(`Row ${i + 2}: Failed to import transaction`)
      }

      setImportProgress(((i + 1) / pendingTransactions.length) * 100)
    }

    // Refresh budget data
    await refreshBudget()

    // Show results
    const resultMessage = `Import complete!\n\n✅ ${successCount} transactions imported successfully`
    if (errors.length > 0) {
      alert(`${resultMessage}\n\n❌ ${errors.length} transactions failed:\n${errors.slice(0, 5).join('\n')}${errors.length > 5 ? '\n...' : ''}`)
    } else {
      alert(resultMessage)
    }

    // Reset state
    setImportResult(null)
    setPendingTransactions([])
    setIsImportDialogOpen(false)
    onImportComplete?.()
    setIsImporting(false)
    setImportProgress(0)
  }

  return (
    <>
      <div className="flex gap-2">
        <Button
          variant="outline"
          onClick={handleExport}
          disabled={isExporting}
          className="flex items-center gap-2"
        >
          <Download className="h-4 w-4" />
          {isExporting ? 'Exporting...' : 'Export CSV'}
        </Button>

        <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="flex items-center gap-2">
              <Upload className="h-4 w-4" />
              Import CSV
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Import Transactions from CSV</DialogTitle>
              <DialogDescription>
                Upload a CSV file to import transactions. The file should have these columns:
                Date, Type, Amount, Category, Description
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-6 text-center">
                <FileText className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                  Click to select a CSV file
                </p>
                <Button
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Choose File
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </div>

              <div className="text-xs text-gray-500 space-y-2">
                <p><strong>CSV Format:</strong></p>
                <p>Date,Type,Amount,Category,Description</p>
                <p>2024-01-15,expense,50.00,Groceries,Weekly shopping</p>
                <p>2024-01-16,income,3000.00,Salary,Monthly salary</p>
                <div className="pt-2">
                  <a
                    href="/sample-transactions.csv"
                    download
                    className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Download sample CSV template
                  </a>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsImportDialogOpen(false)}>
                Cancel
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Import Confirmation Dialog */}
      <AlertDialog open={isConfirmDialogOpen} onOpenChange={setIsConfirmDialogOpen}>
        <AlertDialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Import</AlertDialogTitle>
            <AlertDialogDescription>
              Review the transactions to be imported. {pendingTransactions.length} transactions found.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {importResult && (
            <div className="space-y-4">
              {/* Errors */}
              {importResult.errors.length > 0 && (
                <Alert className="border-red-200 bg-red-50 dark:bg-red-950/20">
                  <XCircle className="h-4 w-4 text-red-600" />
                  <AlertDescription className="text-red-800 dark:text-red-200">
                    <strong>{importResult.errors.length} errors found:</strong>
                    <ul className="mt-2 list-disc list-inside space-y-1">
                      {importResult.errors.map((error, index) => (
                        <li key={index} className="text-sm">{error}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}

              {/* Warnings */}
              {importResult.warnings.length > 0 && (
                <Alert className="border-yellow-200 bg-yellow-50 dark:bg-yellow-950/20">
                  <AlertTriangle className="h-4 w-4 text-yellow-600" />
                  <AlertDescription className="text-yellow-800 dark:text-yellow-200">
                    <strong>{importResult.warnings.length} warnings:</strong>
                    <ul className="mt-2 list-disc list-inside space-y-1">
                      {importResult.warnings.map((warning, index) => (
                        <li key={index} className="text-sm">{warning}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}

              {/* Success Preview */}
              {importResult.success && (
                <Alert className="border-green-200 bg-green-50 dark:bg-green-950/20">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-800 dark:text-green-200">
                    <strong>Ready to import {importResult.transactions.length} transactions</strong>
                  </AlertDescription>
                </Alert>
              )}

              {/* Transaction Preview */}
              {pendingTransactions.length > 0 && (
                <div className="border rounded-lg p-4 max-h-60 overflow-y-auto">
                  <h4 className="font-medium mb-2">Preview ({pendingTransactions.length} transactions):</h4>
                  <div className="space-y-2">
                    {pendingTransactions.slice(0, 10).map((transaction, index) => (
                      <div key={index} className="flex items-center justify-between text-sm p-2 bg-gray-50 dark:bg-gray-800 rounded">
                        <div className="flex items-center gap-2">
                          <Badge variant={transaction.type === 'income' ? 'default' : 'secondary'}>
                            {transaction.type}
                          </Badge>
                          <span>{transaction.date}</span>
                          <span>{transaction.category || 'Uncategorized'}</span>
                        </div>
                        <span className="font-medium">
                          {transaction.type === 'income' ? '+' : '-'}${transaction.amount.toFixed(2)}
                        </span>
                      </div>
                    ))}
                    {pendingTransactions.length > 10 && (
                      <p className="text-sm text-gray-500 text-center py-2">
                        ... and {pendingTransactions.length - 10} more transactions
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setIsConfirmDialogOpen(false)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleImportConfirm}
              disabled={!importResult?.success || pendingTransactions.length === 0}
            >
              Import Transactions
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Import Progress Dialog */}
      {isImporting && (
        <Dialog open={isImporting}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Importing Transactions</DialogTitle>
              <DialogDescription>
                Please wait while we import your transactions...
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <Progress value={importProgress} className="w-full" />
              <p className="text-sm text-center text-gray-600 dark:text-gray-400">
                {Math.round(importProgress)}% complete
              </p>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}