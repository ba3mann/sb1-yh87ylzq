import React from 'react';
import { useAppContext } from '../context/AppContext';
import { CreditCard, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatCurrency } from '../lib/currency';

export default function CreditCardTransactions() {
  const navigate = useNavigate();
  const { transactions, categories, selectedMonthYear, formatDate } = useAppContext();

  // Filter transactions for credit card categories
  const creditCardTransactions = transactions.filter(t => {
    const category = categories.find(c => c.name === t.category);
    return category?.credit_card_acct === 'Yes' &&
           t.month === selectedMonthYear.month &&
           t.year === selectedMonthYear.year;
  });

  // Group by credit card category
  const transactionsByCard = creditCardTransactions.reduce((acc, transaction) => {
    if (!acc[transaction.category]) {
      acc[transaction.category] = [];
    }
    acc[transaction.category].push(transaction);
    return acc;
  }, {} as Record<string, typeof creditCardTransactions>);

  // Calculate totals for each card
  const cardTotals = Object.entries(transactionsByCard).map(([cardName, txns]) => {
    const category = categories.find(c => c.name === cardName);
    const totalCharges = txns
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalPayments = txns
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
    const clearedCharges = txns
      .filter(t => t.type === 'expense' && t.cleared === 'Yes')
      .reduce((sum, t) => sum + t.amount, 0);
    const clearedPayments = txns
      .filter(t => t.type === 'income' && t.cleared === 'Yes')
      .reduce((sum, t) => sum + t.amount, 0);

    return {
      cardName,
      category,
      transactions: txns.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
      totalCharges,
      totalPayments,
      clearedCharges,
      clearedPayments,
      netCleared: clearedCharges - clearedPayments,
      netTotal: totalCharges - totalPayments
    };
  });

  const grandTotalCharges = cardTotals.reduce((sum, card) => sum + card.totalCharges, 0);
  const grandTotalPayments = cardTotals.reduce((sum, card) => sum + card.totalPayments, 0);
  const grandTotalCleared = cardTotals.reduce((sum, card) => sum + card.netCleared, 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <button
          onClick={() => navigate(-1)}
          className="mb-6 flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          Back
        </button>

        <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-8 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 bg-blue-100 rounded-xl">
              <CreditCard className="w-8 h-8 text-blue-600" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-900">Credit Card Transactions</h1>
              <p className="text-slate-600 mt-1">
                {selectedMonthYear.month} {selectedMonthYear.year}
              </p>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <div className="bg-red-50 rounded-xl p-4 border border-red-200">
              <div className="text-red-600 text-sm font-medium mb-1">Total Charges</div>
              <div className="text-2xl font-bold text-red-700">
                {formatCurrency(grandTotalCharges)}
              </div>
            </div>
            <div className="bg-green-50 rounded-xl p-4 border border-green-200">
              <div className="text-green-600 text-sm font-medium mb-1">Total Payments</div>
              <div className="text-2xl font-bold text-green-700">
                {formatCurrency(grandTotalPayments)}
              </div>
            </div>
            <div className="bg-blue-50 rounded-xl p-4 border border-blue-200">
              <div className="text-blue-600 text-sm font-medium mb-1">Net Cleared</div>
              <div className="text-2xl font-bold text-blue-700">
                {formatCurrency(grandTotalCleared)}
              </div>
            </div>
          </div>
        </div>

        {cardTotals.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-lg p-12 text-center">
            <CreditCard className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-600 text-lg">No credit card transactions found for this month.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {cardTotals.map(card => (
              <div key={card.cardName} className="bg-white rounded-2xl shadow-lg overflow-hidden">
                <div className="bg-gradient-to-r from-blue-600 to-blue-700 p-6 text-white">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h2 className="text-2xl font-bold mb-2">{card.cardName}</h2>
                      {card.category?.credit_limit && (
                        <p className="text-blue-100 text-sm">
                          Credit Limit: {formatCurrency(card.category.credit_limit)}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="text-blue-100 text-sm mb-1">Current Balance</div>
                      <div className="text-2xl font-bold">
                        {formatCurrency(card.category?.current_balance || 0)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-blue-500">
                    <div>
                      <div className="text-blue-200 text-sm">Charges</div>
                      <div className="text-xl font-semibold">
                        {formatCurrency(card.totalCharges)}
                      </div>
                      <div className="text-blue-200 text-xs mt-1">
                        Cleared: {formatCurrency(card.clearedCharges)}
                      </div>
                    </div>
                    <div>
                      <div className="text-blue-200 text-sm">Payments</div>
                      <div className="text-xl font-semibold">
                        {formatCurrency(card.totalPayments)}
                      </div>
                      <div className="text-blue-200 text-xs mt-1">
                        Cleared: {formatCurrency(card.clearedPayments)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-6">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b-2 border-slate-200">
                          <th className="text-left py-3 px-2 text-sm font-semibold text-slate-700">Date</th>
                          <th className="text-left py-3 px-2 text-sm font-semibold text-slate-700">Description</th>
                          <th className="text-left py-3 px-2 text-sm font-semibold text-slate-700">Type</th>
                          <th className="text-right py-3 px-2 text-sm font-semibold text-slate-700">Amount</th>
                          <th className="text-center py-3 px-2 text-sm font-semibold text-slate-700">Cleared</th>
                          <th className="text-center py-3 px-2 text-sm font-semibold text-slate-700">Paid in Full</th>
                        </tr>
                      </thead>
                      <tbody>
                        {card.transactions.map((transaction, idx) => (
                          <tr
                            key={transaction.id}
                            className={`border-b border-slate-100 hover:bg-slate-50 transition-colors ${
                              idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'
                            }`}
                          >
                            <td className="py-3 px-2 text-sm text-slate-700">
                              {formatDate(transaction.date)}
                            </td>
                            <td className="py-3 px-2 text-sm text-slate-700">
                              {transaction.description || '-'}
                            </td>
                            <td className="py-3 px-2 text-sm">
                              <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                                transaction.type === 'expense'
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-green-100 text-green-700'
                              }`}>
                                {transaction.type === 'expense' ? 'Charge' : 'Payment'}
                              </span>
                            </td>
                            <td className={`py-3 px-2 text-sm font-semibold text-right ${
                              transaction.type === 'expense' ? 'text-red-600' : 'text-green-600'
                            }`}>
                              {formatCurrency(transaction.amount)}
                            </td>
                            <td className="py-3 px-2 text-center">
                              <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                                transaction.cleared === 'Yes'
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-yellow-100 text-yellow-700'
                              }`}>
                                {transaction.cleared}
                              </span>
                            </td>
                            <td className="py-3 px-2 text-center">
                              <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                                transaction.paid_in_full === 'Yes'
                                  ? 'bg-blue-100 text-blue-700'
                                  : 'bg-slate-100 text-slate-700'
                              }`}>
                                {transaction.paid_in_full}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-100 font-semibold">
                          <td colSpan={3} className="py-3 px-2 text-sm text-slate-700">
                            Subtotal
                          </td>
                          <td className="py-3 px-2 text-sm text-right text-slate-900">
                            Net: {formatCurrency(card.netTotal)}
                          </td>
                          <td colSpan={2}></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
