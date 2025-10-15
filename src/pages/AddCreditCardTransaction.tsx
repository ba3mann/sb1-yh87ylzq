import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, HelpCircle } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

const AddCreditCardTransaction: React.FC = () => {
  const { categories, selectedMonthYear } = useAppContext();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'charge' | 'payment'>('charge');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => {
    // Set default date to current date
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });
  const [lastActivity, setLastActivity] = useState(Date.now());

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  // Filter only credit card categories
  const creditCardCategories = categories.filter(cat => cat.credit_card_acct === 'Yes');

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
      if (event.key === 'Escape') {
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
  }, [navigate]);

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    
    // Allow any numeric input including decimals
    if (value === '' || /^\d*\.?\d*$/.test(value)) {
      setAmount(value);
    }
  };

  const getNumericAmount = () => {
    return parseFloat(amount) || 0;
  };

  // Robust date parsing function
  const getMonthYearFromDate = (dateString: string) => {
    const dateParts = dateString.split('-');
    if (dateParts.length !== 3) {
      throw new Error('Invalid date format. Expected YYYY-MM-DD');
    }
    
    const year = parseInt(dateParts[0], 10);
    const monthIndex = parseInt(dateParts[1], 10) - 1;
    const day = parseInt(dateParts[2], 10);
    
    const date = new Date(year, monthIndex, day);
    const month = date.toLocaleString('default', { month: 'long' });
    const actualYear = date.getFullYear();
    
    return { month, year: actualYear };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      alert('User not authenticated');
      return;
    }

    const numericAmount = getNumericAmount();
    if (numericAmount <= 0) {
      alert('Please enter a valid amount greater than 0');
      return;
    }

    if (!category) {
      alert('Please select a credit card category');
      return;
    }

    // Get the selected category
    const selectedCategory = categories.find(cat => cat.name === category);
    if (!selectedCategory || selectedCategory.credit_card_acct !== 'Yes') {
      alert('Selected category is not a credit card account');
      return;
    }

    try {
      // Parse date to get month and year
      const { month: transactionMonth, year: transactionYear } = getMonthYearFromDate(date);

      // Warn user if they're adding a transaction to a different month/year than currently selected
      if (transactionMonth !== selectedMonthYear.month || transactionYear !== selectedMonthYear.year) {
        const confirmMessage = `You are adding a transaction for ${transactionMonth} ${transactionYear}, but you currently have ${selectedMonthYear.month} ${selectedMonthYear.year} selected. Do you want to continue?`;
        if (!confirm(confirmMessage)) {
          return;
        }
      }

      // Build description
      let finalDescription = description.slice(0, 50);
      if (type === 'payment') {
        finalDescription = `Credit Card Payment${finalDescription ? ' - ' + finalDescription : ''}`.slice(0, 50);
      }

      // Create the transaction record (for tracking purposes)
      const newTransaction = {
        user_id: user.id,
        amount: numericAmount,
        type: 'expense', // Always mark as expense to avoid affecting checking account calculations
        category,
        date,
        month: transactionMonth,
        year: transactionYear,
        cleared: 'Yes', // Credit card transactions are always cleared
        paid_in_full: 'No',
        description: `${type === 'charge' ? 'Credit Card Charge' : 'Credit Card Payment'} - ${finalDescription}`.slice(0, 50)
      };

      // Add transaction to database
      const { error: transactionError } = await supabase
        .from('transactions')
        .insert([newTransaction]);

      if (transactionError) throw transactionError;

      // Update credit card balance
      const currentBalance = selectedCategory.current_balance || 0;
      let newBalance;
      
      if (type === 'charge') {
        // Charge increases the balance (debt)
        newBalance = currentBalance + numericAmount;
      } else {
        // Payment decreases the balance (reduces debt)
        newBalance = currentBalance - numericAmount;
      }

      const { error: categoryError } = await supabase
        .from('categories')
        .update({ current_balance: newBalance })
        .eq('name', category);

      if (categoryError) throw categoryError;

      // Navigate back to credit card balances page
      navigate('/balances');

    } catch (error) {
      console.error('Error adding credit card transaction:', error);
      alert('Failed to add credit card transaction. Please try again.');
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
      <div className="flex flex-col items-center mb-6">
        <div className="flex items-center gap-2 mb-2">
          <CreditCard className="w-6 h-6 text-red-600" />
          <h2 className="text-lg font-semibold text-gray-800">Credit Card Charges</h2>
        </div>
        <p className="text-sm text-gray-500">{today}</p>
        <p className="text-sm text-blue-600 font-medium mt-2">
          Currently adding to: {selectedMonthYear.month} {selectedMonthYear.year}
        </p>
        <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
          <div className="flex items-start gap-2">
            <HelpCircle className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
            <div className="text-sm text-yellow-800">
              <p className="font-medium mb-1">Credit Card Transactions Only</p>
              <p>This will only affect your credit card balances. It will not impact your checking account balance.</p>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Credit Card Account
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 bg-red-50"
              required
            >
              <option value="">Select a credit card account</option>
              {creditCardCategories.map((cat) => (
                <option key={cat.name} value={cat.name}>
                  {cat.name} (Balance: ${(cat.current_balance || 0).toFixed(2)})
                </option>
              ))}
            </select>
            {creditCardCategories.length === 0 && (
              <p className="text-sm text-red-600 mt-1">
                No credit card accounts found. Please add credit card categories first.
              </p>
            )}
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
                className="w-full pl-7 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 bg-red-50"
                required
                placeholder="0.00"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Transaction Type
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as 'charge' | 'payment')}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 bg-red-50"
            >
              <option value="charge">Charge (Increases Balance)</option>
              <option value="payment">Payment (Decreases Balance)</option>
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
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 bg-red-50"
              required
            />
            <p className="text-xs text-gray-500 mt-1">
              You can select any date, but you're currently viewing {selectedMonthYear.month} {selectedMonthYear.year}
            </p>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description (50 characters max)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, 50))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 bg-red-50"
              maxLength={50}
              placeholder="Enter a brief description (optional)"
            />
          </div>
        </div>

        <div className="flex items-center justify-between mt-6">
          <button
            type="submit"
            className="flex items-center justify-center gap-2 bg-red-600 text-white px-6 py-2 rounded-md hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={creditCardCategories.length === 0}
          >
            <CreditCard className="w-5 h-5" />
            Add Credit Card Transaction
          </button>
          
          <div className="text-sm text-gray-600">
            <p className="font-medium">Selected Account Balance:</p>
            {category && (
              <p className="text-red-600 font-bold">
                ${(categories.find(cat => cat.name === category)?.current_balance || 0).toFixed(2)}
              </p>
            )}
          </div>
        </div>

        {creditCardCategories.length === 0 && (
          <p className="text-sm text-red-600 text-center">
            Please add at least one credit card category before creating credit card transactions
          </p>
        )}
      </form>
    </div>
  );
};

export default AddCreditCardTransaction;