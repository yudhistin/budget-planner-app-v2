"use client"

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { createClient } from '@/lib/supabase/client'

interface Category {
  id: string
  name: string
  type: 'income' | 'expense'
  color: string
  monthly_limit: number | null
}

interface BudgetData {
  categories: Category[]
  categorySpending: { [categoryId: string]: { spent: number; limit: number; percentage: number } }
  totalBudget: number
  totalSpent: number
  totalPercentage: number
  lastUpdated: Date | null
}

interface BudgetContextType {
  budgetData: BudgetData
  refreshBudget: () => Promise<void>
  checkTransactionImpact: (categoryId: string | null, amount: number) => {
    wouldExceedLimit: boolean
    wouldBeCloseToLimit: boolean
    projectedPercentage: number
    remainingAmount: number
  }
  triggerAlerts: () => void
}

const BudgetContext = createContext<BudgetContextType | undefined>(undefined)

export function BudgetProvider({ children }: { children: ReactNode }) {
  const [budgetData, setBudgetData] = useState<BudgetData>({
    categories: [],
    categorySpending: {},
    totalBudget: 0,
    totalSpent: 0,
    totalPercentage: 0,
    lastUpdated: null
  })

  const fetchBudgetData = async () => {
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return

    // Get current month
    const now = new Date()
    const currentMonth = now.getMonth() + 1
    const currentYear = now.getFullYear()
    const firstDay = new Date(currentYear, currentMonth - 1, 1).toISOString().split('T')[0]
    const lastDay = new Date(currentYear, currentMonth, 0).toISOString().split('T')[0]

    // Fetch categories with limits
    const { data: categoriesData } = await supabase
      .from('categories')
      .select('*')
      .eq('user_id', user.id)
      .eq('type', 'expense')
      .not('monthly_limit', 'is', null)
      .order('name')

    if (!categoriesData) return

    const categorySpending: { [categoryId: string]: { spent: number; limit: number; percentage: number } } = {}
    let totalBudget = 0
    let totalSpent = 0

    // Calculate spending for each category
    for (const category of categoriesData) {
      const { data: transactions } = await supabase
        .from('transactions')
        .select('amount')
        .eq('user_id', user.id)
        .eq('category_id', category.id)
        .eq('type', 'expense')
        .gte('date', firstDay)
        .lte('date', lastDay)

      const spent = transactions?.reduce((sum, t) => sum + Number(t.amount), 0) || 0
      const limit = category.monthly_limit || 0
      const percentage = limit > 0 ? (spent / limit) * 100 : 0

      categorySpending[category.id] = { spent, limit, percentage }
      totalBudget += limit
      totalSpent += spent
    }

    const totalPercentage = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0

    setBudgetData({
      categories: categoriesData,
      categorySpending,
      totalBudget,
      totalSpent,
      totalPercentage,
      lastUpdated: new Date()
    })

    return { categorySpending, totalBudget, totalSpent, totalPercentage }
  }

  const refreshBudget = async () => {
    await fetchBudgetData()
  }

  const checkTransactionImpact = (categoryId: string | null, amount: number) => {
    let projectedSpent = 0
    let limit = 0

    if (categoryId && budgetData.categorySpending[categoryId]) {
      const current = budgetData.categorySpending[categoryId]
      projectedSpent = current.spent + amount
      limit = current.limit
    } else {
      // For uncategorized transactions, check total budget
      projectedSpent = budgetData.totalSpent + amount
      limit = budgetData.totalBudget
    }

    const projectedPercentage = limit > 0 ? (projectedSpent / limit) * 100 : 0
    const remainingAmount = Math.max(0, limit - projectedSpent)

    return {
      wouldExceedLimit: projectedPercentage > 100,
      wouldBeCloseToLimit: projectedPercentage > 80 && projectedPercentage <= 100,
      projectedPercentage,
      remainingAmount
    }
  }

  const triggerAlerts = () => {
    if (typeof window === 'undefined') return

    // Browser alerts for budget warnings (only show once per day per user)
    const today = new Date().toDateString()
    const supabase = createClient()

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return

      const alertKey = `budget_alerts_${user.id}_${today}`
      const lastAlerts = localStorage.getItem(alertKey)
      const alertsShown = lastAlerts ? JSON.parse(lastAlerts) : {}

      // Check individual category alerts
      Object.entries(budgetData.categorySpending).forEach(([categoryId, data]) => {
        const category = budgetData.categories.find(c => c.id === categoryId)
        if (!category) return

        if (data.percentage > 100 && !alertsShown[`over_${categoryId}`]) {
          alert(`🚨 Budget Alert!\n\nYou have exceeded your ${category.name} budget!\nSpent: $${data.spent.toFixed(2)}\nLimit: $${data.limit.toFixed(2)}\nOver by: $${(data.spent - data.limit).toFixed(2)}`)
          alertsShown[`over_${categoryId}`] = true
        } else if (data.percentage > 80 && data.percentage <= 100 && !alertsShown[`warn_${categoryId}`]) {
          alert(`⚠️ Budget Warning!\n\nYou're close to your ${category.name} budget limit.\nSpent: $${data.spent.toFixed(2)}\nLimit: $${data.limit.toFixed(2)}\nRemaining: $${(data.limit - data.spent).toFixed(2)} (${(100 - data.percentage).toFixed(1)}% left)`)
          alertsShown[`warn_${categoryId}`] = true
        }
      })

      // Check total budget alerts
      if (budgetData.totalPercentage > 100 && !alertsShown.total_over) {
        alert(`🚨 TOTAL BUDGET ALERT!\n\nYou have exceeded your total monthly budget!\nTotal Spent: $${budgetData.totalSpent.toFixed(2)}\nTotal Budget: $${budgetData.totalBudget.toFixed(2)}\nOver by: $${(budgetData.totalSpent - budgetData.totalBudget).toFixed(2)}`)
        alertsShown.total_over = true
      } else if (budgetData.totalPercentage > 80 && budgetData.totalPercentage <= 100 && !alertsShown.total_warn) {
        alert(`⚠️ TOTAL BUDGET WARNING!\n\nYou're close to your total monthly budget limit.\nTotal Spent: $${budgetData.totalSpent.toFixed(2)}\nTotal Budget: $${budgetData.totalBudget.toFixed(2)}\nRemaining: $${(budgetData.totalBudget - budgetData.totalSpent).toFixed(2)} (${(100 - budgetData.totalPercentage).toFixed(1)}% left)`)
        alertsShown.total_warn = true
      }

      // Save alerts shown for today
      if (Object.keys(alertsShown).length > 0) {
        localStorage.setItem(alertKey, JSON.stringify(alertsShown))
      }
    })
  }

  // Initial load
  useEffect(() => {
    fetchBudgetData()
  }, [])

  // Trigger alerts when budget data updates
  useEffect(() => {
    if (budgetData.lastUpdated) {
      triggerAlerts()
    }
  }, [budgetData.lastUpdated])

  return (
    <BudgetContext.Provider value={{
      budgetData,
      refreshBudget,
      checkTransactionImpact,
      triggerAlerts
    }}>
      {children}
    </BudgetContext.Provider>
  )
}

export function useBudget() {
  const context = useContext(BudgetContext)
  if (context === undefined) {
    throw new Error('useBudget must be used within a BudgetProvider')
  }
  return context
}