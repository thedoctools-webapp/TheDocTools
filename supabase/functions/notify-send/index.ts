// notify-send: the ONE entry point for every notification in the platform.
//
// Flow: domain event -> notification rule(s) -> template version -> preference
// and policy check -> channel selection -> queue (or immediate in-app insert).
//
// Business modules must call this function (or publish an event that a rule
// matches) instead of talking to providers themselves.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { renderVersion } from "../_shared/notify/template.ts";
import { evaluate, type Channel, type OrgPolicy, type PrefRow } from "../_shared/notify/preferences.ts";
import { hashDestination, maskDestination, redact } from "../_shared/notify/security.ts";

interface Target {
  user_id?: string;
  email?: string;
  phone?: string;
  webhook_url?: string;
  slack?: boolean;
  discord?: boolean;
  variables?: Record<string, unknown>;
}

interface Body {
  event?: string;
  template?: string;
  channels?: Channel[];
  category?: string;
  priority?: "critical" | "high" | "normal" | "low";
  mandatory?: boolean;
  variables?: Record<string, unknown>;
  targets: Target[];
  scheduled_for?: string;
  dedupe_key?: string;
  trace_id?: string;
  organization_id?: string;
  tenant_id?: string;
}

const PRIORITY_QUEUE: Record<string, string> = {
  critical: "priority",
  high: "priority",
  normal: "standard",
  low: "standard",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!serviceKey || req.headers.get("Authorization") !== `Bearer ${serviceKey}`) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: jsonHeaders });
  }

  try {
    const body = (await req.json()) as Body;
    if (!Array.isArray(body.targets) || body.targets.length === 0) {
      return new Response(JSON.stringify({ error: "targets is required" }), { status: 400, headers: jsonHeaders });
    }
    if (body.targets.length > 500) {
      return new Response(JSON.stringify({ error: "max 500 targets per call; use a campaign" }), {
        status: 400,
        headers: jsonHeaders,
      });
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // ---- Resolve rules -------------------------------------------------
    type Plan = {
      rule_id: string | null;
      template_slug: string;
      channels: Channel[];
      category: string;
      priority: string;
      mandatory: boolean;
      delay_seconds: number;
    };
    const plans: Plan[] = [];

    if (body.event) {
      const { data: rules, error } = await admin
        .from("notif_rules")
        .select("*")
        .eq("event_name", body.event)
        .eq("enabled", true);
      if (error) throw error;
      for (const r of rules ?? []) {
        plans.push({
          rule_id: r.id,
          template_slug: r.template_slug,
          channels: r.channels as Channel[],
          category: r.category,
          priority: r.priority,
          mandatory: r.mandatory,
          delay_seconds: r.delay_seconds ?? 0,
        });
      }
    }
    if (plans.length === 0) {
      if (!body.template) {
        return new Response(JSON.stringify({ error: "no matching rule and no template provided" }), {
          status: 400,
          headers: jsonHeaders,
        });
      }
      plans.push({
        rule_id: null,
        template_slug: body.template,
        channels: body.channels ?? ["inapp"],
        category: body.category ?? "product",
        priority: body.priority ?? "normal",
        mandatory: body.mandatory ?? false,
        delay_seconds: 0,
      });
    }

    const { data: policyRow } = body.organization_id
      ? await admin.from("notif_org_policies").select("*").eq("organization_id", body.organization_id).maybeSingle()
      : { data: null };
    const policy = (policyRow ?? null) as OrgPolicy | null;

    const summary = { messages: 0, queued: 0, inapp: 0, suppressed: 0, skipped: 0 };
    const now = new Date();

    for (const plan of plans) {
      // Template + published versions for this template.
      const { data: tpl } = await admin
        .from("notif_templates")
        .select("id,slug,status,current_version,category")
        .eq("slug", plan.template_slug)
        .maybeSingle();
      const { data: versions } = tpl
        ? await admin
            .from("notif_template_versions")
            .select("*")
            .eq("template_id", tpl.id)
            .eq("status", "published")
        : { data: [] };

      for (const target of body.targets) {
        const vars = { ...(body.variables ?? {}), ...(target.variables ?? {}) };

        // Preferences for this user.
        let prefs: PrefRow[] = [];
        if (target.user_id) {
          const { data } = await admin.from("notif_preferences").select("*").eq("user_id", target.user_id);
          prefs = (data ?? []) as PrefRow[];
        }

        const msgInsert = {
          tenant_id: body.tenant_id ?? null,
          organization_id: body.organization_id ?? null,
          event_name: body.event ?? null,
          rule_id: plan.rule_id,
          template_slug: plan.template_slug,
          template_version: tpl?.current_version ?? null,
          category: plan.category,
          priority: plan.priority,
          user_id: target.user_id ?? null,
          locale: "en",
          variables: redact(vars),
          dedupe_key: body.dedupe_key ?? null,
          trace_id: body.trace_id ?? crypto.randomUUID(),
          scheduled_for: body.scheduled_for ?? new Date(now.getTime() + plan.delay_seconds * 1000).toISOString(),
          status: "queued",
        };

        const { data: message, error: msgErr } = await admin
          .from("notif_messages")
          .insert(msgInsert)
          .select("id,scheduled_for,trace_id")
          .maybeSingle();
        // Dedupe collision -> already sent, skip silently.
        if (msgErr || !message) {
          summary.skipped++;
          continue;
        }
        summary.messages++;

        for (const channel of plan.channels) {
          const decision = evaluate({
            channel,
            category: plan.category,
            mandatory: plan.mandatory,
            prefs,
            policy,
            now,
          });

          const version =
            (versions ?? []).find((v) => v.channel === channel && v.locale === decision.locale) ??
            (versions ?? []).find((v) => v.channel === channel && v.locale === "en") ??
            null;

          const rendered = version
            ? renderVersion(version, vars)
            : {
                subject: String(vars.title ?? plan.template_slug),
                text: String(vars.body ?? ""),
                html: null,
                payload: {},
                missing: [],
              };

          if (!decision.allowed) {
            await admin.from("notif_deliveries").insert({
              message_id: message.id,
              tenant_id: body.tenant_id ?? null,
              user_id: target.user_id ?? null,
              channel,
              status: "suppressed",
              failure_class: "suppressed",
              failure_reason: decision.reason ?? "preference",
            });
            summary.suppressed++;
            continue;
          }

          // Destination resolution per channel.
          let destination: string | null = null;
          if (channel === "email") {
            destination = target.email ?? null;
            if (!destination && target.user_id) {
              const { data: u } = await admin.auth.admin.getUserById(target.user_id);
              destination = u?.user?.email ?? null;
            }
          } else if (channel === "sms") {
            destination = target.phone ?? null;
          } else if (channel === "webhook") {
            destination = target.webhook_url ?? null;
          } else if (channel === "slack" || channel === "discord") {
            destination = channel; // routed by provider config
          }

          if (channel === "inapp") {
            await admin.from("notif_inbox").insert({
              user_id: target.user_id,
              tenant_id: body.tenant_id ?? null,
              message_id: message.id,
              category: plan.category,
              priority: plan.priority,
              title: rendered.subject ?? plan.template_slug,
              body: rendered.text,
              link: (rendered.payload.link as string) ?? (vars.link as string) ?? null,
              actions: (rendered.payload.actions as unknown[]) ?? [],
              payload: redact(rendered.payload),
            });
            await admin.from("notif_deliveries").insert({
              message_id: message.id,
              user_id: target.user_id ?? null,
              channel,
              status: "delivered",
              provider_slug: "inapp",
              sent_at: new Date().toISOString(),
              delivered_at: new Date().toISOString(),
              attempt_count: 1,
            });
            summary.inapp++;
            continue;
          }

          if (!destination) {
            await admin.from("notif_deliveries").insert({
              message_id: message.id,
              user_id: target.user_id ?? null,
              channel,
              status: "failed",
              failure_class: "validation",
              failure_reason: "no destination for channel",
            });
            summary.skipped++;
            continue;
          }

          const destHash = await hashDestination(channel, destination);

          // Suppression list check.
          const { data: sup } = await admin
            .from("notif_suppressions")
            .select("id,reason")
            .eq("channel", channel)
            .eq("destination_hash", destHash)
            .maybeSingle();
          if (sup) {
            await admin.from("notif_deliveries").insert({
              message_id: message.id,
              user_id: target.user_id ?? null,
              channel,
              destination_hash: destHash,
              status: "suppressed",
              failure_class: "suppressed",
              failure_reason: `suppressed: ${sup.reason}`,
            });
            summary.suppressed++;
            continue;
          }

          const { data: delivery } = await admin
            .from("notif_deliveries")
            .insert({
              message_id: message.id,
              tenant_id: body.tenant_id ?? null,
              user_id: target.user_id ?? null,
              channel,
              destination_hash: destHash,
              status: "queued",
              metadata: { destination_masked: maskDestination(destination) },
            })
            .select("id")
            .maybeSingle();

          await admin.from("notif_queue").insert({
            delivery_id: delivery?.id ?? null,
            message_id: message.id,
            channel,
            priority: plan.priority,
            queue_name: PRIORITY_QUEUE[plan.priority] ?? "standard",
            idempotency_key: `${message.id}:${channel}:${destHash}`,
            payload: {
              destination,
              subject: rendered.subject,
              text: rendered.text,
              html: rendered.html,
              body_payload: rendered.payload,
              category: plan.category,
            },
            run_after: decision.deferUntil ?? message.scheduled_for,
          });
          summary.queued++;
        }

        await admin.from("notif_platform_events").insert({
          event_type: "NotificationCreated",
          message_id: message.id,
          user_id: target.user_id ?? null,
          trace_id: message.trace_id,
          payload: { event: body.event ?? null, template: plan.template_slug, channels: plan.channels },
        });
      }
    }

    return new Response(JSON.stringify({ ok: true, ...summary }), { headers: jsonHeaders });
  } catch (e) {
    console.error("notify-send failed", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "send failed" }), {
      status: 500,
      headers: jsonHeaders,
    });
  }
});
