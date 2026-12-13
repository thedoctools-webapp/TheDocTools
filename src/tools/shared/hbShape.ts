// HarfBuzz, loaded from this site's own /fonts folder: joins and places letters (Arabic, Hebrew, Devanagari, emoji
// sequences) and cuts a large font down to the characters a document uses. Both run on the device; nothing is sent.
export interface ShapedGlyph { id: number; /** UTF-16 index of the text the glyph stands for. */ cluster: number; advance: number; dx: number; dy: number }
export interface ShapeFont { /** Glyphs in the order they are drawn, left to right. Numbers are in font units. */ shape(text: string, rtl: boolean): ShapedGlyph[] }
export interface Shaper { font(bytes: Uint8Array): ShapeFont }

type Raw = Record<string, (...args: number[]) => number> & { memory: WebAssembly.Memory };

export async function loadShaper(wasm: Uint8Array): Promise<Shaper> {
  let raw: Raw;
  const stop = () => { throw new Error("The text shaper stopped."); };
  const grow = (size: number) => {
    const need = Math.ceil(((size >>> 0) - raw.memory.buffer.byteLength) / 65536);
    try { if (need > 0) raw.memory.grow(need); return 1; } catch { return 0; }
  };
  const env = { _abort_js: stop, _emscripten_runtime_keepalive_clear: () => {}, _setitimer_js: () => 0, emscripten_resize_heap: grow };
  const { instance } = (await WebAssembly.instantiate(wasm, { env, wasi_snapshot_preview1: { proc_exit: stop } })) as unknown as { instance: WebAssembly.Instance };
  raw = instance.exports as unknown as Raw;
  raw.__wasm_call_ctors?.();
  return {
    font(bytes) {
      const at = raw.malloc(bytes.length);
      new Uint8Array(raw.memory.buffer).set(bytes, at);
      const blob = raw.hb_blob_create(at, bytes.length, 2, 0, 0);
      const face = raw.hb_face_create(blob, 0);
      const font = raw.hb_font_create(face);
      return {
        shape(text, rtl) {
          const n = text.length;
          if (!n) return [];
          const ptr = raw.malloc(n * 2);
          const units = new Uint16Array(raw.memory.buffer, ptr, n);
          for (let i = 0; i < n; i++) units[i] = text.charCodeAt(i);
          const buffer = raw.hb_buffer_create();
          raw.hb_buffer_add_utf16(buffer, ptr, n, 0, n);
          raw.hb_buffer_set_direction(buffer, rtl ? 5 : 4);
          raw.hb_buffer_guess_segment_properties(buffer);
          raw.hb_shape(font, buffer, 0, 0);
          const count = raw.hb_buffer_get_length(buffer);
          const infos = raw.hb_buffer_get_glyph_infos(buffer, 0), places = raw.hb_buffer_get_glyph_positions(buffer, 0);
          const u32 = new Uint32Array(raw.memory.buffer), i32 = new Int32Array(raw.memory.buffer);
          const out: ShapedGlyph[] = [];
          for (let i = 0; i < count; i++) {
            const a = infos / 4 + i * 5, b = places / 4 + i * 5;
            out.push({ id: u32[a], cluster: u32[a + 2], advance: i32[b], dx: i32[b + 2], dy: i32[b + 3] });
          }
          raw.hb_buffer_destroy(buffer);
          raw.free(ptr);
          return out;
        },
      };
    },
  };
}

/** A copy of `font` that holds only the glyphs needed to draw `codePoints` (with their joined and alternate forms). */
export async function subsetFont(wasm: Uint8Array, font: Uint8Array, codePoints: Iterable<number>): Promise<Uint8Array> {
  const { instance } = (await WebAssembly.instantiate(wasm, {})) as unknown as { instance: WebAssembly.Instance };
  const raw = instance.exports as unknown as Raw;
  raw._initialize?.();
  const at = raw.malloc(font.length);
  if (!at) throw new Error("Not enough memory to prepare the font.");
  new Uint8Array(raw.memory.buffer).set(font, at);
  const blob = raw.hb_blob_create(at, font.length, 2, 0, 0);
  const face = raw.hb_face_create(blob, 0);
  const input = raw.hb_subset_input_create_or_fail();
  const set = raw.hb_subset_input_unicode_set(input);
  for (const cp of codePoints) raw.hb_set_add(set, cp);
  const made = raw.hb_subset_or_fail(face, input);
  if (!made) throw new Error("The font could not be prepared.");
  const result = raw.hb_face_reference_blob(made);
  const from = raw.hb_blob_get_data(result, 0), length = raw.hb_blob_get_length(result);
  // The module and its memory are dropped when this function returns, so nothing is freed by hand.
  return new Uint8Array(raw.memory.buffer).slice(from, from + length);
}
