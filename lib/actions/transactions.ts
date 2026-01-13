"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { z } from "zod"

// Validation schemas
const transactionSchema = z.object({
  type: z.enum(["income", "expense"], {
    errorMap: () => ({ message: "Type must be either 'income' or 'expense'" })
  }),
  amount: z.number()
    .positive("Amount must be greater than 0")
    .max(999999.99, "Amount cannot exceed $999,999.99"),
  category_id: z.string().nullable().optional(),
  description: z.string().max(500, "Description cannot exceed 500 characters").optional(),
  date: z.string().refine((date) => {
    const parsedDate = new Date(date)
    return !isNaN(parsedDate.getTime()) && parsedDate <= new Date()
  }, "Date must be valid and not in the future"),
})

const createTransactionSchema = transactionSchema
const updateTransactionSchema = transactionSchema.extend({
  id: z.string().uuid("Invalid transaction ID")
})

// Server actions
export async function createTransaction(formData: FormData) {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return {
        success: false,
        error: "You must be logged in to create transactions"
      }
    }

    // Parse form data
    const rawData = {
      type: formData.get("type"),
      amount: formData.get("amount") ? parseFloat(formData.get("amount") as string) : null,
      category_id: formData.get("category_id") || null,
      description: formData.get("description") || null,
      date: formData.get("date"),
    }

    // Validate data
    const validationResult = createTransactionSchema.safeParse(rawData)
    if (!validationResult.success) {
      return {
        success: false,
        error: validationResult.error.errors[0]?.message || "Invalid data provided"
      }
    }

    const validatedData = validationResult.data

    // Additional business logic validation
    if (validatedData.category_id) {
      // Verify category exists and belongs to user
      const { data: category, error: categoryError } = await supabase
        .from("categories")
        .select("id, type")
        .eq("id", validatedData.category_id)
        .eq("user_id", user.id)
        .single()

      if (categoryError || !category) {
        return {
          success: false,
          error: "Selected category does not exist or does not belong to you"
        }
      }

      // Verify category type matches transaction type
      if (category.type !== validatedData.type) {
        return {
          success: false,
          error: `Cannot assign ${validatedData.type} transaction to ${category.type} category`
        }
      }
    }

    // Check budget limits if category has limits
    if (validatedData.category_id) {
      const { data: categoryWithLimit } = await supabase
        .from("categories")
        .select("monthly_limit")
        .eq("id", validatedData.category_id)
        .eq("user_id", user.id)
        .single()

      if (categoryWithLimit?.monthly_limit) {
        // Calculate current spending for this category this month
        const currentMonth = new Date().getMonth() + 1
        const currentYear = new Date().getFullYear()
        const firstDay = new Date(currentYear, currentMonth - 1, 1).toISOString().split("T")[0]
        const lastDay = new Date(currentYear, currentMonth, 0).toISOString().split("T")[0]

        const { data: existingTransactions } = await supabase
          .from("transactions")
          .select("amount")
          .eq("user_id", user.id)
          .eq("category_id", validatedData.category_id)
          .eq("type", "expense")
          .gte("date", firstDay)
          .lte("date", lastDay)

        const currentSpending = existingTransactions?.reduce((sum, t) => sum + Number(t.amount), 0) || 0
        const projectedSpending = currentSpending + validatedData.amount

        if (projectedSpending > categoryWithLimit.monthly_limit) {
          // Allow but log that it exceeds budget
          console.warn(`Transaction exceeds budget limit: ${projectedSpending} > ${categoryWithLimit.monthly_limit}`)
        }
      }
    }

    // Create transaction
    const { data, error } = await supabase
      .from("transactions")
      .insert({
        user_id: user.id,
        type: validatedData.type,
        amount: validatedData.amount,
        category_id: validatedData.category_id,
        description: validatedData.description,
        date: validatedData.date,
      })
      .select()
      .single()

    if (error) {
      console.error("Database error:", error)
      return {
        success: false,
        error: "Failed to create transaction. Please try again."
      }
    }

    // Revalidate relevant pages
    revalidatePath("/transactions")
    revalidatePath("/dashboard")
    revalidatePath("/budget")

    return {
      success: true,
      data
    }

  } catch (error) {
    console.error("Server error:", error)
    return {
      success: false,
      error: "An unexpected error occurred. Please try again."
    }
  }
}

export async function updateTransaction(formData: FormData) {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return {
        success: false,
        error: "You must be logged in to update transactions"
      }
    }

    // Parse form data
    const transactionId = formData.get("id") as string
    const rawData = {
      id: transactionId,
      type: formData.get("type"),
      amount: formData.get("amount") ? parseFloat(formData.get("amount") as string) : null,
      category_id: formData.get("category_id") || null,
      description: formData.get("description") || null,
      date: formData.get("date"),
    }

    // Validate data
    const validationResult = updateTransactionSchema.safeParse(rawData)
    if (!validationResult.success) {
      return {
        success: false,
        error: validationResult.error.errors[0]?.message || "Invalid data provided"
      }
    }

    const validatedData = validationResult.data

    // Verify transaction exists and belongs to user
    const { data: existingTransaction, error: fetchError } = await supabase
      .from("transactions")
      .select("id, user_id")
      .eq("id", transactionId)
      .single()

    if (fetchError || !existingTransaction) {
      return {
        success: false,
        error: "Transaction not found"
      }
    }

    if (existingTransaction.user_id !== user.id) {
      return {
        success: false,
        error: "You don't have permission to update this transaction"
      }
    }

    // Additional business logic validation (same as create)
    if (validatedData.category_id) {
      const { data: category, error: categoryError } = await supabase
        .from("categories")
        .select("id, type")
        .eq("id", validatedData.category_id)
        .eq("user_id", user.id)
        .single()

      if (categoryError || !category) {
        return {
          success: false,
          error: "Selected category does not exist or does not belong to you"
        }
      }

      if (category.type !== validatedData.type) {
        return {
          success: false,
          error: `Cannot assign ${validatedData.type} transaction to ${category.type} category`
        }
      }
    }

    // Update transaction
    const { data, error } = await supabase
      .from("transactions")
      .update({
        type: validatedData.type,
        amount: validatedData.amount,
        category_id: validatedData.category_id,
        description: validatedData.description,
        date: validatedData.date,
        updated_at: new Date().toISOString(),
      })
      .eq("id", transactionId)
      .eq("user_id", user.id)
      .select()
      .single()

    if (error) {
      console.error("Database error:", error)
      return {
        success: false,
        error: "Failed to update transaction. Please try again."
      }
    }

    // Revalidate relevant pages
    revalidatePath("/transactions")
    revalidatePath("/dashboard")
    revalidatePath("/budget")

    return {
      success: true,
      data
    }

  } catch (error) {
    console.error("Server error:", error)
    return {
      success: false,
      error: "An unexpected error occurred. Please try again."
    }
  }
}

export async function deleteTransaction(transactionId: string) {
  try {
    const supabase = await createClient()

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return {
        success: false,
        error: "You must be logged in to delete transactions"
      }
    }

    // Verify transaction exists and belongs to user
    const { data: existingTransaction, error: fetchError } = await supabase
      .from("transactions")
      .select("id, user_id")
      .eq("id", transactionId)
      .single()

    if (fetchError || !existingTransaction) {
      return {
        success: false,
        error: "Transaction not found"
      }
    }

    if (existingTransaction.user_id !== user.id) {
      return {
        success: false,
        error: "You don't have permission to delete this transaction"
      }
    }

    // Delete transaction
    const { error } = await supabase
      .from("transactions")
      .delete()
      .eq("id", transactionId)
      .eq("user_id", user.id)

    if (error) {
      console.error("Database error:", error)
      return {
        success: false,
        error: "Failed to delete transaction. Please try again."
      }
    }

    // Revalidate relevant pages
    revalidatePath("/transactions")
    revalidatePath("/dashboard")
    revalidatePath("/budget")

    return {
      success: true
    }

  } catch (error) {
    console.error("Server error:", error)
    return {
      success: false,
      error: "An unexpected error occurred. Please try again."
    }
  }
}