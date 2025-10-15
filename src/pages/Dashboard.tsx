import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Chart as ChartJS, ArcElement, Title, Tooltip, Legend } from 'chart.js';
import { Pie } from 'react-chartjs-2';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { Pencil, Check, X, HelpCircle, StickyNote, Save } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { generateColor } from '../lib/colors';
import { formatCurrency } from '../lib/currency';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

ChartJS.register(ArcElement, Title, Tooltip, Legend, ChartDataLabels);

const Dashboard: React.FC = () => {
  const {
    categories,
    selectedMonthYear,
    setSelectedMonthYear,
    balance,
    totalIncome,
    totalExpenses,
    beginningBalance,
    setBeginningBalance,
    transactions,
    addTransaction
  } = useAppContext();

  const { user } = useAuth();
  const [editingBeginningBalance, setEditingBeginningBalance] = useState(false);
  const [tempBeginningBalance, setTempBeginningBalance] = useState(beginningBalance.toString());
  const [editingEscrowBalance, setEditingEscrowBalance] = useState(false);
  const [escrowBalance, setEscrowBalance] = useState(0);
  const [tempEscrowBalance, setTempEscrowBalance] = useState('0');
  const [showSavePopup, setShowSavePopup] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [notes, setNotes] = useState('');
  const [tempNotes, setTempNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const years = Array.from(
    { length: 10 },
    (_, i) => new Date().getFullYear() - 5 + i
  );

  const getMonthIndex = (monthName: string) => {
    return months.indexOf(monthName);
  };

  const getPreviousMonth = (month: string, year: number) => {
    const monthIndex = getMonthIndex(month);
    if (monthIndex === 0) {
      return { month: 11, year: year - 1 };
    }
    return { month: monthIndex - 1, year };
  };

  const monthlyTransactions = transactions
    .filter(t => t.month === selectedMonthYear.month && t.year === selectedMonthYear.year);

  const nonEscrowTransactions = monthlyTransactions.filter(t => {
    const category = categories.find(c => c.name === t.category);
    return category?.escrow !== 'Yes' && 
           t.category !== 'Income From Escrow' && 
           t.category !== 'Expensed to Escrow';
  });

  // Calculate cleared and uncleared totals separately (excluding credit card transactions)
  const clearedIncome = monthlyTransactions
    .filter(t => {
      const category = categories.find(c => c.name === t.category);
      return t.type === 'income' && t.cleared === 'Yes' && category?.credit_card_acct !== 'Yes';
    })
    .reduce((sum, t) => sum + t.amount, 0);

  const clearedExpenses = monthlyTransactions
    .filter(t => {
      const category = categories.find(c => c.name === t.category);
      return t.type === 'expense' && t.cleared === 'Yes' && category?.credit_card_acct !== 'Yes';
    })
    .reduce((sum, t) => sum + t.amount, 0);

  const unclearedIncome = monthlyTransactions
    .filter(t => {
      const category = categories.find(c => c.name === t.category);
      return t.type === 'income' && t.cleared === 'No' && category?.credit_card_acct !== 'Yes';
    })
    .reduce((sum, t) => sum + t.amount, 0);

  const unclearedExpenses = monthlyTransactions
    .filter(t => {
      const category = categories.find(c => c.name === t.category);
      return t.type === 'expense' && t.cleared === 'No' && category?.credit_card_acct !== 'Yes';
    })
    .reduce((sum, t) => sum + t.amount, 0);

  // Current balance: Beginning + Cleared Income - Cleared Expenses
  const currentBalance = beginningBalance + clearedIncome - clearedExpenses;

  // Net uncleared: Income adds to balance, Expenses subtract from balance
  const netUncleared = unclearedIncome - unclearedExpenses;

  useEffect(() => {
    if (editingBeginningBalance || editingEscrowBalance) {
      setShowSavePopup(true);
    } else {
      setShowSavePopup(false);
    }
  }, [editingBeginningBalance, editingEscrowBalance]);

  // Fetch notes for the current month/year
  useEffect(() => {
    const fetchNotes = async () => {
      if (!user) return;

      try {
        const { data, error } = await supabase
          .from('monthly_notes')
          .select('notes')
          .eq('user_id', user.id)
          .eq('month', selectedMonthYear.month)
          .eq('year', selectedMonthYear.year)
          .maybeSingle();

        if (error && error.code !== 'PGRST116') {
          console.error('Error fetching notes:', error);
          return;
        }

        const fetchedNotes = data?.notes || '';
        setNotes(fetchedNotes);
        setTempNotes(fetchedNotes);
      } catch (error) {
        console.error('Error fetching notes:', error);
      }
    };

    fetchNotes();
  }, [user, selectedMonthYear]);

  // Add escape key handler for notes modal
  useEffect(() => {
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && showNotesModal) {
        handleCloseNotesModal();
      }
    };

    document.addEventListener('keydown', handleEscapeKey);
    return () => document.removeEventListener('keydown', handleEscapeKey);
  }, [showNotesModal]);

  const handleOpenNotesModal = () => {
    setTempNotes(notes);
    setShowNotesModal(true);
  };

  const handleCloseNotesModal = () => {
    setShowNotesModal(false);
    setTempNotes(notes);
  };

  const handleSaveNotes = async () => {
    if (!user) return;

    setSavingNotes(true);
    try {
      const { error } = await supabase
        .from('monthly_notes')
        .upsert({
          user_id: user.id,
          month: selectedMonthYear.month,
          year: selectedMonthYear.year,
          notes: tempNotes
        }, {
          onConflict: 'user_id,month,year'
        });

      if (error) throw error;

      setNotes(tempNotes);
      setShowNotesModal(false);
    } catch (error) {
      console.error('Error saving notes:', error);
      alert('Failed to save notes. Please try again.');
    } finally {
      setSavingNotes(false);
    }
  };
  useEffect(() => {
    const fetchEscrowBalance = async () => {
      if (!user) return;

      try {
        const currentMonthIndex = getMonthIndex(selectedMonthYear.month);
        
        // Check if we're in September 2025 or later
        const isAfterSeptember2025 = selectedMonthYear.year > 2025 || 
          (selectedMonthYear.year === 2025 && currentMonthIndex >= 8); // September is index 8
        
        // Special case for September 2025: fixed balance of 733.14
        if (selectedMonthYear.year === 2025 && currentMonthIndex === 8) {
          const fixedBalance = 733.14; // 405.14 + 328.00
          setEscrowBalance(fixedBalance);
          setTempEscrowBalance(fixedBalance.toString());
          return;
        }
        
        // First, try to get the current month's balance
        const { data: currentData, error: currentError } = await supabase
          .from('monthly_escrow_balances')
          .select('balance')
          .eq('user_id', user.id)
          .eq('month', currentMonthIndex)
          .eq('year', selectedMonthYear.year)
          .maybeSingle();

        if (currentError) {
          console.error('Error fetching current escrow balance:', currentError);
          return;
        }

        // Calculate escrow transactions for current month (only if September 2025 or later)
        let escrowChange = 0;
        if (isAfterSeptember2025) {
          const escrowTransactions = transactions.filter(t => 
            t.month === selectedMonthYear.month && 
            t.year === selectedMonthYear.year &&
            (t.category === 'Expensed to Escrow' || t.category === 'Income From Escrow')
          );

          escrowChange = escrowTransactions.reduce((sum, t) => {
            if (t.category === 'Expensed to Escrow') {
              return sum + t.amount; // Add money put into escrow
            } else if (t.category === 'Income From Escrow') {
              return sum - t.amount; // Subtract money taken from escrow
            }
            return sum;
          }, 0);
        }

        if (currentData) {
          // Current month has a balance, add escrow transactions if applicable
          const balance = currentData.balance + escrowChange;
          setEscrowBalance(balance);
          setTempEscrowBalance(currentData.balance.toString()); // Show stored value for editing
        } else {
          // No balance for current month, try to get previous month's ending balance
          const prevMonth = getPreviousMonth(selectedMonthYear.month, selectedMonthYear.year);
          
          const { data: prevData, error: prevError } = await supabase
            .from('monthly_escrow_balances')
            .select('balance')
            .eq('user_id', user.id)
            .eq('month', prevMonth.month)
            .eq('year', prevMonth.year)
            .maybeSingle();

          if (prevError) {
            console.error('Error fetching previous escrow balance:', prevError);
          }

          // Get previous month's escrow transactions if applicable
          let prevEscrowChange = 0;
          if (isAfterSeptember2025) {
            const prevMonthName = months[prevMonth.month];
            const prevEscrowTransactions = transactions.filter(t => 
              t.month === prevMonthName && 
              t.year === prevMonth.year &&
              (t.category === 'Expensed to Escrow' || t.category === 'Income From Escrow')
            );

            prevEscrowChange = prevEscrowTransactions.reduce((sum, t) => {
              if (t.category === 'Expensed to Escrow') {
                return sum + t.amount;
              } else if (t.category === 'Income From Escrow') {
                return sum - t.amount;
              }
              return sum;
            }, 0);
          }

          const prevEndingBalance = prevData?.balance ?? 0;
          const prevEndingBalanceWithTransactions = prevEndingBalance + prevEscrowChange;
          
          // Set current month's balance to previous month's balance
          const currentBalance = prevEndingBalanceWithTransactions + escrowChange;
          setEscrowBalance(currentBalance);
          setTempEscrowBalance(prevEndingBalanceWithTransactions.toString());

          // Automatically save the carried forward balance
          if (prevEndingBalanceWithTransactions > 0 || prevData) {
            try {
              await supabase
                .from('monthly_escrow_balances')
                .upsert({
                  user_id: user.id,
                  month: currentMonthIndex,
                  year: selectedMonthYear.year,
                  balance: prevEndingBalanceWithTransactions
                }, {
                  onConflict: 'user_id,month,year'
                });
            } catch (error) {
              console.error('Error saving carried forward escrow balance:', error);
            }
          }
        }
      } catch (error) {
        console.error('Error:', error);
      }
    };

    fetchEscrowBalance();
  }, [user, selectedMonthYear, transactions]);

  const saveEscrowBalance = async () => {
    if (!user) return;

    try {
      const newBalance = parseFloat(tempEscrowBalance);
      if (isNaN(newBalance)) {
        throw new Error('Invalid balance amount');
      }

      const monthIndex = getMonthIndex(selectedMonthYear.month);

      const { error } = await supabase
        .from('monthly_escrow_balances')
        .upsert({
          user_id: user.id,
          month: monthIndex,
          year: selectedMonthYear.year,
          balance: newBalance
        }, {
          onConflict: 'user_id,month,year'
        });

      if (error) throw error;

      setEscrowBalance(newBalance);
      setEditingEscrowBalance(false);
      setShowSavePopup(false);
    } catch (error) {
      console.error('Error saving escrow balance:', error);
      alert('Failed to save escrow balance. Please try again.');
    }
  };

  // Calculate future payable expenses using the same logic as Paid/Unpaid Expenses report
  const getCategoryStats = (categoryName: string) => {
    const category = categories.find(c => c.name === categoryName);

    // Skip if this is an escrow or credit card category
    if (category?.escrow === 'Yes' || category?.credit_card_acct === 'Yes') return null;

    // Get only expense transactions for this category in the current month/year
    const categoryTransactions = monthlyTransactions.filter(t => 
      t.category === categoryName && 
      t.type === 'expense'
    );

    const spent = categoryTransactions.reduce((sum, t) => sum + t.amount, 0);
    const budget = category?.budget || 0;
    
    // Determine paid in full status
    let paidInFull = categoryTransactions.some(t => t.paid_in_full === 'Yes');
    
    // Special logic for Utility categories: if name starts with "Utility" and spent > $1.00, set to Yes
    if (categoryName.toLowerCase().startsWith('utility') && spent > 1.00) {
      paidInFull = true;
    }

    // Calculate variance: if paid in full, variance = 0, otherwise normal calculation
    const variance = paidInFull ? 0 : budget - spent;

    return { 
      spent, 
      budget, 
      variance, 
      paidInFull
    };
  };

  // Calculate future payable expenses as sum of positive budget variances from non-escrow and non-credit-card categories
  const futurePayableExpenses = categories
    .filter(cat => cat.escrow !== 'Yes' && cat.credit_card_acct !== 'Yes')
    .map(cat => {
      const stats = getCategoryStats(cat.name);
      if (!stats) return 0;

      // Only include positive variances (remaining budget to spend)
      return stats.variance > 0 ? stats.variance : 0;
    })
    .reduce((sum, variance) => sum + variance, 0);

  // Projected balance includes current balance, uncleared transactions, and future payable expenses
  const projectedBalance = currentBalance + netUncleared - futurePayableExpenses;

  const totalExpenseAmount = monthlyTransactions
    .filter(t => {
      return t.type === 'expense';
    })
    .reduce((sum, t) => sum + t.amount, 0);

  const expensesByCategory = categories
    .map((cat, index) => {
      const total = Math.abs(monthlyTransactions
        .filter(t => 
          t.category === cat.name && 
          t.type === 'expense'
        )
        .reduce((sum, t) => sum + t.amount, 0));
      return {
        name: cat.name,
        total,
        percentage: total > 0 ? ((total / totalExpenseAmount) * 100).toFixed(1) : '0',
        color: generateColor(index)
      };
    })
    .filter(cat => cat.total > 0)
    .sort((a, b) => b.total - a.total);

  const pieChartData = {
    labels: expensesByCategory.map(cat => cat.name),
    datasets: [{
      data: expensesByCategory.map(cat => cat.total),
      backgroundColor: expensesByCategory.map(cat => cat.color),
      borderColor: expensesByCategory.map(cat => cat.color.replace('1)', '0.8)')),
      borderWidth: 1
    }]
  };

  const pieChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'right' as const,
        labels: {
          font: {
            size: 10
          }
        }
      },
      tooltip: {
        callbacks: {
          label: (context: any) => {
            const value = context.raw;
            const percentage = ((value / totalExpenseAmount) * 100).toFixed(1);
            return `${formatCurrency(value)} (${percentage}%)`;
          }
        }
      },
      datalabels: {
        color: '#fff',
        font: {
          weight: 'bold',
          size: 10
        },
        formatter: (value: number) => {
          const percentage = ((value / totalExpenseAmount) * 100).toFixed(0);
          return percentage > 5 ? `${percentage}%` : '';
        }
      }
    },
    layout: {
      padding: 10
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600">Overview of your financial status</p>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={handleOpenNotesModal}
            className="flex items-center gap-2 px-4 py-2 text-white bg-blue-500 border border-blue-500 rounded-lg hover:bg-blue-600 transition-colors"
            title="Add notes for this month"
          >
            <StickyNote className="w-4 h-4" />
            <span>Notes</span>
            {notes && (
              <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
            )}
          </button>
          <span className="text-lg font-bold text-gray-700">Select Date</span>
          <select
            value={selectedMonthYear.month}
            onChange={(e) => setSelectedMonthYear({
              ...selectedMonthYear,
              month: e.target.value
            })}
            className="px-3 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {months.map(month => (
              <option key={month} value={month}>{month}</option>
            ))}
          </select>
          <select
            value={selectedMonthYear.year}
            onChange={(e) => setSelectedMonthYear({
              ...selectedMonthYear,
              year: parseInt(e.target.value)
            })}
            className="px-3 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {years.map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
        <div className="bg-white p-6 rounded-lg shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600">Enter Your Beginning Balance</span>
              <div className="group relative">
                <HelpCircle className="w-4 h-4 text-gray-400 cursor-help" />
                <div className="absolute bottom-full left-0 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                  Starting balance for the month
                </div>
              </div>
            </div>
            {!editingBeginningBalance && (
              <button
                onClick={() => setEditingBeginningBalance(true)}
                className="text-gray-400 hover:text-gray-600"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
          </div>
          {editingBeginningBalance ? (
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={tempBeginningBalance}
                onChange={(e) => setTempBeginningBalance(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                step="0.01"
              />
              <button
                onClick={async () => {
                  const newBalance = parseFloat(tempBeginningBalance);
                  if (!isNaN(newBalance)) {
                    await setBeginningBalance(newBalance);
                    setEditingBeginningBalance(false);
                  }
                }}
                className="text-green-600 hover:text-green-700"
              >
                <Check className="w-5 h-5" />
              </button>
              <button
                onClick={() => {
                  setEditingBeginningBalance(false);
                  setTempBeginningBalance(beginningBalance.toString());
                }}
                className="text-red-600 hover:text-red-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <div className="text-2xl font-bold text-blue-600">{formatCurrency(beginningBalance)}</div>
          )}
          {editingBeginningBalance && (
            <div className="mt-2 px-3 py-2 bg-blue-100 text-blue-800 text-sm">
              Save changes by clicking on the CheckMark
            </div>
          )}
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm text-gray-600">This Month's Total Income Deposits</span>
          </div>
          <div className="text-2xl font-bold text-green-600">{formatCurrency(clearedIncome)}</div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm text-gray-600">Cleared Checking Expenses</span>
          </div>
          <div className="text-2xl font-bold text-red-600">{formatCurrency(clearedExpenses)}</div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="group relative">
              <HelpCircle className="w-4 h-4 text-gray-400 cursor-help" />
              <div className="absolute bottom-full left-0 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                Net amount of uncleared transactions
              </div>
            </div>
            <span className="text-sm text-gray-600">Uncleared Paid Expenses</span>
          </div>
          <div className={`text-2xl font-bold ${netUncleared >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {netUncleared >= 0 ? '+' : '-'}{formatCurrency(Math.abs(netUncleared))}
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="group relative">
              <HelpCircle className="w-4 h-4 text-gray-400 cursor-help" />
              <div className="absolute bottom-full left-0 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                Sum of budget variances from Paid/Unpaid Expenses
              </div>
            </div>
            <span className="text-sm text-gray-600">Future Payable Expenses</span>
          </div>
          <div className="text-2xl font-bold text-purple-600">{formatCurrency(futurePayableExpenses)}</div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="group relative">
                <HelpCircle className="w-4 h-4 text-gray-400 cursor-help" />
                <div className="absolute bottom-full left-0 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                  Automatically carries forward from previous month
                </div>
              </div>
              <span className="text-sm text-gray-600">Escrow Saving Balance</span>
            </div>
            {!editingEscrowBalance && (
              <button
                onClick={() => setEditingEscrowBalance(true)}
                className="text-gray-400 hover:text-gray-600"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
          </div>
          {editingEscrowBalance ? (
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={tempEscrowBalance}
                onChange={(e) => setTempEscrowBalance(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                step="0.01"
              />
              <button
                onClick={saveEscrowBalance}
                className="text-green-600 hover:text-green-700"
              >
                <Check className="w-5 h-5" />
              </button>
              <button
                onClick={() => {
                  setEditingEscrowBalance(false);
                  setTempEscrowBalance(escrowBalance.toString());
                }}
                className="text-red-600 hover:text-red-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <div className="text-2xl font-bold text-indigo-600">{formatCurrency(escrowBalance)}</div>
          )}
          {editingEscrowBalance && (
            <div className="mt-2 px-3 py-2 bg-blue-100 text-blue-800 text-sm">
              Save changes by clicking on the CheckMark
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
        <div className="bg-white p-6 rounded-lg shadow-sm">
          <div className="text-center mb-4">
            <h3 className="text-sm font-medium text-gray-600">Always enter the Begingin Balance from Last Months ending Balance</h3>
          </div>
          <h2 className="text-lg font-semibold mb-4 border-b-[6px] border-blue-800">Current Balance</h2>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Beginning Balance</span>
              <span className="font-medium">{formatCurrency(beginningBalance)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Income Deposits</span>
              <span className="font-medium text-green-600">+{formatCurrency(clearedIncome)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Cleared Checking Expenses</span>
              <span className="font-medium text-red-600">-{formatCurrency(clearedExpenses)}</span>
            </div>
            <div className="border-t pt-2">
              <div className="flex justify-between items-center">
                <span className="font-semibold">Current Balance</span>
                <span className="font-bold text-black">{formatCurrency(currentBalance)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm">
          <div className="text-center mb-4">
            <h3 className="text-sm font-medium text-gray-600">Escrow Savings is for HOA, Clothes, Auto Ins., etc.</h3>
          </div>
          <h2 className="text-lg font-semibold mb-4 border-b-[6px] border-blue-800">Projected Balance</h2>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Current Balance</span>
              <span className="font-bold text-black">{formatCurrency(currentBalance)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Uncleared Paid Expenses</span>
              <span className={`font-medium ${netUncleared >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {netUncleared >= 0 ? '+' : '-'}{formatCurrency(Math.abs(netUncleared))}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Future Payable Expenses</span>
              <span className="font-medium text-gray-600">(see Paid/Unpaid Report) <span className="font-bold text-black">-{formatCurrency(futurePayableExpenses)}</span></span>
            </div>
            <div className="border-t pt-2">
              <div className="flex justify-between items-center">
                <span className="font-semibold">Projected Balance</span>
                <span className="font-bold text-black">{formatCurrency(projectedBalance)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="md:col-span-2 bg-white p-6 rounded-lg shadow-sm">
          <h2 className="text-lg font-semibold mb-4">Expenses by Category</h2>
          <div className="h-[150px] relative">
            <Pie data={pieChartData} options={pieChartOptions} />
          </div>
        </div>
      </div>

      {/* Notes Modal */}
      {showNotesModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">
                Notes for {selectedMonthYear.month} {selectedMonthYear.year}
              </h3>
              <button
                onClick={handleCloseNotesModal}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="flex-1 mb-4">
              <textarea
                value={tempNotes}
                onChange={(e) => setTempNotes(e.target.value)}
                className="w-full h-64 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                placeholder="Add your notes for this month..."
                maxLength={2000}
              />
              <div className="text-right text-sm text-gray-500 mt-1">
                {tempNotes.length}/2000 characters
              </div>
            </div>
            
            <div className="flex justify-end gap-4">
              <button
                onClick={handleCloseNotesModal}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
                disabled={savingNotes}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveNotes}
                disabled={savingNotes}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Save className="w-4 h-4" />
                <span>{savingNotes ? 'Saving...' : 'Save Notes'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showSavePopup && (
        <div className="fixed bottom-4 right-4 text-center">
          <div className="inline-block px-4 py-2 bg-green-100 text-green-800 text-sm rounded">
            Save changes by clicking on the CheckMark
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;