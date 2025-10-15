import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlusCircle, HelpCircle } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { supabase } from '../lib/supabase';

const AddTransaction: React.FC = () => {
  const { categories, addTransaction, selectedMonthYear } = useAppContext();
  const navigate = useNavigate();
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [category, setCategory] = useState('');
  const [cleared, setCleared] = useState<'Yes' | 'No'>('Yes');
  const [description, setDescription] = useState('');
  const [monthlyFixedAmount, setMonthlyFixedAmount] = useState<'Yes' | 'No'>('No');
  const [date, setDate] = useState(() => {
    // Set default date to current date
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });
  const [lastActivity, setLastActivity] = useState(Date.now());
  const [showEscrowReminder, setShowEscrowReminder] = useState(false);

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  useEffect(() => {
    const handleActivity = () => {
      setLastActivity(Date.now());
    };

    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('keydown', handleActivity);
    window.addEventListener('click', handleActivity);
    window.addEventListener('scroll', handleActivity);

    const inactivityTimer = setInterval(() => {
      if (Date.now() - lastActivity > 120000) { // 120 seconds
        navigate('/');
      }
    }, 1000);

    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('click', handleActivity);
      window.removeEventListener('scroll', handleActivity);
      clearInterval(inactivityTimer);
    };
  }, [navigate, lastActivity]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !showEscrowReminder) {
        navigate(-1);
      } else if (event.key === 'Enter' && !event.shiftKey) {
        const activeElement = document.activeElement;
        if (activeElement instanceof HTMLElement) {
          event.preventDefault();
          const form = activeElement.closest('form');
          if (form) {
            const inputs = Array.from(form.querySelectorAll('input, select, button'));
            const index = inputs.indexOf(activeElement);
            if (index > -1 && index < inputs.length - 1) {
              (inputs[index + 1] as HTMLElement).focus();
            }
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [navigate, showEscrowReminder]);

  useEffect(() => {
    if (category === 'Income From Escrow' || category === 'Deposit') {
      setType('income');
    }
  }, [category]);

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    
    // Allow any numeric input including decimals
    // Only restrict to valid number format
    if (value === '' || /^\d*\.?\d*$/.test(value)) {
      setAmount(value);
    }
  };

  const getNumericAmount = () => {
    // Parse the amount as entered by user
    return parseFloat(amount) || 0;
  };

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const numericAmount = getNumericAmount();
    if (numericAmount <= 0) {
      alert('Please enter a valid amount greater than 0');
      return;
    }

    // CRITICAL FIX: Use the robust date parsing function
    const { month: transactionMonth, year: transactionYear } = getMonthYearFromDate(date);

    // Warn user if they're adding a transaction to a different month/year than currently selected
    if (transactionMonth !== selectedMonthYear.month || transactionYear !== selectedMonthYear.year) {
      const confirmMessage = `You are adding a transaction for ${transactionMonth} ${transactionYear}, but you currently have ${selectedMonthYear.month} ${selectedMonthYear.year} selected. Do you want to continue?`;
      if (!confirm(confirmMessage)) {
        return;
      }
    }

    // Build description based on category and monthly fixed amount
    let finalDescription = description.slice(0, 50);
    if (category === 'Deposit' && monthlyFixedAmount === 'Yes') {
      finalDescription = `Monthly Fixed Amount${finalDescription ? ' - ' + finalDescription : ''}`.slice(0, 50);
    }

    const newTransaction = {
      amount: numericAmount,
      type,
      category,
      date,
      month: transactionMonth,
      year: transactionYear,
      cleared,
      paid_in_full: 'No', // Always default to 'No'
      description: finalDescription
    };

    // Check if the selected category has a current balance > 0 and this is an expense
    const selectedCategory = categories.find(cat => cat.name === category);
    if (selectedCategory && selectedCategory.current_balance && selectedCategory.current_balance > 0 && type === 'expense') {
      try {
        // For credit card expenses: subtract amount from current balance (reduces debt)
        const newBalance = selectedCategory.current_balance - numericAmount;
        
        const { error: categoryError } = await supabase
          .from('categories')
          .update({ current_balance: newBalance })
          .eq('name', category);

        if (categoryError) {
          console.error('Error updating category balance:', categoryError);
          alert('Failed to update category balance. Transaction not saved.');
          return;
        }
      } catch (error) {
        console.error('Error updating category balance:', error);
        alert('Failed to update category balance. Transaction not saved.');
        return;
      }
    }
    await addTransaction(newTransaction);
    
    // Check if this is an escrow category expense to show reminder
    if (selectedCategory && selectedCategory.escrow === 'Yes' && type === 'expense' && category !== 'Expensed to Escrow') {
      setShowEscrowReminder(true);
    } else {
      // Navigate back to transactions page
      navigate('/transactions');
    }
  };

  const isEscrowCategory = (categoryName: string) => {
    return categoryName === 'Income From Escrow' || categoryName === 'Expensed to Escrow';
  };

  const showMonthlyFixedAmount = type === 'income' && category === 'Deposit';

  const handleCloseReminder = () => {
    setShowEscrowReminder(false);
    navigate('/transactions');
  };
  return (
    <>
      {/* Escrow Reminder Modal */}
      {showEscrowReminder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-8 max-w-md w-full mx-4 text-center">
            <div className="mb-6">
              <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L4.268 18.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-4">Escrow Expense Reminder</h3>
              <p className="text-gray-700 font-medium leading-relaxed">
                Don't forget to transfer this expense from the Escrow Savings Account to the Checking Account
              </p>
            </div>
            <button
              onClick={handleCloseReminder}
              className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors"
            >
              Got it, close window
            </button>
          </div>
        </div>
      )}

      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
      <div className="flex flex-col items-center mb-6">
        <h2 className="text-lg font-semibold text-gray-800 mb-1">Add New Transaction</h2>
        <p className="text-sm text-gray-500">{today}</p>
        <p className="text-sm text-blue-600 font-medium mt-2">
          Currently adding to: {selectedMonthYear.month} {selectedMonthYear.year}
        </p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-blue-50"
              required
            >
              <option value="">Select a category</option>
              {[...categories]
                .filter(cat => {
                  // Hide credit card categories when transaction type is expense
                  if (type === 'expense' && cat.credit_card_acct === 'Yes') {
                    return false;
                  }
                  return true;
                })
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((cat) => (
                <option 
                  key={cat.name} 
                  value={cat.name}
                  style={{ color: isEscrowCategory(cat.name) ? '#DC2626' : 'inherit' }}
                  className={isEscrowCategory(cat.name) ? 'font-semibold' : ''}
                >
                  {cat.name.slice(0, 35)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Amount
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2 text-gray-500">$</span>
              <input
                type="text"
                value={amount}
                onChange={handleAmountChange}
                className="w-full pl-7 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-blue-50"
                required
                placeholder="0.00"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {showMonthlyFixedAmount ? 'Income' : 'Type'}
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as 'income' | 'expense')}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-blue-50"
              disabled={category === 'Income From Escrow' || category === 'Deposit'}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </div>
          {showMonthlyFixedAmount && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Monthly Fixed Amount
              </label>
              <select
                value={monthlyFixedAmount}
                onChange={(e) => setMonthlyFixedAmount(e.target.value as 'Yes' | 'No')}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-blue-50"
              >
                <option value="No">No</option>
                <option value="Yes">Yes</option>
              </select>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Cleared
            </label>
            <select
              value={cleared}
              onChange={(e) => setCleared(e.target.value as 'Yes' | 'No')}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-blue-50"
            >
              <option value="Yes">Yes</option>
              <option value="No">No</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-blue-50"
              required
            />
            <p className="text-xs text-gray-500 mt-1">
              You can select any date, but you're currently viewing {selectedMonthYear.month} {selectedMonthYear.year}
            </p>
          </div>
          <div className={showMonthlyFixedAmount ? "md:col-span-2" : ""}>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description (50 characters max)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, 50))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-blue-50"
              maxLength={50}
              placeholder="Enter a brief description (optional)"
            />
          </div>
        </div>
        <div className="flex items-center justify-between mt-6">
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex items-center justify-center gap-2 bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 transition-colors"
              disabled={categories.length === 0}
            >
              <PlusCircle className="w-5 h-5" />
              Add Transaction
            </button>
            <div className="group relative">
              <span className="text-sm text-gray-600">Category Help?</span>
              <div className="absolute left-0 top-1/2 -translate-y-1/2 ml-2 w-96 p-3 bg-gray-900 text-white text-sm rounded-lg opacity-0 group-hover:opacity-100 transition-opacity z-50">
                <p className="mb-2">1. EXPENSED TO ESCROW...This is putting $ into the Escrow Account from the Checking Account...This is normally a Budgeted Amount.</p>
                <p>2. INCOME FROM ESCROW...This is the amount the Checking Account is Reimbursed after an Escrow Category is spent using Checking Account Funds.</p>
              </div>
            </div>
          </div>
        </div>
        {categories.length === 0 && (
          <p className="text-sm text-red-600 text-center">
            Please add at least one category before creating transactions
          </p>
        )}
      </form>
    </div>
    </>
  );
};

export default AddTransaction;