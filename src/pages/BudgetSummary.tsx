import React, { useState, useEffect } from 'react';
import { FileText, Printer, Download, Check, X, Pencil } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { generateColor } from '../lib/colors';
import { formatCurrency } from '../lib/currency';
import { supabase } from '../lib/supabase';

const BudgetSummary: React.FC = () => {
  const { categories, transactions, selectedMonthYear } = useAppContext();
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editedBudget, setEditedBudget] = useState('');
  const [editingCategoryName, setEditingCategoryName] = useState<string | null>(null);
  const [editedCategoryName, setEditedCategoryName] = useState('');

  // Add escape key handler to cancel editing
  useEffect(() => {
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setEditingCategory(null);
        setEditedBudget('');
        setEditingCategoryName(null);
        setEditedCategoryName('');
      }
    };

    document.addEventListener('keydown', handleEscapeKey);
    return () => document.removeEventListener('keydown', handleEscapeKey);
  }, []);

  const getCategoryStats = (categoryName: string) => {
    const category = categories.find(c => c.name === categoryName);

    // Skip categories with zero budget or credit card categories
    if (!category || category.budget === 0 || category.credit_card_acct === 'Yes') return null;
    // Get only expense transactions for this category in the current month/year
    const categoryTransactions = transactions.filter(t => 
      t.category === categoryName && 
      t.month === selectedMonthYear.month && 
      t.year === selectedMonthYear.year &&
      t.type === 'expense'
    );

    const spent = categoryTransactions.reduce((sum, t) => sum + t.amount, 0);
    const budget = category?.budget || 0;
    
    // Check if there's an "Expensed to Escrow" transaction for this month/year
    const expensedToEscrowTransactions = transactions.filter(t => 
      t.category === 'Expensed to Escrow' && 
      t.month === selectedMonthYear.month && 
      t.year === selectedMonthYear.year &&
      t.type === 'expense'
    );
    const hasExpensedToEscrow = expensedToEscrowTransactions.length > 0;
    
    // Determine paid in full status
    let paidInFull = categoryTransactions.some(t => t.paid_in_full === 'Yes');
    
    // NEW LOGIC: If category is escrow AND there's an "Expensed to Escrow" transaction, mark as paid in full
    if (category.escrow === 'Yes' && hasExpensedToEscrow) {
      paidInFull = true;
    }
    
    // Special logic for Utility categories: if name starts with "Utility" and spent > $1.00, set to Yes
    if (categoryName.toLowerCase().startsWith('utility') && spent > 1.00) {
      paidInFull = true;
    }

    // NEW LOGIC: If both budget and spent are 0, set paid in full to Yes
    if (budget === 0 && spent === 0) {
      paidInFull = true;
    }

    // Calculate variance and spent amount
    let finalSpent = spent;
    let variance = budget - spent;
    
    // If escrow category is marked as paid in full due to "Expensed to Escrow", show spent = budget
    if (category.escrow === 'Yes' && hasExpensedToEscrow && paidInFull) {
      finalSpent = budget;
      variance = 0;
    } else if (paidInFull) {
      // For other paid in full categories, variance = 0
      variance = 0;
    }

    return { 
      spent: finalSpent, 
      budget, 
      variance, 
      transactions: categoryTransactions,
      paidInFull
    };
  };

  // Show ALL non-escrow categories, but exclude Unassigned and Deposit unless money has been spent
  const categoryStats = categories
    .map((category, index) => {
      const stats = getCategoryStats(category.name);
      if (!stats) return null;

      // For Unassigned and Deposit categories, only include if money has been spent
      if ((category.name === 'Unassigned' || category.name === 'Deposit') && stats.spent === 0) {
        return null;
      }

      return {
        name: category.name,
        color: generateColor(index),
        ...stats
      };
    })
    .filter((stat): stat is NonNullable<typeof stat> => stat !== null)
    .sort((a, b) => {
      // Determine if categories are unpaid (spent = 0 and budget > 0)
      const aIsUnpaid = a.spent === 0 && a.budget > 0;
      const bIsUnpaid = b.spent === 0 && b.budget > 0;
      
      // Group unpaid categories first, then paid categories
      if (aIsUnpaid && !bIsUnpaid) return -1;
      if (!aIsUnpaid && bIsUnpaid) return 1;
      
      // Within each group, sort alphabetically
      return a.name.localeCompare(b.name);
    });

  // Calculate totals - EXCLUDE escrow and credit card categories from totals
  const totals = categoryStats.reduce(
    (acc, curr) => {
      const category = categories.find(c => c.name === curr.name);
      const shouldExclude = category?.escrow === 'Yes' || category?.credit_card_acct === 'Yes';

      return {
        budget: acc.budget + (shouldExclude ? 0 : curr.budget),
        spent: acc.spent + (shouldExclude ? 0 : curr.spent),
        variance: acc.variance + (shouldExclude ? 0 : (curr.variance >= 1 ? curr.variance : 0))
      };
    },
    { budget: 0, spent: 0, variance: 0 }
  );

  const handleEditBudget = async (categoryName: string) => {
    try {
      const newBudget = parseFloat(editedBudget);
      if (isNaN(newBudget) || newBudget < 0) {
        throw new Error('Invalid budget amount');
      }

      const { error } = await supabase
        .from('categories')
        .update({ budget: newBudget })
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

  const handleEditCategoryName = async (oldCategoryName: string) => {
    try {
      const newName = editedCategoryName.trim();
      if (!newName) {
        throw new Error('Category name cannot be empty');
      }

      if (newName === oldCategoryName) {
        setEditingCategoryName(null);
        setEditedCategoryName('');
        return;
      }

      // Update all transactions with this category
      const { error: transactionError } = await supabase
        .from('transactions')
        .update({ category: newName })
        .eq('category', oldCategoryName);

      if (transactionError) throw transactionError;

      // Data will be updated automatically via real-time subscription
    } catch (error) {
      console.error('Error updating category name:', error);
      alert(`Failed to update category name: ${error.message}`);
    } finally {
      setEditingCategoryName(null);
      setEditedCategoryName('');
    }
  };

  const handleExportCSV = () => {
    const headers = ['Category', 'Budget', 'Paid', 'Amount Still Unpaid'];
    const rows = categoryStats.map(stat => [
      stat.name,
      stat.budget.toFixed(2),
      stat.spent.toFixed(2),
      stat.variance.toFixed(2)
    ]);
    rows.push(['Total', totals.budget.toFixed(2), totals.spent.toFixed(2), totals.variance.toFixed(2)]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = `paid-unpaid-expenses-${selectedMonthYear.month}-${selectedMonthYear.year}.csv`;
    a.href = url;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const isPermanentCategory = (categoryName: string) => {
    return ['Income From Escrow', 'Expensed to Escrow', 'Deposit'].includes(categoryName);
  };

  // Get available categories for dropdown (exclude escrow, credit card categories, and current category)
  const getAvailableCategories = (currentCategoryName: string) => {
    return categories
      .filter(cat =>
        cat.escrow !== 'Yes' &&
        cat.credit_card_acct !== 'Yes' &&
        cat.name !== currentCategoryName &&
        !isPermanentCategory(cat.name)
      )
      .map(cat => cat.name)
      .sort();
  };

  return (
    <div className="print:text-xs">
      <style jsx>{`
        @media print {
          @page {
            size: letter;
            margin: 0.5in;
          }
          
          body {
            font-size: 10px !important;
            line-height: 1.2 !important;
          }
          
          .print\\:text-xs {
            font-size: 10px !important;
          }
          
          .print\\:text-sm {
            font-size: 11px !important;
          }
          
          .print\\:py-1 {
            padding-top: 0.125rem !important;
            padding-bottom: 0.125rem !important;
          }
          
          .print\\:px-2 {
            padding-left: 0.25rem !important;
            padding-right: 0.25rem !important;
          }
          
          .print\\:mb-2 {
            margin-bottom: 0.25rem !important;
          }
          
          .print\\:mb-4 {
            margin-bottom: 0.5rem !important;
          }
          
          .print\\:hidden {
            display: none !important;
          }
          
          .print\\:block {
            display: block !important;
          }
          
          .print\\:scale-90 {
            transform: scale(0.9) !important;
          }
          
          .print\\:max-h-none {
            max-height: none !important;
          }
          
          .print\\:static {
            position: static !important;
          }
          
          .print\\:no-break-inside {
            break-inside: avoid !important;
          }
          
          thead {
            display: table-header-group !important;
          }
          
          tbody {
            display: table-row-group !important;
          }
          
          tfoot {
            display: table-footer-group !important;
          }
        }
        
        /* Hide navigation and page elements when printing */
        @media print {
          nav {
            display: none !important;
          }
          
          .print\\:hide-header {
            display: none !important;
          }
        }
      `}</style>
      <div className="flex items-center justify-between mb-6">
        <div className="print:hide-header">
          <h1 className="text-2xl font-bold text-gray-900">Paid/Unpaid Expenses</h1>
          <p className="text-gray-600 font-bold">Showing Totals PAID for Each Expense Category and amounts that are still UNPAID</p>
        </div>
        <div className="flex items-center gap-4 print:hidden">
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

      <div className="bg-white rounded-lg border border-gray-200 print:border-gray-400 print:scale-90">
        <h2 className="text-xl font-bold mb-6 print:text-sm print:mb-2 print:px-2 print:py-1">
          Paid/Unpaid Expenses for {selectedMonthYear.month}-{selectedMonthYear.year}
        </h2>

        <div className="overflow-x-auto max-h-[70vh] relative print:max-h-none print:static">
          <table className="min-w-full">
            <thead className="bg-gray-50 sticky top-0 z-20 shadow-sm print:static print:no-break-inside">
              <tr className="bg-gray-50">
                <th className="text-left py-2 px-3 text-xs font-bold text-white uppercase tracking-wider bg-blue-900 print:px-2 print:py-1 print:text-xs">
                  Category
                </th>
                <th className="text-right py-2 px-3 text-xs font-bold text-white uppercase tracking-wider bg-blue-900 print:px-2 print:py-1 print:text-xs">
                  Budget
                </th>
                <th className="text-right py-2 px-3 text-xs font-bold text-white uppercase tracking-wider bg-blue-900 print:px-2 print:py-1 print:text-xs">
                  Paid
                </th>
                <th className="text-right py-2 px-3 text-xs font-bold text-white uppercase tracking-wider bg-blue-900 print:px-2 print:py-1 print:text-xs">
                  Amount Still Unpaid
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {categoryStats.map((stat, index) => {
                // Determine if this row should be highlighted (NOTHING PAID case)
                const isNothingPaid = stat.spent === 0 && !(stat.budget === 0 && stat.spent === 0);
                const rowClass = isNothingPaid 
                  ? 'bg-black text-white font-bold hover:bg-gray-800' 
                  : index % 2 === 0 
                    ? 'bg-white hover:bg-gray-50' 
                    : 'bg-green-100 hover:bg-green-50';

                const availableCategories = getAvailableCategories(stat.name);

                return (
                  <tr key={stat.name} className={`${rowClass} print:hover:bg-transparent`}>
                    <td className="py-2 px-3 print:px-2 print:py-1">
                      <div className="flex items-center">
                        <div 
                          className="w-2 h-2 rounded-full mr-2 print:w-1 print:h-1 print:mr-1"
                          style={{ backgroundColor: stat.color }}
                        ></div>
                        {editingCategoryName === stat.name ? (
                          <div className="flex items-center gap-2">
                            <select
                              value={editedCategoryName}
                              onChange={(e) => setEditedCategoryName(e.target.value)}
                              className="text-xs font-bold px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-black bg-white min-w-[150px]"
                            >
                              <option value={stat.name}>{stat.name} (current)</option>
                              {availableCategories.map(categoryName => (
                                <option key={categoryName} value={categoryName}>
                                  {categoryName}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => handleEditCategoryName(stat.name)}
                              className="text-green-600 hover:text-green-700"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                setEditingCategoryName(null);
                                setEditedCategoryName('');
                              }}
                              className="text-red-600 hover:text-red-700"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              if (!isPermanentCategory(stat.name) && availableCategories.length > 0) {
                                setEditingCategoryName(stat.name);
                                setEditedCategoryName(stat.name);
                              }
                            }}
                            className={`text-xs font-bold flex items-center gap-1 ${
                              isPermanentCategory(stat.name) || availableCategories.length === 0
                                ? 'cursor-default' 
                                : 'hover:text-blue-600 cursor-pointer'
                            } ${isNothingPaid ? 'text-white' : 'text-gray-900'}`}
                            disabled={isPermanentCategory(stat.name) || availableCategories.length === 0}
                          >
                            {stat.name}
                            {!isPermanentCategory(stat.name) && availableCategories.length > 0 && (
                              <Pencil className="w-3 h-3 text-gray-400 print:hidden" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-3 text-right print:px-2 print:py-1">
                      {editingCategory === stat.name ? (
                        <div className="flex items-center justify-end gap-2">
                          <input
                            type="number"
                            value={editedBudget}
                            onChange={(e) => setEditedBudget(e.target.value)}
                            className="w-24 px-2 py-1 text-right border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs text-black font-bold"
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
                          className={`text-xs hover:text-blue-600 flex items-center gap-1 ml-auto font-bold ${isNothingPaid ? 'text-white' : 'text-gray-900'} print:text-xs print:cursor-default`}
                        >
                          {formatCurrency(stat.budget)}
                          <Pencil className="w-3 h-3 text-gray-400 print:hidden" />
                        </button>
                      )}
                    </td>
                    <td className={`py-2 px-3 text-right text-xs font-bold ${isNothingPaid ? 'text-white' : 'text-gray-900'} print:px-2 print:py-1 print:text-xs`}>
                      {formatCurrency(stat.spent)}
                    </td>
                    <td className="py-2 px-3 text-right text-xs font-bold print:px-2 print:py-1 print:text-xs">
                      <span className={stat.variance >= 0 ? 'text-green-600' : 'text-red-600'}>
                        {formatCurrency(stat.variance)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-gray-200 font-bold bg-gray-50 print:static">
                <td className="py-2 px-3 text-xs text-gray-900 font-bold print:px-2 print:py-1 print:text-xs">Total</td>
                <td className="py-2 px-3 text-right text-xs text-gray-900 font-bold print:px-2 print:py-1 print:text-xs">
                  {formatCurrency(totals.budget)}
                </td>
                <td className="py-2 px-3 text-right text-xs text-gray-900 font-bold print:px-2 print:py-1 print:text-xs">
                  {formatCurrency(totals.spent)}
                </td>
                <td className="py-2 px-3 text-right text-xs font-bold print:px-2 print:py-1 print:text-xs">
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

export default BudgetSummary;