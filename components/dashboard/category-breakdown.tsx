"use client"

import { Card } from "@/components/ui/card"
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts"

interface CategoryData {
  name: string
  value: number
  color: string
}

export function CategoryBreakdown({ data }: { data: CategoryData[] }) {
  const total = data.reduce((sum, item) => sum + item.value, 0)

  return (
    <Card className="border-border/50 bg-card/50 p-6">
      <div className="mb-6">
        <h3 className="text-lg font-semibold tracking-tight">Spending by Category</h3>
        <p className="text-sm text-muted-foreground mt-1">Your expense distribution this month</p>
      </div>
      {data.length === 0 ? (
        <div className="flex items-center justify-center h-[280px] text-sm text-muted-foreground">
          No expense data yet
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={data} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2} dataKey="value">
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: number) => [`$${value.toFixed(2)}`, ""]}
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          {/* Custom legend */}
          <div className="space-y-2">
            {data.slice(0, 4).map((item, index) => (
              <div key={index} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-muted-foreground">{item.name}</span>
                </div>
                <span className="font-medium number-display">
                  {total > 0 ? `${((item.value / total) * 100).toFixed(0)}%` : "0%"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  )
}
