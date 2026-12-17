import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search, Check } from 'lucide-react';

export const SearchableCategorySelect = ({
  id = 'task-category',
  value = '',
  onChange,
  categories = [],
  placeholder = 'Uncategorized',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectedCategory = categories.find((c) => c._id === value) || null;

  useEffect(() => {
    if (!open) return undefined;
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [open]);

  const trimmedQuery = query.trim().toLowerCase();
  const filteredCategories = trimmedQuery
    ? categories.filter((c) => c.name.toLowerCase().includes(trimmedQuery))
    : categories;

  const handleSelect = (nextValue) => {
    onChange(nextValue);
    setOpen(false);
  };

  return (
    <div className="searchable-select" ref={containerRef}>
      <button
        id={id}
        type="button"
        className="select searchable-select-trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="searchable-select-value">
          {selectedCategory ? (
            <>
              <span
                className="category-dot"
                style={{ backgroundColor: selectedCategory.color || '#6366f1' }}
              />
              <span>{selectedCategory.name}</span>
            </>
          ) : (
            <span style={{ color: 'var(--color-text-secondary)' }}>{placeholder}</span>
          )}
        </span>
        <ChevronDown size={15} color="var(--color-text-muted)" />
      </button>

      {open && (
        <div className="searchable-select-menu" role="listbox" aria-label="Task categories">
          <div className="searchable-select-search">
            <Search size={14} color="var(--color-text-muted)" />
            <input
              ref={searchInputRef}
              type="text"
              className="searchable-select-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search categories..."
              aria-label="Search categories"
            />
          </div>

          <div className="searchable-select-options">
            {(!trimmedQuery || placeholder.toLowerCase().includes(trimmedQuery)) && (
              <button
                type="button"
                role="option"
                aria-selected={value === ''}
                className={`searchable-select-option ${value === '' ? 'selected' : ''}`}
                onClick={() => handleSelect('')}
              >
                <span>{placeholder}</span>
                {value === '' && <Check size={14} color="var(--color-primary)" />}
              </button>
            )}

            {filteredCategories.length === 0 ? (
              <div className="searchable-select-empty">No matching categories</div>
            ) : (
              filteredCategories.map((cat) => {
                const isSelected = cat._id === value;
                return (
                  <button
                    key={cat._id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`searchable-select-option ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSelect(cat._id)}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span
                        className="category-dot"
                        style={{ backgroundColor: cat.color || '#6366f1' }}
                      />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {cat.name}
                      </span>
                    </span>
                    {isSelected && <Check size={14} color="var(--color-primary)" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
