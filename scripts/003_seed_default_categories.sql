-- Function to seed default categories for new users
CREATE OR REPLACE FUNCTION public.seed_default_categories()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert default income categories
  INSERT INTO public.categories (user_id, name, type, color, icon) VALUES
    (new.id, 'Salary', 'income', '#10b981', 'Briefcase'),
    (new.id, 'Freelance', 'income', '#3b82f6', 'Code'),
    (new.id, 'Investments', 'income', '#8b5cf6', 'TrendingUp'),
    (new.id, 'Other Income', 'income', '#6366f1', 'Plus');
  
  -- Insert default expense categories
  INSERT INTO public.categories (user_id, name, type, color, icon, monthly_limit) VALUES
    (new.id, 'Housing', 'expense', '#ef4444', 'Home', 1500.00),
    (new.id, 'Transportation', 'expense', '#f59e0b', 'Car', 300.00),
    (new.id, 'Food & Dining', 'expense', '#ec4899', 'UtensilsCrossed', 500.00),
    (new.id, 'Utilities', 'expense', '#14b8a6', 'Zap', 200.00),
    (new.id, 'Healthcare', 'expense', '#06b6d4', 'Heart', 150.00),
    (new.id, 'Entertainment', 'expense', '#a855f7', 'Film', 200.00),
    (new.id, 'Shopping', 'expense', '#f97316', 'ShoppingBag', 300.00),
    (new.id, 'Education', 'expense', '#0ea5e9', 'GraduationCap', 100.00),
    (new.id, 'Savings', 'expense', '#22c55e', 'PiggyBank', 500.00),
    (new.id, 'Other Expenses', 'expense', '#64748b', 'MoreHorizontal', 100.00);
  
  RETURN new;
END;
$$;

-- Trigger to seed default categories when profile is created
DROP TRIGGER IF EXISTS on_profile_created ON public.profiles;

CREATE TRIGGER on_profile_created
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.seed_default_categories();
