import { Sparkles } from "lucide-react";
import { __ } from "../i18n";
import { STARTER_KITS, type StarterKitId } from "../templates/starterKits";

/**
 * Kits de arranque para una página vacía. Solo presentación: la inserción
 * (historial, copia con IDs nuevos, dirty y toast) la hace App.
 */
export function StarterKits({ onUseKit }: { onUseKit: (id: StarterKitId) => void }) {
  return (
    <section className="vbe-starter-kits" aria-labelledby="vbe-starter-kits-title" data-vb-kit-root="">
      <header className="vbe-starter-kits__head">
        <h2 id="vbe-starter-kits-title" className="vbe-starter-kits__title">
          <Sparkles aria-hidden="true" className="h-4 w-4" />
          {__("Empieza con una plantilla")}
        </h2>
        <p className="vbe-starter-kits__text">
          {__("Cuatro kits listos para editar. Se insertan como copia en esta página y puedes deshacer con Ctrl+Z. No se publica nada.")}
        </p>
      </header>

      <div className="vbe-starter-kits__grid">
        {STARTER_KITS.map((kit) => (
          <article key={kit.id} className="vbe-kit-card" data-vb-kit={kit.id}>
            <div className="vbe-kit-preview" aria-hidden="true" />
            <div className="vbe-kit-card__top">
              <span className="vbe-kit-badge">{kit.badge}</span>
            </div>
            <h3 className="vbe-kit-card__title">{kit.name}</h3>
            <p className="vbe-kit-card__text">{kit.description}</p>
            <button
              type="button"
              className="vbe-kit-card__cta"
              onClick={() => onUseKit(kit.id)}
              aria-label={`${__("Usar kit")}: ${kit.name}`}
            >
              {__("Usar kit")}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

export default StarterKits;
