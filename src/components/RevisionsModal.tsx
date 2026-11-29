import React, { useState, useEffect } from 'react';
import { History, RotateCcw, Clock, User, Shield, X, Check, FileText } from 'lucide-react';
import { PageElement } from '../types';
import { __ } from "../i18n";
import { useModalA11y } from "./ui/useModalA11y";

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

  const { dialogRef } = useModalA11y({ open: isOpen, onClose });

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
        // Standalone/demo mode has no WordPress revision store. Do not fake
        // revisions: restoring a fake entry would silently wipe the canvas.
        setRevisions([]);
        setSelectedId(null);
        setMessage('Las revisiones se guardan en WordPress. No hay revisiones disponibles en modo demo.');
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
    <div
      className="vbe-overlay items-center pt-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vbe-revisions-title"
        tabIndex={-1}
        className="vbe-modal max-w-lg outline-none"
      >
        {/* Header */}
        <div className="vbe-modal-header">
          <div className="flex items-center gap-2.5">
            <div className="vbe-modal-icon">
              <History aria-hidden="true" className="h-4 w-4" />
            </div>
            <div>
              <h2 id="vbe-revisions-title" className="vbe-modal-title">{__("Historial de Revisiones Nativas")}</h2>
              <p className="vbe-modal-sub">{__("Restaura versiones anteriores guardadas por WordPress")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="vbe-iconbtn ml-auto"
            aria-label={__("Cerrar")}
            title={__("Cerrar")}
          >
            <X aria-hidden="true" className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="vbe-modal-body space-y-4">
          {isLoading ? (
            <div className="vbe-empty">
              <p className="vbe-empty-text">{__("Obteniendo revisiones de WordPress...")}</p>
            </div>
          ) : revisions.length === 0 ? (
            <div className="vbe-empty">
              <History aria-hidden="true" className="vbe-empty-icon h-5 w-5" />
              <p className="vbe-empty-title">{__("Sin revisiones")}</p>
              <p className="vbe-empty-text">{__("No se encontraron revisiones anteriores para esta página.")}</p>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="vbe-label">
                {__("Selecciona la versión a restaurar:")}
              </label>
              {revisions.map((rev) => {
                const selected = selectedId === rev.id;
                return (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() => setSelectedId(rev.id)}
                    aria-pressed={selected}
                    className={`vbe-row-item ${selected ? "is-active" : ""}`}
                  >
                    <span className="min-w-0 space-y-1 text-start">
                      <span className="flex items-center gap-2">
                        <Clock aria-hidden="true" className="h-3.5 w-3.5 text-[color:var(--vbe-accent-text)]" />
                        <span className="text-[11.5px] font-semibold text-[color:var(--vbe-text)]">{rev.date}</span>
                      </span>
                      <span className="vbe-help flex items-center gap-3">
                        <span className="flex items-center gap-1">
                          <User aria-hidden="true" className="h-3 w-3" />
                          {rev.author}
                        </span>
                        <span className="flex items-center gap-1">
                          <FileText aria-hidden="true" className="h-3 w-3" />
                          {rev.elementsCount} elementos
                        </span>
                      </span>
                    </span>

                    <span className={`vbe-check-dot ${selected ? "is-on" : ""}`} aria-hidden="true">
                      {selected && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {message && (
            <div className="vbe-hint text-center">
              {message}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="vbe-modal-footer">
          <span className="vbe-help flex items-center gap-1">
            <Shield aria-hidden="true" className="w-3.5 h-3.5 text-[color:var(--vbe-success)]" />
            {__("Revisiones oficiales de la base de datos de WordPress")}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="vbe-btn vbe-btn-sm"
            >
              {__("Cancelar")}
            </button>
            <button
              type="button"
              onClick={handleRestore}
              disabled={isRestoring || !selectedId}
              className="vbe-btn vbe-btn-primary"
            >
              <RotateCcw aria-hidden="true" className="w-3.5 h-3.5" />
              {isRestoring ? __("Restaurando...") : __("Restaurar Revisión")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
