import React, { useState, useEffect } from 'react';
import { FileText, Filter, Printer, Download } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { generateColor } from '../lib/colors';
import { formatCurrency } from '../lib/currency';

const CategoryExpensesYTD: React.FC = () => {
  const { categories = [], transactions = [], selectedMonthYear, setSelectedMonthYear } = useAppContext();
  const [activeFilter, setActiveFilter] = useState<'all' | 'over' | 'under'>('all');
  const [showYearPicker, setShowYearPicker] = useState(false);

  // Add escape key handler for year picker
  useEffect(() => {
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowYearPicker(false);
      }
    };

    document.addEventListener('keydown', handleEscapeKey);
    return () => document.removeEventListener('keydown', handleEscapeKey);
  }, []);

  const years = Array.from(
    { length: 10 },
    (_, i) => new Date().getFullYear() - 5 + i
  );

  // Early return if required data is not available
  if (!categories || !transactions) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-500 font-bold">Loading categories and transactions...</p>
      </div>
    );
  }

  const getCategoryDetails = (categoryName: string) => {
    if (!selectedMonthYear) return null;

    const category = categories.find(c => c.name === categoryName);

    // Skip categories with zero budget
    if (!category || category.budget === 0) return null;

    // Get all expense transactions for this category in the selected YEAR
    const expenseTransactions = transactions.filter(t => 
      t.category === categoryName && 
      t.year === selectedMonthYear.year &&
      t.type === 'expense'
    );


    // Calculate spent amount from expense transactions only
    const spent = expenseTransactions.reduce((sum, t) => sum + (t.amount || 0), 0);
    
    // For YTD, we use annual budget (monthly budget * 12)
    const annualBudget = category.budget * 12;
    const percentageUsed = annualBudget > 0 ? (spent / annualBudget) * 100 : 0;
    const remaining = annualBudget - spent;

    return {
      name: category.name,
      monthlyBudget: category.budget,
      annualBudget,
      spent,
      percentageUsed,
      remaining,
      transactionCount: expenseTransactions.length
    };
  };

  // Get all category details
  const validCategories = Array.isArray(categories) ? categories : [];
  let categoryDetails = validCategories
    .map((category, index) => ({
      ...getCategoryDetails(category.name),
      color: generateColor(index)
    }))
    .filter((detail): detail is NonNullable<typeof detail> => {
      return detail !== null && detail.name !== undefined;
    })
    .sort((a, b) => b.spent - a.spent); // Sort by spent amount, highest first

  // Apply filters
  switch (activeFilter) {
    case 'over':
      categoryDetails = categoryDetails.filter(detail => detail.remaining < 0);
      break;
    case 'under':
      categoryDetails = categoryDetails.filter(detail => detail.remaining >= 0);
      break;
    // 'all' shows everything, so no filter needed
  }

  // Calculate totals - EXCLUDE escrow categories from totals
  const totals = categoryDetails.reduce((acc, detail) => ({
    monthlyBudget: acc.monthlyBudget + detail.monthlyBudget,
    annualBudget: acc.annualBudget + detail.annualBudget,
    spent: acc.spent + detail.spent,
    remaining: acc.remaining + detail.remaining
  }), { monthlyBudget: 0, annualBudget: 0, spent: 0, remaining: 0 });

  const handleExportCSV = () => {
    if (!selectedMonthYear || !categoryDetails.length) return;

    const headers = ['Category', 'Monthly Budget', 'Annual Budget', 'Spent YTD', 'Remaining', '% Used', 'Transactions'];
    const rows = categoryDetails.map(detail => [
      detail.name,
      detail.monthlyBudget.toFixed(2),
      detail.annualBudget.toFixed(2),
      detail.spent.toFixed(2),
      detail.remaining.toFixed(2),
      detail.percentageUsed.toFixed(1),
      detail.transactionCount.toString()
    ]);

    // Add totals row
    rows.push([
      'TOTAL',
      totals.monthlyBudget.toFixed(2),
      totals.annualBudget.toFixed(2),
      totals.spent.toFixed(2),
      totals.remaining.toFixed(2),
      '',
      ''
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `category-expenses-ytd-totals-${selectedMonthYear.year}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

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
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Annual Budget Analysis</h1>
          <p className="text-gray-600 font-bold">Year-to-date spending totals by category for {selectedMonthYear.year}</p>
        </div>
        <div className="flex items-center gap-4 print:hidden">
          <div className="relative">
            <button 
              onClick={() => setShowYearPicker(!showYearPicker)}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg font-bold hover:bg-gray-50"
            >
              <Filter className="w-4 h-4" />
              <span>{selectedMonthYear.year}</span>
            </button>
            {showYearPicker && (
              <div 
                className="absolute top-full left-0 mt-1 bg-white border border-gray-300 rounded-lg shadow-lg z-50 min-w-[150px]"
                onMouseEnter={() => setShowYearPicker(true)}
                onMouseLeave={() => setShowYearPicker(false)}
              >
                <div className="p-4">
                  <label className="block text-sm font-bold text-gray-700 mb-1">Year</label>
                  <select
                    value={selectedMonthYear.year}
                    onChange={(e) => setSelectedMonthYear({
                      ...selectedMonthYear,
                      year: parseInt(e.target.value)
                    })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {years.map(year => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg font-bold"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg font-bold"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="flex gap-4 mb-4 print:hidden">
        <button 
          onClick={() => setActiveFilter('all')}
          className={`px-4 py-2 rounded-lg font-bold transition-colors ${
            activeFilter === 'all' 
              ? 'bg-white border border-gray-200 text-gray-900' 
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          All Categories ({categoryDetails.length})
        </button>
        <button 
          onClick={() => setActiveFilter('over')}
          className={`px-4 py-2 rounded-lg font-bold transition-colors ${
            activeFilter === 'over'
              ? 'bg-red-50 border border-red-100 text-red-700'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          Over Budget ({validCategories.filter(cat => {
            const detail = getCategoryDetails(cat.name);
            return detail && detail.remaining < 0;
          }).length})
        </button>
        <button 
          onClick={() => setActiveFilter('under')}
          className={`px-4 py-2 rounded-lg font-bold transition-colors ${
            activeFilter === 'under'
              ? 'bg-green-50 border border-green-100 text-green-700'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          Under Budget ({validCategories.filter(cat => {
            const detail = getCategoryDetails(cat.name);
            return detail && detail.remaining >= 0;
          }).length})
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6 print:mb-4 print:scale-90">
        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
          <div className="text-sm font-bold text-blue-800 mb-1">Total Monthly Budget</div>
          <div className="text-2xl font-bold text-blue-600">{formatCurrency(totals.monthlyBudget)}</div>
        </div>
        <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-200">
          <div className="text-sm font-bold text-indigo-800 mb-1">Total Annual Budget</div>
          <div className="text-2xl font-bold text-indigo-600">{formatCurrency(totals.annualBudget)}</div>
        </div>
        <div className="bg-orange-50 p-4 rounded-lg border border-orange-200">
          <div className="text-sm font-bold text-orange-800 mb-1">Total Spent YTD</div>
          <div className="text-2xl font-bold text-orange-600">{formatCurrency(totals.spent)}</div>
        </div>
        <div className={`p-4 rounded-lg border ${totals.remaining >= 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
          <div className={`text-sm font-bold mb-1 ${totals.remaining >= 0 ? 'text-green-800' : 'text-red-800'}`}>
            Total Remaining
          </div>
          <div className={`text-2xl font-bold ${totals.remaining >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {formatCurrency(Math.abs(totals.remaining))}
          </div>
        </div>
      </div>

      {/* Category Totals Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden print:border-gray-400 print:scale-90">
        {categoryDetails.length === 0 ? (
          <div className="p-6 text-center text-gray-500 font-bold">
            No categories found matching the selected filter
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[70vh] relative print:max-h-none print:static">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50 sticky top-0 z-20 shadow-sm print:static print:no-break-inside">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-bold text-white uppercase tracking-wider bg-blue-900 print:px-2 print:py-1 print:text-xs">
                    Category
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-bold text-white uppercase tracking-wider bg-blue-900 print:px-2 print:py-1 print:text-xs">
                    Monthly Budget
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-bold text-white uppercase tracking-wider bg-blue-900 print:px-2 print:py-1 print:text-xs">
                    Annual Budget
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-bold text-white uppercase tracking-wider bg-blue-900 print:px-2 print:py-1 print:text-xs">
                    Spent YTD
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-bold text-white uppercase tracking-wider bg-blue-900 print:px-2 print:py-1 print:text-xs">
                    Remaining
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-bold text-white uppercase tracking-wider bg-blue-900 print:px-2 print:py-1 print:text-xs">
                    % Used
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-bold text-white uppercase tracking-wider bg-blue-900 print:px-2 print:py-1 print:text-xs">
                    Transactions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {categoryDetails.map((detail, index) => (
                  <tr key={detail.name} className={`${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'} print:hover:bg-transparent`}>
                    <td className="px-6 py-4 whitespace-nowrap print:px-2 print:py-1">
                      <div className="flex items-center">
                        <div 
                          className="w-3 h-3 rounded-full mr-3 print:w-2 print:h-2 print:mr-1"
                          style={{ backgroundColor: detail.color }}
                        ></div>
                        <div>
                          <div className="text-sm font-bold text-gray-900 print:text-xs">{detail.name}</div>
                          {detail.remaining < 0 && (
                            <div className="text-xs text-red-600 font-bold print:hidden">Over Budget</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-bold text-gray-900 print:px-2 print:py-1 print:text-xs">
                      {formatCurrency(detail.monthlyBudget)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-bold text-gray-900 print:px-2 print:py-1 print:text-xs">
                      {formatCurrency(detail.annualBudget)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-bold print:px-2 print:py-1 print:text-xs">
                      <span className={detail.spent > 0 ? 'text-orange-600' : 'text-gray-400'}>
                        {formatCurrency(detail.spent)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-bold print:px-2 print:py-1 print:text-xs">
                      <span className={detail.remaining >= 0 ? 'text-green-600' : 'text-red-600'}>
                        {formatCurrency(Math.abs(detail.remaining))}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center print:px-2 print:py-1">
                      <div className="flex items-center justify-center">
                        <div className="w-16 bg-gray-200 rounded-full h-2 mr-2 print:w-8 print:h-1 print:mr-1">
                          <div 
                            className={`h-2 rounded-full ${
                              detail.remaining >= 0 ? 'bg-blue-500' : 'bg-red-500'
                            } print:h-1`}
                            style={{ width: `${Math.min(detail.percentageUsed, 100)}%` }}
                          ></div>
                        </div>
                        <span className="text-xs font-bold text-gray-600 print:text-xs">
                          {detail.percentageUsed.toFixed(0)}%
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center text-sm font-bold text-gray-600 print:px-2 print:py-1 print:text-xs">
                      {detail.transactionCount}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-gray-100 border-t-2 border-gray-300 sticky bottom-0 z-10 shadow-sm print:static">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900 print:px-2 print:py-1 print:text-xs">
                    TOTAL ({categoryDetails.length} categories)
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-bold text-gray-900 print:px-2 print:py-1 print:text-xs">
                    {formatCurrency(totals.monthlyBudget)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-bold text-gray-900 print:px-2 print:py-1 print:text-xs">
                    {formatCurrency(totals.annualBudget)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-bold text-orange-600 print:px-2 print:py-1 print:text-xs">
                    {formatCurrency(totals.spent)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-bold print:px-2 print:py-1 print:text-xs">
                    <span className={totals.remaining >= 0 ? 'text-green-600' : 'text-red-600'}>
                      {formatCurrency(Math.abs(totals.remaining))}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center text-sm font-bold text-gray-600 print:px-2 print:py-1 print:text-xs">
                    {totals.annualBudget > 0 ? ((totals.spent / totals.annualBudget) * 100).toFixed(0) : 0}%
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center text-sm font-bold text-gray-600 print:px-2 print:py-1 print:text-xs">
                    {categoryDetails.reduce((sum, detail) => sum + detail.transactionCount, 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default CategoryExpensesYTD;