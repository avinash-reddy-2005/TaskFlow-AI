import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, Plus, Edit2, Trash2, ArrowRight } from 'lucide-react';
import { categoryService } from '../services/categoryService';
import { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { ListSkeleton } from '../components/common/Skeleton';
import { EmptyState } from '../components/common/EmptyState';

const PRESET_COLORS = [
  '#4f46e5',
  '#2563eb',
  '#059669',
  '#d97706',
  '#dc2626',
  '#8b5cf6',
  '#db2777',
  '#0891b2',
];

export const CategoriesPage = () => {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#4f46e5');
  const [saving, setSaving] = useState(false);

  const [deletingCat, setDeletingCat] = useState(null);
  const [reassignTo, setReassignTo] = useState('unassign');
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await categoryService.getCategories();
      setCategories(list);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load categories.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openCreateModal = () => {
    setEditingCat(null);
    setName('');
    setColor('#4f46e5');
    setModalOpen(true);
  };

  const openEditModal = (cat) => {
    setEditingCat(cat);
    setName(cat.name);
    setColor(cat.color || '#4f46e5');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Category name is required.');
      return;
    }

    setSaving(true);
    try {
      if (editingCat) {
        await categoryService.updateCategory(editingCat._id, {
          name: name.trim(),
          color,
        });
        toast.success('Category updated.');
      } else {
        await categoryService.createCategory({
          name: name.trim(),
          color,
        });
        toast.success('Category created.');
      }
      setModalOpen(false);
      window.dispatchEvent(new Event('categories:updated'));
      await loadCategories();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save category.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingCat) return;
    setDeleting(true);
    try {
      const target = deletingCat.taskCount > 0 ? reassignTo : undefined;
      await categoryService.deleteCategory(deletingCat._id, target);
      toast.success('Category deleted.');
      setDeletingCat(null);
      window.dispatchEvent(new Event('categories:updated'));
      await loadCategories();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete category.'));
    } finally {
      setDeleting(false);
    }
  };

  const otherCategories = categories.filter((c) => c._id !== deletingCat?._id);

  return (
    <>
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Categories</h2>
          <p style={{ margin: '2px 0 0', fontSize: '0.86rem', color: 'var(--color-text-muted)' }}>
            Organize your tasks into color-coded groups.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          <Plus size={16} /> Add Category
        </button>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {loading ? (
        <ListSkeleton rows={3} />
      ) : categories.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={FolderKanban}
            title="No categories yet"
            message="Create categories like Work, Personal, or Study to organize and filter your tasks."
            action={
              <button type="button" className="btn btn-primary" onClick={openCreateModal}>
                <Plus size={16} /> Create Category
              </button>
            }
          />
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: 14,
          }}
        >
          {categories.map((cat) => (
            <div key={cat._id} className="card card-interactive" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: '50%',
                      backgroundColor: cat.color || '#4f46e5',
                      flexShrink: 0,
                    }}
                  />
                  <h3 style={{ margin: 0, fontSize: '1rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {cat.name}
                  </h3>
                </div>

                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => openEditModal(cat)}
                    aria-label={`Edit ${cat.name}`}
                  >
                    <Edit2 size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => {
                      setReassignTo('unassign');
                      setDeletingCat(cat);
                    }}
                    aria-label={`Delete ${cat.name}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', color: 'var(--color-text-secondary)' }}>
                <span>
                  {cat.taskCount || 0} task{cat.taskCount === 1 ? '' : 's'}
                </span>
                <Link
                  to={`/tasks?category=${cat._id}`}
                  style={{ color: 'var(--color-primary)', fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  Filter tasks <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCat ? 'Edit Category' : 'New Category'}
        maxWidth={440}
      >
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-group">
            <label className="form-label" htmlFor="category-name">
              Category Name *
            </label>
            <input
              id="category-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Engineering, Personal, Learning"
              maxLength={50}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Color</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {PRESET_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Select color ${hex}`}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    backgroundColor: hex,
                    border: color === hex ? '3px solid var(--color-text)' : '2px solid transparent',
                    cursor: 'pointer',
                  }}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                aria-label="Custom category color"
                style={{ width: 34, height: 30, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingCat ? 'Save Changes' : 'Create Category'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingCat)}
        onClose={() => setDeletingCat(null)}
        onConfirm={handleDelete}
        title="Delete Category"
        message={
          deletingCat?.taskCount > 0
            ? `"${deletingCat.name}" currently has ${deletingCat.taskCount} assigned task(s). Choose how to handle those tasks before deleting:`
            : `Are you sure you want to delete "${deletingCat?.name}"?`
        }
        loading={deleting}
      >
        {deletingCat?.taskCount > 0 && (
          <div className="form-group">
            <label className="form-label" htmlFor="reassign-select">
              Reassign tasks to
            </label>
            <select
              id="reassign-select"
              className="select"
              value={reassignTo}
              onChange={(e) => setReassignTo(e.target.value)}
            >
              <option value="unassign">Remove category (Uncategorized)</option>
              {otherCategories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </ConfirmDialog>
    </>
  );
};
