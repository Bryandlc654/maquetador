<?php
/**
 * Velocity Builder - features/popups
 *
 * Popup builder: tipo de contenido, disparadores, segmentacion y render.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// Register velocita_popup CPT
function velocita_builder_register_popup_cpt() {
	register_post_type( 'velocita_popup', array(
		'labels' => array( 'name' => 'Popups', 'singular_name' => 'Popup' ),
		'public' => false, 'show_ui' => true, 'show_in_menu' => 'velocity-builder',
		'capability_type' => 'post', 'supports' => array( 'title' ),
	) );
}

add_action( 'init', 'velocita_builder_register_popup_cpt', 11 );

// Cached list of enabled popups (shared by asset detection and footer render).
function velocita_builder_get_active_popups() {
	static $popups = null;
	if ( $popups !== null ) {
		return $popups;
	}
	if ( is_admin() ) {
		$popups = array();
		return $popups;
	}
	// Limite explicito: los popups activos se resuelven en el footer. Sitios con
	// mas popups pueden ampliarlo con el filtro; los que excedan el limite no
	// se imprimen (evita cargar el sitio completo en cada request).
	$popups_limit = max( 1, min( 200, (int) apply_filters( 'velocita_builder_active_popups_limit', 50 ) ) );
	$popups = get_posts( array(
		'post_type'      => 'velocita_popup',
		'posts_per_page' => $popups_limit,
		'post_status'    => 'publish',
		'meta_key'       => '_velocita_popup_enabled',
		'meta_value'     => '1',
		'orderby'        => 'date',
		'order'          => 'DESC',
		'no_found_rows'  => true,
	) );
	return $popups;
}

/**
 * P1-03: rough server-side device detection for popup targeting.
 */
function velocita_builder_popup_detect_device() {
	$ua = isset( $_SERVER['HTTP_USER_AGENT'] ) ? strtolower( wp_unslash( $_SERVER['HTTP_USER_AGENT'] ) ) : '';
	if ( preg_match( '/ipad|tablet|playbook|silk|android(?!.*mobile)/i', $ua ) ) {
		return 'tablet';
	}
	if ( function_exists( 'wp_is_mobile' ) && wp_is_mobile() ) {
		return 'mobile';
	}
	if ( preg_match( '/mobile|iphone|ipod|android/i', $ua ) ) {
		return 'mobile';
	}
	return 'desktop';
}

function velocita_builder_popup_token_matches( $value, $haystack ) {
	$value = trim( (string) $value );
	if ( '' === $value ) {
		return true;
	}
	$haystack = strtolower( (string) $haystack );
	foreach ( explode( ',', $value ) as $needle ) {
		$needle = strtolower( trim( $needle ) );
		if ( '' !== $needle && false !== strpos( $haystack, $needle ) ) {
			return true;
		}
	}
	return false;
}

function velocita_builder_popup_matches_url( $rule, $value ) {
	$rule = $rule ?: 'all';
	if ( 'all' === $rule ) {
		return true;
	}
	$value = trim( (string) $value );
	if ( '' === $value ) {
		return true;
	}

	$uri  = isset( $_SERVER['REQUEST_URI'] ) ? wp_unslash( $_SERVER['REQUEST_URI'] ) : '/';
	$path = parse_url( $uri, PHP_URL_PATH );
	$path = $path ? $path : '/';
	$full = home_url( $path );

	if ( 'contains' === $rule || 'not_contains' === $rule ) {
		$hay   = strtolower( $uri . ' ' . $path . ' ' . $full );
		$match = false;
		foreach ( explode( ',', $value ) as $needle ) {
			$needle = strtolower( trim( $needle ) );
			if ( '' !== $needle && false !== strpos( $hay, $needle ) ) {
				$match = true;
				break;
			}
		}
		return 'not_contains' === $rule ? ! $match : $match;
	}

	$value_path = parse_url( $value, PHP_URL_PATH );
	$value_path = $value_path ? $value_path : $value;
	$value_query = parse_url( $value, PHP_URL_QUERY );
	if ( null !== $value_query ) {
		$current_query = parse_url( $uri, PHP_URL_QUERY );
		if ( $current_query !== $value_query ) {
			return false;
		}
	}
	$current    = untrailingslashit( $path );
	$target     = untrailingslashit( '/' . ltrim( $value_path, '/' ) );
	return $current === $target
		|| untrailingslashit( $uri ) === untrailingslashit( $value )
		|| untrailingslashit( $full ) === untrailingslashit( $value );
}

function velocita_builder_popup_get_position( $cfg ) {
	$allowed = array( 'center', 'top_bar', 'bottom_bar', 'slide_in', 'fullscreen', 'fly_in' );
	$position = isset( $cfg['position'] ) ? sanitize_key( $cfg['position'] ) : 'center';
	return in_array( $position, $allowed, true ) ? $position : 'center';
}

function velocita_builder_popup_get_animation( $cfg ) {
	$allowed = array( 'fade', 'slideUp', 'slideDown', 'slideLeft', 'slideRight', 'zoom', 'none' );
	$animation = isset( $cfg['animation'] ) ? sanitize_text_field( $cfg['animation'] ) : 'fade';
	return in_array( $animation, $allowed, true ) ? $animation : 'fade';
}

/**
 * P1-03: server-side targeting rules (URL, device, visitor, referrer, UTM and schedule).
 */
function velocita_builder_popup_passes_targeting( $cfg ) {
	if ( ! is_array( $cfg ) ) {
		$cfg = array();
	}

	if ( ! velocita_builder_popup_matches_url( $cfg['urlRule'] ?? 'all', $cfg['urlValue'] ?? '' ) ) {
		return false;
	}

	$device_rule = $cfg['deviceRule'] ?? 'all';
	if ( 'all' !== $device_rule && velocita_builder_popup_detect_device() !== $device_rule ) {
		return false;
	}

	$visitor_rule = $cfg['visitorRule'] ?? 'all';
	if ( 'logged_in' === $visitor_rule && ! is_user_logged_in() ) {
		return false;
	}
	if ( 'logged_out' === $visitor_rule && is_user_logged_in() ) {
		return false;
	}

	$referrer_rule = $cfg['referrerRule'] ?? 'all';
	if ( 'all' !== $referrer_rule ) {
		$referrer = isset( $_SERVER['HTTP_REFERER'] ) ? wp_unslash( $_SERVER['HTTP_REFERER'] ) : '';
		if ( '' === $referrer ) {
			return false;
		}
		$match = velocita_builder_popup_token_matches( $cfg['referrerValue'] ?? '', $referrer );
		if ( 'not_contains' === $referrer_rule ) {
			$match = ! $match;
		}
		if ( ! $match ) {
			return false;
		}
	}

	$utm_map = array(
		'utmSource'   => 'utm_source',
		'utmMedium'   => 'utm_medium',
		'utmCampaign' => 'utm_campaign',
	);
	foreach ( $utm_map as $key => $param ) {
		if ( empty( $cfg[ $key ] ) ) {
			continue;
		}
		$actual = isset( $_GET[ $param ] ) ? sanitize_text_field( wp_unslash( $_GET[ $param ] ) ) : '';
		if ( ! velocita_builder_popup_token_matches( $cfg[ $key ], $actual ) ) {
			return false;
		}
	}

	$now = current_time( 'Y-m-d\TH:i' );
	if ( ! empty( $cfg['startDate'] ) && $now < $cfg['startDate'] ) {
		return false;
	}
	if ( ! empty( $cfg['endDate'] ) && $now > $cfg['endDate'] ) {
		return false;
	}

	return true;
}

function velocita_builder_popup_print_styles() {
	static $printed = false;
	if ( $printed ) {
		return;
	}
	$printed = true;
	echo <<<'CSS'
<style id="velocita-popup-css">
.velocita-popup{position:fixed;z-index:99999;display:none;box-sizing:border-box;margin:0;padding:0;}
.velocita-popup *{box-sizing:border-box;}
.velocita-popup-inner{position:relative;background:#fff;max-height:90vh;overflow:auto;box-shadow:0 20px 60px rgba(15,23,42,.28);transition:opacity .35s ease,transform .35s ease;max-width:90vw;border-radius:16px;}
.velocita-popup-close{position:absolute;top:8px;inset-inline-end:12px;background:none;border:0;font-size:24px;line-height:1;cursor:pointer;z-index:5;color:#94a3b8;padding:4px;}
.velocita-popup-close:hover{color:#1e293b;}
.velocita-popup-pos-center{inset:0;align-items:center;justify-content:center;padding:20px;background:rgba(15,23,42,.62);}
.velocita-popup-pos-center .velocita-popup-inner{width:min(720px,92vw);}
.velocita-popup-pos-fullscreen{inset:0;background:#fff;}
.velocita-popup-pos-fullscreen .velocita-popup-inner{width:100vw;height:100vh;max-width:100vw;max-height:100vh;border-radius:0;box-shadow:none;}
.velocita-popup-pos-top_bar{top:0;inset-inline:0;}
.velocita-popup-pos-top_bar .velocita-popup-inner{width:100%;max-width:100%;max-height:80vh;border-radius:0 0 14px 14px;}
.velocita-popup-pos-bottom_bar{bottom:0;inset-inline:0;}
.velocita-popup-pos-bottom_bar .velocita-popup-inner{width:100%;max-width:100%;max-height:80vh;border-radius:14px 14px 0 0;}
.velocita-popup-pos-slide_in{top:0;inset-inline-end:0;bottom:0;background:rgba(15,23,42,.32);}
.velocita-popup-pos-slide_in .velocita-popup-inner{width:min(440px,100vw);height:100%;max-height:100%;border-radius:16px 0 0 16px;}
.velocita-popup-pos-fly_in{bottom:24px;inset-inline-end:24px;}
.velocita-popup-pos-fly_in .velocita-popup-inner{width:min(380px,calc(100vw - 32px));max-height:80vh;border-radius:16px;}
.velocita-popup-pos-top_bar .velocita-popup-inner{transform:translateY(-100%);}
.velocita-popup-pos-bottom_bar .velocita-popup-inner{transform:translateY(100%);}
.velocita-popup-pos-slide_in .velocita-popup-inner{transform:translateX(100%);}
.velocita-popup-pos-fly_in .velocita-popup-inner{opacity:0;transform:translateY(24px);}
.velocita-popup-pos-center .velocita-popup-inner,.velocita-popup-pos-fullscreen .velocita-popup-inner{opacity:0;transform:scale(.96);}
.velocita-popup[data-animation="slideUp"] .velocita-popup-inner{opacity:0;transform:translateY(32px);}
.velocita-popup[data-animation="slideDown"] .velocita-popup-inner{opacity:0;transform:translateY(-32px);}
.velocita-popup[data-animation="slideLeft"] .velocita-popup-inner{opacity:0;transform:translateX(32px);}
.velocita-popup[data-animation="slideRight"] .velocita-popup-inner{opacity:0;transform:translateX(-32px);}
.velocita-popup[data-animation="zoom"] .velocita-popup-inner{opacity:0;transform:scale(.86);}
.velocita-popup[data-animation="none"] .velocita-popup-inner{transition:none;}
.velocita-popup.is-open .velocita-popup-inner{opacity:1;transform:none;}
html.velocita-popup-open,html.velocita-popup-open body{overflow:hidden;}
.velocita-popup-inner .vb-el-home-hero,.velocita-popup-inner section{max-width:100%;}
@media(max-width:782px){
  .velocita-popup-pos-center{padding:12px;}
  .velocita-popup-pos-center .velocita-popup-inner{width:96vw;max-height:88vh;}
  .velocita-popup-pos-slide_in .velocita-popup-inner{width:100vw;border-radius:0;}
  .velocita-popup-pos-fly_in{bottom:0;inset-inline:0;}
  .velocita-popup-pos-fly_in .velocita-popup-inner{width:100vw;border-radius:16px 16px 0 0;}
}
</style>
CSS;
}

function velocita_builder_popup_print_script() {
	static $printed = false;
	if ( $printed ) {
		return;
	}
	$printed = true;
	echo <<<'JS'
<script id="velocita-popup-js">(function(){
	function device(){var w=window.innerWidth||document.documentElement.clientWidth;if(w<=480)return "mobile";if(w<=1024)return "tablet";return "desktop";}
	function sget(k){try{return sessionStorage.getItem(k);}catch(e){return null;}}
	function sset(k,v){try{sessionStorage.setItem(k,v);}catch(e){}}
	function lget(k){try{return localStorage.getItem(k);}catch(e){return null;}}
	function lset(k,v){try{localStorage.setItem(k,v);}catch(e){}}
	function frequencyOk(pop){var f=pop.dataset.frequency||"session",key="vp_"+pop.id;if(f==="always")return true;if(f==="session")return !sget(key);if(f==="impressions"){var n=parseInt(sget(key)||"0",10)||0;return n<(parseInt(pop.dataset.maxImpressions||"1",10)||1);}var days=f==="days"?(parseInt(pop.dataset.cookieDays||"7",10)||7):(parseInt(f,10)||0);if(!days)return true;var until=parseInt(lget(key)||"0",10)||0;return !until||Date.now()>until;}
	function mark(pop){var f=pop.dataset.frequency||"session",key="vp_"+pop.id;if(f==="session"){sset(key,"1");}else if(f==="impressions"){sset(key,String((parseInt(sget(key)||"0",10)||0)+1));}else if(f==="days"){lset(key,String(Date.now()+(parseInt(pop.dataset.cookieDays||"7",10)||7)*864e5));}else if(/^\d+$/.test(f)){lset(key,String(Date.now()+(parseInt(f,10)||0)*864e5));}}
	function show(pop){if(pop.dataset.open==="1")return;pop.dataset.open="1";pop.setAttribute("aria-hidden","false");var pos=pop.dataset.position||"center";pop.style.display=(pos==="center"||pos==="fullscreen")?"flex":"block";requestAnimationFrame(function(){pop.classList.add("is-open");});setTimeout(function(){pop.classList.add("is-open");},60);if(pos==="center"||pos==="fullscreen")document.documentElement.classList.add("velocita-popup-open");mark(pop);var btn=pop.querySelector(".velocita-popup-close");if(btn){try{btn.focus({preventScroll:true});}catch(e){}}var ac=parseInt(pop.dataset.autoClose||"0",10)||0;if(ac>0)setTimeout(function(){close(pop);},ac*1000);}
	function close(pop){if(pop.dataset.open!=="1")return;pop.classList.remove("is-open");pop.dataset.open="0";setTimeout(function(){pop.style.display="none";pop.setAttribute("aria-hidden","true");if(!document.querySelector('.velocita-popup[data-open="1"]'))document.documentElement.classList.remove("velocita-popup-open");},360);}
	function bind(pop){if(!frequencyOk(pop)){pop.remove();return;}var rule=pop.dataset.deviceRule||"all";if(rule!=="all"&&rule!==device()){pop.remove();return;}var t=pop.dataset.trigger||"load",d=parseInt(pop.dataset.delay||"0",10)||0,s=parseInt(pop.dataset.scroll||"50",10)||50,sel=pop.dataset.clickSelector||".open-popup-btn, .open-popup, [data-open-popup]",inactivity=parseInt(pop.dataset.inactivity||"30",10)||30,ac=parseInt(pop.dataset.autoClose||"0",10)||0,closeOverlay=pop.dataset.closeOverlay!=="0",closeEsc=pop.dataset.closeEsc!=="0";var closeBtn=pop.querySelector(".velocita-popup-close");if(closeBtn)closeBtn.addEventListener("click",function(e){e.preventDefault();close(pop);});if(closeOverlay){pop.addEventListener("click",function(e){if(e.target===pop)close(pop);});}if(closeEsc){document.addEventListener("keydown",function(e){if(e.key==="Escape"&&pop.dataset.open==="1")close(pop);});}if(t==="load"){setTimeout(function(){show(pop);},d*1000);}else if(t==="scroll"){var scrolled=false;function onScroll(){if(scrolled)return;var doc=document.documentElement;var max=Math.max(1,(doc.scrollHeight||document.body.scrollHeight)-window.innerHeight);var pct=((window.scrollY||window.pageYOffset||0)/max)*100;if(pct>=s){scrolled=true;show(pop);}}window.addEventListener("scroll",onScroll,{passive:true});onScroll();}else if(t==="exit"){var shown=false;document.addEventListener("mouseout",function(e){if(!shown&&e.clientY<=0){shown=true;show(pop);}});}else if(t==="click"){document.addEventListener("click",function(e){if(pop.dataset.open==="1")return;var target=e.target;if(!target||!target.closest)return;try{if(target.closest(sel)){e.preventDefault();show(pop);}}catch(err){}});}else if(t==="inactivity"){var timer=null;function reset(){clearTimeout(timer);timer=setTimeout(function(){if(pop.dataset.open!=="1")show(pop);},inactivity*1000);}["mousemove","keydown","scroll","click","touchstart"].forEach(function(ev){document.addEventListener(ev,reset,{passive:true});});reset();}else{setTimeout(function(){show(pop);},d*1000);}}
	window.velocitaOpenPopup=function(id){var pop=document.getElementById("velocita-popup-"+String(id||""));if(!pop)return false;show(pop);return true;};
	window.velocitaClosePopup=function(id){var pop=document.getElementById("velocita-popup-"+String(id||""));if(!pop)return false;close(pop);return true;};
	document.querySelectorAll(".velocita-popup").forEach(bind);
})();</script>
JS;
}

// Inject popup HTML + lightweight JS on frontend
function velocita_builder_inject_popups() {
	if ( is_admin() ) {
		return;
	}
	$popups = velocita_builder_get_active_popups();
	if ( empty( $popups ) ) {
		return;
	}

	$rendered = array();
	foreach ( $popups as $popup ) {
		$triggers_json = get_post_meta( $popup->ID, '_velocita_popup_triggers', true );
		$triggers_cfg  = ! empty( $triggers_json ) ? velocita_builder_decode_json_value( $triggers_json ) : array();
		if ( ! velocita_builder_popup_passes_targeting( $triggers_cfg ) ) {
			continue;
		}

		// Legacy page targeting remains supported.
		$show_pages = get_post_meta( $popup->ID, '_velocita_popup_pages', true ) ?: 'all';
		if ( 'home' === $show_pages && ! is_front_page() ) { continue; }
		if ( 'posts' === $show_pages && ! is_single() ) { continue; }
		if ( 'pages' === $show_pages && ! is_page() ) { continue; }

		$elements_json = get_post_meta( $popup->ID, '_velocita_elements_json', true );
		if ( empty( $elements_json ) ) {
			continue;
		}
		$elements = velocita_builder_decode_json_value( $elements_json );
		if ( empty( $elements ) ) {
			continue;
		}

		$trigger        = ! empty( $triggers_cfg['triggerType'] ) ? sanitize_key( $triggers_cfg['triggerType'] ) : ( get_post_meta( $popup->ID, '_velocita_popup_trigger', true ) ?: 'load' );
		$delay          = isset( $triggers_cfg['delaySeconds'] ) ? intval( $triggers_cfg['delaySeconds'] ) : intval( get_post_meta( $popup->ID, '_velocita_popup_delay', true ) ?: 0 );
		$scroll         = isset( $triggers_cfg['scrollPercentage'] ) ? intval( $triggers_cfg['scrollPercentage'] ) : intval( get_post_meta( $popup->ID, '_velocita_popup_scroll', true ) ?: 50 );
		$click_selector = ! empty( $triggers_cfg['clickSelector'] ) ? $triggers_cfg['clickSelector'] : '.open-popup-btn, .open-popup, [data-open-popup]';
		$inactivity     = isset( $triggers_cfg['inactivitySeconds'] ) ? intval( $triggers_cfg['inactivitySeconds'] ) : 30;
		$frequency      = ! empty( $triggers_cfg['frequency'] ) ? $triggers_cfg['frequency'] : ( get_post_meta( $popup->ID, '_velocita_popup_frequency', true ) ?: 'session' );
		$cookie_days    = isset( $triggers_cfg['cookieDays'] ) ? intval( $triggers_cfg['cookieDays'] ) : 7;
		$max_impr       = isset( $triggers_cfg['maxImpressions'] ) ? intval( $triggers_cfg['maxImpressions'] ) : 1;
		$position       = velocita_builder_popup_get_position( $triggers_cfg );
		$animation      = velocita_builder_popup_get_animation( $triggers_cfg );
		$auto_close     = isset( $triggers_cfg['autoCloseSeconds'] ) ? intval( $triggers_cfg['autoCloseSeconds'] ) : intval( get_post_meta( $popup->ID, '_velocita_popup_auto_close', true ) ?: 0 );
		$close_overlay  = ! isset( $triggers_cfg['closeOnOverlay'] ) || ! empty( $triggers_cfg['closeOnOverlay'] );
		$close_esc      = ! isset( $triggers_cfg['closeOnEsc'] ) || ! empty( $triggers_cfg['closeOnEsc'] );
		$device_rule    = $triggers_cfg['deviceRule'] ?? 'all';

		$html       = velocita_builder_render_elements( $elements, $popup->ID );
		$style_html = velocita_builder_loop_item_style_markup( $popup->ID );
		$rendered[] = array(
			'id'            => $popup->ID,
			'html'          => $html,
			'style'         => $style_html,
			'trigger'       => $trigger,
			'delay'         => $delay,
			'scroll'        => $scroll,
			'inactivity'    => $inactivity,
			'clickSelector' => $click_selector,
			'frequency'     => $frequency,
			'cookieDays'    => $cookie_days,
			'maxImpressions'=> $max_impr,
			'position'      => $position,
			'animation'     => $animation,
			'autoClose'     => $auto_close,
			'closeOverlay'  => $close_overlay ? '1' : '0',
			'closeEsc'      => $close_esc ? '1' : '0',
			'deviceRule'    => $device_rule,
		);
	}

	if ( empty( $rendered ) ) {
		return;
	}

	velocita_builder_popup_print_styles();
	foreach ( $rendered as $popup_data ) {
		echo $popup_data['style'];
		echo '<div class="velocita-popup velocita-popup-pos-' . esc_attr( $popup_data['position'] ) . '"'
			. ' id="velocita-popup-' . esc_attr( $popup_data['id'] ) . '"'
			. ' role="dialog" aria-modal="true" aria-hidden="true" style="display:none"'
			. ' data-trigger="' . esc_attr( $popup_data['trigger'] ) . '"'
			. ' data-delay="' . intval( $popup_data['delay'] ) . '"'
			. ' data-scroll="' . intval( $popup_data['scroll'] ) . '"'
			. ' data-inactivity="' . intval( $popup_data['inactivity'] ) . '"'
			. ' data-click-selector="' . esc_attr( $popup_data['clickSelector'] ) . '"'
			. ' data-frequency="' . esc_attr( $popup_data['frequency'] ) . '"'
			. ' data-cookie-days="' . intval( $popup_data['cookieDays'] ) . '"'
			. ' data-max-impressions="' . intval( $popup_data['maxImpressions'] ) . '"'
			. ' data-position="' . esc_attr( $popup_data['position'] ) . '"'
			. ' data-animation="' . esc_attr( $popup_data['animation'] ) . '"'
			. ' data-auto-close="' . intval( $popup_data['autoClose'] ) . '"'
			. ' data-close-overlay="' . esc_attr( $popup_data['closeOverlay'] ) . '"'
			. ' data-close-esc="' . esc_attr( $popup_data['closeEsc'] ) . '"'
			. ' data-device-rule="' . esc_attr( $popup_data['deviceRule'] ) . '">';
		echo '<div class="velocita-popup-inner">';
		echo '<button type="button" class="velocita-popup-close" aria-label="Cerrar popup">&times;</button>';
		echo $popup_data['html'];
		echo '</div></div>';
	}
	velocita_builder_popup_print_script();
}

add_action( 'wp_footer', 'velocita_builder_inject_popups', 999 );

// Motion Effects IntersectionObserver script for viewport animations
function velocita_builder_motion_effects_script() {
	if ( is_admin() ) return;
	if ( ! velocita_builder_context_has_viewport_animation() ) return;
	echo '<script>(function(){/* P1-11: entrance viewport gestionado por assets/motion.js */})();</script>';
}

function velocita_builder_popup_meta_box() {
	add_meta_box( 'velocita_popup_settings', 'Configuracion del Popup', function($post) {
		$trigger   = get_post_meta( $post->ID, '_velocita_popup_trigger', true ) ?: 'load';
		$delay     = get_post_meta( $post->ID, '_velocita_popup_delay', true ) ?: '0';
		$scroll    = get_post_meta( $post->ID, '_velocita_popup_scroll', true ) ?: '50';
		$enabled   = get_post_meta( $post->ID, '_velocita_popup_enabled', true ) ?: '1';
		$animation = get_post_meta( $post->ID, '_velocita_popup_animation', true ) ?: 'fade';
		$frequency = get_post_meta( $post->ID, '_velocita_popup_frequency', true ) ?: '7';
		$auto_close = get_post_meta( $post->ID, '_velocita_popup_auto_close', true ) ?: '0';
		$pages     = get_post_meta( $post->ID, '_velocita_popup_pages', true ) ?: 'all';
		wp_nonce_field( 'velocita_popup_save', 'velocita_popup_nonce' );
		echo '<p><label><input type="checkbox" name="velocita_popup_enabled" value="1" ' . checked( $enabled, '1', false ) . '> <strong>Habilitado</strong></label></p>';
		echo '<hr><p><strong>Trigger</strong></p>';
		echo '<p><label>Activacion: <select name="velocita_popup_trigger">';
		foreach ( array( 'load' => 'Al cargar la pagina', 'exit' => 'Intencion de salida', 'scroll' => 'Scroll (%)', 'inactivity' => 'Inactividad (seg)' ) as $v => $l ) {
			echo '<option value="' . $v . '" ' . selected( $trigger, $v, false ) . '>' . $l . '</option>';
		}
		echo '</select></label></p>';
		echo '<p><label>Retraso / Scroll / Inactividad: <input type="number" name="velocita_popup_delay" value="' . esc_attr( $delay ) . '" min="0" style="width:80px"></label></p>';
		if ( $trigger === 'scroll' ) echo '<p><label>Scroll %: <input type="number" name="velocita_popup_scroll" value="' . esc_attr( $scroll ) . '" min="0" max="100" style="width:80px"></label></p>';
		echo '<hr><p><strong>Animacion</strong></p>';
		echo '<p><select name="velocita_popup_animation">';
		foreach ( array( 'fade' => 'Desvanecer', 'slideUp' => 'Deslizar arriba', 'slideDown' => 'Deslizar abajo', 'zoom' => 'Zoom', 'none' => 'Sin animacion' ) as $v => $l ) {
			echo '<option value="' . $v . '" ' . selected( $animation, $v, false ) . '>' . $l . '</option>';
		}
		echo '</select></p>';
		echo '<hr><p><strong>Frecuencia</strong></p>';
		echo '<p><select name="velocita_popup_frequency">';
		foreach ( array( '0' => 'Siempre (cada visita)', '1' => '1 vez al dia', '7' => '1 vez por semana', '30' => '1 vez al mes', 'session' => '1 vez por sesion' ) as $v => $l ) {
			echo '<option value="' . $v . '" ' . selected( $frequency, $v, false ) . '>' . $l . '</option>';
		}
		echo '</select></p>';
		echo '<p><label>Auto-cerrar (seg): <input type="number" name="velocita_popup_auto_close" value="' . esc_attr( $auto_close ) . '" min="0" style="width:80px"> (0 = manual)</label></p>';
		echo '<hr><p><strong>Mostrar en</strong></p>';
		echo '<p><select name="velocita_popup_pages">';
		foreach ( array( 'all' => 'Todas las paginas', 'home' => 'Solo pagina de inicio', 'posts' => 'Solo entradas del blog', 'pages' => 'Solo paginas' ) as $v => $l ) {
			echo '<option value="' . $v . '" ' . selected( $pages, $v, false ) . '>' . $l . '</option>';
		}
		echo '</select></p>';
	}, 'velocita_popup', 'side' );
}

add_action( 'add_meta_boxes', 'velocita_builder_popup_meta_box' );

function velocita_builder_save_popup_meta( $post_id ) {
	if ( ! isset( $_POST['velocita_popup_nonce'] ) || ! wp_verify_nonce( $_POST['velocita_popup_nonce'], 'velocita_popup_save' ) ) return;
	if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) return;
	if ( ! current_user_can( 'edit_post', $post_id ) ) return;
	update_post_meta( $post_id, '_velocita_popup_enabled', isset( $_POST['velocita_popup_enabled'] ) ? '1' : '0' );
	if ( isset( $_POST['velocita_popup_trigger'] ) ) update_post_meta( $post_id, '_velocita_popup_trigger', sanitize_text_field( $_POST['velocita_popup_trigger'] ) );
	if ( isset( $_POST['velocita_popup_delay'] ) ) update_post_meta( $post_id, '_velocita_popup_delay', intval( $_POST['velocita_popup_delay'] ) );
	if ( isset( $_POST['velocita_popup_scroll'] ) ) update_post_meta( $post_id, '_velocita_popup_scroll', intval( $_POST['velocita_popup_scroll'] ) );
	if ( isset( $_POST['velocita_popup_animation'] ) ) update_post_meta( $post_id, '_velocita_popup_animation', sanitize_text_field( $_POST['velocita_popup_animation'] ) );
	if ( isset( $_POST['velocita_popup_frequency'] ) ) update_post_meta( $post_id, '_velocita_popup_frequency', sanitize_text_field( $_POST['velocita_popup_frequency'] ) );
	if ( isset( $_POST['velocita_popup_auto_close'] ) ) update_post_meta( $post_id, '_velocita_popup_auto_close', intval( $_POST['velocita_popup_auto_close'] ) );
	if ( isset( $_POST['velocita_popup_pages'] ) ) update_post_meta( $post_id, '_velocita_popup_pages', sanitize_text_field( $_POST['velocita_popup_pages'] ) );
}

add_action( 'save_post', 'velocita_builder_save_popup_meta' );

function velocita_builder_sanitize_popup_config( $decoded ) {
	if ( ! is_array( $decoded ) ) {
		return array();
	}
	$allowed_triggers   = array( 'load', 'scroll', 'exit', 'click', 'inactivity' );
	$allowed_frequency  = array( 'always', 'session', 'days', 'impressions' );
	$allowed_positions  = array( 'center', 'top_bar', 'bottom_bar', 'slide_in', 'fullscreen', 'fly_in' );
	$allowed_devices    = array( 'all', 'desktop', 'tablet', 'mobile' );
	$allowed_visitors   = array( 'all', 'logged_in', 'logged_out' );
	$allowed_url_rules  = array( 'all', 'contains', 'exact', 'not_contains' );
	$allowed_animations = array( 'fade', 'slideUp', 'slideDown', 'slideLeft', 'slideRight', 'zoom', 'none' );
	$date_pattern       = '/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/';

	$start_date = sanitize_text_field( $decoded['startDate'] ?? '' );
	$end_date   = sanitize_text_field( $decoded['endDate'] ?? '' );
	if ( ! preg_match( $date_pattern, $start_date ) ) { $start_date = ''; }
	if ( ! preg_match( $date_pattern, $end_date ) ) { $end_date = ''; }

	return array(
		'triggerType'       => in_array( $decoded['triggerType'] ?? '', $allowed_triggers, true ) ? $decoded['triggerType'] : 'load',
		'delaySeconds'      => min( 3600, max( 0, intval( $decoded['delaySeconds'] ?? 3 ) ) ),
		'scrollPercentage'  => min( 100, max( 0, intval( $decoded['scrollPercentage'] ?? 50 ) ) ),
		'clickSelector'     => sanitize_text_field( $decoded['clickSelector'] ?? '.open-popup-btn' ),
		'inactivitySeconds' => min( 3600, max( 1, intval( $decoded['inactivitySeconds'] ?? 30 ) ) ),
		'frequency'         => in_array( $decoded['frequency'] ?? '', $allowed_frequency, true ) ? $decoded['frequency'] : 'session',
		'cookieDays'        => min( 365, max( 0, intval( $decoded['cookieDays'] ?? 7 ) ) ),
		'maxImpressions'    => min( 100, max( 1, intval( $decoded['maxImpressions'] ?? 1 ) ) ),
		'position'          => in_array( $decoded['position'] ?? '', $allowed_positions, true ) ? $decoded['position'] : 'center',
		'animation'         => in_array( $decoded['animation'] ?? '', $allowed_animations, true ) ? $decoded['animation'] : 'fade',
		'autoCloseSeconds'  => min( 600, max( 0, intval( $decoded['autoCloseSeconds'] ?? 0 ) ) ),
		'closeOnOverlay'    => ! isset( $decoded['closeOnOverlay'] ) || ! empty( $decoded['closeOnOverlay'] ),
		'closeOnEsc'        => ! isset( $decoded['closeOnEsc'] ) || ! empty( $decoded['closeOnEsc'] ),
		'urlRule'           => in_array( $decoded['urlRule'] ?? '', $allowed_url_rules, true ) ? $decoded['urlRule'] : 'all',
		'urlValue'          => sanitize_text_field( $decoded['urlValue'] ?? '' ),
		'deviceRule'        => in_array( $decoded['deviceRule'] ?? '', $allowed_devices, true ) ? $decoded['deviceRule'] : 'all',
		'visitorRule'       => in_array( $decoded['visitorRule'] ?? '', $allowed_visitors, true ) ? $decoded['visitorRule'] : 'all',
		'referrerRule'      => in_array( $decoded['referrerRule'] ?? '', array( 'all', 'contains', 'not_contains' ), true ) ? $decoded['referrerRule'] : 'all',
		'referrerValue'     => sanitize_text_field( $decoded['referrerValue'] ?? '' ),
		'utmSource'         => sanitize_text_field( $decoded['utmSource'] ?? '' ),
		'utmMedium'         => sanitize_text_field( $decoded['utmMedium'] ?? '' ),
		'utmCampaign'       => sanitize_text_field( $decoded['utmCampaign'] ?? '' ),
		'startDate'         => $start_date,
		'endDate'           => $end_date,
	);
}

// AJAX: Save popup triggers config
function velocita_builder_ajax_save_popup_triggers() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	$post_id = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;
	$config  = isset( $_POST['config'] ) ? wp_unslash( $_POST['config'] ) : '{}';

	if ( $post_id <= 0 || ! current_user_can( 'edit_post', $post_id ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para configurar los disparadores del popup.', 'velocity-builder' ) ) );
	}

	$decoded = json_decode( $config, true );
	$clean   = velocita_builder_sanitize_popup_config( $decoded );

	update_post_meta( $post_id, '_velocita_popup_triggers', wp_slash( wp_json_encode( $clean, JSON_UNESCAPED_UNICODE ) ) );

	// Keep legacy meta in sync for the classic WordPress meta box.
	update_post_meta( $post_id, '_velocita_popup_trigger', $clean['triggerType'] );
	update_post_meta( $post_id, '_velocita_popup_delay', $clean['delaySeconds'] );
	update_post_meta( $post_id, '_velocita_popup_scroll', $clean['scrollPercentage'] );
	update_post_meta( $post_id, '_velocita_popup_frequency', $clean['cookieDays'] ?: 'session' );
	update_post_meta( $post_id, '_velocita_popup_animation', $clean['animation'] );

	velocita_builder_log_audit( 'save_popup_triggers', $post_id );
	wp_send_json_success( array( 'message' => __( 'Disparadores guardados correctamente.', 'velocity-builder' ), 'config' => $clean ) );
}

add_action( 'wp_ajax_velocita_save_popup_triggers', 'velocita_builder_ajax_save_popup_triggers' );
