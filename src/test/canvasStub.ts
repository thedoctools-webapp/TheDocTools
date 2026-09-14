// jsdom optionally requires the native `canvas` package. Its prebuilt binary is
// unavailable in this environment, which crashed every jsdom test file at
// collection time. Aliasing `canvas` to this stub keeps jsdom on its pure-JS
// fallback path (tests never rasterise real pixels).
export default {};
