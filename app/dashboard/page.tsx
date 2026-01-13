import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DashboardHeader } from "@/components/dashboard/header";
import { DashboardNavigation } from "@/components/dashboard/navigation";
import { StatCard } from "@/components/dashboard/stat-card";
import { RecentTransactions } from "@/components/dashboard/recent-transactions";
import { CategoryBreakdown } from "@/components/dashboard/category-breakdown";
import { MonthlyOverview } from "@/components/dashboard/monthly-overview";
import { Wallet, TrendingUp, TrendingDown, PiggyBank } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import Link from "next/link";

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  // Get user profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  // Get current month stats
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();
  const firstDayOfMonth = new Date(currentYear, currentMonth - 1, 1)
    .toISOString()
    .split("T")[0];
  const lastDayOfMonth = new Date(currentYear, currentMonth, 0)
    .toISOString()
    .split("T")[0];

  // Get transactions for current month
  const { data: transactions } = await supabase
    .from("transactions")
    .select("*, categories(name, color)")
    .eq("user_id", user.id)
    .gte("date", firstDayOfMonth)
    .lte("date", lastDayOfMonth)
    .order("date", { ascending: false });

  // Calculate totals
  const totalIncome =
    transactions
      ?.filter((t) => t.type === "income")
      .reduce((sum, t) => sum + Number(t.amount), 0) || 0;
  const totalExpenses =
    transactions
      ?.filter((t) => t.type === "expense")
      .reduce((sum, t) => sum + Number(t.amount), 0) || 0;
  const balance = totalIncome - totalExpenses;

  // Get recent transactions (last 5)
  const recentTransactions =
    transactions?.slice(0, 5).map((t) => ({
      id: t.id,
      description: t.description || "No description",
      amount: Number(t.amount),
      type: t.type,
      category: t.categories?.name || "Uncategorized",
      date: new Date(t.date).toLocaleDateString(),
    })) || [];

  // Calculate category breakdown for expenses
  const categoryMap = new Map<string, { value: number; color: string }>();
  transactions
    ?.filter((t) => t.type === "expense")
    .forEach((t) => {
      const categoryName = t.categories?.name || "Uncategorized";
      const categoryColor = t.categories?.color || "#64748b";
      const existing = categoryMap.get(categoryName) || {
        value: 0,
        color: categoryColor,
      };
      categoryMap.set(categoryName, {
        value: existing.value + Number(t.amount),
        color: categoryColor,
      });
    });

  const categoryData = Array.from(categoryMap.entries()).map(
    ([name, data]) => ({
      name,
      value: data.value,
      color: data.color,
    })
  );

  // Get last 6 months data
  const monthlyData = [];
  for (let i = 5; i >= 0; i--) {
    const date = new Date(currentYear, currentMonth - 1 - i, 1);
    const month = date.getMonth() + 1;
    const year = date.getFullYear();
    const firstDay = new Date(year, month - 1, 1).toISOString().split("T")[0];
    const lastDay = new Date(year, month, 0).toISOString().split("T")[0];

    const { data: monthTransactions } = await supabase
      .from("transactions")
      .select("*")
      .eq("user_id", user.id)
      .gte("date", firstDay)
      .lte("date", lastDay);

    const income =
      monthTransactions
        ?.filter((t) => t.type === "income")
        .reduce((sum, t) => sum + Number(t.amount), 0) || 0;
    const expenses =
      monthTransactions
        ?.filter((t) => t.type === "expense")
        .reduce((sum, t) => sum + Number(t.amount), 0) || 0;

    monthlyData.push({
      month: date.toLocaleDateString("en-US", { month: "short" }),
      income,
      expenses,
    });
  }

  return (
    <div className="flex min-h-screen flex-col grain">
      <DashboardHeader userName={profile?.full_name || user.email || "User"} />
      <DashboardNavigation />
      <main className="flex-1 p-6 md:p-8">
        <div className="container space-y-8">
          <div className="flex items-end justify-between animate-in">
            <div className="space-y-1">
              <h1 className="font-serif text-3xl tracking-tight">
                Good{" "}
                {new Date().getHours() < 12
                  ? "morning"
                  : new Date().getHours() < 18
                  ? "afternoon"
                  : "evening"}
                , {profile?.full_name?.split(" ")[0] || "there"}
              </h1>
              <p className="text-muted-foreground">
                Here&apos;s your financial overview for this month.
              </p>
            </div>
            <Button asChild className="bg-primary hover:bg-primary/90">
              <Link href="/transactions">
                <Plus className="mr-2 h-4 w-4" />
                Add Transaction
              </Link>
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 animate-in-delay-1">
            <StatCard
              title="Current Balance"
              value={`$${balance.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`}
              change="This month"
              icon={Wallet}
              changeType={balance >= 0 ? "positive" : "negative"}
            />
            <StatCard
              title="Total Income"
              value={`$${totalIncome.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`}
              icon={TrendingUp}
              iconColor="bg-income/10"
              change="This month"
              changeType="neutral"
            />
            <StatCard
              title="Total Expenses"
              value={`$${totalExpenses.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`}
              icon={TrendingDown}
              iconColor="bg-expense/10"
              change="This month"
              changeType="neutral"
            />
            <StatCard
              title="Savings Rate"
              value={
                totalIncome > 0
                  ? `${((balance / totalIncome) * 100).toFixed(1)}%`
                  : "0%"
              }
              change="This month"
              icon={PiggyBank}
              iconColor="bg-savings/10"
              changeType={balance > 0 ? "positive" : "negative"}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 animate-in-delay-2">
            <MonthlyOverview data={monthlyData} />
            <CategoryBreakdown data={categoryData} />
          </div>

          <div className="animate-in-delay-3">
            <RecentTransactions transactions={recentTransactions} />
          </div>
        </div>
      </main>
    </div>
  );
}
