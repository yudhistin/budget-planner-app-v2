"use client"

import { Card } from "@/components/ui/card"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts"

interface MonthlyData {
  month: string
  income: number
  expenses: number
}

const INCOME_COLOR = "#22c55e" // Vibrant green
const EXPENSE_COLOR = "#f43f5e" // Vibrant rose/red

export function MonthlyOverview({ data }: { data: MonthlyData[] }) {
  return (
    <Card className="col-span-2 border-border/50 bg-card p-6">
      <div className="mb-6">
        <h3 className="text-lg font-semibold tracking-tight">Monthly Overview</h3>
        <p className="text-sm text-muted-foreground mt-1">Income vs Expenses over the last 6 months</p>
      </div>
      {data.length === 0 ? (
        <div className="flex items-center justify-center h-[280px] text-sm text-muted-foreground">
          No data available yet
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={data} barGap={8} barSize={24}>
            <CartesianGrid strokeDasharray="3 3" stroke="#525252" opacity={0.3} vertical={false} />
            <XAxis dataKey="month" tick={{ fill: "#a3a3a3", fontSize: 12 }} tickLine={false} axisLine={false} />
            <YAxis
              tick={{ fill: "#a3a3a3", fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value) => `$${value}`}
            />
            <Tooltip
              formatter={(value: number, name: string) => [`$${value.toFixed(2)}`, name]}
              contentStyle={{
                backgroundColor: "#262626",
                border: "1px solid #404040",
                borderRadius: "8px",
                boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
                color: "#fafafa",
              }}
              labelStyle={{ color: "#fafafa", fontWeight: 600, marginBottom: 4 }}
              itemStyle={{ color: "#d4d4d4" }}
              cursor={{ fill: "rgba(255,255,255,0.05)" }}
            />
            <Legend
              iconType="square"
              wrapperStyle={{ paddingTop: "16px" }}
              formatter={(value) => <span style={{ color: "#d4d4d4", fontSize: 13 }}>{value}</span>}
            />
            <Bar dataKey="income" fill={INCOME_COLOR} name="Income" radius={[4, 4, 0, 0]} opacity={0.9} />
            <Bar dataKey="expenses" fill={EXPENSE_COLOR} name="Expenses" radius={[4, 4, 0, 0]} opacity={0.9} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  )
}
