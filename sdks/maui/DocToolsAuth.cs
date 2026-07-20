// DocTools OAuth 2.1 + PKCE for .NET MAUI (Android, iOS, macOS, Windows).
// Uses Microsoft.Maui.Authentication.WebAuthenticator on mobile/macOS and the
// Windows Web Account Manager (WAM) broker on Windows via WinUI's WebView2.
//
// Register the redirect URI on your OAuth app:
//   Mobile / macOS: doctools-yourapp://oauth/callback
//   Windows:        ms-app://{PackageSid}/  OR  http://localhost:{port}/callback

using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Maui.Authentication;

namespace DocTools.Auth.Maui;

public sealed record DocToolsTokens(
    string AccessToken,
    string? RefreshToken,
    string? IdToken,
    int? ExpiresIn,
    string? Scope);

public sealed class DocToolsAuth
{
    public string Issuer { get; init; } = "https://thedoctools.lovable.app";
    public required string ClientId { get; init; }
    public required string RedirectUri { get; init; }
    public string Scope { get; init; } = "openid profile email";

    public async Task<DocToolsTokens> SignInAsync(CancellationToken ct = default)
    {
        var verifier = RandomUrl(64);
        var challenge = S256(verifier);
        var state = RandomUrl(24);

        var authUrl = new Uri(
            $"{Issuer}/oauth-authorize?response_type=code" +
            $"&client_id={Uri.EscapeDataString(ClientId)}" +
            $"&redirect_uri={Uri.EscapeDataString(RedirectUri)}" +
            $"&scope={Uri.EscapeDataString(Scope)}" +
            $"&state={state}" +
            $"&code_challenge={challenge}&code_challenge_method=S256");

        var result = await WebAuthenticator.Default.AuthenticateAsync(
            new WebAuthenticatorOptions
            {
                Url = authUrl,
                CallbackUrl = new Uri(RedirectUri),
                PrefersEphemeralWebBrowserSession = true,
            });

        if (!result.Properties.TryGetValue("code", out var code))
            throw new InvalidOperationException("Missing authorization code.");
        if (!result.Properties.TryGetValue("state", out var returnedState) || returnedState != state)
            throw new InvalidOperationException("State mismatch.");

        return await ExchangeAsync(code, verifier, ct);
    }

    public async Task<DocToolsTokens> RefreshAsync(string refreshToken, CancellationToken ct = default)
    {
        using var http = new HttpClient();
        var res = await http.PostAsync($"{Issuer}/oauth-token",
            new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["grant_type"] = "refresh_token",
                ["refresh_token"] = refreshToken,
                ["client_id"] = ClientId,
            }), ct);
        res.EnsureSuccessStatusCode();
        return await ParseAsync(res, ct);
    }

    private async Task<DocToolsTokens> ExchangeAsync(string code, string verifier, CancellationToken ct)
    {
        using var http = new HttpClient();
        var res = await http.PostAsync($"{Issuer}/oauth-token",
            new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["grant_type"] = "authorization_code",
                ["code"] = code,
                ["redirect_uri"] = RedirectUri,
                ["client_id"] = ClientId,
                ["code_verifier"] = verifier,
            }), ct);
        res.EnsureSuccessStatusCode();
        return await ParseAsync(res, ct);
    }

    private static async Task<DocToolsTokens> ParseAsync(HttpResponseMessage res, CancellationToken ct)
    {
        var doc = await JsonSerializer.DeserializeAsync<JsonElement>(
            await res.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
        return new DocToolsTokens(
            doc.GetProperty("access_token").GetString()!,
            doc.TryGetProperty("refresh_token", out var r) ? r.GetString() : null,
            doc.TryGetProperty("id_token", out var i) ? i.GetString() : null,
            doc.TryGetProperty("expires_in", out var e) ? e.GetInt32() : null,
            doc.TryGetProperty("scope", out var s) ? s.GetString() : null);
    }

    private static string RandomUrl(int bytes)
    {
        var buf = new byte[bytes];
        RandomNumberGenerator.Fill(buf);
        return Convert.ToBase64String(buf)
            .Replace("+", "-").Replace("/", "_").TrimEnd('=');
    }

    private static string S256(string verifier)
    {
        var digest = SHA256.HashData(Encoding.ASCII.GetBytes(verifier));
        return Convert.ToBase64String(digest)
            .Replace("+", "-").Replace("/", "_").TrimEnd('=');
    }
}
