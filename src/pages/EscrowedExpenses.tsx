import React from 'react';
import { FileText, Printer, Download } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { generateColor } from '../lib/colors';

const EscrowedExpenses: React.FC = () => {
  const { categories, transactions, selectedMonthYear } = useAppContext();

  // First get all escrow categories (excluding special ones)
  const escrowCategories = categories.filter(cat => 
    cat.escrow === 'Yes' && 
    cat.name !== 'Income From Escrow' && 
    cat.name !== 'Expensed to Escrow'
  );

  // Calculate data for each category and filter out those with no activity
  const escrowData = escrowCategories
    .map((category, index) => {
      // Get transactions for this category in the selected month/year
      const categoryTransactions = transactions.filter(t => 
        t.category === category.name && 
        t.month === selectedMonthYear.month && 
        t.year === selectedMonthYear.year &&
        t.type === 'expense'
      );

      // Calculate total spent
      const totalSpent = categoryTransactions.reduce((sum, t) => sum + t.amount, 0);
      
      // Skip categories with no spending
      if (totalSpent <= 0) {
        return null;
      }

      const remaining = category.budget - totalSpent;
      const percentageUsed = category.budget > 0 ? (totalSpent / category.budget) * 100 : 0;

      return {
        category,
        transactions: categoryTransactions,
        totalSpent,
        remaining,
        percentageUsed,
        color: generateColor(index)
      };
    })
    .filter((data): data is NonNullable<typeof data> => data !== null);

  const totalBudget = escrowData.reduce((sum, data) => sum + data.category.budget, 0);
  const totalSpent = escrowData.reduce((sum, data) => sum + data.totalSpent, 0);
  const totalRemaining = totalBudget - totalSpent;

  const handleExportCSV = () => {
    const headers = ['Category', 'Budget', 'Spent', 'Remaining', '% Used'];
    const rows = escrowData.map(data => [
      data.category.name,
      data.category.budget.toFixed(2),
      data.totalSpent.toFixed(2),
      data.remaining.toFixed(2),
      data.percentageUsed.toFixed(1)
    ]);
    rows.push(['Total', totalBudget.toFixed(2), totalSpent.toFixed(2), totalRemaining.toFixed(2), '']);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = `escrowed-expenses-${selectedMonthYear.month}-${selectedMonthYear.year}.csv`;
    a.href = url;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Escrowed Expenses</h1>
          <p className="text-gray-600">Track your escrow category expenses</p>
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

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-xl font-semibold mb-6">
          Escrow Expenses for {selectedMonthYear.month}-{selectedMonthYear.year}
        </h2>

        {escrowData.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No escrow categories with activity found</p>
        ) : (
          <div className="space-y-8">
            {escrowData.map(({ category, transactions, totalSpent, remaining, percentageUsed, color }) => (
              <div key={category.name} className="border-t border-gray-200 pt-6 first:border-t-0 first:pt-0">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div 
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: color }}
                    ></div>
                    <h3 className="text-lg font-medium text-gray-900">{category.name}</h3>
                  </div>
                  <div className="text-lg font-medium text-gray-900">
                    Budget: ${category.budget.toFixed(2)}
                  </div>
                </div>

                <div className="mb-4">
                  <div className="flex justify-between text-sm text-gray-600 mb-1">
                    <span>{percentageUsed.toFixed(1)}% spent</span>
                    <span>${totalSpent.toFixed(2)} of ${category.budget.toFixed(2)}</span>
                  </div>
                  <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full ${
                        remaining >= 0 ? 'bg-blue-500' : 'bg-red-500'
                      }`}
                      style={{ width: `${Math.min(percentageUsed, 100)}%` }}
                    ></div>
                  </div>
                  <div className="text-sm mt-1">
                    <span className={remaining >= 0 ? 'text-green-600' : 'text-red-600'}>
                      ${Math.abs(remaining).toFixed(2)} {remaining >= 0 ? 'remaining' : 'over budget'}
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Date</th>
                        <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Description</th>
                        <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {transactions.map((transaction) => (
                        <tr key={transaction.id} className="hover:bg-gray-50">
                          <td className="py-4 px-4 text-sm text-gray-900">
                            {new Date(transaction.date).toLocaleDateString()}
                          </td>
                          <td className="py-4 px-4 text-sm text-gray-900">
                            {transaction.description || '-'}
                          </td>
                          <td className="py-4 px-4 text-right text-sm text-gray-900">
                            ${transaction.amount.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}

            <div className="border-t-2 border-gray-200 pt-6">
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <div className="text-sm text-blue-600 mb-1">Total Budget</div>
                  <div className="text-xl font-semibold text-blue-900">
                    ${totalBudget.toFixed(2)}
                  </div>
                </div>
                <div className="bg-orange-50 p-4 rounded-lg">
                  <div className="text-sm text-orange-600 mb-1">Total Spent</div>
                  <div className="text-xl font-semibold text-orange-900">
                    ${totalSpent.toFixed(2)}
                  </div>
                </div>
                <div className={`${totalRemaining >= 0 ? 'bg-green-50' : 'bg-red-50'} p-4 rounded-lg`}>
                  <div className={`text-sm ${totalRemaining >= 0 ? 'text-green-600' : 'text-red-600'} mb-1`}>
                    Total Remaining
                  </div>
                  <div className={`text-xl font-semibold ${totalRemaining >= 0 ? 'text-green-900' : 'text-red-900'}`}>
                    ${Math.abs(totalRemaining).toFixed(2)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EscrowedExpenses;