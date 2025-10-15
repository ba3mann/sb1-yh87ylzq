import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Clock, Home, Tags, PlusCircle, Menu, X, LogOut, ChevronDown, BarChart, ListTree, DollarSign, Wallet, Calculator, Search, Calendar, TrendingUp, CreditCard } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import GlobalSearch from './GlobalSearch';

const Navigation: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isReportsOpen, setIsReportsOpen] = useState(false);
  const [isTransactionsOpen, setIsTransactionsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const transactionsCloseTimerRef = useRef<number>();
  const searchRef = useRef<HTMLDivElement>(null);

  // Add escape key handler
  useEffect(() => {
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
        setIsReportsOpen(false);
        setIsTransactionsOpen(false);
        setIsSearchOpen(false);
        if (transactionsCloseTimerRef.current) {
          window.clearTimeout(transactionsCloseTimerRef.current);
        }
      }
    };

    document.addEventListener('keydown', handleEscapeKey);
    return () => document.removeEventListener('keydown', handleEscapeKey);
  }, []);

  const isActive = (path: string) => location.pathname === path;

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/signin');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  useEffect(() => {
    return () => {
      if (transactionsCloseTimerRef.current) {
        window.clearTimeout(transactionsCloseTimerRef.current);
      }
    };
  }, []);

  const startTransactionsCloseTimer = () => {
    if (transactionsCloseTimerRef.current) {
      window.clearTimeout(transactionsCloseTimerRef.current);
    }
    transactionsCloseTimerRef.current = window.setTimeout(() => {
      setIsTransactionsOpen(false);
    }, 5000);
  };

  const clearTransactionsCloseTimer = () => {
    if (transactionsCloseTimerRef.current) {
      window.clearTimeout(transactionsCloseTimerRef.current);
    }
  };

  const handleReportsClick = () => {
    setIsReportsOpen(!isReportsOpen);
  };

  const handleTransactionsClick = () => {
    setIsTransactionsOpen(!isTransactionsOpen);
    if (!isTransactionsOpen) {
      startTransactionsCloseTimer();
    } else {
      clearTransactionsCloseTimer();
    }
  };

  const mainNavItems = [
    { path: '/', icon: Home, label: 'Dashboard' },
  ];

  const reportItems = [
    { path: '/transactions', icon: Clock, label: 'Recent Transactions' },
    { path: '/all-transactions', icon: Clock, label: 'All Transactions' },
    { path: '/credit-card-transactions', icon: CreditCard, label: 'Credit Card Transactions' },
    { path: '/category-report', icon: ListTree, label: 'Monthly Budget Analysis' },
    { path: '/category-expenses-ytd', icon: Calendar, label: 'Annual Budget Analysis' },
    { path: '/budget-summary', icon: BarChart, label: 'Paid/Unpaid Expenses' },
    { path: '/balances', icon: CreditCard, label: 'Credit Card Balances' },
    { type: 'separator' },
    { path: '/escrow-expense-report', icon: DollarSign, label: 'Escrow Expense Report' },
    { path: '/escrow-analysis', icon: Wallet, label: 'Escrow Analysis' },
  ];

  const transactionItems = [
    { path: '/add-transaction', icon: PlusCircle, label: 'Add Transaction' },
    { path: '/add-credit-card-transaction', icon: CreditCard, label: 'Credit Card Charges' },
    { path: '/reconcile', icon: CreditCard, label: 'Reconcile' },
  ];

  useEffect(() => {
    setIsSearchOpen(false);
  }, [location.pathname]);

  const handleSearchClick = () => {
    setIsSearchOpen(true);
    // Use setTimeout to ensure the DOM is updated before focusing
    setTimeout(() => {
      const searchInput = searchRef.current?.querySelector('input');
      if (searchInput) {
        searchInput.focus();
      }
    }, 0);
  };

  // Auto-focus when search becomes open
  useEffect(() => {
    if (isSearchOpen) {
      const searchInput = searchRef.current?.querySelector('input');
      if (searchInput) {
        searchInput.focus();
      }
    }
  }, [isSearchOpen]);

  return (
    <nav className="bg-blue-900 border-b border-blue-800 fixed w-full top-0 z-50">
      <div className="max-w-[1536px] mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="text-white font-semibold text-lg md:hidden">
            Budget Wise
          </Link>
          
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="md:hidden text-white hover:text-blue-100"
          >
            {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center w-full">
            {/* Logo/Brand on the left */}
            <div className="flex items-center mr-8">
              <Link to="/" className="flex items-center">
                <img 
                  src="/istockphoto-495853751-612x612-removebg-preview copy.png" 
                  alt="Budget Wise Logo" 
                  className="w-16 h-16 object-contain"
                />
              </Link>
            </div>

            {/* Centered menu items */}
            <div className="flex-1 flex items-center justify-center">
              <div className="flex items-center space-x-6">
                {/* Main Navigation Items */}
                {mainNavItems.map(({ path, icon: Icon, label }) => (
                  <Link
                    key={path}
                    to={path}
                   onClick={() => setIsReportsOpen(false)}
                    className={`flex items-center space-x-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                      isActive(path) ? 'text-blue-900 bg-blue-50' : 'text-white hover:text-blue-100 hover:bg-blue-800'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </Link>
                ))}
                
                {/* Transactions Dropdown */}
                <div className="relative">
                  <button
                    onClick={handleTransactionsClick}
                   onClick={() => {
                     handleTransactionsClick();
                     setIsReportsOpen(false);
                   }}
                    onMouseEnter={() => {
                      setIsTransactionsOpen(true);
                      startTransactionsCloseTimer();
                    }}
                    className={`flex items-center space-x-2 px-4 py-2 rounded-md text-sm font-medium text-white hover:text-blue-100 hover:bg-blue-800 transition-colors`}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Transactions</span>
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  
                  {isTransactionsOpen && (
                    <div 
                      className="absolute left-0 mt-2 w-56 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 z-50"
                      onMouseEnter={clearTransactionsCloseTimer}
                      onMouseLeave={startTransactionsCloseTimer}
                    >
                      <div className="py-1" role="menu">
                        {transactionItems.map((item, index) => (
                          <Link
                            key={item.path}
                            to={item.path}
                            className={`flex items-center space-x-2 px-4 py-2 text-sm transition-all duration-200 ${
                              isActive(item.path) 
                                ? 'bg-blue-600 text-white shadow-md' 
                                : 'text-gray-700 hover:bg-blue-100 hover:text-blue-800 hover:shadow-sm'
                            }`}
                            onClick={() => {
                              setIsTransactionsOpen(false);
                              clearTransactionsCloseTimer();
                             setIsReportsOpen(false);
                            }}
                          >
                            <item.icon className="w-4 h-4" />
                            <span>{item.label}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Manage Categories */}
                <Link
                  to="/categories"
                 onClick={() => setIsReportsOpen(false)}
                  className={`flex items-center space-x-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    isActive('/categories') ? 'text-blue-900 bg-blue-50' : 'text-white hover:text-blue-100 hover:bg-blue-800'
                  }`}
                >
                  <Tags className="w-4 h-4" />
                  <span>Manage Categories</span>
                </Link>

                {/* Reports Dropdown */}
                <div className="relative">
                  <button
                    onClick={handleReportsClick}
                    className={`flex items-center space-x-2 px-4 py-2 rounded-md text-sm font-medium text-white hover:text-blue-100 hover:bg-blue-800 transition-colors`}
                  >
                    <BarChart className="w-4 h-4" />
                    <span>Reports</span>
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  
                  {isReportsOpen && (
                    <div 
                      className="absolute left-0 mt-2 w-56 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 z-50"
                    >
                      <div className="py-1" role="menu">
                        {reportItems.map((item, index) => 
                          item.type === 'separator' ? (
                            <div key={`separator-${index}`} className="my-1 border-t-2 border-gray-300" />
                          ) : (
                            <Link
                              key={item.path}
                              to={item.path}
                              className={`flex items-center space-x-2 px-4 py-2 text-sm transition-all duration-200 ${
                                isActive(item.path) 
                                  ? 'bg-blue-600 text-white shadow-md' 
                                  : 'text-gray-700 hover:bg-blue-100 hover:text-blue-800 hover:shadow-sm'
                              }`}
                              onClick={() => {
                                setIsReportsOpen(false);
                              }}
                            >
                              <item.icon className="w-4 h-4" />
                              <span>{item.label}</span>
                            </Link>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>


                {/* Search */}
                {isSearchOpen ? (
                  <div ref={searchRef}>
                    <GlobalSearch />
                  </div>
                ) : (
                  <button
                    onClick={handleSearchClick}
                   onClick={() => {
                     handleSearchClick();
                     setIsReportsOpen(false);
                   }}
                    className="flex items-center space-x-2 px-4 py-2 rounded-md text-sm font-medium text-white hover:text-blue-100 hover:bg-blue-800 transition-colors"
                  >
                    <Search className="w-4 h-4" />
                    <span>Search</span>
                  </button>
                )}
              </div>
            </div>

            {/* Sign Out Button on the right */}
            <div className="flex items-center ml-8">
              <button
                onClick={handleSignOut}
               onClick={() => {
                 handleSignOut();
                 setIsReportsOpen(false);
               }}
                className="flex items-center space-x-2 px-4 py-2 rounded-md text-sm font-medium text-white hover:text-blue-100 hover:bg-blue-800 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation */}
        <div className={`md:hidden ${isMenuOpen ? 'block' : 'hidden'}`}>
          <div className="px-2 pt-2 pb-3 space-y-1">
            {/* Main nav items */}
            {mainNavItems.map(({ path, icon: Icon, label }) => (
              <Link
                key={path}
                to={path}
                onClick={() => setIsMenuOpen(false)}
               onClick={() => {
                 setIsMenuOpen(false);
                 setIsReportsOpen(false);
               }}
                className={`flex items-center space-x-3 px-3 py-2 rounded-md text-base font-medium ${
                  isActive(path) ? 'text-blue-900 bg-blue-50' : 'text-white hover:text-blue-100 hover:bg-blue-800'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{label}</span>
              </Link>
            ))}
            
            <div className="border-t border-blue-700 my-2"></div>
            
            <div className="px-3 py-1 text-sm font-medium text-white">Transactions</div>
            
            {/* Transaction items */}
            {transactionItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setIsMenuOpen(false)}
               onClick={() => {
                 setIsMenuOpen(false);
                 setIsReportsOpen(false);
               }}
                className={`flex items-center space-x-3 px-3 py-2 rounded-md text-base font-medium transition-all duration-200 ${
                  isActive(item.path) 
                    ? 'text-blue-900 bg-blue-50 shadow-md' 
                    : 'text-white hover:text-blue-100 hover:bg-blue-800 hover:shadow-sm'
                }`}
              >
                <item.icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            ))}
            
            <div className="border-t border-blue-700 my-2"></div>
            
            <Link
              to="/categories"
              onClick={() => setIsMenuOpen(false)}
             onClick={() => {
               setIsMenuOpen(false);
               setIsReportsOpen(false);
             }}
              className={`flex items-center space-x-3 px-3 py-2 rounded-md text-base font-medium ${
                isActive('/categories') ? 'text-blue-900 bg-blue-50' : 'text-white hover:text-blue-100 hover:bg-blue-800'
              }`}
            >
              <Tags className="w-5 h-5" />
              <span>Manage Categories</span>
            </Link>
            
            <div className="border-t border-blue-700 my-2"></div>
            
            <div className="px-3 py-1 text-sm font-medium text-white">Reports</div>
            
            {/* Report items */}
            {reportItems.map((item, index) => 
              item.type === 'separator' ? (
                <div key={`separator-${index}`} className="border-t-2 border-blue-700 my-2" />
              ) : (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsMenuOpen(false)}
                 onClick={() => {
                   setIsMenuOpen(false);
                   setIsReportsOpen(false);
                 }}
                  className={`flex items-center space-x-3 px-3 py-2 rounded-md text-base font-medium transition-all duration-200 ${
                    isActive(item.path) 
                      ? 'text-blue-900 bg-blue-50 shadow-md' 
                      : 'text-white hover:text-blue-100 hover:bg-blue-800 hover:shadow-sm'
                  }`}
                >
                  <item.icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </Link>
              )
            )}
            
            <div className="border-t border-blue-700 my-2"></div>
            
            <button
              onClick={handleSignOut}
             onClick={() => {
               handleSignOut();
               setIsReportsOpen(false);
             }}
              className="flex items-center space-x-3 px-3 py-2 rounded-md text-base font-medium text-white hover:text-blue-100 hover:bg-blue-800 w-full"
            >
              <LogOut className="w-5 h-5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;