import React, { useState } from 'react';
import { Printer, Download, Check, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { generateColor } from '../lib/colors';
import { supabase } from '../lib/supabase';

const EscrowBudget: React.FC = () => {
  const { categories } = useAppContext();
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editedBudget, setEditedBudget] = useState('');

  // Filter escrow categories and exclude special categories
  const escrowCategories = categories.filter(cat => 
    cat.escrow === 'Yes' && 
    cat.name !== 'Income From Escrow' && 
    cat.name !== 'Expensed to Escrow'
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

      // Refresh the page to show updated data
      window.location.reload();
    } catch (error) {
      console.error('Error updating budget:', error);
      alert('Failed to update budget. Please try again.');
    } finally {
      setEditingCategory(null);
      setEditedBudget('');
    }
  };

  const handleExportCSV = () => {
    const headers = ['Category', 'Budget'];
    const rows = escrowCategories.map(category => [
      category.name,
      category.budget.toFixed(2)
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = 'escrow-budget.csv';
    a.href = url;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const totalBudget = escrowCategories.reduce((sum, cat) => sum + cat.budget, 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Escrow Budget</h1>
          <p className="text-gray-600">Manage budgets for escrow categories</p>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead>
            <tr className="bg-gray-50">
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Category
              </th>
              <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Budget Amount
              </th>
              <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider w-24">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {escrowCategories.map((category, index) => (
              <tr key={category.name} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center">
                    <div 
                      className="w-3 h-3 rounded-full mr-2"
                      style={{ backgroundColor: generateColor(index) }}
                    ></div>
                    <span className="text-sm font-medium text-gray-900">
                      {category.name}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right">
                  {editingCategory === category.name ? (
                    <div className="flex items-center justify-end gap-2">
                      <input
                        type="number"
                        value={editedBudget}
                        onChange={(e) => setEditedBudget(e.target.value)}
                        className="w-32 px-2 py-1 text-right border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        min="0"
                        step="0.01"
                      />
                      <button
                        onClick={() => handleEditBudget(category.name)}
                        className="text-green-600 hover:text-green-700"
                      >
                        <Check className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => {
                          setEditingCategory(null);
                          setEditedBudget('');
                        }}
                        className="text-red-600 hover:text-red-700"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setEditingCategory(category.name);
                        setEditedBudget(category.budget.toString());
                      }}
                      className="text-sm text-gray-900 hover:text-blue-600"
                    >
                      ${category.budget.toFixed(2)}
                    </button>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right">
                  {editingCategory !== category.name && (
                    <button
                      onClick={() => {
                        setEditingCategory(category.name);
                        setEditedBudget(category.budget.toString());
                      }}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <span className="sr-only">Edit</span>
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-gray-50 font-semibold">
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                Total
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-gray-900">
                ${totalBudget.toFixed(2)}
              </td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};

export default EscrowBudget;