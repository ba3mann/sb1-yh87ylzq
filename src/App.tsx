import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { AuthProvider } from './context/AuthContext';
import PrivateRoute from './components/PrivateRoute';
import Navigation from './components/Navigation';
import Dashboard from './pages/Dashboard';
import BudgetSummary from './pages/BudgetSummary';
import CategoryReport from './pages/CategoryReport';
import CategoryExpensesYTD from './pages/CategoryExpensesYTD';
import EscrowReport from './pages/EscrowReport';
import EscrowAnalysis from './pages/EscrowAnalysis';
import Balances from './pages/Balances';
import RecentTransactions from './pages/RecentTransactions';
import Categories from './pages/Categories';
import AddTransaction from './pages/AddTransaction';
import AddCreditCardTransaction from './pages/AddCreditCardTransaction';
import AllTransactions from './pages/AllTransactions';
import Reconcile from './pages/Reconcile';
import SignIn from './pages/SignIn';
import CreditCardTransactions from './pages/CreditCardTransactions';

const AppContent = () => {
  const navigate = useNavigate();

  return (
    <AppProvider navigate={navigate}>
      <Routes>
        <Route path="/signin" element={<SignIn />} />
        <Route
          path="/"
          element={
            <PrivateRoute>
              <div className="min-h-screen bg-gray-50">
                <Navigation />
                <div className="pt-16 md:pt-16">
                  <div className="max-w-[1536px] mx-auto p-3 md:p-6">
                    <Dashboard />
                  </div>
                </div>
              </div>
            </PrivateRoute>
          }
        />
        <Route
          path="/budget-summary"
          element={
            <PrivateRoute>
              <div className="min-h-screen bg-gray-50">
                <Navigation />
                <div className="pt-16 md:pt-16">
                  <div className="max-w-[1536px] mx-auto p-3 md:p-6">
                    <BudgetSummary />
                  </div>
                </div>
              </div>
            </PrivateRoute>
          }
        />
        <Route
          path="/category-report"
          element={
            <PrivateRoute>
              <div className="min-h-screen bg-gray-50">
                <Navigation />
                <div className="pt-16 md:pt-16">
                  <div className="max-w-[1536px] mx-auto p-3 md:p-6">
                    <CategoryReport />
                  </div>
                </div>
              </div>
            </PrivateRoute>
          }
        />
        <Route
          path="/category-expenses-ytd"
          element={
            <PrivateRoute>
              <div className="min-h-screen bg-gray-50">
                <Navigation />
                <div className="pt-16 md:pt-16">
                  <div className="max-w-[1536px] mx-auto p-3 md:p-6">
                    <CategoryExpensesYTD />
                  </div>
                </div>
              </div>
            </PrivateRoute>
          }
        />
        <Route
          path="/escrow-expense-report"
          element={
            <PrivateRoute>
              <div className="min-h-screen bg-gray-50">
                <Navigation />
                <div className="pt-16 md:pt-16">
                  <div className="max-w-[1536px] mx-auto p-3 md:p-6">
                    <EscrowReport />
                  </div>
                </div>
              </div>
            </PrivateRoute>
          }
        />
        <Route
          path="/escrow-analysis"
          element={
            <PrivateRoute>
              <div className="min-h-screen bg-gray-50">
                <Navigation />
                <div className="pt-16 md:pt-16">
                  <div className="max-w-[1536px] mx-auto p-3 md:p-6">
                    <EscrowAnalysis />
                  </div>
                </div>
              </div>
            </PrivateRoute>
          }
        />
        <Route
          path="/transactions"
          element={
            <PrivateRoute>
              <div className="min-h-screen bg-gray-50">
                <Navigation />
                <div className="pt-16 md:pt-16">
                  <div className="max-w-[1536px] mx-auto p-3 md:p-6">
                    <RecentTransactions />
                  </div>
                </div>
              </div>
            </PrivateRoute>
          }
        />
        <Route
          path="/add-credit-card-transaction"
          element={
            <PrivateRoute>
              <div className="min-h-screen bg-gray-50">
                <Navigation />
                <div className="pt-16 md:pt-16">
                  <div className="max-w-[1536px] mx-auto p-3 md:p-6">
                    <AddCreditCardTransaction />
                  </div>
                </div>
              </div>
            </PrivateRoute>
          }
        />
        <Route
          path="/all-transactions"
          element={
            <PrivateRoute>
              <div className="min-h-screen bg-gray-50">
                <Navigation />
                <div className="pt-16 md:pt-16">
                  <div className="max-w-[1536px] mx-auto p-3 md:p-6">
                    <AllTransactions />
                  </div>
                </div>
              </div>
            </PrivateRoute>
          }
        />
        <Route
          path="/categories"
          element={
            <PrivateRoute>
              <div className="min-h-screen bg-gray-50">
                <Navigation />
                <div className="pt-16 md:pt-16">
                  <div className="max-w-[1536px] mx-auto p-3 md:p-6">
                    <Categories />
                  </div>
                </div>
              </div>
            </PrivateRoute>
          }
        />
        <Route
          path="/add-transaction"
          element={
            <PrivateRoute>
              <div className="min-h-screen bg-gray-50">
                <Navigation />
                <div className="pt-16 md:pt-16">
                  <div className="max-w-[1536px] mx-auto p-3 md:p-6">
                    <AddTransaction />
                  </div>
                </div>
              </div>
            </PrivateRoute>
          }
        />
        <Route
          path="/reconcile"
          element={
            <PrivateRoute>
              <div className="min-h-screen bg-gray-50">
                <Navigation />
                <div className="pt-16 md:pt-16">
                  <div className="max-w-[1536px] mx-auto p-3 md:p-6">
                    <Reconcile />
                  </div>
                </div>
              </div>
            </PrivateRoute>
          }
        />
        <Route
          path="/balances"
          element={
            <PrivateRoute>
              <div className="min-h-screen bg-gray-50">
                <Navigation />
                <div className="pt-16 md:pt-16">
                  <div className="max-w-[1536px] mx-auto p-3 md:p-6">
                    <Balances />
                  </div>
                </div>
              </div>
            </PrivateRoute>
          }
        />
        <Route
          path="/credit-card-transactions"
          element={
            <PrivateRoute>
              <div className="min-h-screen bg-gray-50">
                <Navigation />
                <div className="pt-16 md:pt-16">
                  <div className="max-w-[1536px] mx-auto p-3 md:p-6">
                    <CreditCardTransactions />
                  </div>
                </div>
              </div>
            </PrivateRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </AppProvider>
  );
};

function App() {
  return (
    <Router>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </Router>
  );
}

export default App;