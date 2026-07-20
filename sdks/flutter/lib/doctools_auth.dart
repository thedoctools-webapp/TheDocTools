/// DocTools OAuth 2.1 + PKCE (S256) SDK for Flutter.
///
/// Uses [flutter_web_auth_2] (ASWebAuthenticationSession on iOS/macOS,
/// Chrome Custom Tabs on Android, no WebView) per RFC 8252.
library doctools_auth;

import 'dart:convert';
import 'dart:math';
import 'package:crypto/crypto.dart';
import 'package:flutter_web_auth_2/flutter_web_auth_2.dart';
import 'package:http/http.dart' as http;

const String kDocToolsIssuer = 'https://thedoctools.lovable.app';

class DocToolsTokens {
  final String accessToken;
  final String? refreshToken;
  final String? idToken;
  final int? expiresIn;
  final String? scope;
  DocToolsTokens({
    required this.accessToken,
    this.refreshToken,
    this.idToken,
    this.expiresIn,
    this.scope,
  });
  factory DocToolsTokens.fromJson(Map<String, dynamic> j) => DocToolsTokens(
        accessToken: j['access_token'] as String,
        refreshToken: j['refresh_token'] as String?,
        idToken: j['id_token'] as String?,
        expiresIn: j['expires_in'] as int?,
        scope: j['scope'] as String?,
      );
}

class DocToolsAuth {
  final String clientId;
  final String redirectUri;
  final List<String> scopes;
  final String issuer;
  final String callbackUrlScheme;

  DocToolsAuth({
    required this.clientId,
    required this.redirectUri,
    required this.callbackUrlScheme,
    this.scopes = const ['openid', 'profile', 'email'],
    this.issuer = kDocToolsIssuer,
  });

  static String _randomUrl(int bytes) {
    final r = Random.secure();
    final b = List<int>.generate(bytes, (_) => r.nextInt(256));
    return base64UrlEncode(b).replaceAll('=', '');
  }

  static String _s256(String verifier) {
    final digest = sha256.convert(utf8.encode(verifier)).bytes;
    return base64UrlEncode(digest).replaceAll('=', '');
  }

  Future<DocToolsTokens> signIn() async {
    final verifier = _randomUrl(64);
    final challenge = _s256(verifier);
    final state = _randomUrl(24);

    final url = Uri.parse('$issuer/oauth-authorize').replace(queryParameters: {
      'response_type': 'code',
      'client_id': clientId,
      'redirect_uri': redirectUri,
      'scope': scopes.join(' '),
      'state': state,
      'code_challenge': challenge,
      'code_challenge_method': 'S256',
    });

    final result = await FlutterWebAuth2.authenticate(
      url: url.toString(),
      callbackUrlScheme: callbackUrlScheme,
    );

    final resultUri = Uri.parse(result);
    final code = resultUri.queryParameters['code'];
    if (code == null) throw Exception('Missing code: ${resultUri.query}');
    if (resultUri.queryParameters['state'] != state) {
      throw Exception('State mismatch');
    }

    return _exchange(code, verifier);
  }

  Future<DocToolsTokens> _exchange(String code, String verifier) async {
    final res = await http.post(
      Uri.parse('$issuer/oauth-token'),
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body: {
        'grant_type': 'authorization_code',
        'code': code,
        'redirect_uri': redirectUri,
        'client_id': clientId,
        'code_verifier': verifier,
      },
    );
    if (res.statusCode != 200) {
      throw Exception('Token exchange failed ${res.statusCode}: ${res.body}');
    }
    return DocToolsTokens.fromJson(jsonDecode(res.body));
  }

  Future<DocToolsTokens> refresh(String refreshToken) async {
    final res = await http.post(
      Uri.parse('$issuer/oauth-token'),
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body: {
        'grant_type': 'refresh_token',
        'refresh_token': refreshToken,
        'client_id': clientId,
      },
    );
    if (res.statusCode != 200) {
      throw Exception('Refresh failed ${res.statusCode}: ${res.body}');
    }
    return DocToolsTokens.fromJson(jsonDecode(res.body));
  }

  Future<void> revoke(String token) async {
    await http.post(
      Uri.parse('$issuer/oauth-revoke'),
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body: {'token': token, 'client_id': clientId},
    );
  }
}
