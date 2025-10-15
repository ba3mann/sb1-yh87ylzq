import React, { useState, useEffect } from 'react';
import { FileText, Printer, Download, Check, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { generateColor } from '../lib/colors';
import { formatCurrency } from '../lib/currency';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

const EscrowAnalysis: React.FC = () => {
  const { categories, transactions, selectedMonthYear } = useAppContext();
  const { user } = useAuth();
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editedBudget, setEditedBudget] = useState('');
  const [editingAnnualBudget, setEditingAnnualBudget] = useState<string | null>(null);
  const [editedAnnualBudget, setEditedAnnualBudget] = useState('');
  const [escrowSavingsBalance, setEscrowSavingsBalance] = useState(0);

  // Add escape key handler to cancel editing
  useEffect(() => {
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setEditingCategory(null);
        setEditedBudget('');
        setEditingAnnualBudget(null);
        setEditedAnnualBudget('');
      }
    };

    document.addEventListener('keydown', handleEscapeKey);
    return () => document.removeEventListener('keydown', handleEscapeKey);
  }, []);

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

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

  // Fetch escrow savings balance
  useEffect(() => {
    const fetchEscrowSavingsBalance = async () => {
      if (!user) return;

      try {
        const currentMonthIndex = getMonthIndex(selectedMonthYear.month);
        
        // Get escrow transactions for current month
        const escrowTransactions = transactions.filter(t => 
          t.month === selectedMonthYear.month && 
          t.year === selectedMonthYear.year &&
          (t.category === 'Expensed to Escrow' || t.category === 'Income From Escrow')
        );

        const escrowChange = escrowTransactions.reduce((sum, t) => {
          if (t.category === 'Expensed to Escrow') {
            return sum + t.amount;
          } else if (t.category === 'Income From Escrow') {
            return sum - t.amount;
          }
          return sum;
        }, 0);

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

        if (currentData) {
          // Current month has a balance, use it
          const balance = currentData.balance + escrowChange;
          setEscrowSavingsBalance(balance);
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

          // Get previous month's escrow transactions to calculate ending balance
          const prevMonthName = months[prevMonth.month];
          const prevEscrowTransactions = transactions.filter(t => 
            t.month === prevMonthName && 
            t.year === prevMonth.year &&
            (t.category === 'Expensed to Escrow' || t.category === 'Income From Escrow')
          );

          const prevEscrowChange = prevEscrowTransactions.reduce((sum, t) => {
            if (t.category === 'Expensed to Escrow') {
              return sum + t.amount;
            } else if (t.category === 'Income From Escrow') {
              return sum - t.amount;
            }
            return sum;
          }, 0);

          const prevEndingBalance = (prevData?.balance ?? 0) + prevEscrowChange;
          
          // Set current month's balance
          const currentBalance = prevEndingBalance + escrowChange;
          setEscrowSavingsBalance(currentBalance);
        }
      } catch (error) {
        console.error('Error:', error);
      }
    };

    fetchEscrowSavingsBalance();
  }, [user, selectedMonthYear, transactions]);

  const getCategoryStats = (categoryName: string) => {
    const category = categories.find(c => c.name === categoryName);
    
    // Only include escrow categories, but exclude special categories
    if (category?.escrow !== 'Yes' || 
        category.name === 'Income From Escrow' || 
        category.name === 'Expensed to Escrow') {
      return null;
    }

    // Get all transactions for this category in the current year
    const yearlyTransactions = transactions.filter(t => 
      t.category === categoryName && 
      t.year === selectedMonthYear.year &&
      t.type === 'expense'
    );

    const spent = yearlyTransactions.reduce((sum, t) => sum + t.amount, 0);
    const budget = category?.budget || 0;
    const annualBudget = category?.annual_budget || budget * 12;
    const variance = annualBudget - spent;

    return { 
      spent, 
      budget, 
      annualBudget,
      variance, 
      transactions: yearlyTransactions 
    };
  };

  const categoryStats = categories
    .map((category, index) => {
      const stats = getCategoryStats(category.name);
      if (!stats) return null;

      return {
        name: category.name,
        color: generateColor(index),
        ...stats
      };
    })
    .filter((stat): stat is NonNullable<typeof stat> => stat !== null)
    .sort((a, b) => b.spent - a.spent);

  const totals = categoryStats.reduce(
    (acc, curr) => ({
      budget: acc.budget + curr.budget,
      annualBudget: acc.annualBudget + curr.annualBudget,
      spent: acc.spent + curr.spent,
      variance: acc.variance + (curr.annualBudget - curr.spent)
    }),
    { budget: 0, annualBudget: 0, spent: 0, variance: 0 }
  );

  const handleEditBudget = async (categoryName: string) => {
    try {
      const newBudget = parseFloat(editedBudget);
      if (isNaN(newBudget) || newBudget < 0) {
        throw new Error('Invalid budget amount');
      }

      const { error } = await supabase
        .from('categories')
        .update({ 
          budget: newBudget
        })
        .eq('name', categoryName);

      if (error) throw error;
      
      // Force immediate UI update
      window.location.reload();
    } catch (error) {
      console.error('Error updating budget:', error);
      alert('Failed to update budget. Please try again.');
    } finally {
      setEditingCategory(null);
      setEditedBudget('');
    }
  };

  const handleEditAnnualBudget = async (categoryName: string) => {
    try {
      const newAnnualBudget = parseFloat(editedAnnualBudget);
      if (isNaN(newAnnualBudget) || newAnnualBudget < 0) {
        throw new Error('Invalid annual budget amount');
      }

      const { error } = await supabase
        .from('categories')
        .update({ 
          annual_budget: newAnnualBudget
        })
        .eq('name', categoryName);

      if (error) throw error;
      
      // Force immediate UI update
      window.location.reload();
    } catch (error) {
      console.error('Error updating annual budget:', error);
      alert('Failed to update annual budget. Please try again.');
    } finally {
      setEditingAnnualBudget(null);
      setEditedAnnualBudget('');
    }
  };

  const handleExportCSV = () => {
    const headers = ['Category', 'Monthly Budget', 'Annual Budget', 'Spent YTD', 'Budget Variance'];
    const rows = categoryStats.map(stat => [
      stat.name,
      stat.budget.toFixed(2),
      stat.annualBudget.toFixed(2),
      stat.spent.toFixed(2),
      stat.variance.toFixed(2)
    ]);
    rows.push([
      'Total', 
      totals.budget.toFixed(2), 
      totals.annualBudget.toFixed(2), 
      totals.spent.toFixed(2), 
      totals.variance.toFixed(2)
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = `escrow-analysis-${selectedMonthYear.year}.csv`;
    a.href = url;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Escrow Analysis</h1>
          <p className="text-gray-600 font-bold">View and edit your escrow payments and budgets</p>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 font-bold"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 font-bold"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Escrow Savings Balance Card */}
      <div className="bg-gradient-to-r from-indigo-500 to-purple-600 rounded-lg p-6 mb-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold mb-2">Escrow Savings Balance Total</h3>
            <p className="text-indigo-100 text-sm font-bold">Current balance across all escrow accounts</p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold">{formatCurrency(escrowSavingsBalance)}</div>
            <div className="text-indigo-200 text-sm font-bold">As of {selectedMonthYear.month} {selectedMonthYear.year}</div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-xl font-bold mb-6">
          Escrow Analysis for {selectedMonthYear.year}
        </h2>

        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead>
              <tr className="bg-gray-50">
                <th className="text-left py-2 px-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Category
                </th>
                <th className="text-right py-2 px-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Monthly Budget
                </th>
                <th className="text-right py-2 px-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Annual Budget
                </th>
                <th className="text-right py-2 px-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Spent YTD
                </th>
                <th className="text-right py-2 px-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Budget Variance
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {categoryStats.map((stat, index) => (
                <tr key={stat.name} className={index % 2 === 0 ? 'bg-white hover:bg-gray-50' : 'bg-green-100 hover:bg-green-50'}>
                  <td className="py-2 px-3">
                    <div className="flex items-center">
                      <div 
                        className="w-2 h-2 rounded-full mr-2"
                        style={{ backgroundColor: stat.color }}
                      ></div>
                      <span className="text-xs font-bold text-gray-900">
                        {stat.name}
                      </span>
                    </div>
                  </td>
                  <td className="py-2 px-3 text-right">
                    {editingCategory === stat.name ? (
                      <div className="flex items-center justify-end gap-2">
                        <input
                          type="number"
                          value={editedBudget}
                          onChange={(e) => setEditedBudget(e.target.value)}
                          className="w-24 px-2 py-1 text-right border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs font-bold"
                          min="0"
                          step="0.01"
                        />
                        <button
                          onClick={() => handleEditBudget(stat.name)}
                          className="text-green-600 hover:text-green-700"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setEditingCategory(null);
                            setEditedBudget('');
                          }}
                          className="text-red-600 hover:text-red-700"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setEditingCategory(stat.name);
                          setEditedBudget(stat.budget.toString());
                        }}
                        className="text-xs text-gray-900 hover:text-blue-600 font-bold"
                      >
                        {formatCurrency(stat.budget)}
                      </button>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right text-xs text-gray-900 font-bold">
                    {editingAnnualBudget === stat.name ? (
                      <div className="flex items-center justify-end gap-2">
                        <input
                          type="number"
                          value={editedAnnualBudget}
                          onChange={(e) => setEditedAnnualBudget(e.target.value)}
                          className="w-24 px-2 py-1 text-right border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs font-bold"
                          min="0"
                          step="0.01"
                        />
                        <button
                          onClick={() => handleEditAnnualBudget(stat.name)}
                          className="text-green-600 hover:text-green-700"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setEditingAnnualBudget(null);
                            setEditedAnnualBudget('');
                          }}
                          className="text-red-600 hover:text-red-700"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setEditingAnnualBudget(stat.name);
                          setEditedAnnualBudget(stat.annualBudget.toString());
                        }}
                        className="text-xs text-gray-900 hover:text-blue-600 font-bold"
                      >
                        {formatCurrency(stat.annualBudget)}
                      </button>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right text-xs text-gray-900 font-bold">
                    {formatCurrency(stat.spent)}
                  </td>
                  <td className="py-2 px-3 text-right text-xs font-bold">
                    <span className={stat.variance >= 0 ? 'text-green-600' : 'text-red-600'}>
                      {formatCurrency(stat.variance)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-gray-200 font-bold bg-gray-50">
                <td className="py-2 px-3 text-xs text-gray-900 font-bold">Total</td>
                <td className="py-2 px-3 text-right text-xs text-gray-900 font-bold">
                  {formatCurrency(totals.budget)}
                </td>
                <td className="py-2 px-3 text-right text-xs text-gray-900 font-bold">
                  {formatCurrency(totals.annualBudget)}
                </td>
                <td className="py-2 px-3 text-right text-xs text-gray-900 font-bold">
                  {formatCurrency(totals.spent)}
                </td>
                <td className="py-2 px-3 text-right text-xs font-bold">
                  <span className={totals.variance >= 0 ? 'text-green-600' : 'text-red-600'}>
                    {formatCurrency(totals.variance)}
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};

export default EscrowAnalysis;