// Coarse visit labels from a user agent. The value sets are fixed (stored rows and reports use them):
// device mobile | tablet | desktop, browser edge | chrome | safari | firefox | other, os windows | macos | android | ios | linux | other.
// Order matters: an iPad says "Mobile", an iPhone says "like Mac OS X", and Opera, Samsung Internet and Edge all say "Chrome" and "Safari".
export function deviceFromUa(ua: string): { device: string; browser: string; os: string } {
  const l = ua.toLowerCase()
  const appleMobile = /iphone|ipad|ipod/.test(l)
  const tablet = /ipad|tablet/.test(l) || (l.includes('android') && !/mobi/.test(l))
  const device = tablet ? 'tablet' : /mobi|iphone|ipod|windows phone/.test(l) ? 'mobile' : 'desktop'
  const browser = /\bedg(e|a|ios)?\//.test(l) ? 'edge'
    : /\bopr\/|\bopera|samsungbrowser\/|ucbrowser\/|yabrowser\/|vivaldi\//.test(l) ? 'other'
    : /firefox\/|fxios\//.test(l) ? 'firefox'
    : /chrome\/|chromium\/|crios\//.test(l) ? 'chrome'
    : l.includes('safari/') ? 'safari' : 'other'
  const os = l.includes('windows') ? 'windows'
    : appleMobile ? 'ios'
    : l.includes('android') ? 'android'
    : l.includes('mac os') ? 'macos'
    : /linux|x11|cros/.test(l) ? 'linux' : 'other'
  return { device, browser, os }
}
