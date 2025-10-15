import React, { useState, useEffect } from 'react';
import { Pencil, Trash2, Check, X, Printer, Download } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { generateColor } from '../lib/colors';
import { formatCurrency } from '../lib/currency';
import { supabase } from '../lib/supabase';

const AllTransactions: React.FC = () => {
  const {
    transactions,
    categories,
    deleteTransaction,
    formatDate
  } = useAppContext();

  // Add escape key handler to cancel editing
  useEffect(() => {
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        cancelEditing();
      }
    };

    document.addEventListener('keydown', handleEscapeKey);
    return () => document.removeEventListener('keydown', handleEscapeKey);
  }, []);

  const [editingTransaction, setEditingTransaction] = useState<string | null>(null);
  const [editedAmount, setEditedAmount] = useState('');
  const [editedType, setEditedType] = useState<'income' | 'expense'>('expense');
  const [editedCategory, setEditedCategory] = useState('');
  const [editedCleared, setEditedCleared] = useState<'Yes' | 'No'>('Yes');
  const [editedDescription, setEditedDescription] = useState('');
  const [editedDate, setEditedDate] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'amount' | 'category'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  // Filter and sort all transactions
  const filteredTransactions = transactions
    .filter(t => {
      // Type filter
      if (filterType !== 'all' && t.type !== filterType) return false;
      
      // Category filter
      if (filterCategory !== 'all' && t.category !== filterCategory) return false;
      
      // Search filter
      if (searchTerm) {
        const searchLower = searchTerm.toLowerCase();
        return (
          t.category.toLowerCase().includes(searchLower) ||
          (t.description?.toLowerCase() || '').includes(searchLower) ||
          t.amount.toString().includes(searchLower) ||
          t.type.toLowerCase().includes(searchLower) ||
          t.date.toLowerCase().includes(searchLower)
        );
      }
      
      return true;
    })
    .sort((a, b) => {
      let comparison = 0;
      
      switch (sortBy) {
        case 'date':
          comparison = new Date(a.date).getTime() - new Date(b.date).getTime();
          break;
        case 'amount':
          comparison = a.amount - b.amount;
          break;
        case 'category':
          comparison = a.category.localeCompare(b.category);
          break;
      }
      
      return sortOrder === 'asc' ? comparison : -comparison;
    });

  // Calculate totals for filtered transactions - EXCLUDE escrow from totals
  const totalIncome = filteredTransactions
    .filter(t => {
      return t.type === 'income';
    })
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpenses = filteredTransactions
    .filter(t => {
      return t.type === 'expense';
    })
    .reduce((sum, t) => sum + t.amount, 0);

  const netTotal = totalIncome - totalExpenses;

  const getCategoryIndex = (categoryName: string) => {
    return categories.findIndex(cat => cat.name === categoryName);
  };

  const startEditing = (transaction: any) => {
    setEditingTransaction(transaction.id);
    setEditedAmount(transaction.amount.toString());
    setEditedType(transaction.type);
    setEditedCategory(transaction.category);
    setEditedCleared(transaction.cleared);
    setEditedDescription(transaction.description || '');
    setEditedDate(transaction.date);
  };

  const handleSave = async (transactionId: string) => {
    try {
      // Get the original transaction before updating
      const originalTransaction = filteredTransactions.find(t => t.id === transactionId);
      if (!originalTransaction) {
        alert('Transaction not found');
        return;
      }

      if (!editedDate) {
        alert('Please select a date');
        return;
      }

      // Parse date to get month and year
      const dateParts = editedDate.split('-');
      if (dateParts.length !== 3) {
        alert('Invalid date format');
        return;
      }
      
      const year = parseInt(dateParts[0], 10);
      const monthIndex = parseInt(dateParts[1], 10) - 1;
      const day = parseInt(dateParts[2], 10);
      
      const dateObj = new Date(year, monthIndex, day);
      const month = dateObj.toLocaleString('default', { month: 'long' });
      const actualYear = dateObj.getFullYear();

      const updates = {
        amount: parseFloat(editedAmount),
        type: editedType,
        category: editedCategory,
        cleared: editedCleared,
        description: editedDescription,
        date: editedDate,
        month,
        year: actualYear
      };

      // Check if we need to adjust credit card balances
      const originalCategory = categories.find(c => c.name === originalTransaction.category);
      const newCategory = categories.find(c => c.name === editedCategory);
      
      // Handle balance adjustments for credit card categories
      if (originalCategory?.credit_card_acct === 'Yes' && originalCategory.current_balance !== undefined) {
        // Reverse the original transaction effect (add back if it was an expense, subtract if it was income)
        const reverseAmount = originalTransaction.type === 'expense' ? originalTransaction.amount : -originalTransaction.amount;
        const newOriginalBalance = originalCategory.current_balance + reverseAmount;
        
        await supabase
          .from('categories')
          .update({ current_balance: newOriginalBalance })
          .eq('name', originalTransaction.category);
      }
      
      if (newCategory?.credit_card_acct === 'Yes' && newCategory.current_balance !== undefined) {
        // Apply the new transaction effect
        const newAmount = parseFloat(editedAmount);
        const adjustmentAmount = editedType === 'expense' ? -newAmount : newAmount;
        const currentBalance = newCategory.name === originalTransaction.category ? 
          (originalCategory?.current_balance || 0) + (originalTransaction.type === 'expense' ? originalTransaction.amount : -originalTransaction.amount) :
          newCategory.current_balance;
        const newBalance = currentBalance + adjustmentAmount;
        
        await supabase
          .from('categories')
          .update({ current_balance: newBalance })
          .eq('name', editedCategory);
      }

      const { error } = await supabase
        .from('transactions')
        .update(updates)
        .eq('id', transactionId);

      if (error) throw error;
      
      // Force immediate UI update
      window.location.reload();
      
      setEditingTransaction(null);
      setEditedAmount('');
      setEditedType('expense');
      setEditedCategory('');
      setEditedCleared('Yes');
      setEditedDescription('');
      setEditedDate('');

    } catch (error) {
      console.error('Error updating transaction:', error);
      alert('Failed to update transaction. Please try again.');
    }
  };

  const handleDelete = async (transactionId: string) => {
    // Get the transaction before deleting to adjust balances
    const transactionToDelete = filteredTransactions.find(t => t.id === transactionId);
    
    const dialog = document.createElement('dialog');
    dialog.className = 'fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50';
    
    dialog.innerHTML = `
      <div class="bg-white rounded-lg p-6 max-w-sm w-full mx-4">
        <h3 class="text-lg font-semibold mb-4">Delete Transaction</h3>
        <p class="mb-6">Are you sure you want to DELETE this?</p>
        <div class="flex justify-end gap-4">
          <button class="px-4 py-2 text-gray-600 hover:text-gray-800" id="cancelBtn">Cancel</button>
          <button class="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700" id="confirmBtn">Delete</button>
        </div>
      </div>
    `;

    document.body.appendChild(dialog);
    dialog.showModal();

    dialog.querySelector('#cancelBtn')?.addEventListener('click', () => {
      dialog.close();
      document.body.removeChild(dialog);
    });

    dialog.querySelector('#confirmBtn')?.addEventListener('click', async () => {
      try {
        // Adjust credit card balance if needed
        if (transactionToDelete) {
          const category = categories.find(c => c.name === transactionToDelete.category);
          if (category?.credit_card_acct === 'Yes' && category.current_balance !== undefined) {
            // Reverse the transaction effect (add back if it was an expense, subtract if it was income)
            const adjustmentAmount = transactionToDelete.type === 'expense' ? transactionToDelete.amount : -transactionToDelete.amount;
            const newBalance = category.current_balance + adjustmentAmount;
            
            await supabase
              .from('categories')
              .update({ current_balance: newBalance })
              .eq('name', transactionToDelete.category);
          }
        }
        
        await deleteTransaction(transactionId);
      } catch (error) {
        console.error('Error deleting transaction:', error);
        alert('Failed to delete transaction. Please try again.');
      } finally {
        dialog.close();
        document.body.removeChild(dialog);
      }
    });
  };

  const cancelEditing = () => {
    setEditingTransaction(null);
    setEditedAmount('');
    setEditedType('expense');
    setEditedCategory('');
    setEditedCleared('Yes');
    setEditedDescription('');
    setEditedDate('');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    const headers = ['Date', 'Description', 'Category', 'Type', 'Cleared', 'Amount'];
    const rows = filteredTransactions.map(t => [
      t.date,
      t.description || '',
      t.category,
      t.type,
      t.cleared,
      t.amount.toFixed(2)
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = `all-transactions.csv`;
    a.href = url;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const formatDisplayDate = (dateStr: string) => {
    try {
      const [yearStr, monthStr, dayStr] = dateStr.split('-');
      
      if (!yearStr || !monthStr || !dayStr) {
        return dateStr;
      }
      
      const year = parseInt(yearStr, 10);
      const month = parseInt(monthStr, 10);
      const day = parseInt(dayStr, 10);
      
      if (isNaN(year) || isNaN(month) || isNaN(day) || 
          month < 1 || month > 12 || day < 1 || day > 31) {
        return dateStr;
      }
      
      const monthNames = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
      ];
      
      return `${monthNames[month - 1]} ${day}, ${year}`;
      
    } catch (error) {
      console.error('Error formatting display date:', error, 'for date:', dateStr);
      return dateStr;
    }
  };

  const renderEditingRow = (transaction: any) => (
    <>
      <tr key={transaction.id} className="bg-white">
        <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-900">
          <input
            type="date"
            value={editedDate}
            onChange={(e) => setEditedDate(e.target.value)}
            className="w-full px-2 py-1 border border-gray-300 rounded-md text-sm font-bold"
          />
        </td>
        <td className="px-3 py-2">
          <input
            type="text"
            value={editedDescription}
            onChange={(e) => setEditedDescription(e.target.value)}
            className="w-full px-2 py-1 border border-gray-300 rounded-md text-sm font-bold"
            maxLength={50}
          />
        </td>
        <td className="px-3 py-2">
          <select
            value={editedCategory}
            onChange={(e) => setEditedCategory(e.target.value)}
            className="w-full px-2 py-1 border border-gray-300 rounded-md text-sm font-bold"
          >
            {categories.map(cat => (
              <option key={cat.name} value={cat.name}>{cat.name}</option>
            ))}
          </select>
        </td>
        <td className="px-3 py-2">
          <select
            value={editedType}
            onChange={(e) => setEditedType(e.target.value as 'income' | 'expense')}
            className="w-full px-2 py-1 border border-gray-300 rounded-md text-sm font-bold"
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        </td>
        <td className="px-3 py-2">
          <select
            value={editedCleared}
            onChange={(e) => setEditedCleared(e.target.value as 'Yes' | 'No')}
            className="w-full px-2 py-1 border border-gray-300 rounded-md text-sm font-bold"
          >
            <option value="Yes">Yes</option>
            <option value="No">No</option>
          </select>
        </td>
        <td className="px-3 py-2">
          <input
            type="number"
            value={editedAmount}
            onChange={(e) => setEditedAmount(e.target.value)}
            className="w-full px-2 py-1 border border-gray-300 rounded-md text-right text-sm font-bold"
            min="0"
            step="0.01"
          />
        </td>
        <td className="px-3 py-2 whitespace-nowrap text-right text-sm font-medium">
          <div className="flex items-center justify-end gap-2">
            <button
              onClick={() => handleSave(transaction.id)}
              className="text-green-600 hover:text-green-900"
            >
              <Check className="w-4 h-4" />
            </button>
            <button
              onClick={cancelEditing}
              className="text-red-600 hover:text-red-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </td>
      </tr>
      <tr>
        <td colSpan={7} className="text-center">
          <div className="inline-block px-3 py-1 bg-yellow-100 text-yellow-800 text-xs rounded font-bold">
            Save changes by clicking on the CheckMark
          </div>
        </td>
      </tr>
    </>
  );

  return (
    <div>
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
          
          /* Hide navigation and page elements when printing */
          nav {
            display: none !important;
          }
          
          .print\\:hide-header {
            display: none !important;
          }
          
          /* Ensure table content is visible */
          .max-h-\\[70vh\\] {
            max-height: none !important;
          }
          
          .overflow-x-auto {
            overflow: visible !important;
          }
          
          .sticky {
            position: static !important;
          }
          
          /* Force table to be fully visible */
          table {
            page-break-inside: auto !important;
          }
          
          tr {
            page-break-inside: avoid !important;
            page-break-after: auto !important;
          }
          
          /* Ensure all rows are visible */
          tbody tr {
            display: table-row !important;
          }
        }
      `}</style>
      <div className="flex items-center justify-between mb-6">
        <div className="print:hide-header">
          <h1 className="text-2xl font-bold text-gray-900">All Transactions</h1>
          <p className="text-gray-600 font-bold">Complete transaction history across all months and years</p>
          <p className="text-sm text-gray-500 mt-1 font-bold">{today}</p>
        </div>
        <div className="flex items-center gap-4 print:hidden">
          <button
            onClick={handlePrint}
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

      {/* Filters and Search */}
      <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200 print:mb-2 print:p-2">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-bold text-blue-800 mb-1">Search</label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search transactions..."
              className="w-full px-3 py-2 border border-blue-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-blue-800 mb-1">Type</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as 'all' | 'income' | 'expense')}
              className="w-full px-3 py-2 border border-blue-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold"
            >
              <option value="all">All Types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold text-blue-800 mb-1">Category</label>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="w-full px-3 py-2 border border-blue-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold"
            >
              <option value="all">All Categories</option>
              {categories.map(cat => (
                <option key={cat.name} value={cat.name}>{cat.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold text-blue-800 mb-1">Sort By</label>
            <div className="flex gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'date' | 'amount' | 'category')}
                className="flex-1 px-3 py-2 border border-blue-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold"
              >
                <option value="date">Date</option>
                <option value="amount">Amount</option>
                <option value="category">Category</option>
              </select>
              <button
                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                className="px-3 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 font-bold"
              >
                {sortOrder === 'asc' ? '↑' : '↓'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Transaction Count and Summary */}
      <div className="mb-4 p-4 bg-green-50 rounded-lg border border-green-200 print:mb-2 print:p-2">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <p className="text-sm font-bold text-green-800">Total Transactions</p>
            <p className="text-lg font-bold text-green-900">{filteredTransactions.length}</p>
          </div>
          <div>
            <p className="text-sm font-bold text-green-800">Total Income</p>
            <p className="text-lg font-bold text-green-600">+{formatCurrency(totalIncome)}</p>
          </div>
          <div>
            <p className="text-sm font-bold text-green-800">Total Expenses</p>
            <p className="text-lg font-bold text-red-600">-{formatCurrency(totalExpenses)}</p>
          </div>
          <div>
            <p className="text-sm font-bold text-green-800">Net Total</p>
            <p className={`text-lg font-bold ${netTotal >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {netTotal >= 0 ? '+' : '-'}{formatCurrency(Math.abs(netTotal))}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 print:border-gray-400 print:scale-90">
        <div className="overflow-x-auto max-h-[70vh] relative print:max-h-none print:static">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50 sticky top-0 z-20 shadow-sm print:static print:no-break-inside">
            <tr className="bg-blue-900">
              <th scope="col" className="px-3 py-2 text-left text-xs font-bold text-white uppercase tracking-wider print:px-2 print:py-1 print:text-xs">
                Date
              </th>
              <th scope="col" className="px-3 py-2 text-left text-xs font-bold text-white uppercase tracking-wider print:px-2 print:py-1 print:text-xs">
                Description
              </th>
              <th scope="col" className="px-3 py-2 text-left text-xs font-bold text-white uppercase tracking-wider print:px-2 print:py-1 print:text-xs">
                Category
              </th>
              <th scope="col" className="px-3 py-2 text-left text-xs font-bold text-white uppercase tracking-wider print:px-2 print:py-1 print:text-xs">
                Type
              </th>
              <th scope="col" className="px-3 py-2 text-left text-xs font-bold text-white uppercase tracking-wider print:px-2 print:py-1 print:text-xs">
                Cleared
              </th>
              <th scope="col" className="px-3 py-2 text-right text-xs font-bold text-white uppercase tracking-wider print:px-2 print:py-1 print:text-xs">
                Amount
              </th>
              <th scope="col" className="px-3 py-2 text-right text-xs font-bold text-white uppercase tracking-wider print:px-2 print:py-1 print:text-xs print:hidden">
                Actions
              </th>
            </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
            {filteredTransactions.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center print:py-4">
                  <div className="text-gray-500">
                    <p className="font-bold">No transactions found</p>
                    <p className="text-sm mt-2 print:hidden">Try adjusting your filters or search terms</p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredTransactions.map((transaction, index) => 
                editingTransaction === transaction.id 
                  ? renderEditingRow(transaction)
                  : (
                    <tr 
                      key={transaction.id} 
                      className={`${index % 2 === 0 ? 'bg-white hover:bg-gray-50' : 'bg-green-100 text-gray-900 hover:bg-green-50'} print:hover:bg-transparent`}
                    >
                      <td className="px-3 py-2 whitespace-nowrap text-xs font-bold print:px-2 print:py-1 print:text-xs">
                        {formatDisplayDate(transaction.date)}
                      </td>
                      <td className="px-3 py-2 text-xs print:px-2 print:py-1">
                        <div className="max-w-md truncate font-bold">
                          {transaction.description || '-'}
                        </div>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap print:px-2 print:py-1">
                        <div className="flex items-center">
                          <div 
                            className="h-2 w-2 rounded-full mr-2 print:w-1 print:h-1 print:mr-1" 
                            style={{ backgroundColor: generateColor(getCategoryIndex(transaction.category)) }}
                          ></div>
                          <span className="text-xs font-bold print:text-xs">{transaction.category}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-xs font-bold print:px-2 print:py-1 print:text-xs">
                        {transaction.type}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap print:px-2 print:py-1">
                        <span className={`inline-flex text-xs font-bold ${
                          transaction.cleared === 'Yes' 
                            ? index % 2 === 0 ? 'text-green-800' : 'text-green-800'
                            : index % 2 === 0 ? 'text-orange-800' : 'text-orange-800'
                        } print:text-xs`}>
                          {transaction.cleared}
                        </span>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-right text-xs font-bold print:px-2 print:py-1 print:text-xs">
                        <span className={transaction.type === 'expense' ? 'text-red-600' : 'text-green-600'}>
                          {transaction.type === 'expense' ? '-' : '+'}{formatCurrency(transaction.amount)}
                        </span>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-right text-xs font-medium print:hidden">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => startEditing(transaction)}
                            className={index % 2 === 0 ? 'text-gray-600 hover:text-gray-900' : 'text-gray-600 hover:text-gray-900'}
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => handleDelete(transaction.id)}
                            className={index % 2 === 0 ? 'text-red-600 hover:text-red-900' : 'text-red-600 hover:text-red-900'}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
              )
            )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AllTransactions;