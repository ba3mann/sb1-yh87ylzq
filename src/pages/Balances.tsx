import React from 'react';
import { CreditCard, Printer, Download } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { generateColor } from '../lib/colors';
import { formatCurrency } from '../lib/currency';

const Balances: React.FC = () => {
  const { categories } = useAppContext();

  // Filter categories where credit_card_acct equals 'Yes'
  const creditCardCategories = categories
    .filter(cat => cat.credit_card_acct === 'Yes')
    .sort((a, b) => a.name.localeCompare(b.name));

  // Calculate total balance
  const totalBalance = creditCardCategories.reduce((sum, cat) => sum + (cat.current_balance || 0), 0);

  const handleExportCSV = () => {
    const headers = ['Category', 'Current Balance', 'Credit Limit', 'Available Credit'];
    const rows = creditCardCategories.map(cat => [
      cat.name,
      (cat.current_balance || 0).toFixed(2),
      (cat.credit_limit || 0).toFixed(2),
      ((cat.credit_limit || 0) - (cat.current_balance || 0)).toFixed(2)
    ]);
    
    // Add total row
    const totalCreditLimit = creditCardCategories.reduce((sum, cat) => sum + (cat.credit_limit || 0), 0);
    const totalAvailableCredit = creditCardCategories.reduce((sum, cat) => sum + ((cat.credit_limit || 0) - (cat.current_balance || 0)), 0);
    rows.push(['TOTAL', totalBalance.toFixed(2), totalCreditLimit.toFixed(2), totalAvailableCredit.toFixed(2)]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = 'credit-card-balances.csv';
    a.href = url;
    a.click();
    window.URL.revokeObjectURL(url);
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
        }
      `}</style>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Credit Card Balances</h1>
          <p className="text-gray-600 font-bold">Credit card account balances</p>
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

      {/* Summary Card */}
      <div className="bg-gradient-to-r from-blue-800 to-blue-900 rounded-lg p-6 mb-6 text-white print:bg-blue-800 print:p-4 print:mb-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold mb-2 print:text-sm print:mb-1">Total Credit Card Balances</h3>
            <p className="text-blue-100 text-sm font-bold print:text-xs">Combined balance across all credit card accounts</p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold print:text-lg">{formatCurrency(totalBalance)}</div>
            <div className="text-blue-200 text-sm font-bold print:text-xs">{creditCardCategories.length} accounts</div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 print:border-gray-400 print:scale-90">
        {creditCardCategories.length === 0 ? (
          <div className="p-8 text-center">
            <CreditCard className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Credit Card Accounts Found</h3>
            <p className="text-gray-500 font-bold">
              No categories are currently marked as credit card accounts.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
          <div className="overflow-x-auto max-h-[70vh] relative print:max-h-none">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50 sticky top-0 z-20 shadow-sm print:static">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-bold text-white uppercase tracking-wider bg-red-900 print:px-2 print:py-1 print:text-xs">
                    Category
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-bold text-white uppercase tracking-wider bg-red-900 print:px-2 print:py-1 print:text-xs">
                    Current Balance
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-bold text-white uppercase tracking-wider bg-red-900 print:px-2 print:py-1 print:text-xs">
                    Credit Limit
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-bold text-white uppercase tracking-wider bg-red-900 print:px-2 print:py-1 print:text-xs">
                    Available Credit
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {creditCardCategories.map((category, index) => (
                  <tr key={category.name} className={`${index % 2 === 0 ? 'bg-white hover:bg-gray-50' : 'bg-red-50 hover:bg-red-100'} print:hover:bg-transparent`}>
                    <td className="px-6 py-4 whitespace-nowrap print:px-2 print:py-1">
                      <div className="flex items-center">
                        <div 
                          className="w-3 h-3 rounded-full mr-3 print:w-2 print:h-2 print:mr-1"
                          style={{ backgroundColor: generateColor(categories.findIndex(cat => cat.name === category.name)) }}
                        ></div>
                        <div>
                          <div className="text-sm font-bold text-gray-900 print:text-xs">{category.name}</div>
                          <div className="text-xs text-gray-500 print:hidden">Credit Card Account</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right print:px-2 print:py-1">
                      <div className="text-sm font-bold text-red-600 print:text-xs">
                        {formatCurrency(category.current_balance || 0)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right print:px-2 print:py-1">
                      <div className="text-sm font-bold text-gray-900 print:text-xs">
                        {formatCurrency(category.credit_limit || 0)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right print:px-2 print:py-1">
                      <div className={`text-sm font-bold print:text-xs ${
                        ((category.credit_limit || 0) - (category.current_balance || 0)) >= 0 
                          ? 'text-green-600' 
                          : 'text-red-600'
                      }`}>
                        {formatCurrency((category.credit_limit || 0) - (category.current_balance || 0))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-red-100 border-t-2 border-red-300 font-bold sticky bottom-0 z-10 shadow-sm print:static print:bg-red-200">
                  <td className="px-6 py-4 text-sm font-bold text-red-900 print:px-2 print:py-1 print:text-xs">
                    TOTAL ({creditCardCategories.length} accounts)
                  </td>
                  <td className="px-6 py-4 text-right text-sm font-bold text-red-900 print:px-2 print:py-1 print:text-xs">
                    {formatCurrency(totalBalance)}
                  </td>
                  <td className="px-6 py-4 text-right text-sm font-bold text-red-900 print:px-2 print:py-1 print:text-xs">
                    {formatCurrency(creditCardCategories.reduce((sum, cat) => sum + (cat.credit_limit || 0), 0))}
                  </td>
                  <td className="px-6 py-4 text-right text-sm font-bold text-red-900 print:px-2 print:py-1 print:text-xs">
                    {formatCurrency(creditCardCategories.reduce((sum, cat) => sum + ((cat.credit_limit || 0) - (cat.current_balance || 0)), 0))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Balances;