<?php
/**
 * Velocita Builder - custom-code
 *
 * Modulo extraido de velocita-builder.php. No editar el bootstrap para
 * cambios de logica: cada seccion vive aqui.
 */

/* ==========================================================================
   P1-08 CUSTOM CODE OUTPUT (global + per page)
   ========================================================================== */

function velocita_builder_custom_js_markup( $js, $id ) {
	$js = (string) $js;
	if ( '' === trim( $js ) ) {
		return '';
	}
	$js = str_ireplace( '</script', '<\/script', $js );
	return '<script id="' . esc_attr( $id ) . '">' . "\n" . $js . "\n" . '</script>' . "\n";
}

function velocita_builder_custom_css_markup( $css, $id ) {
	$css = (string) $css;
	if ( '' === trim( $css ) ) {
		return '';
	}
	$css = str_ireplace( '</style', '<\/style', $css );
	return '<style id="' . esc_attr( $id ) . '">' . "\n" . $css . "\n" . '</style>' . "\n";
}

/* ==========================================================================
   P1-12 PAGE TRANSITIONS
   ========================================================================== */

function velocita_builder_get_page_transition_settings() {
	$design = velocita_builder_get_design_system();
	$defaults = velocita_builder_design_system_defaults();
	$stored = isset( $design['site']['pageTransition'] ) && is_array( $design['site']['pageTransition'] )
		? $design['site']['pageTransition']
		: $defaults['site']['pageTransition'];
	$style = isset( $stored['style'] ) ? sanitize_key( $stored['style'] ) : 'fade';
	if ( ! in_array( $style, array( 'fade', 'slide', 'scale', 'blur', 'wipe' ), true ) ) {
		$style = 'fade';
	}
	$duration = isset( $stored['duration'] ) ? intval( $stored['duration'] ) : 500;
	$duration = max( 100, min( 3000, $duration ) );
	return array(
		'enabled'  => ! empty( $stored['enabled'] ),
		'style'    => $style,
		'duration' => $duration,
		'entry'    => ! isset( $stored['entry'] ) || ! empty( $stored['entry'] ),
		'exit'     => ! isset( $stored['exit'] ) || ! empty( $stored['exit'] ),
	);
}

function velocita_builder_page_transition_css() {
	$settings = velocita_builder_get_page_transition_settings();
	if ( empty( $settings['enabled'] ) ) {
		return '';
	}
	$duration = intval( $settings['duration'] );
	return '<style id="velocita-page-transition-css">
html{--vb-page-transition-duration:' . $duration . 'ms;}
html.vb-transition-enter body,html.vb-transition-exit body{animation-duration:var(--vb-page-transition-duration);animation-timing-function:cubic-bezier(.4,0,.2,1);animation-fill-mode:both;backface-visibility:hidden;}
html.vb-transition-enter.vb-transition-style-fade body{animation-name:vbPageEnterFade;}
html.vb-transition-exit.vb-transition-style-fade body{animation-name:vbPageExitFade;}
html.vb-transition-enter.vb-transition-style-slide body{animation-name:vbPageEnterSlide;}
html.vb-transition-exit.vb-transition-style-slide body{animation-name:vbPageExitSlide;}
html.vb-transition-enter.vb-transition-style-scale body{animation-name:vbPageEnterScale;}
html.vb-transition-exit.vb-transition-style-scale body{animation-name:vbPageExitScale;}
html.vb-transition-enter.vb-transition-style-blur body{animation-name:vbPageEnterBlur;}
html.vb-transition-exit.vb-transition-style-blur body{animation-name:vbPageExitBlur;}
html.vb-transition-enter.vb-transition-style-wipe body{animation-name:vbPageEnterWipe;}
html.vb-transition-exit.vb-transition-style-wipe body{animation-name:vbPageExitWipe;}
@keyframes vbPageEnterFade{from{opacity:0}to{opacity:1}}
@keyframes vbPageExitFade{from{opacity:1}to{opacity:0}}
@keyframes vbPageEnterSlide{from{opacity:0;transform:translate3d(0,28px,0)}to{opacity:1;transform:none}}
@keyframes vbPageExitSlide{from{opacity:1;transform:none}to{opacity:0;transform:translate3d(0,-22px,0)}}
@keyframes vbPageEnterScale{from{opacity:0;transform:scale(.965)}to{opacity:1;transform:none}}
@keyframes vbPageExitScale{from{opacity:1;transform:none}to{opacity:0;transform:scale(1.02)}}
@keyframes vbPageEnterBlur{from{opacity:0;filter:blur(10px)}to{opacity:1;filter:blur(0)}}
@keyframes vbPageExitBlur{from{opacity:1;filter:blur(0)}to{opacity:0;filter:blur(10px)}}
@keyframes vbPageEnterWipe{from{clip-path:inset(0 0 0 100%);opacity:1}to{clip-path:inset(0 0 0 0);opacity:1}}
@keyframes vbPageExitWipe{from{clip-path:inset(0 0 0 0);opacity:1}to{clip-path:inset(0 100% 0 0);opacity:1}}
@media(prefers-reduced-motion:reduce){html.vb-transition-enter body,html.vb-transition-exit body{animation:none !important;}}
</style>' . "\n";
}

function velocita_builder_page_transition_boot() {
	$settings = velocita_builder_get_page_transition_settings();
	if ( empty( $settings['enabled'] ) || empty( $settings['entry'] ) ) {
		return;
	}
	$config = array(
		'style'    => $settings['style'],
		'duration' => intval( $settings['duration'] ),
	);
	echo '<script id="velocita-page-transition-boot">(function(){var c=' . wp_json_encode( $config ) . ';var h=document.documentElement;if(!h)return;try{if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;}catch(e){}h.classList.add("vb-transition-style-"+c.style);h.classList.add("vb-transition-enter");window.setTimeout(function(){h.classList.remove("vb-transition-enter");},c.duration+80);})();</script>' . "\n";
}

function velocita_builder_print_page_transitions() {
	if ( is_admin() || is_feed() ) {
		return;
	}
	echo velocita_builder_page_transition_css();
	velocita_builder_page_transition_boot();
}
add_action( 'wp_head', 'velocita_builder_print_page_transitions', 98 );

function velocita_builder_enqueue_page_transitions() {
	if ( is_admin() ) {
		return;
	}
	$settings = velocita_builder_get_page_transition_settings();
	if ( empty( $settings['enabled'] ) || ( empty( $settings['entry'] ) && empty( $settings['exit'] ) ) ) {
		return;
	}
	$path = VELOCITA_BUILDER_DIR . 'assets/page-transitions.js';
	$version = file_exists( $path ) ? filemtime( $path ) : '1.0.0';
	wp_enqueue_script(
		'velocita-page-transitions',
		VELOCITA_BUILDER_URL . 'assets/page-transitions.js',
		array(),
		$version,
		true
	);
	wp_localize_script( 'velocita-page-transitions', 'velocitaPageTransition', $settings );
}
add_action( 'wp_enqueue_scripts', 'velocita_builder_enqueue_page_transitions', 20 );

