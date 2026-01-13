"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { DashboardHeader } from "@/components/dashboard/header"
import { DashboardNavigation } from "@/components/dashboard/navigation"
import { AddTransactionDialog } from "@/components/transactions/add-transaction-dialog"
import { EditTransactionDialog } from "@/components/transactions/edit-transaction-dialog"
import { DeleteTransactionDialog } from "@/components/transactions/delete-transaction-dialog"
import { TransactionFilters } from "@/components/transactions/transaction-filters"
import { CsvImportExport } from "@/components/transactions/csv-import-export"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ArrowUpRight, ArrowDownRight } from "lucide-react"
import { Pagination } from "@/components/ui/pagination"
import { cn } from "@/lib/utils"

interface Transaction {
  id: string
  type: "income" | "expense"
  amount: number
  category_id: string | null
  description: string | null
  date: string
  categories: {
    name: string
    color: string
  } | null
}

interface Category {
  id: string
  name: string
  type: "income" | "expense"
  color: string
}

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [userName, setUserName] = useState("")
  const [typeFilter, setTypeFilter] = useState("all")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [refreshTrigger, setRefreshTrigger] = useState(0)

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [totalTransactions, setTotalTransactions] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const transactionsPerPage = 10

  const fetchData = async () => {
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return

    // Fetch profile
    const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single()
    setUserName(profile?.full_name || user.email || "User")

    // Fetch categories
    const { data: categoriesData } = await supabase
      .from("categories")
      .select("*")
      .eq("user_id", user.id)
      .order("name")
    setCategories(categoriesData || [])

    // Build query with filters
    let query = supabase
      .from("transactions")
      .select("*, categories(name, color)", { count: "exact" })
      .eq("user_id", user.id)

    // Apply filters
    if (typeFilter !== "all") {
      query = query.eq("type", typeFilter)
    }
    if (categoryFilter !== "all") {
      query = query.eq("category_id", categoryFilter)
    }

    query = query.order("date", { ascending: false })

    // Get total count for pagination (filtered)
    const { data: allTransactions, count: totalCount, error } = await query

    if (error) {
      console.error("Error fetching transactions:", error)
      setIsLoading(false)
      return
    }

    const total = totalCount || 0
    setTotalTransactions(total)
    setTotalPages(Math.ceil(total / transactionsPerPage))

    // Apply client-side pagination to the filtered results
    const startIndex = (currentPage - 1) * transactionsPerPage
    const endIndex = startIndex + transactionsPerPage
    const paginatedTransactions = (allTransactions || []).slice(startIndex, endIndex)

    setTransactions(paginatedTransactions)
    setIsLoading(false)
  }

  useEffect(() => {
    // Reset to page 1 when filters change
    if (typeFilter !== "all" || categoryFilter !== "all" || searchQuery !== "") {
      setCurrentPage(1)
    }
    fetchData()
  }, [refreshTrigger, currentPage, typeFilter, categoryFilter, searchQuery])

  const handleImportComplete = () => {
    setRefreshTrigger(prev => prev + 1)
  }

  const handleDeleteComplete = () => {
    setRefreshTrigger(prev => prev + 1)
  }

  const handleEditComplete = () => {
    setRefreshTrigger(prev => prev + 1)
  }

  const handleAddComplete = () => {
    setRefreshTrigger(prev => prev + 1)
    // If adding to the current page would exceed the limit, go to first page
    if (transactions.length >= transactionsPerPage) {
      setCurrentPage(1)
    }
  }

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    setIsLoading(true)
  }

  // Apply client-side search filter
  const filteredTransactions = transactions.filter((transaction) => {
    if (!searchQuery) return true

    const matchesDescription = transaction.description?.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory = transaction.categories?.name.toLowerCase().includes(searchQuery.toLowerCase())

    return matchesDescription || matchesCategory
  })

  if (isLoading) {
    return <div className="flex min-h-screen items-center justify-center">Loading...</div>
  }

  return (
    <div className="flex min-h-screen flex-col">
      <DashboardHeader userName={userName} />
      <DashboardNavigation />
      <main className="flex-1 space-y-6 p-6 md:p-8 container">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Transactions</h2>
            <p className="text-muted-foreground">Manage all your income and expenses</p>
          </div>
          <div className="flex items-center gap-3">
            <CsvImportExport categories={categories} onImportComplete={handleImportComplete} />
            <AddTransactionDialog
              categories={categories}
              onAddComplete={handleAddComplete}
            />
          </div>
        </div>

        <TransactionFilters
          typeFilter={typeFilter}
          setTypeFilter={setTypeFilter}
          categoryFilter={categoryFilter}
          setCategoryFilter={setCategoryFilter}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          categories={categories}
        />

        <div className="space-y-4">
          {filteredTransactions.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <p className="text-muted-foreground">No transactions found. Add your first one!</p>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Transaction count info */}
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>
                  Showing {filteredTransactions.length} of {totalTransactions} transactions
                  {(typeFilter !== "all" || categoryFilter !== "all" || searchQuery) && " (filtered)"}
                  {totalPages > 1 && ` (Page ${currentPage} of ${totalPages})`}
                </span>
              </div>

              {/* Transaction list */}
              {filteredTransactions.map((transaction) => (
                <Card key={transaction.id}>
                  <CardContent className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-4">
                      <div
                        className={cn(
                          "flex h-12 w-12 items-center justify-center rounded-full",
                          transaction.type === "income"
                            ? "bg-green-100 dark:bg-green-900/20"
                            : "bg-red-100 dark:bg-red-900/20",
                        )}
                      >
                        {transaction.type === "income" ? (
                          <ArrowUpRight className="h-6 w-6 text-green-600 dark:text-green-400" />
                        ) : (
                          <ArrowDownRight className="h-6 w-6 text-red-600 dark:text-red-400" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium">{transaction.description || "No description"}</p>
                        <div className="flex items-center gap-2 mt-1">
                          {transaction.categories && (
                            <Badge variant="secondary" className="text-xs">
                              <div
                                className="mr-1 h-2 w-2 rounded-full"
                                style={{ backgroundColor: transaction.categories.color }}
                              />
                              {transaction.categories.name}
                            </Badge>
                          )}
                          <span className="text-xs text-muted-foreground">
                            {new Date(transaction.date).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <p
                        className={cn(
                          "text-lg font-semibold",
                          transaction.type === "income"
                            ? "text-green-600 dark:text-green-400"
                            : "text-red-600 dark:text-red-400",
                        )}
                      >
                        {transaction.type === "income" ? "+" : "-"}${Math.abs(transaction.amount).toFixed(2)}
                      </p>
                      <EditTransactionDialog
                        transaction={transaction}
                        categories={categories}
                        onEditComplete={handleEditComplete}
                      />
                      <DeleteTransactionDialog
                        transactionId={transaction.id}
                        onDeleteComplete={handleDeleteComplete}
                      />
                    </div>
                  </CardContent>
                </Card>
              ))}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex justify-center pt-4">
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={handlePageChange}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}
