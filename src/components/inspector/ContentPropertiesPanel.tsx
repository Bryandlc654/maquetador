import React from 'react';
import { PageElement } from '../../types';
import { ComponentRegistry } from '../../core/registry/ComponentRegistry';
import { PropertySchema } from '../../core/properties/types';

interface ContentPropertiesPanelProps {
  element: PageElement;
  updateContent: (updates: Partial<PageElement['content']>) => void;
}

export function ContentPropertiesPanel({ element, updateContent }: ContentPropertiesPanelProps) {
  const widget = ComponentRegistry.get(element.type);
  
  if (!widget || !widget.properties) {
    return null; // Fallback
  }

  const contentProperties = widget.properties.filter(p => p.group === 'content' || !p.group);

  if (contentProperties.length === 0) return null;

  return (
    <div className="space-y-4">
      {contentProperties.map(prop => {
        const value = element.content[prop.id] !== undefined ? element.content[prop.id] : (prop.default || '');
        
        return (
          <div key={prop.id} className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              {prop.label}
            </label>
            
            {prop.type === 'text' && (
              <input
                type="text"
                value={value}
                onChange={e => updateContent({ [prop.id]: e.target.value })}
                placeholder={prop.placeholder}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            )}
            
            {prop.type === 'textarea' && (
              <textarea
                value={value}
                onChange={e => updateContent({ [prop.id]: e.target.value })}
                placeholder={prop.placeholder}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 min-h-[80px]"
              />
            )}

            {prop.type === 'select' && prop.options && (
              <select
                value={value}
                onChange={e => updateContent({ [prop.id]: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                {prop.options.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            )}
          </div>
        );
      })}
    </div>
  );
}
