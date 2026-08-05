import React, { useState, useEffect } from 'react';
import { History, RotateCcw, Clock, User, Shield, X, Check, FileText } from 'lucide-react';
import { PageElement } from '../types';

export interface RevisionItem {
  id: number;
  date: string;
  author: string;
  elementsCount: number;
  elements: PageElement[];
}

interface RevisionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  postId: string;
  onRestoreElements?: (elements: PageElement[]) => void;
}

export const RevisionsModal: React.FC<RevisionsModalProps> = ({
  isOpen,
  onClose,
  postId,
  onRestoreElements,
}) => {
  const [revisions, setRevisions] = useState<RevisionItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (isOpen && postId) {
      fetchRevisions();
    }
  }, [isOpen, postId]);

  const fetchRevisions = async () => {
    setIsLoading(true);
    setMessage('');
    try {
      const wpApiSettings = (window as any).velocitaData || (window as any).velocita_wp_config;
      if (wpApiSettings && wpApiSettings.ajax_url) {
        const formData = new FormData();
        formData.append('action', 'velocita_get_revisions');
        formData.append('nonce', wpApiSettings.nonce || '');
        formData.append('post_id', postId);

        const res = await fetch(wpApiSettings.ajax_url, { method: 'POST', body: formData });
        const data = await res.json();

        if (data.success && Array.isArray(data.data.revisions)) {
          setRevisions(data.data.revisions);
          if (data.data.revisions.length > 0) {
            setSelectedId(data.data.revisions[0].id);
          }
        } else {
          setRevisions([]);
          setMessage(data.data?.message || 'No se encontraron revisiones anteriores.');
        }
      } else {
        // Fallback mock revisions for local demo
        const mock: RevisionItem[] = [
          {
            id: 101,
            date: 'Hace 10 minutos (21 Julio 2026 10:15)',
            author: 'Administrador',
            elementsCount: 8,
            elements: [],
          },
          {
            id: 100,
            date: 'Ayer (20 Julio 2026 18:30)',
            author: 'Editor Principal',
            elementsCount: 6,
            elements: [],
          },
        ];
        setRevisions(mock);
        setSelectedId(101);
      }
    } catch (err) {
      setMessage('Error de conexión al obtener revisiones.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRestore = async () => {
    if (!selectedId) return;
    setIsRestoring(true);
    setMessage('');

    const targetRev = revisions.find((r) => r.id === selectedId);

    try {
      const wpApiSettings = (window as any).velocitaData || (window as any).velocita_wp_config;
      if (wpApiSettings && wpApiSettings.ajax_url) {
        const formData = new FormData();
        formData.append('action', 'velocita_restore_revision');
        formData.append('nonce', wpApiSettings.nonce || '');
        formData.append('post_id', postId);
        formData.append('revision_id', String(selectedId));

        const res = await fetch(wpApiSettings.ajax_url, { method: 'POST', body: formData });
        const data = await res.json();

        if (data.success && Array.isArray(data.data.elements)) {
          if (onRestoreElements) {
            onRestoreElements(data.data.elements);
          }
          setMessage('Revisión restaurada con éxito.');
          setTimeout(() => onClose(), 800);
        } else {
          setMessage(data.data?.message || 'Error al restaurar revisión.');
        }
      } else {
        if (targetRev && onRestoreElements && targetRev.elements.length > 0) {
          onRestoreElements(targetRev.elements);
        }
        setMessage('Revisión restaurada en memoria.');
        setTimeout(() => onClose(), 600);
      }
    } catch (err) {
      setMessage('Error al intentar restaurar la revisión.');
    } finally {
      setIsRestoring(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="font-bold text-base">Historial de Revisiones Nativas</h3>
              <p className="text-xs text-slate-400">Restaura versiones anteriores guardadas por WordPress</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          {isLoading ? (
            <div className="p-8 text-center text-slate-500 text-xs font-medium">
              Obteniendo revisiones de WordPress...
            </div>
          ) : revisions.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-slate-500 text-xs">
              No se encontraron revisiones anteriores para esta página.
            </div>
          ) : (
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Selecciona la versión a restaurar:
              </label>
              {revisions.map((rev) => {
                const selected = selectedId === rev.id;
                return (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() => setSelectedId(rev.id)}
                    className={`w-full p-3.5 rounded-xl border text-left transition-all flex items-center justify-between ${
                      selected
                        ? 'bg-amber-50 border-amber-400 text-slate-900 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-amber-200'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-amber-600" />
                        <span className="text-xs font-bold">{rev.date}</span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500">
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3 text-slate-400" />
                          {rev.author}
                        </span>
                        <span className="flex items-center gap-1">
                          <FileText className="w-3 h-3 text-slate-400" />
                          {rev.elementsCount} elementos
                        </span>
                      </div>
                    </div>

                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        selected ? 'bg-amber-500 border-amber-500 text-white' : 'border-slate-300'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {message && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 font-medium text-center">
              {message}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-emerald-500" />
            Revisiones oficiales de la base de datos de WordPress
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleRestore}
              disabled={isRestoring || !selectedId}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center gap-1.5 transition-all"
            >
              <RotateCcw className="w-4 h-4" />
              {isRestoring ? 'Restaurando...' : 'Restaurar Revisión'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
