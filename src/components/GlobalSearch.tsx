import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Search, X, Trash2, Pencil } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { supabase } from '../lib/supabase';

const GlobalSearch: React.FC = () => {
  const navigate = useNavigate();
  const { transactions, categories, selectedMonthYear } = useAppContext();
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchTimeoutRef = useRef<number>();

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  // Add escape key handler
  useEffect(() => {
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        resetSearch();
      }
    };

    document.addEventListener('keydown', handleEscapeKey);
    return () => document.removeEventListener('keydown', handleEscapeKey);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const performSearch = useCallback(() => {
    if (!searchTerm) {
      setResults([]);
      return;
    }

    const searchLower = searchTerm.toLowerCase();
    
    const transactionResults = transactions
      .filter(t => 
        t.month === selectedMonthYear.month && 
        t.year === selectedMonthYear.year &&
        (
          t.category.toLowerCase().includes(searchLower) ||
          (t.description?.toLowerCase() || '').includes(searchLower) ||
          t.amount.toString().includes(searchLower) ||
          t.type.toLowerCase().includes(searchLower) ||
          t.date.toLowerCase().includes(searchLower)
        )
      )
      .slice(0, 50) // Limit results to improve performance
      .map(t => ({
        type: 'transaction',
        id: t.id,
        title: t.description || `${t.type} - ${t.category}`,
        subtitle: `$${t.amount} - ${t.date}`,
        path: '/transactions',
        data: t
      }));

    const categoryResults = categories
      .filter(c => 
        c.name.toLowerCase().includes(searchLower) ||
        c.budget.toString().includes(searchLower)
      )
      .slice(0, 20) // Limit results to improve performance
      .map(c => ({
        type: 'category',
        id: c.id,
        title: c.name,
        subtitle: `Budget: $${c.budget}`,
        path: '/categories',
        data: c
      }));

    setResults([...transactionResults, ...categoryResults]);
  }, [searchTerm, transactions, categories, selectedMonthYear]);

  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = window.setTimeout(performSearch, 150);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchTerm, performSearch]);

  const handleDelete = async (transactionId: string) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50';
    
    dialog.innerHTML = `
      <div class="bg-white rounded-lg p-6 max-w-sm w-full mx-4">
        <h3 class="text-lg font-semibold mb-4">Delete Transaction</h3>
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
        const { error } = await supabase
          .from('transactions')
          .delete()
          .eq('id', transactionId);

        if (error) throw error;
        
        setSearchTerm('');
        setResults([]);
        setIsOpen(false);
        if (inputRef.current) {
          inputRef.current.blur();
        }

      } catch (error) {
        console.error('Error deleting transaction:', error);
        alert('Failed to delete transaction. Please try again.');
      } finally {
        dialog.close();
        document.body.removeChild(dialog);
      }
    });
  };

  const handleEdit = (transaction: any) => {
    localStorage.setItem('searchHighlight', transaction.id);
    setSearchTerm('');
    setResults([]);
    setIsOpen(false);
    if (inputRef.current) {
      inputRef.current.blur();
    }
    navigate('/transactions');
  };

  const resetSearch = () => {
    setSearchTerm('');
    setResults([]);
    setIsOpen(false);
    if (inputRef.current) {
      inputRef.current.blur();
    }
    localStorage.removeItem('searchHighlight');
  };

  const handleSearchFocus = () => {
    setIsOpen(true);
    localStorage.removeItem('searchHighlight');
    navigate('/');
  };

  return (
    <div ref={searchRef} className="relative">
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          type="text"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setIsOpen(true);
          }}
          onFocus={handleSearchFocus}
          className="w-64 pl-10 pr-8 py-2 text-gray-900 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          placeholder={`Search ${selectedMonthYear.month} ${selectedMonthYear.year}...`}
        />
        <div className="absolute left-3 top-2.5">
          <Search className="w-5 h-5 text-blue-500" />
        </div>
        {searchTerm && (
          <button
            onClick={resetSearch}
            className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {isOpen && results.length > 0 && (
        <div className="absolute z-50 mt-2 w-[500px] bg-white rounded-lg shadow-lg border border-gray-200">
          <div className="max-h-[400px] overflow-y-auto">
            {results.map((result, index) => (
              <div
                key={`${result.type}-${result.id}-${index}`}
                className="p-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0"
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="text-sm font-medium text-gray-900">{result.title}</div>
                    <div className="text-xs text-gray-500">{result.subtitle}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className={`text-xs font-medium px-2 py-1 rounded-full ${
                      result.type === 'transaction' 
                        ? result.data.type === 'expense'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-green-100 text-green-800'
                        : 'bg-blue-100 text-blue-800'
                    }`}>
                      {result.type === 'transaction' ? result.data.type : 'category'}
                    </div>
                    {result.type === 'transaction' && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleEdit(result.data)}
                          className="text-gray-400 hover:text-gray-600"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(result.id)}
                          className="text-red-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default GlobalSearch;