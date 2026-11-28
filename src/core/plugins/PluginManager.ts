import { globalEventBus } from '../events/EventBus';
import { ComponentRegistry } from '../registry/ComponentRegistry';
import { useCanvasStore } from '../../store/canvasStore';
import { useUIStore } from '../../store/uiStore';

// The API exposed to plugins
export interface VelocitaPluginAPI {
  events: typeof globalEventBus;
  registerWidget: typeof ComponentRegistry.register;
  stores: {
    canvas: typeof useCanvasStore;
    ui: typeof useUIStore;
  };
}

export interface VelocitaPlugin {
  id: string;
  version?: string;
  init: (api: VelocitaPluginAPI) => void;
}

export class PluginManager {
  private plugins: Map<string, VelocitaPlugin> = new Map();
  private api: VelocitaPluginAPI;

  constructor() {
    this.api = {
      events: globalEventBus,
      registerWidget: ComponentRegistry.register.bind(ComponentRegistry),
      stores: {
        canvas: useCanvasStore,
        ui: useUIStore,
      }
    };
  }

  register(plugin: VelocitaPlugin) {
    if (this.plugins.has(plugin.id)) {
      console.warn(`Plugin ${plugin.id} is already registered.`);
      return;
    }
    
    try {
      plugin.init(this.api);
      this.plugins.set(plugin.id, plugin);
      console.log(`Plugin ${plugin.id} initialized successfully.`);
    } catch (err) {
      console.error(`Failed to initialize plugin ${plugin.id}:`, err);
    }
  }

  getRegisteredPlugins() {
    return Array.from(this.plugins.values());
  }
}

export const pluginManager = new PluginManager();

// Expose to window for external scripts
if (typeof window !== 'undefined') {
  (window as any).Velocita = (window as any).Velocita || {};
  (window as any).Velocita.registerPlugin = (plugin: VelocitaPlugin) => pluginManager.register(plugin);
}
