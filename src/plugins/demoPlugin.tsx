import React from 'react';
import { ElementType } from '../types';

if (typeof window !== 'undefined' && (window as any).Velocita) {
  (window as any).Velocita.registerPlugin({
    id: 'demo-plugin',
    version: '1.0.0',
    init: (api: any) => {
      // 1. Register a new widget
      api.registerWidget({
        type: 'demo_widget',
        name: 'Plugin Widget',
        label: 'Plugin Widget',
        desc: 'Widget inyectado por plugin',
        group: 'Dinamicos',
        icon: 'Sparkles',
        properties: [
          { id: 'demoText', label: 'Texto Demo', type: 'text', default: 'Hola desde Plugin!' }
        ],
        defaultContent: { demoText: 'Hola desde Plugin!' },
        render: ({ element }: any) => {
          return (
            <div style={{ padding: "24px", background: "linear-gradient(135deg, #6366f1, #a855f7)", color: "white", borderRadius: "12px", textAlign: "center", fontWeight: "bold" }}>
              ✨ {element.content.demoText || 'Hola desde Plugin!'} ✨
            </div>
          );
        }
      });

      // 2. Listen to an event
      api.events.on('canvas:node_selected', (nodeId: string) => {
        console.log(`[DemoPlugin] User selected node: ${nodeId}`);
      });
      
      console.log('[DemoPlugin] Plugin successfully mounted and listening.');
    }
  });
}
