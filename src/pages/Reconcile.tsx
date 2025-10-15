import React, { useState, useEffect } from 'react';
import { CreditCard, Printer, Download, Check, X, AlertCircle, CheckCircle, XCircle, Pencil } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { generateColor } from '../lib/colors';
import { formatCurrency } from '../lib/currency';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

const Reconcile: React.FC = () => {
  const { transactions, selectedMonthYear, categories, beginningBalance, setSelectedMonthYear } = useAppContext();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [reconcileBalance, setReconcileBalance] = useState('');
  const [showReconcileForm, setShowReconcileForm] = useState(false);
  const [reconcileResults, setReconcileResults] = useState<any>(null);
  const [showResults, setShowResults] = useState(false);
  const [updatingTransactions, setUpdatingTransactions] = useState<string[]>([]);
  // Add escape key handler for modals
  useEffect(() => {
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowReconcileForm(false);
        setShowResults(false);
        setReconcileBalance('');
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

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  // Get transactions for the selected month/year
  const monthlyTransactions = transactions
    .filter(t => t.month === selectedMonthYear.month && t.year === selectedMonthYear.year)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Separate cleared and uncleared transactions
  const clearedTransactions = monthlyTransactions.filter(t => t.cleared === 'Yes');
  const unclearedTransactions = monthlyTransactions.filter(t => t.cleared === 'No');

  // Calculate totals for cleared transactions only
  const clearedIncome = clearedTransactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const clearedExpenses = clearedTransactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  // Calculate totals for uncleared transactions
  const unclearedIncome = unclearedTransactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const unclearedExpenses = unclearedTransactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  // Calculate current cleared balance
  const currentClearedBalance = beginningBalance + clearedIncome - clearedExpenses;
  const getCategoryIndex = (categoryName: string) => {
    return categories.findIndex(cat => cat.name === categoryName);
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

  const handleReconcile = async () => {
    const balance = parseFloat(reconcileBalance);
    if (isNaN(balance)) {
      alert('Please enter a valid balance amount');
      return;
    }

    // Calculate reconciliation results
    const difference = balance - currentClearedBalance;
    const isBalanced = Math.abs(difference) < 0.01; // Allow for penny rounding
    
    const results = {
      statementBalance: balance,
      clearedBalance: currentClearedBalance,
      difference: difference,
      isBalanced: isBalanced,
      reconcileDate: new Date().toISOString(),
      unclearedCount: unclearedTransactions.length,
      clearedCount: clearedTransactions.length
    };

    // Save reconciliation to database
    try {
      if (user) {
        // Convert month name to 0-indexed integer (January = 0, February = 1, etc.)
        const monthNames = [
          'January', 'February', 'March', 'April', 'May', 'June',
          'July', 'August', 'September', 'October', 'November', 'December'
        ];
        const monthIndex = monthNames.indexOf(selectedMonthYear.month);
        
        const { error } = await supabase
          .from('reconciliations')
          .upsert({
            user_id: user.id,
            month: monthIndex.toString(),
            year: selectedMonthYear.year,
            statement_balance: balance,
            cleared_balance: currentClearedBalance,
            difference: difference,
            is_balanced: isBalanced,
            reconcile_date: results.reconcileDate
          }, {
            onConflict: 'user_id,month,year'
          });

        if (error) {
          console.error('Error saving reconciliation:', error);
        }
      }
    } catch (error) {
      console.error('Error saving reconciliation:', error);
    }

    setReconcileResults(results);
    setShowReconcileForm(false);
    setReconcileBalance('');
    setShowResults(true);
  };

  const handleMarkCleared = async (transactionId: string) => {
    if (!user) return;

    setUpdatingTransactions(prev => [...prev, transactionId]);

    try {
      const { error } = await supabase
        .from('transactions')
        .update({ cleared: 'Yes' })
        .eq('id', transactionId)
        .eq('user_id', user.id);

      if (error) throw error;
      
    } catch (error) {
      console.error('Error updating transaction:', error);
      alert('Failed to mark transaction as cleared. Please try again.');
    } finally {
      setUpdatingTransactions(prev => prev.filter(id => id !== transactionId));
    }
  };

  const handleMarkUncleared = async (transactionId: string) => {
    if (!user) return;

    setUpdatingTransactions(prev => [...prev, transactionId]);

    try {
      const { error } = await supabase
        .from('transactions')
        .update({ cleared: 'No' })
        .eq('id', transactionId)
        .eq('user_id', user.id);

      if (error) throw error;
      
    } catch (error) {
      console.error('Error updating transaction:', error);
      alert('Failed to mark transaction as uncleared. Please try again.');
    } finally {
      setUpdatingTransactions(prev => prev.filter(id => id !== transactionId));
    }
  };

  const handleExportCSV = () => {
    const headers = ['Date', 'Description', 'Category', 'Type', 'Cleared', 'Amount'];
    const rows = monthlyTransactions.map(t => [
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
    a.download = `reconcile-${selectedMonthYear.month}-${selectedMonthYear.year}.csv`;
    a.href = url;
    a.click();
    window.URL.revokeObjectURL(url);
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

      const { error } = await supabase
        .from('transactions')
        .update(updates)
        .eq('id', transactionId);

      if (error) throw error;
      
      // Force immediate UI update by reloading the page
      window.location.reload();
      
      setEditingTransaction(null);
      setEditedAmount('');
      setEditedType('expense');
      setEditedCategory('');
      setEditedCleared('Yes');
      setEditedDescription('');
      setEditedDate('');

      // Update selected month/year if date changed to different month
      if (month !== selectedMonthYear.month || actualYear !== selectedMonthYear.year) {
        setSelectedMonthYear({ month, year: actualYear });
      }

    } catch (error) {
      console.error('Error updating transaction:', error);
      alert('Failed to update transaction. Please try again.');
    }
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
          <input
            type="number"
            value={editedAmount}
            onChange={(e) => setEditedAmount(e.target.value)}
            className="w-full px-2 py-1 border border-gray-300 rounded-md text-right text-sm font-bold"
            min="0"
            step="0.01"
          />
        </td>
        <td className="px-3 py-2 whitespace-nowrap text-center">
          <select
            value={editedCleared}
            onChange={(e) => setEditedCleared(e.target.value as 'Yes' | 'No')}
            className="w-full px-2 py-1 border border-gray-300 rounded-md text-sm font-bold"
          >
            <option value="Yes">Yes</option>
            <option value="No">No</option>
          </select>
        </td>
        <td className="px-3 py-2 whitespace-nowrap text-center">
          <div className="flex items-center justify-center gap-2">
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
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reconcile</h1>
          <p className="text-gray-600 font-bold">Reconcile your account for {selectedMonthYear.month} {selectedMonthYear.year}</p>
          <p className="text-sm text-gray-500 mt-1 font-bold">{today}</p>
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
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 px-4 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 font-bold"
          >
            <span>Select Dashboard</span>
          </button>
        </div>
      </div>

      {/* Centered Start Reconcile Button */}
      <div className="flex justify-center mb-8">
        <button
          onClick={() => setShowReconcileForm(true)}
          className="flex items-center gap-4 px-12 py-6 bg-green-600 text-white rounded-xl hover:bg-green-700 font-bold text-xl shadow-lg hover:shadow-xl transition-all duration-200"
        >
          <CreditCard className="w-8 h-8" />
          <span>Start Reconcile</span>
        </button>
      </div>

      {/* Reconcile Form Modal */}
      {showReconcileForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold mb-4">Enter Bank Balance</h3>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Statement Ending Balance
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-gray-500">$</span>
                <input
                  type="number"
                  value={reconcileBalance}
                  onChange={(e) => setReconcileBalance(e.target.value)}
                  className="w-full pl-7 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  placeholder="0.00"
                  step="0.01"
                  autoFocus
                />
              </div>
            </div>
            <div className="flex justify-end gap-4">
              <button
                onClick={() => {
                  setShowReconcileForm(false);
                  setReconcileBalance('');
                }}
                className="px-4 py-2 text-gray-600 hover:text-gray-800"
              >
                Cancel
              </button>
              <button
                onClick={handleReconcile}
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
              >
                Reconcile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reconciliation Results Modal */}
      {showResults && reconcileResults && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-lg w-full mx-4">
            <div className="text-center mb-6">
              {reconcileResults.isBalanced ? (
                <div className="flex flex-col items-center">
                  <CheckCircle className="w-16 h-16 text-green-500 mb-4" />
                  <h3 className="text-2xl font-bold text-green-700 mb-2">Account Balanced!</h3>
                  <p className="text-gray-600">Your account reconciliation is complete.</p>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <XCircle className="w-16 h-16 text-red-500 mb-4" />
                  <h3 className="text-2xl font-bold text-red-700 mb-2">Discrepancy Found</h3>
                  <p className="text-gray-600">There's a difference that needs to be resolved.</p>
                </div>
              )}
            </div>

            <div className="space-y-4 mb-6">
              <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg">
                <span className="font-medium text-gray-700">Statement Balance:</span>
                <span className="font-bold text-blue-600">{formatCurrency(reconcileResults.statementBalance)}</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg">
                <span className="font-medium text-gray-700">Cleared Balance:</span>
                <span className="font-bold text-green-600">{formatCurrency(reconcileResults.clearedBalance)}</span>
              </div>
              <div className={`flex justify-between items-center p-3 rounded-lg ${
                reconcileResults.isBalanced ? 'bg-green-100' : 'bg-red-100'
              }`}>
                <span className="font-medium text-gray-700">Difference:</span>
                <span className={`font-bold ${
                  reconcileResults.isBalanced ? 'text-green-600' : 'text-red-600'
                }`}>
                  {reconcileResults.difference >= 0 ? '+' : ''}{formatCurrency(reconcileResults.difference)}
                </span>
              </div>
            </div>

            {!reconcileResults.isBalanced && (
              <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <h4 className="font-bold text-yellow-800 mb-2">Suggestions to resolve discrepancy:</h4>
                <ul className="text-sm text-yellow-700 space-y-1">
                  <li>• Check if any uncleared transactions should be marked as cleared</li>
                  <li>• Verify the statement balance amount entered</li>
                  <li>• Look for missing transactions or duplicate entries</li>
                  <li>• Review transaction amounts for accuracy</li>
                </ul>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
              <div className="text-center p-3 bg-gray-50 rounded-lg">
                <div className="font-bold text-gray-900">{reconcileResults.clearedCount}</div>
                <div className="text-gray-600">Cleared Transactions</div>
              </div>
              <div className="text-center p-3 bg-gray-50 rounded-lg">
                <div className="font-bold text-gray-900">{reconcileResults.unclearedCount}</div>
                <div className="text-gray-600">Uncleared Transactions</div>
              </div>
            </div>

            <div className="flex justify-end gap-4">
              <button
                onClick={() => setShowResults(false)}
                className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-green-800">Cleared Income</p>
              <p className="text-lg font-bold text-green-600">+{formatCurrency(clearedIncome)}</p>
            </div>
            <div className="text-green-500">
              <Check className="w-6 h-6" />
            </div>
          </div>
        </div>

        <div className="bg-red-50 p-4 rounded-lg border border-red-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-red-800">Cleared Expenses</p>
              <p className="text-lg font-bold text-red-600">-{formatCurrency(clearedExpenses)}</p>
            </div>
            <div className="text-red-500">
              <Check className="w-6 h-6" />
            </div>
          </div>
        </div>

        <div className="bg-orange-50 p-4 rounded-lg border border-orange-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-orange-800">Uncleared Income</p>
              <p className="text-lg font-bold text-orange-600">+{formatCurrency(unclearedIncome)}</p>
            </div>
            <div className="text-orange-500">
              <AlertCircle className="w-6 h-6" />
            </div>
          </div>
        </div>

        <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-yellow-800">Uncleared Expenses</p>
              <p className="text-lg font-bold text-yellow-600">-{formatCurrency(unclearedExpenses)}</p>
            </div>
            <div className="text-yellow-500">
              <AlertCircle className="w-6 h-6" />
            </div>
          </div>
        </div>

        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-blue-800">Current Balance</p>
              <p className="text-lg font-bold text-blue-600">{formatCurrency(currentClearedBalance)}</p>
            </div>
            <div className="text-blue-500">
              <CreditCard className="w-6 h-6" />
            </div>
          </div>
        </div>
      </div>

      {/* Cleared Transactions */}
      <div className="bg-white rounded-lg border border-gray-200 mb-6">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <Check className="w-5 h-5 text-green-600" />
            Cleared Transactions ({clearedTransactions.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Date</th>
                <th className="px-3 py-2 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Description</th>
                <th className="px-3 py-2 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Category</th>
                <th className="px-3 py-2 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Type</th>
                <th className="px-3 py-2 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-3 py-2 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Cleared</th>
                <th className="px-3 py-2 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {clearedTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-gray-500 font-bold">
                    No cleared transactions found
                  </td>
                </tr>
              ) : (
                clearedTransactions.map((transaction, index) => 
                  editingTransaction === transaction.id 
                    ? renderEditingRow(transaction)
                    : (
                      <tr key={transaction.id} className={index % 2 === 0 ? 'bg-white' : 'bg-green-50'}>
                        <td className="px-3 py-2 whitespace-nowrap text-xs font-bold">
                          {formatDisplayDate(transaction.date)}
                        </td>
                        <td className="px-3 py-2 text-xs">
                          <div className="max-w-md truncate font-bold">
                            {transaction.description || '-'}
                          </div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="flex items-center">
                            <div 
                              className="h-2 w-2 rounded-full mr-2" 
                              style={{ backgroundColor: generateColor(getCategoryIndex(transaction.category)) }}
                            ></div>
                            <span className="text-xs font-bold">{transaction.category}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-xs font-bold capitalize">
                          {transaction.type}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-right text-xs font-bold">
                          <span className={transaction.type === 'expense' ? 'text-red-600' : 'text-green-600'}>
                            {transaction.type === 'expense' ? '-' : '+'}{formatCurrency(transaction.amount)}
                          </span>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-center">
                          <button
                            onClick={() => handleMarkUncleared(transaction.id)}
                            disabled={updatingTransactions.includes(transaction.id)}
                            className="inline-flex px-2 py-1 text-xs font-bold rounded-full bg-green-100 text-green-800 hover:bg-green-200 transition-colors cursor-pointer disabled:opacity-50"
                            title="Click to mark as uncleared"
                          >
                            {updatingTransactions.includes(transaction.id) ? 'Updating...' : 'Yes'}
                          </button>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-center">
                          <button
                            onClick={() => startEditing(transaction)}
                            className="text-gray-600 hover:text-gray-900"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    )
                )
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Uncleared Transactions */}
      {unclearedTransactions.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="p-4 border-b border-gray-200">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-orange-600" />
              Uncleared Transactions ({unclearedTransactions.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="px-3 py-2 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Description</th>
                  <th className="px-3 py-2 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Category</th>
                  <th className="px-3 py-2 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Type</th>
                  <th className="px-3 py-2 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Amount</th>
                  <th className="px-3 py-2 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Cleared</th>
                  <th className="px-3 py-2 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {unclearedTransactions.map((transaction, index) => 
                  editingTransaction === transaction.id 
                    ? renderEditingRow(transaction)
                    : (
                      <tr key={transaction.id} className={index % 2 === 0 ? 'bg-white' : 'bg-orange-50'}>
                        <td className="px-3 py-2 whitespace-nowrap text-xs font-bold">
                          {formatDisplayDate(transaction.date)}
                        </td>
                        <td className="px-3 py-2 text-xs">
                          <div className="max-w-md truncate font-bold">
                            {transaction.description || '-'}
                          </div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="flex items-center">
                            <div 
                              className="h-2 w-2 rounded-full mr-2" 
                              style={{ backgroundColor: generateColor(getCategoryIndex(transaction.category)) }}
                            ></div>
                            <span className="text-xs font-bold">{transaction.category}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-xs font-bold capitalize">
                          {transaction.type}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-right text-xs font-bold">
                          <span className={transaction.type === 'expense' ? 'text-red-600' : 'text-green-600'}>
                            {transaction.type === 'expense' ? '-' : '+'}{formatCurrency(transaction.amount)}
                          </span>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-center">
                          <button
                            onClick={() => handleMarkCleared(transaction.id)}
                            disabled={updatingTransactions.includes(transaction.id)}
                            className="inline-flex px-2 py-1 text-xs font-bold rounded-full bg-orange-100 text-orange-800 hover:bg-orange-200 transition-colors cursor-pointer disabled:opacity-50"
                            title="Click to mark as cleared"
                          >
                            {updatingTransactions.includes(transaction.id) ? 'Updating...' : 'No'}
                          </button>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-center">
                          <button
                            onClick={() => startEditing(transaction)}
                            className="text-gray-600 hover:text-gray-900"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    )
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default Reconcile;