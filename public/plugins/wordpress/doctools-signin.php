<?php
/**
 * Plugin Name: Sign in with DocTools
 * Description: Adds a "Sign in with DocTools" button via shortcode [doctools_signin] or block. OAuth 2.1 + PKCE, no server keys.
 * Version:     1.0.0
 * Author:      DocTools
 * License:     MIT
 *
 * Configure at Settings → DocTools SSO (Client ID, Redirect URI, Scope).
 * Usage in any post/page:  [doctools_signin]
 * Optional attrs:          [doctools_signin label="Continue with DocTools" theme="dark"]
 */

if (!defined('ABSPATH')) exit;

define('DOCTOOLS_SDK_URL', 'https://thedoctools.lovable.app/sdk/signin.js');

/* ---------- Settings page ---------- */
add_action('admin_menu', function () {
    add_options_page('DocTools SSO', 'DocTools SSO', 'manage_options', 'doctools-sso', 'doctools_sso_page');
});
add_action('admin_init', function () {
    register_setting('doctools_sso', 'doctools_client_id');
    register_setting('doctools_sso', 'doctools_redirect_uri');
    register_setting('doctools_sso', 'doctools_scope');
});
function doctools_sso_page() { ?>
    <div class="wrap">
      <h1>Sign in with DocTools</h1>
      <form method="post" action="options.php">
        <?php settings_fields('doctools_sso'); ?>
        <table class="form-table">
          <tr><th>Client ID</th><td><input name="doctools_client_id" value="<?php echo esc_attr(get_option('doctools_client_id')); ?>" class="regular-text" /></td></tr>
          <tr><th>Redirect URI</th><td><input name="doctools_redirect_uri" value="<?php echo esc_attr(get_option('doctools_redirect_uri', home_url('/doctools-callback'))); ?>" class="regular-text" /></td></tr>
          <tr><th>Scope</th><td><input name="doctools_scope" value="<?php echo esc_attr(get_option('doctools_scope', 'openid profile email')); ?>" class="regular-text" /></td></tr>
        </table>
        <?php submit_button(); ?>
      </form>
      <p>Create a client at <code>https://thedoctools.lovable.app/developers/oauth-apps</code>.</p>
    </div>
<?php }

/* ---------- Shortcode ---------- */
add_shortcode('doctools_signin', function ($atts) {
    $atts = shortcode_atts([
        'label'    => 'Sign in with DocTools',
        'theme'    => 'dark',
        'selector' => '',
    ], $atts);
    $client   = esc_attr(get_option('doctools_client_id'));
    $redirect = esc_attr(get_option('doctools_redirect_uri', home_url('/doctools-callback')));
    $scope    = esc_attr(get_option('doctools_scope', 'openid profile email'));
    if (!$client) return '<em>DocTools SSO not configured.</em>';
    $id = 'doctools-signin-' . wp_generate_uuid4();
    ob_start(); ?>
    <div id="<?php echo $id; ?>" data-doctools-theme="<?php echo esc_attr($atts['theme']); ?>"></div>
    <script src="<?php echo esc_url(DOCTOOLS_SDK_URL); ?>"
      data-client-id="<?php echo $client; ?>"
      data-redirect-uri="<?php echo $redirect; ?>"
      data-scope="<?php echo $scope; ?>"
      data-selector="#<?php echo $id; ?>"
      data-label="<?php echo esc_attr($atts['label']); ?>"></script>
    <?php return ob_get_clean();
});
