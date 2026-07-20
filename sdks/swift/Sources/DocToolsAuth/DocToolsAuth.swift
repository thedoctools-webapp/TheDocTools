import Foundation
import AuthenticationServices
import CryptoKit

/// "Sign in with DocTools" native helper for iOS, macOS, and visionOS.
///
/// Uses `ASWebAuthenticationSession` under the hood with OAuth 2.1 + PKCE (S256).
/// Redirects can be a custom URL scheme (default) or a Universal Link
/// (Associated Domains) pointing at `https://thedoctools.lovable.app/oauth/callback`.
///
/// ```swift
/// let auth = DocToolsAuth(
///     clientID: "dtc_your_client_id",
///     redirectURI: URL(string: "doctools-yourapp://cb")!,
///     scope: "openid profile email"
/// )
/// let tokens = try await auth.signIn(from: window)
/// ```
public struct DocToolsAuth {

    public struct Tokens: Codable, Sendable {
        public let accessToken: String
        public let refreshToken: String?
        public let idToken: String?
        public let tokenType: String
        public let expiresIn: Int?
        public let scope: String?

        enum CodingKeys: String, CodingKey {
            case accessToken = "access_token"
            case refreshToken = "refresh_token"
            case idToken = "id_token"
            case tokenType = "token_type"
            case expiresIn = "expires_in"
            case scope
        }
    }

    public enum AuthError: Error, LocalizedError {
        case invalidCallback
        case stateMismatch
        case tokenExchangeFailed(status: Int, body: String)
        case userCancelled
        case system(Error)

        public var errorDescription: String? {
            switch self {
            case .invalidCallback: return "OAuth callback missing authorization code."
            case .stateMismatch: return "OAuth state mismatch (possible CSRF)."
            case .tokenExchangeFailed(let status, let body):
                return "Token exchange failed (\(status)): \(body)"
            case .userCancelled: return "Sign-in was cancelled."
            case .system(let e): return e.localizedDescription
            }
        }
    }

    public let issuer: URL
    public let tokenEndpoint: URL
    public let clientID: String
    public let redirectURI: URL
    public let scope: String
    /// URL scheme used to catch the callback. Pass `nil` when redirectURI is a Universal Link (https).
    public let callbackScheme: String?

    public init(
        clientID: String,
        redirectURI: URL,
        scope: String = "openid profile email",
        issuer: URL = URL(string: "https://thedoctools.lovable.app")!,
        tokenEndpoint: URL = URL(string: "https://lwplvpprnsbsytdljmwu.supabase.co/functions/v1/oauth-token")!,
        callbackScheme: String? = nil
    ) {
        self.clientID = clientID
        self.redirectURI = redirectURI
        self.scope = scope
        self.issuer = issuer
        self.tokenEndpoint = tokenEndpoint
        // Auto-derive scheme when redirect is not https (custom URL scheme flow).
        if let explicit = callbackScheme {
            self.callbackScheme = explicit
        } else if redirectURI.scheme?.lowercased() != "https" {
            self.callbackScheme = redirectURI.scheme
        } else {
            self.callbackScheme = nil
        }
    }

    // MARK: - Public API

    /// Runs the full authorize + token-exchange flow and returns tokens.
    /// The caller must supply a presentation anchor (window/scene).
    @MainActor
    public func signIn(from anchor: ASPresentationAnchor) async throws -> Tokens {
        let verifier = Self.randomURLSafeString(length: 48)
        let challenge = Self.s256(verifier)
        let state = Self.randomURLSafeString(length: 24)
        let nonce = Self.randomURLSafeString(length: 24)

        let authURL = buildAuthorizeURL(challenge: challenge, state: state, nonce: nonce)

        let callback = try await presentWebAuth(url: authURL, anchor: anchor)
        guard
            let comps = URLComponents(url: callback, resolvingAgainstBaseURL: false),
            let items = comps.queryItems
        else {
            throw AuthError.invalidCallback
        }

        if let err = items.first(where: { $0.name == "error" })?.value {
            let desc = items.first(where: { $0.name == "error_description" })?.value ?? err
            throw AuthError.tokenExchangeFailed(status: 400, body: desc)
        }
        guard let code = items.first(where: { $0.name == "code" })?.value else {
            throw AuthError.invalidCallback
        }
        let returnedState = items.first(where: { $0.name == "state" })?.value
        guard returnedState == state else { throw AuthError.stateMismatch }

        return try await exchange(code: code, verifier: verifier)
    }

    // MARK: - Internals

    func buildAuthorizeURL(challenge: String, state: String, nonce: String) -> URL {
        var comps = URLComponents(url: issuer.appendingPathComponent("/oauth/authorize"), resolvingAgainstBaseURL: false)!
        comps.queryItems = [
            URLQueryItem(name: "response_type", value: "code"),
            URLQueryItem(name: "client_id", value: clientID),
            URLQueryItem(name: "redirect_uri", value: redirectURI.absoluteString),
            URLQueryItem(name: "scope", value: scope),
            URLQueryItem(name: "state", value: state),
            URLQueryItem(name: "nonce", value: nonce),
            URLQueryItem(name: "code_challenge", value: challenge),
            URLQueryItem(name: "code_challenge_method", value: "S256"),
        ]
        return comps.url!
    }

    @MainActor
    private func presentWebAuth(url: URL, anchor: ASPresentationAnchor) async throws -> URL {
        try await withCheckedThrowingContinuation { continuation in
            let session = ASWebAuthenticationSession(
                url: url,
                callbackURLScheme: callbackScheme
            ) { callback, error in
                if let error = error {
                    let ns = error as NSError
                    if ns.domain == ASWebAuthenticationSessionError.errorDomain,
                       ns.code == ASWebAuthenticationSessionError.canceledLogin.rawValue {
                        continuation.resume(throwing: AuthError.userCancelled)
                    } else {
                        continuation.resume(throwing: AuthError.system(error))
                    }
                    return
                }
                guard let callback else {
                    continuation.resume(throwing: AuthError.invalidCallback)
                    return
                }
                continuation.resume(returning: callback)
            }
            session.presentationContextProvider = AnchorProvider(anchor: anchor)
            session.prefersEphemeralWebBrowserSession = false
            session.start()
        }
    }

    private func exchange(code: String, verifier: String) async throws -> Tokens {
        var req = URLRequest(url: tokenEndpoint)
        req.httpMethod = "POST"
        req.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        let body: [String: String] = [
            "grant_type": "authorization_code",
            "code": code,
            "redirect_uri": redirectURI.absoluteString,
            "client_id": clientID,
            "code_verifier": verifier,
        ]
        req.httpBody = body
            .map { "\($0.key)=\(Self.percent($0.value))" }
            .joined(separator: "&")
            .data(using: .utf8)

        let (data, resp) = try await URLSession.shared.data(for: req)
        let status = (resp as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            throw AuthError.tokenExchangeFailed(
                status: status,
                body: String(data: data, encoding: .utf8) ?? ""
            )
        }
        return try JSONDecoder().decode(Tokens.self, from: data)
    }

    // MARK: - Helpers

    static func randomURLSafeString(length: Int) -> String {
        var bytes = [UInt8](repeating: 0, count: length)
        _ = SecRandomCopyBytes(kSecRandomDefault, length, &bytes)
        return Data(bytes).base64URLEncodedString()
    }

    static func s256(_ verifier: String) -> String {
        let digest = SHA256.hash(data: Data(verifier.utf8))
        return Data(digest).base64URLEncodedString()
    }

    static func percent(_ s: String) -> String {
        var allowed = CharacterSet.urlQueryAllowed
        allowed.remove(charactersIn: "+&=?/")
        return s.addingPercentEncoding(withAllowedCharacters: allowed) ?? s
    }
}

// MARK: - ASWebAuthenticationSession context provider

private final class AnchorProvider: NSObject, ASWebAuthenticationPresentationContextProviding {
    let anchor: ASPresentationAnchor
    init(anchor: ASPresentationAnchor) { self.anchor = anchor }
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        anchor
    }
}

// MARK: - Base64URL

extension Data {
    func base64URLEncodedString() -> String {
        base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }
}
