# supabase/functions
- Private-address checks (`_shared/ssrf.ts`) parse the address and match its bits against ranges, and refuse an address that cannot be read; never compare how the text starts | the same private address can be spelled many ways.
