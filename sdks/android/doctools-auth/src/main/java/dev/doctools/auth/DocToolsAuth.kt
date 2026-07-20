package dev.doctools.auth

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent
import kotlinx.coroutines.CompletableDeferred
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.security.SecureRandom
import android.util.Base64

/**
 * DocTools OAuth 2.1 + PKCE (S256) client for Android.
 *
 * Uses Chrome Custom Tabs (recommended over WebView per RFC 8252) with
 * App Links or a custom-scheme redirect. Never embeds a WebView.
 *
 * Usage:
 *   val auth = DocToolsAuth(
 *       context = applicationContext,
 *       clientId = "dtc_...",
 *       redirectUri = "https://thedoctools.lovable.app/oauth/callback",
 *       scope = "openid profile email"
 *   )
 *   auth.startSignIn(activity)
 *   // In your callback Activity: auth.handleRedirect(intent.data)
 */
class DocToolsAuth(
    private val context: Context,
    private val clientId: String,
    private val redirectUri: String,
    private val scope: String = "openid profile email",
    private val issuer: String = "https://thedoctools.lovable.app"
) {
    data class Tokens(
        val accessToken: String,
        val refreshToken: String?,
        val idToken: String?,
        val expiresIn: Int,
        val scope: String?
    )

    private var codeVerifier: String? = null
    private var state: String? = null
    private var pending: CompletableDeferred<Tokens>? = null

    fun startSignIn(context: Context): CompletableDeferred<Tokens> {
        val verifier = generateVerifier()
        val challenge = s256(verifier)
        val st = randomUrl(32)
        codeVerifier = verifier
        state = st

        val url = Uri.parse("$issuer/oauth-authorize").buildUpon()
            .appendQueryParameter("response_type", "code")
            .appendQueryParameter("client_id", clientId)
            .appendQueryParameter("redirect_uri", redirectUri)
            .appendQueryParameter("scope", scope)
            .appendQueryParameter("state", st)
            .appendQueryParameter("code_challenge", challenge)
            .appendQueryParameter("code_challenge_method", "S256")
            .build()

        val tabs = CustomTabsIntent.Builder().setShowTitle(false).build()
        tabs.intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        tabs.launchUrl(context, url)

        val deferred = CompletableDeferred<Tokens>()
        pending = deferred
        return deferred
    }

    /** Call from the redirect-handling Activity's onCreate/onNewIntent. */
    suspend fun handleRedirect(uri: Uri?): Tokens {
        val deferred = pending ?: error("No sign-in in progress")
        try {
            requireNotNull(uri) { "Redirect URI is null" }
            val err = uri.getQueryParameter("error")
            if (err != null) error("OAuth error: $err ${uri.getQueryParameter("error_description") ?: ""}")
            val code = uri.getQueryParameter("code") ?: error("Missing code")
            val returnedState = uri.getQueryParameter("state")
            require(returnedState == state) { "State mismatch" }

            val tokens = exchange(code, codeVerifier!!)
            deferred.complete(tokens)
            return tokens
        } catch (t: Throwable) {
            deferred.completeExceptionally(t)
            throw t
        } finally {
            codeVerifier = null
            state = null
            pending = null
        }
    }

    private fun exchange(code: String, verifier: String): Tokens {
        val body = "grant_type=authorization_code" +
                "&code=" + Uri.encode(code) +
                "&redirect_uri=" + Uri.encode(redirectUri) +
                "&client_id=" + Uri.encode(clientId) +
                "&code_verifier=" + Uri.encode(verifier)

        val conn = URL("$issuer/oauth-token").openConnection() as HttpURLConnection
        conn.requestMethod = "POST"
        conn.doOutput = true
        conn.setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
        conn.outputStream.use { it.write(body.toByteArray()) }
        val text = (if (conn.responseCode in 200..299) conn.inputStream else conn.errorStream)
            .bufferedReader().use { it.readText() }
        if (conn.responseCode !in 200..299) error("Token exchange failed ${conn.responseCode}: $text")

        val j = JSONObject(text)
        return Tokens(
            accessToken = j.getString("access_token"),
            refreshToken = j.optString("refresh_token", null),
            idToken = j.optString("id_token", null),
            expiresIn = j.optInt("expires_in", 3600),
            scope = j.optString("scope", null)
        )
    }

    companion object {
        internal fun generateVerifier(): String = randomUrl(64)

        internal fun s256(input: String): String {
            val bytes = MessageDigest.getInstance("SHA-256").digest(input.toByteArray(Charsets.US_ASCII))
            return Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
        }

        internal fun randomUrl(bytes: Int): String {
            val buf = ByteArray(bytes)
            SecureRandom().nextBytes(buf)
            return Base64.encodeToString(buf, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
        }
    }
}
