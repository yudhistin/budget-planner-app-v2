import { Card } from "@/components/ui/card"
import { ArrowUpRight, ArrowDownRight } from "lucide-react"
import { cn } from "@/lib/utils"

interface Transaction {
  id: string
  description: string
  amount: number
  type: "income" | "expense"
  category: string
  date: string
}

export function RecentTransactions({ transactions }: { transactions: Transaction[] }) {
  return (
    <Card className="border-border/50 bg-card/50 p-6">
      <div className="mb-6">
        <h3 className="text-lg font-semibold tracking-tight">Recent Transactions</h3>
        <p className="text-sm text-muted-foreground mt-1">Your latest financial activity</p>
      </div>
      <div className="space-y-1">
        {transactions.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">
            No transactions yet. Start adding some!
          </div>
        ) : (
          transactions.map((transaction) => (
            <div
              key={transaction.id}
              className="flex items-center justify-between py-3 px-2 -mx-2 rounded-lg hover:bg-accent/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full",
                    transaction.type === "income" ? "bg-income/10" : "bg-expense/10",
                  )}
                >
                  {transaction.type === "income" ? (
                    <ArrowUpRight className="h-4 w-4 text-income" />
                  ) : (
                    <ArrowDownRight className="h-4 w-4 text-expense" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium">{transaction.description || "No description"}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-muted-foreground">{transaction.category}</span>
                    <span className="text-xs text-muted-foreground/50">•</span>
                    <span className="text-xs text-muted-foreground">{transaction.date}</span>
                  </div>
                </div>
              </div>
              <p
                className={cn(
                  "text-sm font-semibold number-display",
                  transaction.type === "income" ? "text-income" : "text-expense",
                )}
              >
                {transaction.type === "income" ? "+" : "-"}${Math.abs(transaction.amount).toFixed(2)}
              </p>
            </div>
          ))
        )}
      </div>
    </Card>
  )
}
