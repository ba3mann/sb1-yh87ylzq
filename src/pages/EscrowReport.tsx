import React from 'react';
import { FileText, Printer, Download, HelpCircle } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { generateColor } from '../lib/colors';
import { formatCurrency } from '../lib/currency';

const EscrowReport: React.FC = () => {
  const { categories, transactions, selectedMonthYear } = useAppContext();

  // Filter escrow categories
  const escrowCategories = categories.filter(cat => cat.escrow === 'Yes');
  
  const escrowData = escrowCategories
    .map((category, index) => {
      // Get all transactions for this escrow category
      const categoryTransactions = transactions.filter(t => 
        t.category === category.name && 
        t.month === selectedMonthYear.month && 
        t.year === selectedMonthYear.year
      );

      // Calculate total (expenses are positive, income is negative)
      const total = categoryTransactions.reduce((sum, t) => {
        // For escrow:
        // - Expenses (Expensed to escrow) should be positive
        // - Income (Income from Escrow) should be negative
        const amount = t.type === 'expense' ? t.amount : -t.amount;
        return sum + amount;
      }, 0);

      // Skip categories with no activity
      if (total === 0) {
        return null;
      }
      
      return {
        category,
        transactions: categoryTransactions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
        total,
        color: generateColor(index)
      };
    })
    .filter((data): data is NonNullable<typeof data> => data !== null);

  // Calculate overall escrow total
  const totalEscrow = escrowData.reduce((sum, data) => sum + data.total, 0);

  const handleExportCSV = () => {
    const headers = ['Category', 'Transaction Date', 'Description', 'Type', 'Amount'];
    const rows = escrowData.flatMap(data => 
      data.transactions.map(t => [
        data.category.name,
        new Date(t.date).toLocaleDateString(),
        t.description || '',
        t.type,
        // Format amount: expenses positive, income negative
        (t.type === 'expense' ? t.amount : -t.amount).toFixed(2)
      ])
    );

    const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = `escrow-report-${selectedMonthYear.month}-${selectedMonthYear.year}.csv`;
    a.href = url;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-gray-900">Escrow Report</h1>
        <div className="flex gap-2">
          <button onClick={() => window.print()} className="p-2 text-gray-600 hover:text-gray-800 font-bold">
            <Printer className="w-4 h-4" />
          </button>
          <button onClick={handleExportCSV} className="p-2 text-gray-600 hover:text-gray-800 font-bold">
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="p-4">
          <h2 className="text-sm font-bold text-gray-600">
            {selectedMonthYear.month} {selectedMonthYear.year}
          </h2>
        </div>

        {escrowData.length === 0 ? (
          <p className="text-gray-500 text-center py-4 font-bold">No escrow categories found</p>
        ) : (
          <>
            {escrowData.map(({ category, transactions, total, color }, index) => (
              <div key={category.name}>
                {index > 0 && <div className="border-t border-gray-200" />}
                <div className="p-4">
                  <div className="flex items-center mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                      <h3 className="text-sm font-bold text-gray-900">{category.name}</h3>
                      {(category.name === 'Income From Escrow' || category.name === 'Expensed to Escrow') && (
                        <div className="group relative">
                          <HelpCircle className="w-4 h-4 text-gray-400 cursor-help" />
                          <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-4 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity z-10 min-w-[300px] text-center">
                            {category.name === 'Income From Escrow' 
                              ? "This is the amount paid back to the checking account from the Escrow account"
                              : "This is the amount transferred from checking to the Escrow account...usually done once per month"}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-gray-500">
                        <th className="text-left py-2 w-24 font-bold">Date</th>
                        <th className="text-left py-2 font-bold">Description</th>
                        <th className="text-left py-2 w-24 font-bold">Type</th>
                        <th className="text-right py-2 w-32 font-bold">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {transactions.map((t) => {
                        // Calculate display amount: expenses positive, income negative
                        const displayAmount = t.type === 'expense' ? t.amount : -t.amount;
                        
                        return (
                          <tr key={t.id} className="hover:bg-gray-50">
                            <td className="py-1 text-gray-500 font-bold">
                              {new Date(t.date).toLocaleDateString()}
                            </td>
                            <td className="py-1 text-gray-600 font-bold">
                              {t.description || '-'}
                            </td>
                            <td className="py-1 text-gray-600 capitalize font-bold">
                              {t.type}
                            </td>
                            <td className="py-1 text-right font-bold">
                              <span className={displayAmount >= 0 ? 'text-blue-600' : 'text-red-600'}>
                                {formatCurrency(displayAmount)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-green-100">
                        <td colSpan={2} />
                        <td className="py-2 text-right text-sm font-bold text-gray-600">
                          Total:
                        </td>
                        <td className="py-2 text-right text-sm font-bold text-blue-600">
                          {formatCurrency(total)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            ))}

            <div className="border-t-2 border-gray-200 p-4 bg-green-600">
              <div className="flex justify-end items-center gap-2">
                <span className="text-sm font-bold text-white">Report Balance:</span>
                <span className="text-sm font-bold text-white">
                  {formatCurrency(totalEscrow)}
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default EscrowReport;