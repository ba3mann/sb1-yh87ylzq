import React from 'react';
import { FileText, Printer } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

const MonthlyReport: React.FC = () => {
  const {
    selectedMonth,
    getMonthlyReport,
    categories,
    formatDate
  } = useAppContext();

  const handlePrint = () => {
    window.print();
  };

  const formatAmount = (amount: number, includeSign = true) => {
    const isNegative = amount < 0;
    const absAmount = Math.abs(amount);
    const formattedAmount = `$${absAmount.toFixed(2)}`;
    return (
      <span className={isNegative ? 'text-red-600' : amount === 0 ? 'text-gray-600' : 'text-green-800 font-semibold'}>
        {includeSign && (isNegative ? '-' : '+')}{formattedAmount}
      </span>
    );
  };

  const monthlyReport = getMonthlyReport();
  const expenseGrandTotal = monthlyReport
    .filter(report => report.transactions.some(t => t.type === 'expense'))
    .reduce((totals, report) => ({
      budget: totals.budget + report.budget,
      actual: totals.actual + report.total,
      variance: totals.variance + report.variance
    }), { budget: 0, actual: 0, variance: 0 });

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-100">
      <div className="flex items-center justify-between p-6 border-b print:border-none">
        <div className="flex-1 text-center">
          <div className="flex items-center justify-center gap-2">
            <FileText className="w-5 h-5 text-blue-600 print:hidden" />
            <h2 className="text-lg font-semibold text-gray-800">Monthly Report - {selectedMonth}</h2>
          </div>
        </div>
        <button
          onClick={handlePrint}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors print:hidden"
        >
          <Printer className="w-4 h-4" />
          Print Report
        </button>
      </div>
      <div className="p-6">
        {monthlyReport.map(categoryReport => (
          <div key={categoryReport.category} className="mb-8 last:mb-0 print:mb-6">
            <div className="flex items-center justify-between mb-4 print:border-b print:pb-2">
              <h3 className="text-lg font-medium text-gray-800">{categoryReport.category}</h3>
            </div>
            
            {categoryReport.transactions.length > 0 ? (
              <div className="space-y-4">
                <div className="overflow-hidden rounded-lg">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-gray-100">
                        <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Date</th>
                        <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Type</th>
                        <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categoryReport.transactions.map((transaction, index) => {
                        const amount = transaction.type === 'expense' ? -transaction.amount : transaction.amount;
                        return (
                          <tr 
                            key={transaction.id} 
                            className={`${
                              index % 2 === 0 
                                ? 'bg-white hover:bg-gray-50' 
                                : 'bg-green-600 text-white hover:bg-green-500'
                            }`}
                          >
                            <td className="px-4 py-2 text-sm">
                              {formatDate(transaction.date)}
                            </td>
                            <td className="px-4 py-2 text-sm capitalize">
                              {transaction.type}
                            </td>
                            <td className="px-4 py-2 text-sm">
                              {index % 2 === 0 ? (
                                formatAmount(amount)
                              ) : (
                                <span className={amount >= 0 ? 'text-green-200' : 'text-red-200'}>
                                  {amount >= 0 ? '+' : '-'}${Math.abs(amount).toFixed(2)}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                
                <div className="bg-gray-100 rounded-lg p-4 print:bg-gray-50">
                  <div className="flex">
                    <div className="w-48">
                      <p className="text-sm text-gray-600 mb-1">Budget</p>
                      <p className="text-lg font-semibold text-gray-800">
                        {formatAmount(-categoryReport.budget, false)}
                      </p>
                    </div>
                    <div className="w-48 pl-8">
                      <p className="text-sm text-gray-600 mb-1">Actual</p>
                      <p className="text-lg font-semibold text-gray-800">
                        {formatAmount(-categoryReport.total, false)}
                      </p>
                    </div>
                    <div className="w-48 pl-8">
                      <p className="text-sm text-gray-600 mb-1">Variance</p>
                      <p className="text-lg font-semibold">
                        {formatAmount(categoryReport.variance, false)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-500 italic">No transactions in this category</p>
            )}
          </div>
        ))}
        
        {categories.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No categories defined</p>
        ) : (
          <div className="mt-8 pt-8 border-t border-gray-200">
            <div className="bg-green-200 rounded-lg p-4 print:bg-green-100">
              <div className="flex">
                <div className="w-48">
                  <p className="text-sm font-bold text-gray-800 mb-1">Expense Grand Total</p>
                  <div>
                    <p className="text-sm font-bold text-gray-800 mb-1">Budget</p>
                    <p className="text-lg font-bold">
                      {formatAmount(-expenseGrandTotal.budget, false)}
                    </p>
                  </div>
                </div>
                <div className="w-48 pl-8">
                  <p className="text-sm font-bold text-gray-800 mb-1">&nbsp;</p>
                  <div>
                    <p className="text-sm font-bold text-gray-800 mb-1">Actual</p>
                    <p className="text-lg font-bold">
                      {formatAmount(-expenseGrandTotal.actual, false)}
                    </p>
                  </div>
                </div>
                <div className="w-48 pl-8">
                  <p className="text-sm font-bold text-gray-800 mb-1">&nbsp;</p>
                  <div>
                    <p className="text-sm font-bold text-gray-800 mb-1">Variance</p>
                    <p className="text-lg font-bold">
                      {formatAmount(expenseGrandTotal.variance, false)}
                    </p>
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

export default MonthlyReport;