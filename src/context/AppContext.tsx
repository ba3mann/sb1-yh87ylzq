import React, { createContext, useContext, useState, useEffect } from 'react';
import { NavigateFunction } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

// Types
type Transaction = {
  id: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  date: string;
  month: string;
  year: number;
  cleared: 'Yes' | 'No';
  description?: string;
  paid_in_full: 'Yes' | 'No';
};

type Category = {
  id: string;
  name: string;
  budget: number;
  fixed_monthly_expense: 'Yes' | 'No';
  escrow: 'Yes' | 'No';
  escrow_target?: number;
  annual_budget?: number;
  current_balance?: number;
  credit_card_acct?: 'Yes' | 'No';
  credit_limit?: number;
};

type MonthYear = {
  month: string;
  year: number;
};

type AppContextType = {
  transactions: Transaction[];
  categories: Category[];
  selectedMonthYear: MonthYear;
  setSelectedMonthYear: (monthYear: MonthYear) => void;
  balance: number;
  totalIncome: number;
  totalExpenses: number;
  beginningBalance: number;
  setBeginningBalance: (balance: number) => Promise<void>;
  editingTransaction: string | null;
  editedAmount: string;
  editedType: 'income' | 'expense';
  editedCategory: string;
  editedCleared: 'Yes' | 'No';
  editedDescription: string;
  selectedMonth: string;
  getMonthlyReport: () => any[];
  formatDate: (date: string) => string;
  setEditedAmount: (amount: string) => void;
  setEditedType: (type: 'income' | 'expense') => void;
  setEditedCategory: (category: string) => void;
  setEditedCleared: (cleared: 'Yes' | 'No') => void;
  setEditedDescription: (description: string) => void;
  startEditingTransaction: (transaction: Transaction) => void;
  handleEditTransaction: (transactionId: string) => Promise<void>;
  cancelEditingTransaction: () => void;
  deleteTransaction: (id: string) => Promise<void>;
  addTransaction: (transaction: Partial<Transaction>) => Promise<void>;
  addCategory: (category: Partial<Category>) => Promise<void>;
  updateCategory: (oldName: string, newName: string, budget: number, fixedMonthlyExpense: 'Yes' | 'No', escrow: 'Yes' | 'No', escrowTarget: number) => Promise<void>;
  updateCategory: (oldName: string, newName: string, budget: number, fixedMonthlyExpense: 'Yes' | 'No', escrow: 'Yes' | 'No', escrowTarget: number, currentBalance: number, creditCardAcct: 'Yes' | 'No', creditLimit: number, annualBudget?: number) => Promise<void>;
  deleteCategory: (name: string) => Promise<void>;
  showDeleteConfirmation: (message: string, onConfirm: () => void) => void;
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode; navigate: NavigateFunction }> = ({ children, navigate }) => {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [beginningBalance, setBeginningBalance] = useState(0);
  const [selectedMonthYear, setSelectedMonthYear] = useState<MonthYear>({
    month: new Date().toLocaleString('default', { month: 'long' }),
    year: new Date().getFullYear()
  });

  // Transaction editing state
  const [editingTransaction, setEditingTransaction] = useState<string | null>(null);
  const [editedAmount, setEditedAmount] = useState('');
  const [editedType, setEditedType] = useState<'income' | 'expense'>('expense');
  const [editedCategory, setEditedCategory] = useState('');
  const [editedCleared, setEditedCleared] = useState<'Yes' | 'No'>('Yes');
  const [editedDescription, setEditedDescription] = useState('');

  // CRITICAL FIX: Robust date parsing function
  const getMonthYearFromDate = (dateString: string) => {
    // Parse the date string manually to avoid timezone issues
    const dateParts = dateString.split('-');
    if (dateParts.length !== 3) {
      throw new Error('Invalid date format. Expected YYYY-MM-DD');
    }
    
    const year = parseInt(dateParts[0], 10);
    const monthIndex = parseInt(dateParts[1], 10) - 1; // JavaScript months are 0-indexed
    const day = parseInt(dateParts[2], 10);
    
    // Create date using local timezone
    const date = new Date(year, monthIndex, day);
    
    // Get month name and year
    const month = date.toLocaleString('default', { month: 'long' });
    const actualYear = date.getFullYear();
    
    return { month, year: actualYear };
  };

  const fetchData = async () => {
    if (!user) return;

    try {
      // Check if Supabase client is properly initialized
      if (!supabase) {
        console.error('Supabase client not initialized');
        return;
      }

      // Fetch transactions
      const { data: transactionsData, error: transactionsError } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', user.id);

      if (transactionsError) {
        console.error('Error fetching transactions:', transactionsError);
        throw transactionsError;
      }
      setTransactions(transactionsData || []);

      // Fetch categories
      const { data: categoriesData, error: categoriesError } = await supabase
        .from('categories')
        .select('*')
        .eq('user_id', user.id);

      if (categoriesError) {
        console.error('Error fetching categories:', categoriesError);
        throw categoriesError;
      }

      // Calculate annual budget for escrow categories
      const updatedCategories = categoriesData?.map(category => {
        if (category.escrow === 'Yes' && category.name !== 'Income From Escrow' && category.name !== 'Expensed to Escrow') {
          return {
            ...category,
            annual_budget: category.budget * 12
          };
        }
        return category;
      }) || [];

      setCategories(updatedCategories);

      // Fetch monthly balance
      const monthIndex = new Date(`${selectedMonthYear.month} 1, ${selectedMonthYear.year}`).getMonth();
      const { data: balanceData, error: balanceError } = await supabase
        .from('monthly_balances')
        .select('beginning_balance')
        .eq('user_id', user.id)
        .eq('month', monthIndex)
        .eq('year', selectedMonthYear.year)
        .maybeSingle();

      if (balanceError) {
        console.error('Error fetching balance:', balanceError);
        throw balanceError;
      }
      setBeginningBalance(balanceData?.beginning_balance || 0);
    } catch (error) {
      console.error('Error fetching data:', error);
      // Don't throw the error to prevent app crash, just log it
    }
  };

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user, selectedMonthYear]);

  // Set up real-time subscriptions
  useEffect(() => {
    if (!user) return;

    // Create a unique channel name to avoid conflicts
    const channelName = `realtime_${user.id}_${Date.now()}`;
    
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions',
          filter: `user_id=eq.${user.id}`
        },
        () => {
          fetchData();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'monthly_balances',
          filter: `user_id=eq.${user.id}`
        },
        () => {
          fetchData();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'monthly_balances',
          filter: `user_id=eq.${user.id}`
        },
        () => {
          fetchData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, selectedMonthYear]);

  const handleSetBeginningBalance = async (newBalance: number) => {
    if (!user) return;

    try {
      const monthIndex = new Date(`${selectedMonthYear.month} 1, ${selectedMonthYear.year}`).getMonth();
      
      const { error } = await supabase
        .from('monthly_balances')
        .upsert({
          user_id: user.id,
          month: monthIndex,
          year: selectedMonthYear.year,
          beginning_balance: newBalance
        }, {
          onConflict: 'user_id,month,year'
        });

      if (error) throw error;
      setBeginningBalance(newBalance);
    } catch (error) {
      console.error('Error setting beginning balance:', error);
      throw error;
    }
  };

  // Calculate totals for the selected month
  const monthlyTransactions = transactions.filter(
    t => t.month === selectedMonthYear.month && t.year === selectedMonthYear.year
  );

  const totalIncome = monthlyTransactions
    .filter(t => {
      return t.type === 'income';
    })
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpenses = monthlyTransactions
    .filter(t => {
      return t.type === 'expense';
    })
    .reduce((sum, t) => sum + t.amount, 0);

  // Balance calculation: Beginning + Income - Expenses
  const balance = beginningBalance + totalIncome - totalExpenses;

  const startEditingTransaction = (transaction: Transaction) => {
    setEditingTransaction(transaction.id);
    setEditedAmount(transaction.amount.toString());
    setEditedType(transaction.type);
    setEditedCategory(transaction.category);
    setEditedCleared(transaction.cleared);
    setEditedDescription(transaction.description || '');
  };

  const handleEditTransaction = async (transactionId: string) => {
    if (!user) return;

    try {
      const updates = {
        amount: parseFloat(editedAmount),
        type: editedType,
        category: editedCategory,
        cleared: editedCleared,
        description: editedDescription
      };

      const { error } = await supabase
        .from('transactions')
        .update(updates)
        .eq('id', transactionId)
        .eq('user_id', user.id);

      if (error) throw error;
      await fetchData();
      setEditingTransaction(null);
    } catch (error) {
      console.error('Error updating transaction:', error);
    }
  };

  const cancelEditingTransaction = () => {
    setEditingTransaction(null);
    setEditedAmount('');
    setEditedType('expense');
    setEditedCategory('');
    setEditedCleared('Yes');
    setEditedDescription('');
  };

  const deleteTransaction = async (id: string) => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('transactions')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (error) throw error;
      await fetchData();
    } catch (error) {
      console.error('Error deleting transaction:', error);
    }
  };

  const addTransaction = async (transaction: Partial<Transaction>) => {
    if (!user) return;

    try {
      // CRITICAL FIX: Use the robust date parsing function
      if (transaction.date) {
        const { month, year } = getMonthYearFromDate(transaction.date);
        
        const transactionWithCorrectDate = {
          ...transaction,
          user_id: user.id,
          month,
          year
        };

        const { error } = await supabase
          .from('transactions')
          .insert([transactionWithCorrectDate]);

        if (error) throw error;
      } else {
        // Fallback for transactions without date
        const { error } = await supabase
          .from('transactions')
          .insert([{ ...transaction, user_id: user.id }]);

        if (error) throw error;
      }
      
      await fetchData();
    } catch (error) {
      console.error('Error adding transaction:', error);
    }
  };

  const addCategory = async (category: Partial<Category>) => {
    if (!user) return;

    try {
      // Calculate annual budget for escrow categories
      const annualBudget = category.escrow === 'Yes' ? (category.budget || 0) * 12 : undefined;

      const { error } = await supabase
        .from('categories')
        .insert([{ 
          ...category, 
          user_id: user.id,
          annual_budget: annualBudget
        }]);

      if (error) throw error;
      await fetchData();
    } catch (error) {
      console.error('Error adding category:', error);
    }
  };

  const updateCategory = async (
    oldName: string,
    newName: string,
    budget: number,
    fixedMonthlyExpense: 'Yes' | 'No',
    escrow: 'Yes' | 'No',
    escrowTarget: number,
    currentBalance: number,
    creditCardAcct: 'Yes' | 'No',
    creditLimit?: number,
    annualBudget?: number
  ) => {
    if (!user) return;

    try {
      // Use provided annual budget or calculate it for escrow categories
      const finalAnnualBudget = annualBudget || (escrow === 'Yes' ? budget * 12 : undefined);

      const { error } = await supabase
        .from('categories')
        .update({
          name: newName,
          budget,
          fixed_monthly_expense: fixedMonthlyExpense,
          escrow,
          escrow_target: escrowTarget,
          annual_budget: finalAnnualBudget,
          current_balance: currentBalance,
          credit_card_acct: creditCardAcct,
          credit_limit: creditLimit || 0
        })
        .eq('name', oldName)
        .eq('user_id', user.id);

      if (error) throw error;
      
      // Force immediate local update
      setCategories(prevCategories => 
        prevCategories.map(cat => 
          cat.name === oldName 
            ? {
                ...cat,
                name: newName,
                budget,
                fixed_monthly_expense: fixedMonthlyExpense,
                escrow,
                escrow_target: escrowTarget,
                annual_budget: finalAnnualBudget,
                current_balance: currentBalance,
                credit_card_acct: creditCardAcct,
                credit_limit: creditLimit || 0
              }
            : cat
        )
      );
      
      // Also fetch from database to ensure consistency
      await fetchData();
    } catch (error) {
      console.error('Error updating category:', error);
    }
  };

  const deleteCategory = async (name: string) => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('categories')
        .delete()
        .eq('name', name)
        .eq('user_id', user.id);

      if (error) throw error;
      await fetchData();
    } catch (error) {
      console.error('Error deleting category:', error);
    }
  };

  const showDeleteConfirmation = (message: string, onConfirm: () => void) => {
    if (window.confirm(message)) {
      onConfirm();
    }
  };

  // CRITICAL FIX: Improved date formatting function
  const formatDate = (date: string) => {
    try {
      // Parse the date string manually to avoid timezone issues
      const dateParts = date.split('-');
      if (dateParts.length !== 3) {
        throw new Error('Invalid date format');
      }
      
      const year = parseInt(dateParts[0], 10);
      const monthIndex = parseInt(dateParts[1], 10) - 1; // JavaScript months are 0-indexed
      const day = parseInt(dateParts[2], 10);
      
      // Create date using local timezone
      const dateObj = new Date(year, monthIndex, day);
      
      return dateObj.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch (error) {
      console.error('Error formatting date:', error);
      // Fallback to original date string if parsing fails
      return date;
    }
  };

  const getMonthlyReport = () => {
    return categories.map(category => {
      const categoryTransactions = transactions.filter(
        t => t.category === category.name &&
            t.month === selectedMonthYear.month &&
            t.year === selectedMonthYear.year
      );

      const total = categoryTransactions.reduce((sum, t) => {
        return sum + (t.type === 'expense' ? t.amount : -t.amount);
      }, 0);

      return {
        category: category.name,
        transactions: categoryTransactions,
        budget: category.budget,
        total: Math.abs(total),
        variance: category.budget - Math.abs(total)
      };
    });
  };

  const value = {
    transactions,
    categories,
    selectedMonthYear,
    setSelectedMonthYear,
    balance,
    totalIncome,
    totalExpenses,
    beginningBalance,
    setBeginningBalance: handleSetBeginningBalance,
    editingTransaction,
    editedAmount,
    editedType,
    editedCategory,
    editedCleared,
    editedDescription,
    selectedMonth: `${selectedMonthYear.month} ${selectedMonthYear.year}`,
    getMonthlyReport,
    formatDate,
    setEditedAmount,
    setEditedType,
    setEditedCategory,
    setEditedCleared,
    setEditedDescription,
    startEditingTransaction,
    handleEditTransaction,
    cancelEditingTransaction,
    deleteTransaction,
    addTransaction,
    addCategory,
    updateCategory,
    deleteCategory,
    showDeleteConfirmation
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};