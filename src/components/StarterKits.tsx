import { LayoutTemplate, Sparkles } from "lucide-react";
import { __ } from "../i18n";
import { STARTER_KITS, type StarterKitId } from "../templates/starterKits";

/**
 * Kits de arranque para una página vacía. Solo presentación: la inserción
 * (historial, copia con IDs nuevos, dirty y toast) la hace App.
 */
export function StarterKits({
  onUseKit,
  onOpenMarketplace,
  woocommerceActive = true,
}: {
  onUseKit: (id: StarterKitId) => void;
  onOpenMarketplace?: () => void;
  woocommerceActive?: boolean;
}) {
  // Los kits WooCommerce insertarían widgets rotos sin Woo activo: se ocultan.
  const kits = STARTER_KITS.filter((kit) => !kit.requires || woocommerceActive);

  return (
    <section className="vbe-starter-kits" aria-labelledby="vbe-starter-kits-title" data-vb-kit-root="">
      <header className="vbe-starter-kits__head">
        <h2 id="vbe-starter-kits-title" className="vbe-starter-kits__title">
          <Sparkles aria-hidden="true" className="h-4 w-4" />
          {__("Empieza con una plantilla")}
        </h2>
        <p className="vbe-starter-kits__text">
          {`${kits.length} ${__("kits listos para editar. Se insertan como copia en esta página y puedes deshacer con Ctrl+Z. No se publica nada.")}`}
        </p>
        {onOpenMarketplace ? (
          <button
            type="button"
            onClick={onOpenMarketplace}
            className="vbe-btn vbe-btn-sm vbe-btn-secondary"
            data-vb-marketplace-open=""
          >
            <LayoutTemplate aria-hidden="true" className="h-3.5 w-3.5" />
            {__("Explorar biblioteca de secciones")}
          </button>
        ) : null}
      </header>

      <div className="vbe-starter-kits__grid">
        {kits.map((kit) => (
          <article
            key={kit.id}
            className="vbe-kit-card"
            data-vb-kit={kit.id}
            data-vb-kit-requires={kit.requires ?? undefined}
          >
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
