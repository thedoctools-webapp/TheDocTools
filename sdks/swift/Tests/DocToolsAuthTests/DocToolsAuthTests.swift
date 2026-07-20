import XCTest
@testable import DocToolsAuth

final class DocToolsAuthTests: XCTestCase {
    func testPKCEChallengeMatchesRFC7636Example() {
        // RFC 7636 Appendix B test vector
        let verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
        let challenge = DocToolsAuth.s256(verifier)
        XCTAssertEqual(challenge, "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM")
    }

    func testAuthorizeURLContainsRequiredParameters() {
        let auth = DocToolsAuth(
            clientID: "dtc_test",
            redirectURI: URL(string: "doctools-app://cb")!,
            scope: "openid profile"
        )
        let url = auth.buildAuthorizeURL(challenge: "abc", state: "s1", nonce: "n1")
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)!.queryItems!
        let dict = Dictionary(uniqueKeysWithValues: items.map { ($0.name, $0.value ?? "") })
        XCTAssertEqual(dict["response_type"], "code")
        XCTAssertEqual(dict["client_id"], "dtc_test")
        XCTAssertEqual(dict["scope"], "openid profile")
        XCTAssertEqual(dict["code_challenge"], "abc")
        XCTAssertEqual(dict["code_challenge_method"], "S256")
        XCTAssertEqual(dict["state"], "s1")
    }

    func testCallbackSchemeDerivedFromCustomRedirectURI() {
        let auth = DocToolsAuth(
            clientID: "x",
            redirectURI: URL(string: "doctools-myapp://cb")!
        )
        XCTAssertEqual(auth.callbackScheme, "doctools-myapp")
    }

    func testUniversalLinkRedirectHasNilScheme() {
        let auth = DocToolsAuth(
            clientID: "x",
            redirectURI: URL(string: "https://thedoctools.lovable.app/oauth/callback")!
        )
        XCTAssertNil(auth.callbackScheme)
    }
}
