"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { DashboardHeader } from "@/components/dashboard/header";
import { DashboardNavigation } from "@/components/dashboard/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AlertCircle, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useBudget } from "@/lib/budget-context";

interface Category {
  id: string;
  name: string;
  type: string;
  color: string;
  monthly_limit: number | null;
}

interface CategorySpending {
  category: Category;
  spent: number;
  limit: number;
  percentage: number;
}

export default function BudgetPage() {
  const { budgetData, refreshBudget } = useBudget();
  const [userName, setUserName] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchUserData();
    refreshBudget();
  }, [selectedMonth, selectedYear, refreshBudget]);

  const fetchUserData = async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();
    setUserName(profile?.full_name || user.email || "User");
    setIsLoading(false);
  };

  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Loading...
      </div>
    );
  }

  // Convert category spending object to array for display
  const categorySpendingArray = Object.entries(budgetData.categorySpending)
    .map(([categoryId, data]) => {
      const category = budgetData.categories.find((c) => c.id === categoryId);
      return category
        ? {
            category,
            spent: data.spent,
            limit: data.limit,
            percentage: data.percentage,
          }
        : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <div className="flex min-h-screen flex-col">
      <DashboardHeader userName={userName} />
      <DashboardNavigation />
      <main className="flex-1 space-y-6 p-6 md:p-8 container">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">
              Budget Overview
            </h2>
            <p className="text-muted-foreground">
              Track your spending against category budgets
            </p>
          </div>
          <div className="flex gap-2">
            <Select
              value={selectedMonth.toString()}
              onValueChange={(value) =>
                setSelectedMonth(Number.parseInt(value))
              }
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {months.map((month, index) => (
                  <SelectItem key={month} value={(index + 1).toString()}>
                    {month}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={selectedYear.toString()}
              onValueChange={(value) => setSelectedYear(Number.parseInt(value))}
            >
              <SelectTrigger className="w-[100px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[2024, 2025, 2026].map((year) => (
                  <SelectItem key={year} value={year.toString()}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Total Budget</span>
              <Badge
                variant={
                  budgetData.totalPercentage > 100
                    ? "destructive"
                    : budgetData.totalPercentage > 80
                    ? "secondary"
                    : "default"
                }
              >
                {budgetData.totalPercentage.toFixed(0)}% Used
              </Badge>
            </CardTitle>
            <CardDescription>
              ${budgetData.totalSpent.toFixed(2)} of $
              {budgetData.totalBudget.toFixed(2)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Progress
              value={Math.min(budgetData.totalPercentage, 100)}
              className="h-4"
            />
            {budgetData.totalPercentage > 100 && (
              <div className="flex items-center gap-2 mt-4 p-3 rounded-lg bg-destructive/10 text-destructive">
                <AlertCircle className="h-4 w-4" />
                <p className="text-sm font-medium">
                  You&apos;ve exceeded your budget by $
                  {(budgetData.totalSpent - budgetData.totalBudget).toFixed(2)}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {categorySpendingArray.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <TrendingDown className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground text-center">
                No budget limits set yet. Go to Categories to add monthly limits
                to your expense categories.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {categorySpendingArray.map((item) => (
              <Card key={item.category.id}>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className="h-6 w-6 rounded-full"
                        style={{ backgroundColor: item.category.color }}
                      />
                      <span className="text-base">{item.category.name}</span>
                    </div>
                    <Badge
                      variant={
                        item.percentage > 100
                          ? "destructive"
                          : item.percentage > 80
                          ? "secondary"
                          : "default"
                      }
                    >
                      {item.percentage.toFixed(0)}%
                    </Badge>
                  </CardTitle>
                  <CardDescription>
                    ${item.spent.toFixed(2)} of ${item.limit.toFixed(2)}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Progress
                    value={Math.min(item.percentage, 100)}
                    className={cn(
                      "h-2",
                      item.percentage > 100
                        ? "[&>div]:bg-destructive"
                        : item.percentage > 80
                        ? "[&>div]:bg-yellow-500"
                        : "[&>div]:bg-primary"
                    )}
                  />
                  {item.percentage > 100 && (
                    <p className="text-xs text-destructive mt-2">
                      Over budget by ${(item.spent - item.limit).toFixed(2)}
                    </p>
                  )}
                  {item.percentage > 80 && item.percentage <= 100 && (
                    <p className="text-xs text-yellow-600 dark:text-yellow-500 mt-2">
                      ${(item.limit - item.spent).toFixed(2)} remaining
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
