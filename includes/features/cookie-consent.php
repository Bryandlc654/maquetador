<?php
/**
 * Velocita Builder - features/cookie-consent
 *
 * P2-04: banner de consentimiento de cookies y API publica del frontend.
 *
 * Alcance real (MVP, sin sobreprometer):
 * - Imprime un banner accesible solo si `site.cookieConsent.enabled` y el
 *   contexto es frontend (no admin, feeds, REST ni AJAX).
 * - Guarda el consentimiento en la cookie `velocita_consent` (JSON, path=/,
 *   SameSite=Lax, expiracion configurable) desde assets/cookies.js.
 * - Expone window.VelocitaConsent = { get, has, set, clear } y el evento
 *   `velocita:consent`.
 * - Activa una sola vez los scripts opt-in marcados como
 *   <script type="text/plain" data-vb-consent="analytics|marketing">.
 *   Los scripts insertados despues de decidir pueden activarse llamando de
 *   nuevo a window.VelocitaConsent.set({...}) (vuelve a escanear el DOM).
 *
 * NO es un CMP certificado ni un bloqueador general: los scripts que no esten
 * marcados con type="text/plain" + data-vb-consent se ejecutan siempre.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function velocita_builder_cookie_consent_version() {
	return (int) apply_filters( 'velocita_cookie_consent_version', 1 );
}

function velocita_builder_cookie_consent_cookie_name() {
	return 'velocita_consent';
}

/**
 * Ajustes normalizados del design system. La fuente de verdad es
 * site.cookieConsent; aqui solo se aplican limites defensivos.
 */
function velocita_builder_cookie_consent_settings() {
	$design   = velocita_builder_get_design_system();
	$defaults = velocita_builder_design_system_defaults();
	$stored   = isset( $design['site']['cookieConsent'] ) && is_array( $design['site']['cookieConsent'] )
		? $design['site']['cookieConsent']
		: $defaults['site']['cookieConsent'];

	return velocita_builder_sanitize_cookie_consent_settings( $stored, $defaults['site']['cookieConsent'] );
}

/**
 * El banner y su JS nunca se imprimen en admin, feeds, REST ni AJAX.
 */
function velocita_builder_cookie_consent_context_allowed() {
	if ( is_admin() ) {
		return false;
	}
	if ( function_exists( 'is_feed' ) && is_feed() ) {
		return false;
	}
	if ( defined( 'REST_REQUEST' ) && REST_REQUEST ) {
		return false;
	}
	return true;
}

/**
 * Lee la cookie de consentimiento. Devuelve null si no existe, esta corrupta
 * o pertenece a una version anterior.
 */
function velocita_builder_cookie_consent_read_cookie() {
	$name = velocita_builder_cookie_consent_cookie_name();
	if ( empty( $_COOKIE[ $name ] ) || ! is_string( $_COOKIE[ $name ] ) ) {
		return null;
	}
	$decoded = json_decode( rawurldecode( wp_unslash( $_COOKIE[ $name ] ) ), true );
	if ( ! is_array( $decoded ) ) {
		return null;
	}
	if ( intval( $decoded['version'] ?? 0 ) !== velocita_builder_cookie_consent_version() ) {
		return null;
	}
	return array(
		'necessary' => true,
		'analytics' => ! empty( $decoded['analytics'] ),
		'marketing' => ! empty( $decoded['marketing'] ),
	);
}

/**
 * HTML del banner. Devuelve '' si el consentimiento esta desactivado o el
 * contexto no es frontend. Si ya hay una cookie valida se imprime oculto para
 * que assets/cookies.js pueda reutilizarlo (por ejemplo tras clear()).
 */
function velocita_builder_cookie_consent_banner_html() {
	$settings = velocita_builder_cookie_consent_settings();
	if ( empty( $settings['enabled'] ) || ! velocita_builder_cookie_consent_context_allowed() ) {
		return '';
	}

	$has_consent = null !== velocita_builder_cookie_consent_read_cookie();
	$analytics   = ! empty( $settings['categories']['analytics'] );
	$marketing   = ! empty( $settings['categories']['marketing'] );
	$has_prefs   = $analytics || $marketing;
	$position    = 'top' === $settings['position'] ? 'top' : 'bottom';
	$policy_url  = (string) $settings['policyUrl'];
	$policy_text = (string) $settings['policyLabel'];

	ob_start();
	?>
	<div id="velocita-consent" class="vb-consent vb-consent--<?php echo esc_attr( $position ); ?>" role="region" aria-label="<?php echo esc_attr__( 'Consentimiento de cookies', 'velocita-builder' ); ?>" data-vb-consent-banner="1"<?php echo $has_consent ? ' hidden' : ''; ?>>
		<div class="vb-consent__inner">
			<p class="vb-consent__message" id="velocita-consent-message"><?php echo esc_html( $settings['message'] ); ?></p>
			<div class="vb-consent__actions">
				<button type="button" class="vb-consent__button vb-consent__button--primary" data-vb-consent-action="accept"><?php echo esc_html( $settings['acceptLabel'] ); ?></button>
				<button type="button" class="vb-consent__button vb-consent__button--secondary" data-vb-consent-action="reject"><?php echo esc_html( $settings['rejectLabel'] ); ?></button>
				<?php if ( $has_prefs ) : ?>
					<button type="button" class="vb-consent__button vb-consent__button--secondary" data-vb-consent-action="preferences" aria-expanded="false" aria-controls="velocita-consent-preferences"><?php echo esc_html__( 'Preferencias', 'velocita-builder' ); ?></button>
				<?php endif; ?>
				<?php if ( '' !== $policy_url && '' !== $policy_text ) : ?>
					<a class="vb-consent__policy" href="<?php echo esc_url( $policy_url ); ?>"><?php echo esc_html( $policy_text ); ?></a>
				<?php endif; ?>
			</div>
			<?php if ( $has_prefs ) : ?>
				<div class="vb-consent__preferences" id="velocita-consent-preferences" hidden>
					<fieldset>
						<legend><?php echo esc_html__( 'Categorías opcionales', 'velocita-builder' ); ?></legend>
						<?php if ( $analytics ) : ?>
							<label><input type="checkbox" data-vb-consent-category="analytics" value="1" /> <?php echo esc_html__( 'Analítica', 'velocita-builder' ); ?></label>
						<?php endif; ?>
						<?php if ( $marketing ) : ?>
							<label><input type="checkbox" data-vb-consent-category="marketing" value="1" /> <?php echo esc_html__( 'Marketing', 'velocita-builder' ); ?></label>
						<?php endif; ?>
					</fieldset>
					<p class="vb-consent__note"><?php echo esc_html__( 'Las cookies necesarias están siempre activas.', 'velocita-builder' ); ?></p>
					<button type="button" class="vb-consent__button vb-consent__button--primary" data-vb-consent-action="save"><?php echo esc_html__( 'Guardar preferencias', 'velocita-builder' ); ?></button>
				</div>
			<?php endif; ?>
		</div>
	</div>
	<?php
	return (string) ob_get_clean();
}

function velocita_builder_cookie_consent_css() {
	$settings = velocita_builder_cookie_consent_settings();
	if ( empty( $settings['enabled'] ) || ! velocita_builder_cookie_consent_context_allowed() ) {
		return '';
	}
	return '<style id="velocita-consent-css">'
		. '.vb-consent{position:fixed;left:0;right:0;z-index:99999;background:#0f172a;color:#f8fafc;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:14px;line-height:1.5;box-shadow:0 -8px 30px rgba(15,23,42,.18);}'
		. '.vb-consent[hidden]{display:none !important;}'
		. '.vb-consent--bottom{bottom:0;}'
		. '.vb-consent--top{top:0;box-shadow:0 8px 30px rgba(15,23,42,.18);}'
		. '.vb-consent__inner{max-width:1100px;margin:0 auto;padding:16px 20px;display:flex;flex-wrap:wrap;align-items:center;gap:12px 18px;}'
		. '.vb-consent__message{margin:0;flex:1 1 320px;max-width:640px;color:inherit;}'
		. '.vb-consent__actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;}'
		. '.vb-consent__button{appearance:none;font:inherit;font-weight:600;cursor:pointer;border:1px solid transparent;border-radius:8px;padding:9px 16px;line-height:1.2;}'
		. '.vb-consent__button--primary{background:var(--velocita-primary,#4f46e5);border-color:var(--velocita-primary,#4f46e5);color:#fff;}'
		. '.vb-consent__button--secondary{background:transparent;border-color:#475569;color:#f8fafc;}'
		. '.vb-consent__button:hover{filter:brightness(1.08);}'
		. '.vb-consent__policy{color:#c7d2fe;font-size:13px;text-decoration:underline;}'
		. '.vb-consent__preferences{flex:1 1 100%;border-top:1px solid #1e293b;padding-top:12px;}'
		. '.vb-consent__preferences[hidden]{display:none !important;}'
		. '.vb-consent__preferences fieldset{border:0;margin:0 0 8px;padding:0;display:flex;flex-wrap:wrap;gap:8px 18px;}'
		. '.vb-consent__preferences legend{padding:0;margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#cbd5e1;}'
		. '.vb-consent__preferences label{display:inline-flex;align-items:center;gap:6px;}'
		. '.vb-consent__note{margin:0 0 10px;font-size:12px;color:#cbd5e1;}'
		. '.vb-consent :focus-visible{outline:2px solid #a5b4fc;outline-offset:2px;}'
		. '@media(max-width:640px){.vb-consent__inner{padding:14px;}.vb-consent__button{flex:1 1 auto;}}'
		. '</style>' . "\n";
}

function velocita_builder_cookie_consent_print_css() {
	static $printed = false;
	if ( $printed ) {
		return;
	}
	$printed = true;
	echo velocita_builder_cookie_consent_css();
}

add_action( 'wp_head', 'velocita_builder_cookie_consent_print_css', 97 );

function velocita_builder_cookie_consent_print_banner() {
	static $printed = false;
	if ( $printed ) {
		return;
	}
	$printed = true;
	echo velocita_builder_cookie_consent_banner_html();
}

add_action( 'wp_footer', 'velocita_builder_cookie_consent_print_banner', 5 );

function velocita_builder_cookie_consent_enqueue() {
	$settings = velocita_builder_cookie_consent_settings();
	if ( empty( $settings['enabled'] ) || ! velocita_builder_cookie_consent_context_allowed() ) {
		return;
	}

	$path    = VELOCITA_BUILDER_DIR . 'assets/cookies.js';
	$version = file_exists( $path ) ? filemtime( $path ) : '1.0.0';
	wp_enqueue_script(
		'velocita-consent',
		VELOCITA_BUILDER_URL . 'assets/cookies.js',
		array(),
		$version,
		true
	);
	wp_localize_script(
		'velocita-consent',
		'velocitaConsentConfig',
		array(
			'version'    => velocita_builder_cookie_consent_version(),
			'cookieName' => velocita_builder_cookie_consent_cookie_name(),
			'expiryDays' => (int) $settings['expiryDays'],
			'categories' => array(
				'analytics' => ! empty( $settings['categories']['analytics'] ),
				'marketing' => ! empty( $settings['categories']['marketing'] ),
			),
		)
	);
}

add_action( 'wp_enqueue_scripts', 'velocita_builder_cookie_consent_enqueue', 20 );
