import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Tags, Pencil, Trash2, Check, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { generateColor } from '../lib/colors';
import { formatCurrency } from '../lib/currency';
import { supabase } from '../lib/supabase';

const Categories: React.FC = () => {
  const { categories: unsortedCategories, selectedMonthYear, addCategory, updateCategory, deleteCategory } = useAppContext();
  const navigate = useNavigate();
  const [newCategory, setNewCategory] = useState('');
  const [newCategoryBudget, setNewCategoryBudget] = useState('');
  const [newFixedMonthlyExpense, setNewFixedMonthlyExpense] = useState<'Yes' | 'No'>('No');
  const [newEscrow, setNewEscrow] = useState<'Yes' | 'No'>('No');
  const [newEscrowTarget, setNewEscrowTarget] = useState('');
  const [newCurrentBalance, setNewCurrentBalance] = useState('');
  const [newCreditCardAcct, setNewCreditCardAcct] = useState<'Yes' | 'No'>('No');
  const [newCreditLimit, setNewCreditLimit] = useState('');
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editedCategoryName, setEditedCategoryName] = useState('');
  const [editedCategoryBudget, setEditedCategoryBudget] = useState('');
  const [editedAnnualBudget, setEditedAnnualBudget] = useState('');
  const [editedFixedMonthlyExpense, setEditedFixedMonthlyExpense] = useState<'Yes' | 'No'>('No');
  const [editedEscrow, setEditedEscrow] = useState<'Yes' | 'No'>('No');
  const [editedEscrowTarget, setEditedEscrowTarget] = useState('');
  const [editedCurrentBalance, setEditedCurrentBalance] = useState('');
  const [editedCreditCardAcct, setEditedCreditCardAcct] = useState<'Yes' | 'No'>('No');
  const [editedCreditLimit, setEditedCreditLimit] = useState('');

  // Add escape key handler to cancel editing
  useEffect(() => {
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        // If editing, cancel editing first
        if (editingCategory) {
          cancelEditing();
        } else {
          // If not editing, navigate back to dashboard
          navigate('/');
        }
      }
    };

    document.addEventListener('keydown', handleEscapeKey);
    return () => document.removeEventListener('keydown', handleEscapeKey);
  }, [editingCategory, navigate]);

  const categories = [...unsortedCategories].sort((a, b) => {
    const isEscrowA = a.escrow === 'Yes';
    const isEscrowB = b.escrow === 'Yes';
    
    if (!isEscrowA && isEscrowB) return -1;
    if (isEscrowA && !isEscrowB) return 1;
    
    return a.name.localeCompare(b.name);
  });

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newCategory.trim() && !categories.some(cat => cat.name === newCategory.trim())) {
      const budget = parseFloat(newCategoryBudget) || 0;
      const escrowTarget = parseFloat(newEscrowTarget) || 0;
      const currentBalance = parseFloat(newCurrentBalance) || 0;
      const creditLimit = parseFloat(newCreditLimit) || 0;
      await addCategory({
        name: newCategory.trim().slice(0, 35),
        budget,
        fixed_monthly_expense: newFixedMonthlyExpense,
        escrow: newEscrow,
        escrow_target: escrowTarget,
        current_balance: currentBalance,
        credit_card_acct: newCreditCardAcct,
        credit_limit: creditLimit
      });
      setNewCategory('');
      setNewCategoryBudget('');
      setNewFixedMonthlyExpense('No');
      setNewEscrow('No');
      setNewEscrowTarget('');
      setNewCurrentBalance('');
      setNewCreditCardAcct('No');
      setNewCreditLimit('');
    }
  };

  const startEditingCategory = (categoryName: string) => {
    const category = categories.find(cat => cat.name === categoryName);
    if (category) {
      setEditingCategory(categoryName);
      setEditedCategoryName(categoryName.slice(0, 35));
      setEditedCategoryBudget(category.budget.toString());
      setEditedAnnualBudget(category.annual_budget?.toString() || (category.budget * 12).toString());
      setEditedFixedMonthlyExpense(category.fixed_monthly_expense || 'No');
      setEditedEscrow(category.escrow || 'No');
      setEditedEscrowTarget(category.escrow_target?.toString() || '0');
      setEditedCurrentBalance(category.current_balance?.toString() || '0');
      setEditedCreditCardAcct(category.credit_card_acct || 'No');
      setEditedCreditLimit(category.credit_limit?.toString() || '0');
    }
  };

  const handleEditCategory = async (oldCategoryName: string) => {
    const newName = editedCategoryName.trim().slice(0, 35);
    const newBudget = parseFloat(editedCategoryBudget) || 0;
    const newAnnualBudget = parseFloat(editedAnnualBudget) || 0;
    const newEscrowTarget = parseFloat(editedEscrowTarget) || 0;
    const newCurrentBalance = parseFloat(editedCurrentBalance) || 0;
    const newCreditLimit = parseFloat(editedCreditLimit) || 0;
    
    if (newName && (newName === oldCategoryName || !categories.some(cat => cat.name === newName))) {
      try {
        await updateCategory(oldCategoryName, newName, newBudget, editedFixedMonthlyExpense, editedEscrow, newEscrowTarget, newCurrentBalance, editedCreditCardAcct, newCreditLimit, newAnnualBudget);
        
        // Force immediate UI update
        window.location.reload();
        
        setEditingCategory(null);
        setEditedCategoryName('');
        setEditedCategoryBudget('');
        setEditedAnnualBudget('');
        setEditedFixedMonthlyExpense('No');
        setEditedEscrow('No');
        setEditedEscrowTarget('');
        setEditedCurrentBalance('');
        setEditedCreditCardAcct('No');
        setEditedCreditLimit('');
        
      } catch (error) {
        console.error('Error updating category:', error);
        alert('Failed to update category. Please try again.');
      }
    }
  };

  const handleDeleteCategory = async (name: string) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50';
    
    dialog.innerHTML = `
      <div class="bg-white rounded-lg p-6 max-w-sm w-full mx-4">
        <h3 class="text-lg font-semibold mb-4">Delete Category</h3>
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
        await deleteCategory(name);
      } catch (error) {
        console.error('Error deleting category:', error);
        alert('Failed to delete category. Please try again.');
      } finally {
        dialog.close();
        document.body.removeChild(dialog);
      }
    });
  };

  const cancelEditing = () => {
    setEditingCategory(null);
    setEditedCategoryName('');
    setEditedCategoryBudget('');
    setEditedAnnualBudget('');
    setEditedFixedMonthlyExpense('No');
    setEditedEscrow('No');
    setEditedEscrowTarget('');
    setEditedCurrentBalance('');
    setEditedCreditCardAcct('No');
    setEditedCreditLimit('');
  };

  const totalBudget = categories
    .filter(category => 
      category.escrow === 'No' &&
      category.name !== 'Income From Escrow' && 
      category.name !== 'Expensed to Escrow'
    )
    .reduce((sum, category) => sum + category.budget, 0);

  const totalEscrowBudget = categories
    .filter(category => 
      category.escrow === 'Yes' &&
      category.name !== 'Income From Escrow' && 
      category.name !== 'Expensed to Escrow'
    )
    .reduce((sum, category) => sum + category.budget, 0);

  const isPermanentCategory = (name: string) => {
    return name === 'Income From Escrow' || name === 'Expensed to Escrow';
  };

  const renderCategoryRow = (category: any, index: number) => {
    const isPermanent = isPermanentCategory(category.name);
    const isEscrow = category.escrow === 'Yes';

    return (
      <>
        <tr 
          key={category.name} 
          className={`hover:bg-gray-50 ${isEscrow ? 'bg-green-50' : ''}`}
        >
          {editingCategory === category.name ? (
            <>
              <td className="px-6 py-4">
                <div className="flex justify-center">
                  <div 
                    className="w-6 h-6 rounded-full" 
                    style={{ backgroundColor: generateColor(index) }}
                  ></div>
                </div>
              </td>
              <td className="px-6 py-4">
                <input
                  type="text"
                  value={editedCategoryName}
                  onChange={(e) => setEditedCategoryName(e.target.value.slice(0, 35))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  maxLength={35}
                  disabled={isPermanent}
                />
              </td>
              <td className="px-6 py-4">
                <input
                  type="number"
                  value={editedCategoryBudget}
                  onChange={(e) => setEditedCategoryBudget(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-right"
                  min="0"
                  step="0.01"
                />
              </td>
              <td className="px-6 py-4">
                <input
                  type="number"
                  value={editedAnnualBudget}
                  onChange={(e) => setEditedAnnualBudget(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-right"
                  min="0"
                  step="0.01"
                />
              </td>
              <td className="px-6 py-4">
                <select
                  value={editedFixedMonthlyExpense}
                  onChange={(e) => setEditedFixedMonthlyExpense(e.target.value as 'Yes' | 'No')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-center bg-white"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </td>
              <td className="px-6 py-4">
                <select
                  value={editedEscrow}
                  onChange={(e) => setEditedEscrow(e.target.value as 'Yes' | 'No')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-center bg-white"
                  disabled={isPermanent}
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </td>
              <td className="px-6 py-4">
                <input
                  type="number"
                  value={editedCurrentBalance}
                  onChange={(e) => setEditedCurrentBalance(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-right"
                  min="0"
                  step="0.01"
                />
              </td>
              <td className="px-6 py-4">
                <select
                  value={editedCreditCardAcct}
                  onChange={(e) => setEditedCreditCardAcct(e.target.value as 'Yes' | 'No')}
                  className="w-full min-w-[120px] px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-center bg-white"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </td>
              <td className="px-6 py-4">
                {editedCreditCardAcct === 'Yes' ? (
                  <input
                    type="number"
                    value={editedCreditLimit}
                    onChange={(e) => setEditedCreditLimit(e.target.value)}
                    className="w-full min-w-[100px] px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-right"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                  />
                ) : (
                  <span className="text-gray-400">-</span>
                )}
              </td>
              {editedEscrow === 'Yes' && (
              <td className="px-6 py-4">
                <input
                  type="number"
                  value={editedEscrowTarget}
                  onChange={(e) => setEditedEscrowTarget(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-right"
                  min="0"
                  step="0.01"
                />
              </td>
              )}
              <td className="px-6 py-4 text-right">
                <div className="flex gap-2 justify-end">
                  <button
                    onClick={() => handleEditCategory(category.name)}
                    className="text-green-600 hover:text-green-700"
                  >
                    <Check className="w-5 h-5" />
                  </button>
                  <button
                    onClick={cancelEditing}
                    className="text-red-600 hover:text-red-700"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </td>
            </>
          ) : (
            <>
              <td className="px-6 py-4">
                <div className="flex justify-center">
                  <div 
                    className="w-6 h-6 rounded-full" 
                    style={{ backgroundColor: generateColor(index) }}
                  ></div>
                </div>
              </td>
              <td className="px-6 py-4 text-sm font-medium text-gray-900">
                {category.name.slice(0, 35)}
              </td>
              <td className="px-6 py-4 text-right text-sm text-gray-900">
                {formatCurrency(category.budget)}
              </td>
              <td className="px-6 py-4 text-right text-sm text-gray-900">
                {formatCurrency(category.annual_budget || category.budget * 12)}
              </td>
              <td className="px-6 py-4">
                <div className="flex justify-center">
                  <span className={`px-4 py-1.5 rounded-full text-sm font-medium ${
                    category.fixed_monthly_expense === 'Yes'
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {category.fixed_monthly_expense}
                  </span>
                </div>
              </td>
              <td className="px-6 py-4">
                <div className="flex justify-center">
                  <span className={`px-4 py-1.5 rounded-full text-sm font-medium ${
                    category.escrow === 'Yes'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {category.escrow || 'No'}
                  </span>
                </div>
              </td>
              <td className="px-6 py-4 text-right text-sm text-gray-900">
                {formatCurrency(category.current_balance || 0)}
              </td>
              <td className="px-6 py-4">
                <div className="flex justify-center">
                  <span className={`px-4 py-1.5 rounded-full text-sm font-medium ${
                    category.credit_card_acct === 'Yes'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {category.credit_card_acct || 'No'}
                  </span>
                </div>
              </td>
              <td className="px-6 py-4 text-right text-sm text-gray-900">
                {category.credit_card_acct === 'Yes' ? formatCurrency(category.credit_limit || 0) : '-'}
              </td>
              <td className="px-6 py-4 text-right">
                <div className="flex gap-2 justify-end">
                  <button
                    onClick={() => startEditingCategory(category.name)}
                    className="text-gray-600 hover:text-gray-700"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  {!isPermanent && (
                    <button
                      onClick={() => handleDeleteCategory(category.name)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </td>
            </>
          )}
        </tr>
        {editingCategory === category.name && (
          <tr>
            <td colSpan={8} className="text-center">
              <div className="inline-block px-4 py-2 bg-yellow-100 text-yellow-800 text-sm rounded">
                Save changes by clicking on the CheckMark
              </div>
            </td>
          </tr>
        )}
      </>
    );
  };

  return (
    <div>
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Tags className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-gray-800">Manage Categories</h2>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => window.print()}
              className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
            >
              Print
            </button>
            <button
              onClick={() => {/* Handle CSV export */}}
              className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
            >
              Export CSV
            </button>
          </div>
        </div>

        <form onSubmit={handleAddCategory} className="mb-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 bg-yellow-100 p-4 rounded-lg">
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value.slice(0, 35))}
              placeholder="Enter new category (max 35 characters)"
              className="px-3 py-2 bg-white text-black placeholder-gray-600 border border-yellow-200 rounded-md focus:outline-none focus:ring-2 focus:ring-yellow-300"
              required
              maxLength={35}
            />
            <input
              type="number"
              value={newCategoryBudget}
              onChange={(e) => setNewCategoryBudget(e.target.value)}
              placeholder="Budget amount"
              className="px-3 py-2 bg-white text-black placeholder-gray-600 border border-yellow-200 rounded-md focus:outline-none focus:ring-2 focus:ring-yellow-300"
              min="0"
              step="0.01"
            />
            <input
              type="number"
              value={newCurrentBalance}
              onChange={(e) => setNewCurrentBalance(e.target.value)}
              placeholder="Current balance"
              className="px-3 py-2 bg-white text-black placeholder-gray-600 border border-yellow-200 rounded-md focus:outline-none focus:ring-2 focus:ring-yellow-300"
              min="0"
              step="0.01"
            />
            <select
              value={newFixedMonthlyExpense}
              onChange={(e) => setNewFixedMonthlyExpense(e.target.value as 'Yes' | 'No')}
              className="px-3 py-2 bg-white text-black border border-yellow-200 rounded-md focus:outline-none focus:ring-2 focus:ring-yellow-300"
            >
              <option value="No">Not Fixed Monthly</option>
              <option value="Yes">Fixed Monthly</option>
            </select>
            <select
              value={newEscrow}
              onChange={(e) => setNewEscrow(e.target.value as 'Yes' | 'No')}
              className="px-3 py-2 bg-white text-black border border-yellow-200 rounded-md focus:outline-none focus:ring-2 focus:ring-yellow-300"
            >
              <option value="No">Not Escrow</option>
              <option value="Yes">Escrow</option>
            </select>
            <select
              value={newCreditCardAcct}
              onChange={(e) => setNewCreditCardAcct(e.target.value as 'Yes' | 'No')}
              className="px-3 py-2 bg-white text-black border border-yellow-200 rounded-md focus:outline-none focus:ring-2 focus:ring-yellow-300"
            >
              <option value="No">Not Credit Card</option>
              <option value="Yes">Credit Card</option>
            </select>
            {newCreditCardAcct === 'Yes' && (
              <input
                type="number"
                value={newCreditLimit}
                onChange={(e) => setNewCreditLimit(e.target.value)}
                placeholder="Credit Limit"
                className="px-3 py-2 bg-white text-black placeholder-gray-600 border border-yellow-200 rounded-md focus:outline-none focus:ring-2 focus:ring-yellow-300"
                min="0"
                step="0.01"
              />
            )}
            {newEscrow === 'Yes' && (
              <input
                type="number"
                value={newEscrowTarget}
                onChange={(e) => setNewEscrowTarget(e.target.value)}
                placeholder="Escrow Target"
                className="px-3 py-2 bg-white text-black placeholder-gray-600 border border-yellow-200 rounded-md focus:outline-none focus:ring-2 focus:ring-yellow-300"
                min="0"
                step="0.01"
              />
            )}
            <button
              type="submit"
              className="px-6 py-2 bg-blue-900 text-white rounded-md hover:bg-blue-800 transition-colors md:col-span-2 lg:col-span-3"
            >
              Save Category
            </button>
          </div>
        </form>

        <div className="overflow-hidden rounded-lg border border-gray-200">
          <div className="overflow-x-auto max-h-[70vh] relative">
            <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50 sticky top-0 z-20 shadow-sm">
              <tr className="bg-blue-900">
                <th scope="col" className="w-16 px-6 py-3 text-center bg-gray-50 text-gray-800 text-sm font-semibold uppercase tracking-wider">
                  Color
                </th>
                <th scope="col" className="w-1/4 px-6 py-3 text-left text-white text-sm font-semibold uppercase tracking-wider">
                  Name
                </th>
                <th scope="col" className="w-1/6 px-6 py-3 text-right text-white text-sm font-semibold uppercase tracking-wider">
                  Monthly Budget
                </th>
                <th scope="col" className="w-1/6 px-6 py-3 text-right text-white text-sm font-semibold uppercase tracking-wider">
                  Annual Budget
                </th>
                <th scope="col" className="w-1/6 px-6 py-3 text-center text-white text-sm font-semibold uppercase tracking-wider">
                  Fixed Monthly
                </th>
                <th scope="col" className="w-1/6 px-6 py-3 text-center text-white text-sm font-semibold uppercase tracking-wider">
                  Escrow
                </th>
                <th scope="col" className="w-1/6 px-6 py-3 text-right text-white text-sm font-semibold uppercase tracking-wider">
                  Current Balance
                </th>
                <th scope="col" className="w-1/4 px-6 py-3 text-center text-white text-sm font-semibold uppercase tracking-wider">
                  Credit Card Acct
                </th>
                <th scope="col" className="w-1/6 px-6 py-3 text-right text-white text-sm font-semibold uppercase tracking-wider">
                  Credit Limit
                </th>
                <th scope="col" className="w-24 px-6 py-3 text-right text-white text-sm font-semibold uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {categories.map((category, index) => renderCategoryRow(category, index))}
            </tbody>
            {categories.length > 0 && (
              <tfoot>
                <tr className="bg-blue-50 font-semibold border-t-2 border-blue-100">
                  <td className="px-6 py-4"></td>
                  <td className="px-6 py-4 text-sm font-bold text-blue-900">
                    Total Monthly Expense Budget
                  </td>
                  <td className="px-6 py-4 text-right text-sm font-bold text-blue-900">
                    {formatCurrency(totalBudget)}
                  </td>
                  <td className="px-6 py-4 text-right text-sm font-bold text-blue-900">
                    {formatCurrency(categories.reduce((sum, cat) => sum + (cat.annual_budget || cat.budget * 12), 0))}
                  </td>
                  <td className="px-6 py-4"></td>
                  <td className="px-6 py-4 text-right text-sm font-bold text-green-900">
                    Escrow Budget: {formatCurrency(totalEscrowBudget)}
                  </td>
                  <td className="px-6 py-4"></td>
                  <td className="px-6 py-4"></td>
                  <td className="px-6 py-4"></td>
                </tr>
              </tfoot>
            )}
          </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Categories;