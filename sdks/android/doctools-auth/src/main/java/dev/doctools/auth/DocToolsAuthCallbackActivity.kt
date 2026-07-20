package dev.doctools.auth

import android.app.Activity
import android.content.Intent
import android.os.Bundle

/**
 * Default redirect receiver. Host apps can subclass or replace this
 * activity in their manifest to forward the redirect URI to their own
 * DocToolsAuth instance.
 */
open class DocToolsAuthCallbackActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        forward(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        forward(intent)
    }

    private fun forward(intent: Intent?) {
        val data = intent?.data
        val forward = Intent(REDIRECT_ACTION).apply {
            setPackage(packageName)
            putExtra("uri", data)
        }
        sendBroadcast(forward)
        finish()
    }

    companion object {
        const val REDIRECT_ACTION = "dev.doctools.auth.REDIRECT"
    }
}
