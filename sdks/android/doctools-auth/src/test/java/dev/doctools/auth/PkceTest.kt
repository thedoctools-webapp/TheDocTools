package dev.doctools.auth

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PkceTest {
    // RFC 7636 Appendix B test vector.
    @Test fun s256_rfc7636_vector() {
        val verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
        val expected = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
        assertEquals(expected, DocToolsAuth.s256(verifier))
    }

    @Test fun verifier_is_url_safe_and_long_enough() {
        val v = DocToolsAuth.generateVerifier()
        assertTrue(v.length in 43..128)
        assertTrue(v.all { it.isLetterOrDigit() || it == '-' || it == '_' })
    }
}
