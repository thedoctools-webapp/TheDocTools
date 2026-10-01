export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_alert_webhook_deliveries: {
        Row: {
          attempt: number
          created_at: string
          duration_ms: number | null
          error: string | null
          group_id: string | null
          id: string
          kind: string
          last_attempt_at: string | null
          level: string
          max_attempts: number
          next_retry_at: string | null
          payload: Json | null
          response_status: number | null
          service: string | null
          status: string
          webhook_id: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          group_id?: string | null
          id?: string
          kind: string
          last_attempt_at?: string | null
          level: string
          max_attempts?: number
          next_retry_at?: string | null
          payload?: Json | null
          response_status?: number | null
          service?: string | null
          status: string
          webhook_id: string
        }
        Update: {
          attempt?: number
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          group_id?: string | null
          id?: string
          kind?: string
          last_attempt_at?: string | null
          level?: string
          max_attempts?: number
          next_retry_at?: string | null
          payload?: Json | null
          response_status?: number | null
          service?: string | null
          status?: string
          webhook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_alert_webhook_deliveries_webhook_id_fkey"
            columns: ["webhook_id"]
            isOneToOne: false
            referencedRelation: "admin_alert_webhooks"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_alert_webhooks: {
        Row: {
          auto_disable_threshold: number
          consecutive_dead: number
          created_at: string
          created_by: string | null
          disabled_at: string | null
          disabled_reason: string | null
          enabled: boolean
          id: string
          kind: string
          min_level: string
          name: string
          rate_limit_per_minute: number
          rate_window_count: number
          rate_window_start: string | null
          secret_header: string | null
          secret_value: string | null
          updated_at: string
          url: string
        }
        Insert: {
          auto_disable_threshold?: number
          consecutive_dead?: number
          created_at?: string
          created_by?: string | null
          disabled_at?: string | null
          disabled_reason?: string | null
          enabled?: boolean
          id?: string
          kind?: string
          min_level?: string
          name: string
          rate_limit_per_minute?: number
          rate_window_count?: number
          rate_window_start?: string | null
          secret_header?: string | null
          secret_value?: string | null
          updated_at?: string
          url: string
        }
        Update: {
          auto_disable_threshold?: number
          consecutive_dead?: number
          created_at?: string
          created_by?: string | null
          disabled_at?: string | null
          disabled_reason?: string | null
          enabled?: boolean
          id?: string
          kind?: string
          min_level?: string
          name?: string
          rate_limit_per_minute?: number
          rate_window_count?: number
          rate_window_start?: string | null
          secret_header?: string | null
          secret_value?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      ai_agent_approvals: {
        Row: {
          agent_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_notes: string | null
          id: string
          requested_by: string | null
          run_id: string
          status: string
          tenant_id: string | null
          tool_input: Json
          tool_name: string
          updated_at: string
        }
        Insert: {
          agent_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_notes?: string | null
          id?: string
          requested_by?: string | null
          run_id: string
          status?: string
          tenant_id?: string | null
          tool_input?: Json
          tool_name: string
          updated_at?: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_notes?: string | null
          id?: string
          requested_by?: string | null
          run_id?: string
          status?: string
          tenant_id?: string | null
          tool_input?: Json
          tool_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_agent_approvals_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_agent_approvals_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ai_agent_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_agent_digest_log: {
        Row: {
          created_at: string
          credits: number
          digest_day: string
          failed_runs: number
          id: string
          owner_id: string
          tokens: number
          total_runs: number
        }
        Insert: {
          created_at?: string
          credits?: number
          digest_day: string
          failed_runs?: number
          id?: string
          owner_id: string
          tokens?: number
          total_runs?: number
        }
        Update: {
          created_at?: string
          credits?: number
          digest_day?: string
          failed_runs?: number
          id?: string
          owner_id?: string
          tokens?: number
          total_runs?: number
        }
        Relationships: []
      }
      ai_agent_memory: {
        Row: {
          agent_id: string
          created_at: string
          id: string
          importance: number
          last_accessed_at: string
          memory_key: string
          memory_value: string
          updated_at: string
          user_id: string
        }
        Insert: {
          agent_id: string
          created_at?: string
          id?: string
          importance?: number
          last_accessed_at?: string
          memory_key: string
          memory_value: string
          updated_at?: string
          user_id: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          id?: string
          importance?: number
          last_accessed_at?: string
          memory_key?: string
          memory_value?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_agent_memory_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_agent_runs: {
        Row: {
          agent_id: string
          cost_credits: number | null
          created_at: string
          duration_ms: number | null
          error: string | null
          final_text: string | null
          id: string
          input: Json
          output: Json | null
          status: string
          steps_used: number
          tenant_id: string | null
          tokens_in: number | null
          tokens_out: number | null
          trace_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          agent_id: string
          cost_credits?: number | null
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          final_text?: string | null
          id?: string
          input?: Json
          output?: Json | null
          status?: string
          steps_used?: number
          tenant_id?: string | null
          tokens_in?: number | null
          tokens_out?: number | null
          trace_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          agent_id?: string
          cost_credits?: number | null
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          final_text?: string | null
          id?: string
          input?: Json
          output?: Json | null
          status?: string
          steps_used?: number
          tenant_id?: string | null
          tokens_in?: number | null
          tokens_out?: number | null
          trace_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_agent_runs_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_agent_schedules: {
        Row: {
          agent_slug: string
          created_at: string
          created_by: string | null
          cron_expression: string
          id: string
          input_template: string
          is_active: boolean
          last_run_at: string | null
          last_run_id: string | null
          last_status: string | null
          name: string
          next_run_at: string
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          agent_slug: string
          created_at?: string
          created_by?: string | null
          cron_expression: string
          id?: string
          input_template: string
          is_active?: boolean
          last_run_at?: string | null
          last_run_id?: string | null
          last_status?: string | null
          name: string
          next_run_at?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          agent_slug?: string
          created_at?: string
          created_by?: string | null
          cron_expression?: string
          id?: string
          input_template?: string
          is_active?: boolean
          last_run_at?: string | null
          last_run_id?: string | null
          last_status?: string | null
          name?: string
          next_run_at?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ai_agent_steps: {
        Row: {
          created_at: string
          duration_ms: number | null
          id: string
          input: Json | null
          output: Json | null
          run_id: string
          step_number: number
          step_type: string
          tokens_in: number | null
          tokens_out: number | null
          tool_name: string | null
        }
        Insert: {
          created_at?: string
          duration_ms?: number | null
          id?: string
          input?: Json | null
          output?: Json | null
          run_id: string
          step_number: number
          step_type: string
          tokens_in?: number | null
          tokens_out?: number | null
          tool_name?: string | null
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          id?: string
          input?: Json | null
          output?: Json | null
          run_id?: string
          step_number?: number
          step_type?: string
          tokens_in?: number | null
          tokens_out?: number | null
          tool_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_agent_steps_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ai_agent_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_agents: {
        Row: {
          allowed_tools: string[]
          approval_required_tools: string[]
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          max_steps: number
          metadata: Json
          model: string
          name: string
          slug: string
          system_prompt: string
          temperature: number
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          allowed_tools?: string[]
          approval_required_tools?: string[]
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          max_steps?: number
          metadata?: Json
          model?: string
          name: string
          slug: string
          system_prompt: string
          temperature?: number
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          allowed_tools?: string[]
          approval_required_tools?: string[]
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          max_steps?: number
          metadata?: Json
          model?: string
          name?: string
          slug?: string
          system_prompt?: string
          temperature?: number
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ai_budget_alerts: {
        Row: {
          created_at: string
          credits_used: number
          daily_credit_limit: number
          id: string
          tenant_id: string
          threshold_pct: number
          tool_slug: string
          usage_date: string
        }
        Insert: {
          created_at?: string
          credits_used: number
          daily_credit_limit: number
          id?: string
          tenant_id: string
          threshold_pct: number
          tool_slug?: string
          usage_date: string
        }
        Update: {
          created_at?: string
          credits_used?: number
          daily_credit_limit?: number
          id?: string
          tenant_id?: string
          threshold_pct?: number
          tool_slug?: string
          usage_date?: string
        }
        Relationships: []
      }
      ai_budget_usage: {
        Row: {
          credits_used: number
          id: string
          requests_count: number
          tenant_id: string
          tool_slug: string
          updated_at: string
          usage_date: string
        }
        Insert: {
          credits_used?: number
          id?: string
          requests_count?: number
          tenant_id: string
          tool_slug?: string
          updated_at?: string
          usage_date?: string
        }
        Update: {
          credits_used?: number
          id?: string
          requests_count?: number
          tenant_id?: string
          tool_slug?: string
          updated_at?: string
          usage_date?: string
        }
        Relationships: []
      }
      ai_credit_ledger: {
        Row: {
          created_at: string
          delta: number
          id: string
          reason: string
          ref_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          delta: number
          id?: string
          reason: string
          ref_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          reason?: string
          ref_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      ai_credits: {
        Row: {
          balance: number
          lifetime_granted: number
          lifetime_used: number
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          lifetime_granted?: number
          lifetime_used?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          lifetime_granted?: number
          lifetime_used?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_eval_datasets: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          name: string
          rows: Json
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name: string
          rows?: Json
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name?: string
          rows?: Json
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_evaluations: {
        Row: {
          breakdown: Json
          created_at: string
          created_by: string | null
          dataset_id: string
          error: string | null
          finished_at: string | null
          id: string
          prompt_version_id: string
          score: number | null
          status: string
        }
        Insert: {
          breakdown?: Json
          created_at?: string
          created_by?: string | null
          dataset_id: string
          error?: string | null
          finished_at?: string | null
          id?: string
          prompt_version_id: string
          score?: number | null
          status?: string
        }
        Update: {
          breakdown?: Json
          created_at?: string
          created_by?: string | null
          dataset_id?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          prompt_version_id?: string
          score?: number | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_evaluations_dataset_id_fkey"
            columns: ["dataset_id"]
            isOneToOne: false
            referencedRelation: "ai_eval_datasets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_evaluations_prompt_version_id_fkey"
            columns: ["prompt_version_id"]
            isOneToOne: false
            referencedRelation: "ai_prompt_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_knowledge_chunks: {
        Row: {
          collection_id: string
          content: string
          created_at: string
          embedding: string
          id: string
          metadata: Json
          source_id: string | null
          source_title: string | null
          token_count: number | null
        }
        Insert: {
          collection_id: string
          content: string
          created_at?: string
          embedding: string
          id?: string
          metadata?: Json
          source_id?: string | null
          source_title?: string | null
          token_count?: number | null
        }
        Update: {
          collection_id?: string
          content?: string
          created_at?: string
          embedding?: string
          id?: string
          metadata?: Json
          source_id?: string | null
          source_title?: string | null
          token_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_knowledge_chunks_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "ai_knowledge_collections"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_knowledge_collections: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          embedding_model: string
          id: string
          name: string
          slug: string
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          embedding_model?: string
          id?: string
          name: string
          slug: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          embedding_model?: string
          id?: string
          name?: string
          slug?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_knowledge_collections_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_knowledge_collections_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_mcp_servers: {
        Row: {
          allowed_tools: string[]
          auth_header_name: string | null
          auth_token: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          tenant_id: string | null
          updated_at: string
          url: string
        }
        Insert: {
          allowed_tools?: string[]
          auth_header_name?: string | null
          auth_token?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          tenant_id?: string | null
          updated_at?: string
          url: string
        }
        Update: {
          allowed_tools?: string[]
          auth_header_name?: string | null
          auth_token?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          tenant_id?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      ai_memory_store: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          key: string
          scope: string
          scope_key: string
          tenant_id: string | null
          updated_at: string
          user_id: string | null
          value: Json
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          key: string
          scope: string
          scope_key: string
          tenant_id?: string | null
          updated_at?: string
          user_id?: string | null
          value?: Json
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          key?: string
          scope?: string
          scope_key?: string
          tenant_id?: string | null
          updated_at?: string
          user_id?: string | null
          value?: Json
        }
        Relationships: []
      }
      ai_models: {
        Row: {
          config: Json
          context_window: number | null
          created_at: string
          description: string | null
          id: string
          input_cost_per_1k: number | null
          is_active: boolean
          is_default: boolean
          label: string
          model_id: string
          output_cost_per_1k: number | null
          provider: string
          slug: string
          updated_at: string
        }
        Insert: {
          config?: Json
          context_window?: number | null
          created_at?: string
          description?: string | null
          id?: string
          input_cost_per_1k?: number | null
          is_active?: boolean
          is_default?: boolean
          label: string
          model_id: string
          output_cost_per_1k?: number | null
          provider: string
          slug: string
          updated_at?: string
        }
        Update: {
          config?: Json
          context_window?: number | null
          created_at?: string
          description?: string | null
          id?: string
          input_cost_per_1k?: number | null
          is_active?: boolean
          is_default?: boolean
          label?: string
          model_id?: string
          output_cost_per_1k?: number | null
          provider?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_moderation_events: {
        Row: {
          created_at: string
          id: string
          matched_rule: string | null
          reason: string
          sample: string | null
          severity: string
          tool_slug: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          matched_rule?: string | null
          reason: string
          sample?: string | null
          severity?: string
          tool_slug?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          matched_rule?: string | null
          reason?: string
          sample?: string | null
          severity?: string
          tool_slug?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      ai_prompt_experiments: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          prompt_slug: string
          split_percent: number
          tenant_id: string | null
          updated_at: string
          variant_a_version: number
          variant_b_version: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          prompt_slug: string
          split_percent?: number
          tenant_id?: string | null
          updated_at?: string
          variant_a_version: number
          variant_b_version: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          prompt_slug?: string
          split_percent?: number
          tenant_id?: string | null
          updated_at?: string
          variant_a_version?: number
          variant_b_version?: number
        }
        Relationships: []
      }
      ai_prompt_versions: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_published: boolean
          prompt_id: string
          published_at: string | null
          template: string
          variables: Json
          version_no: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_published?: boolean
          prompt_id: string
          published_at?: string | null
          template: string
          variables?: Json
          version_no: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_published?: boolean
          prompt_id?: string
          published_at?: string | null
          template?: string
          variables?: Json
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "ai_prompt_versions_prompt_id_fkey"
            columns: ["prompt_id"]
            isOneToOne: false
            referencedRelation: "ai_prompts"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_prompts: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          slug: string
          system_prompt: string | null
          tool_id: string | null
          updated_at: string
          user_template: string
          variables: Json
          version: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          slug: string
          system_prompt?: string | null
          tool_id?: string | null
          updated_at?: string
          user_template: string
          variables?: Json
          version?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          slug?: string
          system_prompt?: string | null
          tool_id?: string | null
          updated_at?: string
          user_template?: string
          variables?: Json
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "ai_prompts_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_response_cache: {
        Row: {
          cache_key: string
          created_at: string
          expires_at: string
          hit_count: number
          last_hit_at: string | null
          model: string
          output: Json
          prompt_slug: string | null
          prompt_version: number | null
          tokens_in: number | null
          tokens_out: number | null
          tool_slug: string
        }
        Insert: {
          cache_key: string
          created_at?: string
          expires_at?: string
          hit_count?: number
          last_hit_at?: string | null
          model: string
          output: Json
          prompt_slug?: string | null
          prompt_version?: number | null
          tokens_in?: number | null
          tokens_out?: number | null
          tool_slug: string
        }
        Update: {
          cache_key?: string
          created_at?: string
          expires_at?: string
          hit_count?: number
          last_hit_at?: string | null
          model?: string
          output?: Json
          prompt_slug?: string | null
          prompt_version?: number | null
          tokens_in?: number | null
          tokens_out?: number | null
          tool_slug?: string
        }
        Relationships: []
      }
      ai_routing_policies: {
        Row: {
          created_at: string
          fallback_models: string[]
          id: string
          is_active: boolean
          notes: string | null
          primary_model: string
          priority: number
          tenant_id: string | null
          tool_slug: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          fallback_models?: string[]
          id?: string
          is_active?: boolean
          notes?: string | null
          primary_model: string
          priority?: number
          tenant_id?: string | null
          tool_slug?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          fallback_models?: string[]
          id?: string
          is_active?: boolean
          notes?: string | null
          primary_model?: string
          priority?: number
          tenant_id?: string | null
          tool_slug?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ai_run_artifacts: {
        Row: {
          content: Json | null
          created_at: string
          expires_at: string
          id: string
          kind: string
          run_id: string
          storage_ref: string | null
        }
        Insert: {
          content?: Json | null
          created_at?: string
          expires_at?: string
          id?: string
          kind: string
          run_id: string
          storage_ref?: string | null
        }
        Update: {
          content?: Json | null
          created_at?: string
          expires_at?: string
          id?: string
          kind?: string
          run_id?: string
          storage_ref?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_run_artifacts_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ai_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_runs: {
        Row: {
          cost_credits: number | null
          created_at: string
          deleted_at: string | null
          duration_ms: number | null
          error: string | null
          id: string
          input: Json | null
          model: string
          output: Json | null
          prompt_id: string | null
          prompt_version_id: string | null
          retain: boolean
          status: string
          tokens_in: number | null
          tokens_out: number | null
          tool_id: string | null
          user_id: string
          version: number
          workspace_id: string | null
        }
        Insert: {
          cost_credits?: number | null
          created_at?: string
          deleted_at?: string | null
          duration_ms?: number | null
          error?: string | null
          id?: string
          input?: Json | null
          model: string
          output?: Json | null
          prompt_id?: string | null
          prompt_version_id?: string | null
          retain?: boolean
          status?: string
          tokens_in?: number | null
          tokens_out?: number | null
          tool_id?: string | null
          user_id: string
          version?: number
          workspace_id?: string | null
        }
        Update: {
          cost_credits?: number | null
          created_at?: string
          deleted_at?: string | null
          duration_ms?: number | null
          error?: string | null
          id?: string
          input?: Json | null
          model?: string
          output?: Json | null
          prompt_id?: string | null
          prompt_version_id?: string | null
          retain?: boolean
          status?: string
          tokens_in?: number | null
          tokens_out?: number | null
          tool_id?: string | null
          user_id?: string
          version?: number
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_runs_prompt_id_fkey"
            columns: ["prompt_id"]
            isOneToOne: false
            referencedRelation: "ai_prompts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_runs_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_tenant_budgets: {
        Row: {
          created_at: string
          daily_credit_limit: number
          id: string
          is_active: boolean
          notes: string | null
          requests_per_hour: number
          requests_per_minute: number
          tenant_id: string
          tool_slug: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          daily_credit_limit?: number
          id?: string
          is_active?: boolean
          notes?: string | null
          requests_per_hour?: number
          requests_per_minute?: number
          tenant_id: string
          tool_slug?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          daily_credit_limit?: number
          id?: string
          is_active?: boolean
          notes?: string | null
          requests_per_hour?: number
          requests_per_minute?: number
          tenant_id?: string
          tool_slug?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ai_workflow_approvals: {
        Row: {
          approver_id: string | null
          approver_role: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision: Json | null
          id: string
          node_key: string
          payload: Json
          reason: string | null
          run_id: string
          status: string
          step_id: string | null
          updated_at: string
        }
        Insert: {
          approver_id?: string | null
          approver_role?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision?: Json | null
          id?: string
          node_key: string
          payload?: Json
          reason?: string | null
          run_id: string
          status?: string
          step_id?: string | null
          updated_at?: string
        }
        Update: {
          approver_id?: string | null
          approver_role?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision?: Json | null
          id?: string
          node_key?: string
          payload?: Json
          reason?: string | null
          run_id?: string
          status?: string
          step_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_workflow_approvals_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ai_workflow_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_workflow_approvals_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "ai_workflow_steps"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_workflow_definitions: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          description: string | null
          graph: Json
          id: string
          name: string
          slug: string
          tenant_id: string | null
          triggers: Json
          updated_at: string
          version: number
        }
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          description?: string | null
          graph?: Json
          id?: string
          name: string
          slug: string
          tenant_id?: string | null
          triggers?: Json
          updated_at?: string
          version?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          description?: string | null
          graph?: Json
          id?: string
          name?: string
          slug?: string
          tenant_id?: string | null
          triggers?: Json
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      ai_workflow_events: {
        Row: {
          created_at: string
          id: string
          payload: Json
          run_id: string
          step_id: string | null
          type: string
        }
        Insert: {
          created_at?: string
          id?: string
          payload?: Json
          run_id: string
          step_id?: string | null
          type: string
        }
        Update: {
          created_at?: string
          id?: string
          payload?: Json
          run_id?: string
          step_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_workflow_events_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ai_workflow_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_workflow_events_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "ai_workflow_steps"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_workflow_queue: {
        Row: {
          attempts: number
          available_at: string
          created_at: string
          id: string
          last_error: string | null
          lease_expires_at: string | null
          max_attempts: number
          priority: number
          run_id: string
          status: string
          step_id: string
          worker_id: string | null
        }
        Insert: {
          attempts?: number
          available_at?: string
          created_at?: string
          id?: string
          last_error?: string | null
          lease_expires_at?: string | null
          max_attempts?: number
          priority?: number
          run_id: string
          status?: string
          step_id: string
          worker_id?: string | null
        }
        Update: {
          attempts?: number
          available_at?: string
          created_at?: string
          id?: string
          last_error?: string | null
          lease_expires_at?: string | null
          max_attempts?: number
          priority?: number
          run_id?: string
          status?: string
          step_id?: string
          worker_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_workflow_queue_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ai_workflow_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_workflow_queue_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "ai_workflow_steps"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_workflow_runs: {
        Row: {
          checkpoint: Json
          correlation_id: string | null
          created_at: string
          definition_id: string
          error: Json | null
          finished_at: string | null
          id: string
          idempotency_key: string | null
          input: Json
          output: Json | null
          parent_run_id: string | null
          started_at: string | null
          status: string
          tenant_id: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          checkpoint?: Json
          correlation_id?: string | null
          created_at?: string
          definition_id: string
          error?: Json | null
          finished_at?: string | null
          id?: string
          idempotency_key?: string | null
          input?: Json
          output?: Json | null
          parent_run_id?: string | null
          started_at?: string | null
          status?: string
          tenant_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          checkpoint?: Json
          correlation_id?: string | null
          created_at?: string
          definition_id?: string
          error?: Json | null
          finished_at?: string | null
          id?: string
          idempotency_key?: string | null
          input?: Json
          output?: Json | null
          parent_run_id?: string | null
          started_at?: string | null
          status?: string
          tenant_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_workflow_runs_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "ai_workflow_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_workflow_runs_parent_run_id_fkey"
            columns: ["parent_run_id"]
            isOneToOne: false
            referencedRelation: "ai_workflow_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_workflow_steps: {
        Row: {
          attempt: number
          created_at: string
          error: Json | null
          finished_at: string | null
          id: string
          input: Json | null
          node_id: string
          output: Json | null
          run_id: string
          started_at: string | null
          status: string
          type: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          error?: Json | null
          finished_at?: string | null
          id?: string
          input?: Json | null
          node_id: string
          output?: Json | null
          run_id: string
          started_at?: string | null
          status?: string
          type: string
        }
        Update: {
          attempt?: number
          created_at?: string
          error?: Json | null
          finished_at?: string | null
          id?: string
          input?: Json | null
          node_id?: string
          output?: Json | null
          run_id?: string
          started_at?: string | null
          status?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_workflow_steps_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ai_workflow_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_workflow_triggers: {
        Row: {
          created_at: string
          created_by: string | null
          enabled: boolean
          event_type: string
          filter: Json
          id: string
          input_template: Json
          updated_at: string
          workflow_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          event_type: string
          filter?: Json
          id?: string
          input_template?: Json
          updated_at?: string
          workflow_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          event_type?: string
          filter?: Json
          id?: string
          input_template?: Json
          updated_at?: string
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_workflow_triggers_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "ai_workflow_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_cohorts: {
        Row: {
          cohort_week: string
          created_at: string
          id: string
          retained: number
          users: number
          week_offset: number
        }
        Insert: {
          cohort_week: string
          created_at?: string
          id?: string
          retained?: number
          users?: number
          week_offset: number
        }
        Update: {
          cohort_week?: string
          created_at?: string
          id?: string
          retained?: number
          users?: number
          week_offset?: number
        }
        Relationships: []
      }
      analytics_daily: {
        Row: {
          count: number
          created_at: string
          day: string
          event_name: string
          id: string
          properties: Json
          unique_sessions: number
          unique_users: number
        }
        Insert: {
          count?: number
          created_at?: string
          day: string
          event_name: string
          id?: string
          properties?: Json
          unique_sessions?: number
          unique_users?: number
        }
        Update: {
          count?: number
          created_at?: string
          day?: string
          event_name?: string
          id?: string
          properties?: Json
          unique_sessions?: number
          unique_users?: number
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          country: string | null
          created_at: string
          device: string | null
          event_name: string
          id: string
          path: string | null
          properties: Json
          referrer: string | null
          session_id: string | null
          tenant_id: string | null
          ts: string
          user_id: string | null
          utm: Json
        }
        Insert: {
          country?: string | null
          created_at?: string
          device?: string | null
          event_name: string
          id?: string
          path?: string | null
          properties?: Json
          referrer?: string | null
          session_id?: string | null
          tenant_id?: string | null
          ts?: string
          user_id?: string | null
          utm?: Json
        }
        Update: {
          country?: string | null
          created_at?: string
          device?: string | null
          event_name?: string
          id?: string
          path?: string | null
          properties?: Json
          referrer?: string | null
          session_id?: string | null
          tenant_id?: string | null
          ts?: string
          user_id?: string | null
          utm?: Json
        }
        Relationships: []
      }
      analytics_funnels: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          steps: Json
          updated_at: string
          window_days: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          steps: Json
          updated_at?: string
          window_days?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          steps?: Json
          updated_at?: string
          window_days?: number
        }
        Relationships: []
      }
      api_keys: {
        Row: {
          created_at: string
          id: string
          key_hash: string
          last_used_at: string | null
          name: string
          prefix: string
          rate_limit_per_min: number
          revoked_at: string | null
          scopes: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          key_hash: string
          last_used_at?: string | null
          name: string
          prefix: string
          rate_limit_per_min?: number
          revoked_at?: string | null
          scopes?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          key_hash?: string
          last_used_at?: string | null
          name?: string
          prefix?: string
          rate_limit_per_min?: number
          revoked_at?: string | null
          scopes?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      api_request_logs: {
        Row: {
          api_key_id: string | null
          created_at: string
          id: string
          ip: string | null
          latency_ms: number | null
          method: string
          path: string
          status: number
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          api_key_id?: string | null
          created_at?: string
          id?: string
          ip?: string | null
          latency_ms?: number | null
          method: string
          path: string
          status: number
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          api_key_id?: string | null
          created_at?: string
          id?: string
          ip?: string | null
          latency_ms?: number | null
          method?: string
          path?: string
          status?: number
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "api_request_logs_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      app_environments: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          is_production: boolean
          label: string
          slug: string
          sort_order: number
          tier: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_production?: boolean
          label: string
          slug: string
          sort_order?: number
          tier?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_production?: boolean
          label?: string
          slug?: string
          sort_order?: number
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      audit_export_jobs: {
        Row: {
          bytes: number | null
          created_at: string
          format: string
          id: string
          range_end: string
          range_start: string
          requested_by: string
          row_count: number | null
          status: string
          storage_key: string | null
        }
        Insert: {
          bytes?: number | null
          created_at?: string
          format: string
          id?: string
          range_end: string
          range_start: string
          requested_by: string
          row_count?: number | null
          status?: string
          storage_key?: string | null
        }
        Update: {
          bytes?: number | null
          created_at?: string
          format?: string
          id?: string
          range_end?: string
          range_start?: string
          requested_by?: string
          row_count?: number | null
          status?: string
          storage_key?: string | null
        }
        Relationships: []
      }
      audit_log_archives: {
        Row: {
          created_at: string
          id: string
          period_end: string
          period_start: string
          record_count: number
          size_bytes: number | null
          storage_path: string
        }
        Insert: {
          created_at?: string
          id?: string
          period_end: string
          period_start: string
          record_count?: number
          size_bytes?: number | null
          storage_path: string
        }
        Update: {
          created_at?: string
          id?: string
          period_end?: string
          period_start?: string
          record_count?: number
          size_bytes?: number | null
          storage_path?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          diff: Json | null
          entity_id: string | null
          entity_type: string | null
          id: string
          ip_address: unknown
          user_agent: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          diff?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          ip_address?: unknown
          user_agent?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          diff?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          ip_address?: unknown
          user_agent?: string | null
        }
        Relationships: []
      }
      authz_break_glass: {
        Row: {
          activated_at: string | null
          approved_at: string | null
          approver_id: string | null
          created_at: string
          expires_at: string
          id: string
          justification: string
          metadata: Json
          org_id: string | null
          permissions: string[]
          requested_at: string
          requestor_id: string
          revoked_at: string | null
          revoked_by: string | null
          scope_id: string | null
          scope_type: Database["public"]["Enums"]["authz_scope_type"]
          status: Database["public"]["Enums"]["authz_break_glass_status"]
          updated_at: string
        }
        Insert: {
          activated_at?: string | null
          approved_at?: string | null
          approver_id?: string | null
          created_at?: string
          expires_at: string
          id?: string
          justification: string
          metadata?: Json
          org_id?: string | null
          permissions?: string[]
          requested_at?: string
          requestor_id: string
          revoked_at?: string | null
          revoked_by?: string | null
          scope_id?: string | null
          scope_type?: Database["public"]["Enums"]["authz_scope_type"]
          status?: Database["public"]["Enums"]["authz_break_glass_status"]
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          approved_at?: string | null
          approver_id?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          justification?: string
          metadata?: Json
          org_id?: string | null
          permissions?: string[]
          requested_at?: string
          requestor_id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          scope_id?: string | null
          scope_type?: Database["public"]["Enums"]["authz_scope_type"]
          status?: Database["public"]["Enums"]["authz_break_glass_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "authz_break_glass_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      authz_decision_cache: {
        Row: {
          cache_key: string
          created_at: string
          decision: Json
          expires_at: string
          principal_id: string
          tenant_id: string | null
        }
        Insert: {
          cache_key: string
          created_at?: string
          decision: Json
          expires_at: string
          principal_id: string
          tenant_id?: string | null
        }
        Update: {
          cache_key?: string
          created_at?: string
          decision?: Json
          expires_at?: string
          principal_id?: string
          tenant_id?: string | null
        }
        Relationships: []
      }
      authz_decision_log: {
        Row: {
          action: string
          actor_id: string | null
          attributes: Json
          decision: Database["public"]["Enums"]["authz_effect"]
          hash: string
          id: number
          latency_ms: number | null
          matched_policy_ids: string[]
          matched_role_ids: string[]
          prev_hash: string | null
          reason: string | null
          request_id: string | null
          resource_id: string | null
          resource_type: string | null
          tenant_id: string | null
          ts: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          attributes?: Json
          decision: Database["public"]["Enums"]["authz_effect"]
          hash: string
          id?: number
          latency_ms?: number | null
          matched_policy_ids?: string[]
          matched_role_ids?: string[]
          prev_hash?: string | null
          reason?: string | null
          request_id?: string | null
          resource_id?: string | null
          resource_type?: string | null
          tenant_id?: string | null
          ts?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          attributes?: Json
          decision?: Database["public"]["Enums"]["authz_effect"]
          hash?: string
          id?: number
          latency_ms?: number | null
          matched_policy_ids?: string[]
          matched_role_ids?: string[]
          prev_hash?: string | null
          reason?: string | null
          request_id?: string | null
          resource_id?: string | null
          resource_type?: string | null
          tenant_id?: string | null
          ts?: string
        }
        Relationships: []
      }
      authz_effective_permissions: {
        Row: {
          condition: Json | null
          id: string
          org_id: string | null
          permission_key: string
          principal_id: string
          refreshed_at: string
          scope_id: string | null
          scope_type: Database["public"]["Enums"]["authz_scope_type"]
          source_binding_id: string | null
          source_role_id: string | null
        }
        Insert: {
          condition?: Json | null
          id?: string
          org_id?: string | null
          permission_key: string
          principal_id: string
          refreshed_at?: string
          scope_id?: string | null
          scope_type?: Database["public"]["Enums"]["authz_scope_type"]
          source_binding_id?: string | null
          source_role_id?: string | null
        }
        Update: {
          condition?: Json | null
          id?: string
          org_id?: string | null
          permission_key?: string
          principal_id?: string
          refreshed_at?: string
          scope_id?: string | null
          scope_type?: Database["public"]["Enums"]["authz_scope_type"]
          source_binding_id?: string | null
          source_role_id?: string | null
        }
        Relationships: []
      }
      authz_ownership_grants: {
        Row: {
          created_at: string
          granted_by: string | null
          id: string
          org_id: string | null
          principal_id: string
          resource_id: string
          resource_type: string
          revoked_at: string | null
          role: Database["public"]["Enums"]["authz_ownership_role"]
          updated_at: string
          valid_until: string | null
        }
        Insert: {
          created_at?: string
          granted_by?: string | null
          id?: string
          org_id?: string | null
          principal_id: string
          resource_id: string
          resource_type: string
          revoked_at?: string | null
          role: Database["public"]["Enums"]["authz_ownership_role"]
          updated_at?: string
          valid_until?: string | null
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          id?: string
          org_id?: string | null
          principal_id?: string
          resource_id?: string
          resource_type?: string
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["authz_ownership_role"]
          updated_at?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "authz_ownership_grants_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      authz_permissions: {
        Row: {
          action: string
          category: string
          created_at: string
          description: string | null
          id: string
          is_dangerous: boolean
          is_wildcard: boolean
          key: string
          resource: string
          updated_at: string
        }
        Insert: {
          action: string
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          is_dangerous?: boolean
          is_wildcard?: boolean
          key: string
          resource: string
          updated_at?: string
        }
        Update: {
          action?: string
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          is_dangerous?: boolean
          is_wildcard?: boolean
          key?: string
          resource?: string
          updated_at?: string
        }
        Relationships: []
      }
      authz_policies: {
        Row: {
          action_match: Json
          condition: Json | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          effect: Database["public"]["Enums"]["authz_effect"]
          enabled: boolean
          id: string
          key: string
          metadata: Json
          name: string
          org_id: string | null
          priority: number
          resource_match: Json
          scope_type: Database["public"]["Enums"]["authz_scope_type"]
          subject_match: Json
          updated_at: string
          updated_by: string | null
          valid_from: string | null
          valid_until: string | null
          version: number
        }
        Insert: {
          action_match?: Json
          condition?: Json | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          effect?: Database["public"]["Enums"]["authz_effect"]
          enabled?: boolean
          id?: string
          key: string
          metadata?: Json
          name: string
          org_id?: string | null
          priority?: number
          resource_match?: Json
          scope_type?: Database["public"]["Enums"]["authz_scope_type"]
          subject_match?: Json
          updated_at?: string
          updated_by?: string | null
          valid_from?: string | null
          valid_until?: string | null
          version?: number
        }
        Update: {
          action_match?: Json
          condition?: Json | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          effect?: Database["public"]["Enums"]["authz_effect"]
          enabled?: boolean
          id?: string
          key?: string
          metadata?: Json
          name?: string
          org_id?: string | null
          priority?: number
          resource_match?: Json
          scope_type?: Database["public"]["Enums"]["authz_scope_type"]
          subject_match?: Json
          updated_at?: string
          updated_by?: string | null
          valid_from?: string | null
          valid_until?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "authz_policies_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      authz_resource_attributes: {
        Row: {
          attributes: Json
          classification: Database["public"]["Enums"]["authz_classification"]
          created_at: string
          id: string
          org_id: string | null
          owner_id: string | null
          resource_id: string
          resource_type: string
          sensitivity: number
          tags: string[]
          updated_at: string
          visibility: string
        }
        Insert: {
          attributes?: Json
          classification?: Database["public"]["Enums"]["authz_classification"]
          created_at?: string
          id?: string
          org_id?: string | null
          owner_id?: string | null
          resource_id: string
          resource_type: string
          sensitivity?: number
          tags?: string[]
          updated_at?: string
          visibility?: string
        }
        Update: {
          attributes?: Json
          classification?: Database["public"]["Enums"]["authz_classification"]
          created_at?: string
          id?: string
          org_id?: string | null
          owner_id?: string | null
          resource_id?: string
          resource_type?: string
          sensitivity?: number
          tags?: string[]
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "authz_resource_attributes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      authz_role_bindings: {
        Row: {
          assigned_by: string | null
          created_at: string
          id: string
          justification: string | null
          metadata: Json
          org_id: string | null
          principal_id: string
          principal_type: Database["public"]["Enums"]["authz_principal_type"]
          revoked_at: string | null
          revoked_by: string | null
          role_id: string
          scope_id: string | null
          scope_type: Database["public"]["Enums"]["authz_scope_type"]
          updated_at: string
          valid_from: string
          valid_until: string | null
        }
        Insert: {
          assigned_by?: string | null
          created_at?: string
          id?: string
          justification?: string | null
          metadata?: Json
          org_id?: string | null
          principal_id: string
          principal_type?: Database["public"]["Enums"]["authz_principal_type"]
          revoked_at?: string | null
          revoked_by?: string | null
          role_id: string
          scope_id?: string | null
          scope_type?: Database["public"]["Enums"]["authz_scope_type"]
          updated_at?: string
          valid_from?: string
          valid_until?: string | null
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          id?: string
          justification?: string | null
          metadata?: Json
          org_id?: string | null
          principal_id?: string
          principal_type?: Database["public"]["Enums"]["authz_principal_type"]
          revoked_at?: string | null
          revoked_by?: string | null
          role_id?: string
          scope_id?: string | null
          scope_type?: Database["public"]["Enums"]["authz_scope_type"]
          updated_at?: string
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "authz_role_bindings_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "authz_role_bindings_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "authz_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      authz_role_conflicts: {
        Row: {
          created_at: string
          id: string
          reason: string
          role_a_id: string
          role_b_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          reason: string
          role_a_id: string
          role_b_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          role_a_id?: string
          role_b_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "authz_role_conflicts_role_a_id_fkey"
            columns: ["role_a_id"]
            isOneToOne: false
            referencedRelation: "authz_roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "authz_role_conflicts_role_b_id_fkey"
            columns: ["role_b_id"]
            isOneToOne: false
            referencedRelation: "authz_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      authz_role_permissions: {
        Row: {
          condition: Json | null
          created_at: string
          id: string
          permission_id: string
          role_id: string
        }
        Insert: {
          condition?: Json | null
          created_at?: string
          id?: string
          permission_id: string
          role_id: string
        }
        Update: {
          condition?: Json | null
          created_at?: string
          id?: string
          permission_id?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "authz_role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "authz_permissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "authz_role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "authz_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      authz_roles: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          is_system: boolean
          is_template: boolean
          key: string
          metadata: Json
          name: string
          org_id: string | null
          parent_role_id: string | null
          scope_type: Database["public"]["Enums"]["authz_scope_type"]
          updated_at: string
          updated_by: string | null
          version: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_system?: boolean
          is_template?: boolean
          key: string
          metadata?: Json
          name: string
          org_id?: string | null
          parent_role_id?: string | null
          scope_type?: Database["public"]["Enums"]["authz_scope_type"]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_system?: boolean
          is_template?: boolean
          key?: string
          metadata?: Json
          name?: string
          org_id?: string | null
          parent_role_id?: string | null
          scope_type?: Database["public"]["Enums"]["authz_scope_type"]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "authz_roles_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "authz_roles_parent_role_id_fkey"
            columns: ["parent_role_id"]
            isOneToOne: false
            referencedRelation: "authz_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      badges: {
        Row: {
          created_at: string
          description: string | null
          icon: string | null
          id: string
          name: string
          slug: string
          tier: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          slug: string
          tier?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          slug?: string
          tier?: string
        }
        Relationships: []
      }
      billing_events: {
        Row: {
          created_at: string
          error: string | null
          event_type: string
          external_id: string | null
          id: string
          payload: Json
          processed_at: string | null
          provider: string
          status: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          error?: string | null
          event_type: string
          external_id?: string | null
          id?: string
          payload?: Json
          processed_at?: string | null
          provider?: string
          status?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error?: string | null
          event_type?: string
          external_id?: string | null
          id?: string
          payload?: Json
          processed_at?: string | null
          provider?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      billing_webhook_events: {
        Row: {
          event_id: string
          event_type: string
          id: string
          payload: Json
          process_error: string | null
          processed_at: string | null
          provider: string
          received_at: string
          signature: string | null
        }
        Insert: {
          event_id: string
          event_type: string
          id?: string
          payload: Json
          process_error?: string | null
          processed_at?: string | null
          provider: string
          received_at?: string
          signature?: string | null
        }
        Update: {
          event_id?: string
          event_type?: string
          id?: string
          payload?: Json
          process_error?: string | null
          processed_at?: string | null
          provider?: string
          received_at?: string
          signature?: string | null
        }
        Relationships: []
      }
      blog_authors: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          id: string
          name: string
          slug: string
          twitter: string | null
          updated_at: string
          user_id: string | null
          website: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          id?: string
          name: string
          slug: string
          twitter?: string | null
          updated_at?: string
          user_id?: string | null
          website?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          id?: string
          name?: string
          slug?: string
          twitter?: string | null
          updated_at?: string
          user_id?: string | null
          website?: string | null
        }
        Relationships: []
      }
      blog_bookmarks: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_bookmarks_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "blog_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          parent_id: string | null
          post_id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          parent_id?: string | null
          post_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          post_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "blog_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_tags: {
        Row: {
          post_id: string
          tag_id: string
        }
        Insert: {
          post_id: string
          tag_id: string
        }
        Update: {
          post_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_tags_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_post_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "blog_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_views: {
        Row: {
          created_at: string
          id: string
          post_id: string
          session_id: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          session_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          session_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_views_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_posts: {
        Row: {
          author_id: string | null
          body_mdx: string | null
          canonical_url: string | null
          category_id: string | null
          cover_image: string | null
          created_at: string
          deleted_at: string | null
          excerpt: string | null
          id: string
          is_featured: boolean
          latest_published_revision_no: number | null
          like_count: number
          og_image: string | null
          published_at: string | null
          reading_time_min: number | null
          scheduled_at: string | null
          seo_description: string | null
          seo_title: string | null
          series_id: string | null
          series_order: number | null
          slug: string
          status: string
          title: string
          updated_at: string
          version: number
          view_count: number
        }
        Insert: {
          author_id?: string | null
          body_mdx?: string | null
          canonical_url?: string | null
          category_id?: string | null
          cover_image?: string | null
          created_at?: string
          deleted_at?: string | null
          excerpt?: string | null
          id?: string
          is_featured?: boolean
          latest_published_revision_no?: number | null
          like_count?: number
          og_image?: string | null
          published_at?: string | null
          reading_time_min?: number | null
          scheduled_at?: string | null
          seo_description?: string | null
          seo_title?: string | null
          series_id?: string | null
          series_order?: number | null
          slug: string
          status?: string
          title: string
          updated_at?: string
          version?: number
          view_count?: number
        }
        Update: {
          author_id?: string | null
          body_mdx?: string | null
          canonical_url?: string | null
          category_id?: string | null
          cover_image?: string | null
          created_at?: string
          deleted_at?: string | null
          excerpt?: string | null
          id?: string
          is_featured?: boolean
          latest_published_revision_no?: number | null
          like_count?: number
          og_image?: string | null
          published_at?: string | null
          reading_time_min?: number | null
          scheduled_at?: string | null
          seo_description?: string | null
          seo_title?: string | null
          series_id?: string | null
          series_order?: number | null
          slug?: string
          status?: string
          title?: string
          updated_at?: string
          version?: number
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "blog_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "blog_authors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_posts_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "blog_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_posts_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "blog_series"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_revisions: {
        Row: {
          body_mdx: string | null
          created_at: string
          editor_id: string | null
          id: string
          post_id: string
          title: string | null
        }
        Insert: {
          body_mdx?: string | null
          created_at?: string
          editor_id?: string | null
          id?: string
          post_id: string
          title?: string | null
        }
        Update: {
          body_mdx?: string | null
          created_at?: string
          editor_id?: string | null
          id?: string
          post_id?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blog_revisions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_series: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      blog_tags: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      bug_reports: {
        Row: {
          created_at: string
          description: string
          id: string
          metadata: Json
          reporter_id: string | null
          severity: string
          status: string
          title: string
          updated_at: string
          url: string | null
        }
        Insert: {
          created_at?: string
          description: string
          id?: string
          metadata?: Json
          reporter_id?: string | null
          severity?: string
          status?: string
          title: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          metadata?: Json
          reporter_id?: string | null
          severity?: string
          status?: string
          title?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: []
      }
      canvas_sessions: {
        Row: {
          created_at: string
          id: string
          name: string
          tabs_json: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name?: string
          tabs_json?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          tabs_json?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      capacity_forecasts: {
        Row: {
          computed_at: string
          id: string
          intercept: number
          metric: string
          notes: string | null
          projected_30d: number
          projected_60d: number
          projected_90d: number
          slope_per_day: number
          tenant_id: string | null
          window_days: number
        }
        Insert: {
          computed_at?: string
          id?: string
          intercept: number
          metric: string
          notes?: string | null
          projected_30d: number
          projected_60d: number
          projected_90d: number
          slope_per_day: number
          tenant_id?: string | null
          window_days: number
        }
        Update: {
          computed_at?: string
          id?: string
          intercept?: number
          metric?: string
          notes?: string | null
          projected_30d?: number
          projected_60d?: number
          projected_90d?: number
          slope_per_day?: number
          tenant_id?: string | null
          window_days?: number
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          deleted_at: string | null
          description: string | null
          icon: string | null
          id: string
          name: string
          parent_id: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
          status: string
          updated_at: string
          version: number
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          parent_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
          status?: string
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          parent_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      category_analytics_daily: {
        Row: {
          ai_uses: number
          bounce: number
          category_id: string
          clicks: number
          conversion: number
          created_at: string
          ctr: number
          day: string
          engagement: number
          extra: Json
          id: string
          impressions: number
          revenue_cents: number
          updated_at: string
          views: number
        }
        Insert: {
          ai_uses?: number
          bounce?: number
          category_id: string
          clicks?: number
          conversion?: number
          created_at?: string
          ctr?: number
          day: string
          engagement?: number
          extra?: Json
          id?: string
          impressions?: number
          revenue_cents?: number
          updated_at?: string
          views?: number
        }
        Update: {
          ai_uses?: number
          bounce?: number
          category_id?: string
          clicks?: number
          conversion?: number
          created_at?: string
          ctr?: number
          day?: string
          engagement?: number
          extra?: Json
          id?: string
          impressions?: number
          revenue_cents?: number
          updated_at?: string
          views?: number
        }
        Relationships: [
          {
            foreignKeyName: "category_analytics_daily_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "category_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      category_assignments: {
        Row: {
          category_id: string
          created_at: string
          created_by: string | null
          entity_id: string
          entity_type: string
          id: string
          is_primary: boolean
          metadata: Json
          updated_at: string
          weight: number
        }
        Insert: {
          category_id: string
          created_at?: string
          created_by?: string | null
          entity_id: string
          entity_type: string
          id?: string
          is_primary?: boolean
          metadata?: Json
          updated_at?: string
          weight?: number
        }
        Update: {
          category_id?: string
          created_at?: string
          created_by?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          is_primary?: boolean
          metadata?: Json
          updated_at?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "category_assignments_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "category_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      category_closure: {
        Row: {
          ancestor_id: string
          depth: number
          descendant_id: string
        }
        Insert: {
          ancestor_id: string
          depth: number
          descendant_id: string
        }
        Update: {
          ancestor_id?: string
          depth?: number
          descendant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "category_closure_ancestor_id_fkey"
            columns: ["ancestor_id"]
            isOneToOne: false
            referencedRelation: "category_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "category_closure_descendant_id_fkey"
            columns: ["descendant_id"]
            isOneToOne: false
            referencedRelation: "category_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      category_events: {
        Row: {
          actor_id: string | null
          attempts: number
          category_id: string | null
          created_at: string
          delivered_at: string | null
          event: string
          id: string
          last_error: string | null
          payload: Json
          taxonomy_id: string | null
        }
        Insert: {
          actor_id?: string | null
          attempts?: number
          category_id?: string | null
          created_at?: string
          delivered_at?: string | null
          event: string
          id?: string
          last_error?: string | null
          payload?: Json
          taxonomy_id?: string | null
        }
        Update: {
          actor_id?: string | null
          attempts?: number
          category_id?: string | null
          created_at?: string
          delivered_at?: string | null
          event?: string
          id?: string
          last_error?: string | null
          payload?: Json
          taxonomy_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "category_events_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "category_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "category_events_taxonomy_id_fkey"
            columns: ["taxonomy_id"]
            isOneToOne: false
            referencedRelation: "taxonomies"
            referencedColumns: ["id"]
          },
        ]
      }
      category_nodes: {
        Row: {
          archived_at: string | null
          banner_image: string | null
          brand_assets: Json
          color: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          depth: number
          display_name: string
          emoji: string | null
          full_description: string | null
          icon: string | null
          icon_library: string | null
          id: string
          internal_name: string
          is_featured: boolean
          is_system: boolean
          keywords: string[]
          metadata: Json
          parent_id: string | null
          path: string
          published_at: string | null
          search_tsv: unknown
          seo: Json
          short_description: string | null
          slug: string
          sort_mode: Database["public"]["Enums"]["category_sort_mode"]
          sort_order: number
          sort_weight: number
          status: Database["public"]["Enums"]["category_status"]
          summary: string | null
          taxonomy_id: string
          tenant_id: string | null
          thumbnail: string | null
          updated_at: string
          updated_by: string | null
          version: number
          visibility: Database["public"]["Enums"]["category_visibility"]
        }
        Insert: {
          archived_at?: string | null
          banner_image?: string | null
          brand_assets?: Json
          color?: string | null
          cover_image?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          depth?: number
          display_name: string
          emoji?: string | null
          full_description?: string | null
          icon?: string | null
          icon_library?: string | null
          id?: string
          internal_name: string
          is_featured?: boolean
          is_system?: boolean
          keywords?: string[]
          metadata?: Json
          parent_id?: string | null
          path?: string
          published_at?: string | null
          search_tsv?: unknown
          seo?: Json
          short_description?: string | null
          slug: string
          sort_mode?: Database["public"]["Enums"]["category_sort_mode"]
          sort_order?: number
          sort_weight?: number
          status?: Database["public"]["Enums"]["category_status"]
          summary?: string | null
          taxonomy_id: string
          tenant_id?: string | null
          thumbnail?: string | null
          updated_at?: string
          updated_by?: string | null
          version?: number
          visibility?: Database["public"]["Enums"]["category_visibility"]
        }
        Update: {
          archived_at?: string | null
          banner_image?: string | null
          brand_assets?: Json
          color?: string | null
          cover_image?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          depth?: number
          display_name?: string
          emoji?: string | null
          full_description?: string | null
          icon?: string | null
          icon_library?: string | null
          id?: string
          internal_name?: string
          is_featured?: boolean
          is_system?: boolean
          keywords?: string[]
          metadata?: Json
          parent_id?: string | null
          path?: string
          published_at?: string | null
          search_tsv?: unknown
          seo?: Json
          short_description?: string | null
          slug?: string
          sort_mode?: Database["public"]["Enums"]["category_sort_mode"]
          sort_order?: number
          sort_weight?: number
          status?: Database["public"]["Enums"]["category_status"]
          summary?: string | null
          taxonomy_id?: string
          tenant_id?: string | null
          thumbnail?: string | null
          updated_at?: string
          updated_by?: string | null
          version?: number
          visibility?: Database["public"]["Enums"]["category_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "category_nodes_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "category_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "category_nodes_taxonomy_id_fkey"
            columns: ["taxonomy_id"]
            isOneToOne: false
            referencedRelation: "taxonomies"
            referencedColumns: ["id"]
          },
        ]
      }
      category_permissions: {
        Row: {
          action: Database["public"]["Enums"]["category_permission_action"]
          category_id: string
          created_at: string
          created_by: string | null
          effect: Database["public"]["Enums"]["category_permission_effect"]
          id: string
          subject_id: string
          subject_type: Database["public"]["Enums"]["category_permission_subject"]
          updated_at: string
        }
        Insert: {
          action: Database["public"]["Enums"]["category_permission_action"]
          category_id: string
          created_at?: string
          created_by?: string | null
          effect?: Database["public"]["Enums"]["category_permission_effect"]
          id?: string
          subject_id: string
          subject_type: Database["public"]["Enums"]["category_permission_subject"]
          updated_at?: string
        }
        Update: {
          action?: Database["public"]["Enums"]["category_permission_action"]
          category_id?: string
          created_at?: string
          created_by?: string | null
          effect?: Database["public"]["Enums"]["category_permission_effect"]
          id?: string
          subject_id?: string
          subject_type?: Database["public"]["Enums"]["category_permission_subject"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "category_permissions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "category_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      category_translations: {
        Row: {
          category_id: string
          created_at: string
          display_name: string | null
          full_description: string | null
          id: string
          keywords: string[]
          locale: string
          meta_description: string | null
          meta_title: string | null
          name: string | null
          search_tsv: unknown
          short_description: string | null
          slug: string | null
          summary: string | null
          updated_at: string
        }
        Insert: {
          category_id: string
          created_at?: string
          display_name?: string | null
          full_description?: string | null
          id?: string
          keywords?: string[]
          locale: string
          meta_description?: string | null
          meta_title?: string | null
          name?: string | null
          search_tsv?: unknown
          short_description?: string | null
          slug?: string | null
          summary?: string | null
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          display_name?: string | null
          full_description?: string | null
          id?: string
          keywords?: string[]
          locale?: string
          meta_description?: string | null
          meta_title?: string | null
          name?: string | null
          search_tsv?: unknown
          short_description?: string | null
          slug?: string | null
          summary?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "category_translations_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "category_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      category_versions: {
        Row: {
          category_id: string
          change_reason: string | null
          changed_by: string | null
          created_at: string
          id: string
          snapshot: Json
          version: number
        }
        Insert: {
          category_id: string
          change_reason?: string | null
          changed_by?: string | null
          created_at?: string
          id?: string
          snapshot: Json
          version: number
        }
        Update: {
          category_id?: string
          change_reason?: string | null
          changed_by?: string | null
          created_at?: string
          id?: string
          snapshot?: Json
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "category_versions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "category_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      changelog_entries: {
        Row: {
          body_mdx: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          items: Json
          latest_published_revision_no: number | null
          released_at: string | null
          sort_order: number
          status: string
          tag: string
          title: string
          updated_at: string
          version: string
        }
        Insert: {
          body_mdx?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          items?: Json
          latest_published_revision_no?: number | null
          released_at?: string | null
          sort_order?: number
          status?: string
          tag?: string
          title: string
          updated_at?: string
          version: string
        }
        Update: {
          body_mdx?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          items?: Json
          latest_published_revision_no?: number | null
          released_at?: string | null
          sort_order?: number
          status?: string
          tag?: string
          title?: string
          updated_at?: string
          version?: string
        }
        Relationships: []
      }
      cms_page_blocks: {
        Row: {
          block_kind: string
          content: Json
          created_at: string
          created_by: string | null
          id: string
          page_id: string
          sort_order: number
          updated_at: string
          updated_by: string | null
          version: number
        }
        Insert: {
          block_kind: string
          content?: Json
          created_at?: string
          created_by?: string | null
          id?: string
          page_id: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          block_kind?: string
          content?: Json
          created_at?: string
          created_by?: string | null
          id?: string
          page_id?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "cms_page_blocks_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "cms_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      cms_pages: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          latest_published_revision_no: number | null
          locale: string
          og_image_asset_id: string | null
          published_at: string | null
          route: string
          seo: Json
          slug: string
          status: string
          subtitle: string | null
          title: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          latest_published_revision_no?: number | null
          locale?: string
          og_image_asset_id?: string | null
          published_at?: string | null
          route: string
          seo?: Json
          slug: string
          status?: string
          subtitle?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          latest_published_revision_no?: number | null
          locale?: string
          og_image_asset_id?: string | null
          published_at?: string | null
          route?: string
          seo?: Json
          slug?: string
          status?: string
          subtitle?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: []
      }
      cms_pages_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          before: Json | null
          created_at: string
          entity_id: string
          id: string
          reason: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id: string
          id?: string
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id?: string
          id?: string
          reason?: string | null
        }
        Relationships: []
      }
      cms_revisions: {
        Row: {
          aggregate_id: string
          aggregate_type: string
          created_at: string
          created_by: string | null
          id: string
          is_published: boolean
          revision_no: number
          snapshot: Json
        }
        Insert: {
          aggregate_id: string
          aggregate_type: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_published?: boolean
          revision_no: number
          snapshot: Json
        }
        Update: {
          aggregate_id?: string
          aggregate_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_published?: boolean
          revision_no?: number
          snapshot?: Json
        }
        Relationships: []
      }
      collection_tools: {
        Row: {
          collection_id: string
          created_at: string
          note: string | null
          sort_order: number
          tool_id: string
        }
        Insert: {
          collection_id: string
          created_at?: string
          note?: string | null
          sort_order?: number
          tool_id: string
        }
        Update: {
          collection_id?: string
          created_at?: string
          note?: string | null
          sort_order?: number
          tool_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collection_tools_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_tools_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      collections: {
        Row: {
          created_at: string
          curator_id: string | null
          deleted_at: string | null
          description: string | null
          id: string
          is_public: boolean
          published_at: string | null
          slug: string
          title: string
          updated_at: string
          version: number
        }
        Insert: {
          created_at?: string
          curator_id?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_public?: boolean
          published_at?: string | null
          slug: string
          title: string
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          curator_id?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_public?: boolean
          published_at?: string | null
          slug?: string
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      compliance_docs: {
        Row: {
          created_at: string
          evidence_url: string | null
          framework: string | null
          id: string
          is_public: boolean
          name: string
          next_review_at: string | null
          notes: string | null
          owner: string | null
          reviewed_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          evidence_url?: string | null
          framework?: string | null
          id?: string
          is_public?: boolean
          name: string
          next_review_at?: string | null
          notes?: string | null
          owner?: string | null
          reviewed_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          evidence_url?: string | null
          framework?: string | null
          id?: string
          is_public?: boolean
          name?: string
          next_review_at?: string | null
          notes?: string | null
          owner?: string | null
          reviewed_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      content_tickets: {
        Row: {
          age_days: number
          created_at: string
          id: string
          iso_week: string
          level: string
          status: string
          tool_id: string
          updated_at: string
        }
        Insert: {
          age_days: number
          created_at?: string
          id?: string
          iso_week: string
          level: string
          status?: string
          tool_id: string
          updated_at?: string
        }
        Update: {
          age_days?: number
          created_at?: string
          id?: string
          iso_week?: string
          level?: string
          status?: string
          tool_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      coupon_redemptions: {
        Row: {
          coupon_id: string
          id: string
          invoice_id: string | null
          redeemed_at: string
          subscription_id: string | null
          user_id: string | null
          workspace_id: string | null
        }
        Insert: {
          coupon_id: string
          id?: string
          invoice_id?: string | null
          redeemed_at?: string
          subscription_id?: string | null
          user_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          coupon_id?: string
          id?: string
          invoice_id?: string | null
          redeemed_at?: string
          subscription_id?: string | null
          user_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "coupon_redemptions_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          active: boolean
          amount_off_cents: number | null
          code: string
          created_at: string
          currency: string | null
          duration: string
          duration_in_months: number | null
          expires_at: string | null
          id: string
          max_redemptions: number | null
          name: string | null
          percent_off: number | null
          redemptions: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          amount_off_cents?: number | null
          code: string
          created_at?: string
          currency?: string | null
          duration?: string
          duration_in_months?: number | null
          expires_at?: string | null
          id?: string
          max_redemptions?: number | null
          name?: string | null
          percent_off?: number | null
          redemptions?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          amount_off_cents?: number | null
          code?: string
          created_at?: string
          currency?: string | null
          duration?: string
          duration_in_months?: number | null
          expires_at?: string | null
          id?: string
          max_redemptions?: number | null
          name?: string | null
          percent_off?: number | null
          redemptions?: number
          updated_at?: string
        }
        Relationships: []
      }
      crm_activities: {
        Row: {
          activity_type: string
          body: string | null
          company_id: string | null
          completed_at: string | null
          contact_id: string | null
          created_at: string
          deal_id: string | null
          due_at: string | null
          duration_minutes: number | null
          id: string
          outcome: string | null
          owner_id: string | null
          subject: string
          updated_at: string
        }
        Insert: {
          activity_type?: string
          body?: string | null
          company_id?: string | null
          completed_at?: string | null
          contact_id?: string | null
          created_at?: string
          deal_id?: string | null
          due_at?: string | null
          duration_minutes?: number | null
          id?: string
          outcome?: string | null
          owner_id?: string | null
          subject: string
          updated_at?: string
        }
        Update: {
          activity_type?: string
          body?: string | null
          company_id?: string | null
          completed_at?: string | null
          contact_id?: string | null
          created_at?: string
          deal_id?: string | null
          due_at?: string | null
          duration_minutes?: number | null
          id?: string
          outcome?: string | null
          owner_id?: string | null
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_activities_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_activities_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_activities_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "crm_deals"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_automation_runs: {
        Row: {
          automation_id: string
          error: string | null
          finished_at: string | null
          id: string
          log: Json
          started_at: string
          status: string
          trigger_payload: Json
        }
        Insert: {
          automation_id: string
          error?: string | null
          finished_at?: string | null
          id?: string
          log?: Json
          started_at?: string
          status?: string
          trigger_payload?: Json
        }
        Update: {
          automation_id?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          log?: Json
          started_at?: string
          status?: string
          trigger_payload?: Json
        }
        Relationships: [
          {
            foreignKeyName: "crm_automation_runs_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "crm_automations"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_automations: {
        Row: {
          actions: Json
          conditions: Json
          created_at: string
          created_by: string | null
          description: string | null
          enabled: boolean
          id: string
          last_run_at: string | null
          name: string
          run_count: number
          trigger_config: Json
          trigger_type: string
          updated_at: string
        }
        Insert: {
          actions?: Json
          conditions?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          name: string
          run_count?: number
          trigger_config?: Json
          trigger_type: string
          updated_at?: string
        }
        Update: {
          actions?: Json
          conditions?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          name?: string
          run_count?: number
          trigger_config?: Json
          trigger_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      crm_companies: {
        Row: {
          annual_revenue: number | null
          country: string | null
          created_at: string
          custom_fields: Json
          description: string | null
          domain: string | null
          id: string
          industry: string | null
          name: string
          owner_id: string | null
          phone: string | null
          size: string | null
          tags: string[]
          updated_at: string
          website: string | null
        }
        Insert: {
          annual_revenue?: number | null
          country?: string | null
          created_at?: string
          custom_fields?: Json
          description?: string | null
          domain?: string | null
          id?: string
          industry?: string | null
          name: string
          owner_id?: string | null
          phone?: string | null
          size?: string | null
          tags?: string[]
          updated_at?: string
          website?: string | null
        }
        Update: {
          annual_revenue?: number | null
          country?: string | null
          created_at?: string
          custom_fields?: Json
          description?: string | null
          domain?: string | null
          id?: string
          industry?: string | null
          name?: string
          owner_id?: string | null
          phone?: string | null
          size?: string | null
          tags?: string[]
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      crm_contacts: {
        Row: {
          company_id: string | null
          created_at: string
          custom_fields: Json
          email: string | null
          first_name: string | null
          id: string
          job_title: string | null
          last_activity_at: string | null
          last_name: string | null
          lead_score: number
          lead_source: string | null
          lifecycle_stage: string
          marketing_consent: boolean
          owner_id: string | null
          phone: string | null
          status: string
          tags: string[]
          unsubscribed: boolean
          updated_at: string
          user_id: string | null
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          custom_fields?: Json
          email?: string | null
          first_name?: string | null
          id?: string
          job_title?: string | null
          last_activity_at?: string | null
          last_name?: string | null
          lead_score?: number
          lead_source?: string | null
          lifecycle_stage?: string
          marketing_consent?: boolean
          owner_id?: string | null
          phone?: string | null
          status?: string
          tags?: string[]
          unsubscribed?: boolean
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          company_id?: string | null
          created_at?: string
          custom_fields?: Json
          email?: string | null
          first_name?: string | null
          id?: string
          job_title?: string | null
          last_activity_at?: string | null
          last_name?: string | null
          lead_score?: number
          lead_source?: string | null
          lifecycle_stage?: string
          marketing_consent?: boolean
          owner_id?: string | null
          phone?: string | null
          status?: string
          tags?: string[]
          unsubscribed?: boolean
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_contacts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_deals: {
        Row: {
          close_reason: string | null
          closed_at: string | null
          company_id: string | null
          contact_id: string | null
          created_at: string
          currency: string
          custom_fields: Json
          expected_close_date: string | null
          id: string
          owner_id: string | null
          pipeline_id: string | null
          probability: number
          source: string | null
          stage_id: string | null
          status: string
          tags: string[]
          title: string
          updated_at: string
          value_amount: number
        }
        Insert: {
          close_reason?: string | null
          closed_at?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          currency?: string
          custom_fields?: Json
          expected_close_date?: string | null
          id?: string
          owner_id?: string | null
          pipeline_id?: string | null
          probability?: number
          source?: string | null
          stage_id?: string | null
          status?: string
          tags?: string[]
          title: string
          updated_at?: string
          value_amount?: number
        }
        Update: {
          close_reason?: string | null
          closed_at?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          currency?: string
          custom_fields?: Json
          expected_close_date?: string | null
          id?: string
          owner_id?: string | null
          pipeline_id?: string | null
          probability?: number
          source?: string | null
          stage_id?: string | null
          status?: string
          tags?: string[]
          title?: string
          updated_at?: string
          value_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "crm_deals_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_deals_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_deals_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "crm_pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_deals_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "crm_pipeline_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_notes: {
        Row: {
          body: string
          company_id: string | null
          contact_id: string | null
          created_at: string
          deal_id: string | null
          id: string
          owner_id: string | null
          pinned: boolean
          updated_at: string
        }
        Insert: {
          body: string
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          deal_id?: string | null
          id?: string
          owner_id?: string | null
          pinned?: boolean
          updated_at?: string
        }
        Update: {
          body?: string
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          deal_id?: string | null
          id?: string
          owner_id?: string | null
          pinned?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_notes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_notes_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_notes_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "crm_deals"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_pipeline_stages: {
        Row: {
          created_at: string
          id: string
          is_lost: boolean
          is_won: boolean
          name: string
          pipeline_id: string
          position: number
          win_probability: number
        }
        Insert: {
          created_at?: string
          id?: string
          is_lost?: boolean
          is_won?: boolean
          name: string
          pipeline_id: string
          position?: number
          win_probability?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_lost?: boolean
          is_won?: boolean
          name?: string
          pipeline_id?: string
          position?: number
          win_probability?: number
        }
        Relationships: [
          {
            foreignKeyName: "crm_pipeline_stages_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "crm_pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_pipelines: {
        Row: {
          archived: boolean
          created_at: string
          description: string | null
          id: string
          is_default: boolean
          name: string
          updated_at: string
        }
        Insert: {
          archived?: boolean
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      crm_tasks: {
        Row: {
          assignee_id: string | null
          company_id: string | null
          completed_at: string | null
          contact_id: string | null
          created_at: string
          deal_id: string | null
          description: string | null
          due_at: string | null
          id: string
          owner_id: string | null
          priority: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          assignee_id?: string | null
          company_id?: string | null
          completed_at?: string | null
          contact_id?: string | null
          created_at?: string
          deal_id?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          owner_id?: string | null
          priority?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          company_id?: string | null
          completed_at?: string | null
          contact_id?: string | null
          created_at?: string
          deal_id?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          owner_id?: string | null
          priority?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_tasks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_tasks_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_tasks_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "crm_deals"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_agents: {
        Row: {
          availability: string
          created_at: string
          display_name: string | null
          id: string
          is_active: boolean
          languages: string[]
          last_seen_at: string | null
          max_concurrent_chats: number
          max_concurrent_tickets: number
          skills: string[]
          team_id: string | null
          tenant_id: string | null
          timezone: string
          updated_at: string
          user_id: string
          working_hours: Json
        }
        Insert: {
          availability?: string
          created_at?: string
          display_name?: string | null
          id?: string
          is_active?: boolean
          languages?: string[]
          last_seen_at?: string | null
          max_concurrent_chats?: number
          max_concurrent_tickets?: number
          skills?: string[]
          team_id?: string | null
          tenant_id?: string | null
          timezone?: string
          updated_at?: string
          user_id: string
          working_hours?: Json
        }
        Update: {
          availability?: string
          created_at?: string
          display_name?: string | null
          id?: string
          is_active?: boolean
          languages?: string[]
          last_seen_at?: string | null
          max_concurrent_chats?: number
          max_concurrent_tickets?: number
          skills?: string[]
          team_id?: string | null
          tenant_id?: string | null
          timezone?: string
          updated_at?: string
          user_id?: string
          working_hours?: Json
        }
        Relationships: [
          {
            foreignKeyName: "cs_agents_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "cs_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_automation_runs: {
        Row: {
          actions_applied: Json
          automation_id: string
          created_at: string
          duration_ms: number | null
          error: string | null
          id: string
          status: string
          ticket_id: string | null
        }
        Insert: {
          actions_applied?: Json
          automation_id: string
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          id?: string
          status?: string
          ticket_id?: string | null
        }
        Update: {
          actions_applied?: Json
          automation_id?: string
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          id?: string
          status?: string
          ticket_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cs_automation_runs_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "cs_automations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_automation_runs_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "cs_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_automations: {
        Row: {
          actions: Json
          conditions: Json
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_enabled: boolean
          last_error: string | null
          last_run_at: string | null
          name: string
          position: number
          tenant_id: string | null
          trigger_type: string
          updated_at: string
        }
        Insert: {
          actions?: Json
          conditions?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_enabled?: boolean
          last_error?: string | null
          last_run_at?: string | null
          name: string
          position?: number
          tenant_id?: string | null
          trigger_type: string
          updated_at?: string
        }
        Update: {
          actions?: Json
          conditions?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_enabled?: boolean
          last_error?: string | null
          last_run_at?: string | null
          name?: string
          position?: number
          tenant_id?: string | null
          trigger_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      cs_business_hours: {
        Row: {
          created_at: string
          id: string
          is_default: boolean
          name: string
          schedule: Json
          tenant_id: string | null
          timezone: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
          schedule?: Json
          tenant_id?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          schedule?: Json
          tenant_id?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      cs_chat_messages: {
        Row: {
          attachment_path: string | null
          author_id: string | null
          author_type: string
          body: string
          chat_id: string
          created_at: string
          delivery_status: string
          id: string
          metadata: Json
        }
        Insert: {
          attachment_path?: string | null
          author_id?: string | null
          author_type?: string
          body: string
          chat_id: string
          created_at?: string
          delivery_status?: string
          id?: string
          metadata?: Json
        }
        Update: {
          attachment_path?: string | null
          author_id?: string | null
          author_type?: string
          body?: string
          chat_id?: string
          created_at?: string
          delivery_status?: string
          id?: string
          metadata?: Json
        }
        Relationships: [
          {
            foreignKeyName: "cs_chat_messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "cs_chats"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_chat_routing_rules: {
        Row: {
          conditions: Json
          created_at: string
          id: string
          is_active: boolean
          language: string | null
          name: string
          position: number
          required_skills: string[]
          team_id: string | null
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          conditions?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          language?: string | null
          name: string
          position?: number
          required_skills?: string[]
          team_id?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          conditions?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          language?: string | null
          name?: string
          position?: number
          required_skills?: string[]
          team_id?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_chat_routing_rules_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "cs_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_chats: {
        Row: {
          accepted_at: string | null
          agent_id: string | null
          company_id: string | null
          contact_id: string | null
          created_at: string
          customer_id: string | null
          ended_at: string | null
          escalated_ticket_id: string | null
          id: string
          language: string | null
          metadata: Json
          offline: boolean
          page_url: string | null
          priority_slug: string
          queued_at: string
          status: string
          team_id: string | null
          tenant_id: string | null
          tool_slug: string | null
          transfer_count: number
          updated_at: string
          visitor_id: string | null
        }
        Insert: {
          accepted_at?: string | null
          agent_id?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          customer_id?: string | null
          ended_at?: string | null
          escalated_ticket_id?: string | null
          id?: string
          language?: string | null
          metadata?: Json
          offline?: boolean
          page_url?: string | null
          priority_slug?: string
          queued_at?: string
          status?: string
          team_id?: string | null
          tenant_id?: string | null
          tool_slug?: string | null
          transfer_count?: number
          updated_at?: string
          visitor_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          agent_id?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          customer_id?: string | null
          ended_at?: string | null
          escalated_ticket_id?: string | null
          id?: string
          language?: string | null
          metadata?: Json
          offline?: boolean
          page_url?: string | null
          priority_slug?: string
          queued_at?: string
          status?: string
          team_id?: string | null
          tenant_id?: string | null
          tool_slug?: string | null
          transfer_count?: number
          updated_at?: string
          visitor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cs_chats_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_chats_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_chats_escalated_ticket_id_fkey"
            columns: ["escalated_ticket_id"]
            isOneToOne: false
            referencedRelation: "cs_tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_chats_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "cs_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_csat_responses: {
        Row: {
          agent_id: string | null
          chat_id: string | null
          comment: string | null
          company_id: string | null
          created_at: string
          id: string
          score: number
          survey_type: string
          team_id: string | null
          tenant_id: string | null
          ticket_id: string | null
          user_id: string | null
        }
        Insert: {
          agent_id?: string | null
          chat_id?: string | null
          comment?: string | null
          company_id?: string | null
          created_at?: string
          id?: string
          score: number
          survey_type?: string
          team_id?: string | null
          tenant_id?: string | null
          ticket_id?: string | null
          user_id?: string | null
        }
        Update: {
          agent_id?: string | null
          chat_id?: string | null
          comment?: string | null
          company_id?: string | null
          created_at?: string
          id?: string
          score?: number
          survey_type?: string
          team_id?: string | null
          tenant_id?: string | null
          ticket_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cs_csat_responses_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "cs_chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_csat_responses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_csat_responses_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "cs_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_csat_responses_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "cs_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_escalation_updates: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          escalation_id: string
          id: string
          update_type: string
          visibility: string
        }
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          escalation_id: string
          id?: string
          update_type?: string
          visibility?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          escalation_id?: string
          id?: string
          update_type?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_escalation_updates_escalation_id_fkey"
            columns: ["escalation_id"]
            isOneToOne: false
            referencedRelation: "cs_escalations"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_escalations: {
        Row: {
          acknowledged_at: string | null
          company_id: string | null
          created_at: string
          created_by: string | null
          escalation_type: string
          id: string
          incident_id: string | null
          owner_id: string | null
          reason: string
          resolution: string | null
          resolved_at: string | null
          severity: string
          sla_due_at: string | null
          status: string
          team_id: string | null
          tenant_id: string | null
          ticket_id: string | null
          updated_at: string
        }
        Insert: {
          acknowledged_at?: string | null
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          escalation_type?: string
          id?: string
          incident_id?: string | null
          owner_id?: string | null
          reason: string
          resolution?: string | null
          resolved_at?: string | null
          severity?: string
          sla_due_at?: string | null
          status?: string
          team_id?: string | null
          tenant_id?: string | null
          ticket_id?: string | null
          updated_at?: string
        }
        Update: {
          acknowledged_at?: string | null
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          escalation_type?: string
          id?: string
          incident_id?: string | null
          owner_id?: string | null
          reason?: string
          resolution?: string | null
          resolved_at?: string | null
          severity?: string
          sla_due_at?: string | null
          status?: string
          team_id?: string | null
          tenant_id?: string | null
          ticket_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_escalations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_escalations_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_escalations_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "cs_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_escalations_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "cs_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_feature_request_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          request_id: string
          updated_at: string
          visibility: string
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          request_id: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          request_id?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_feature_request_comments_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "feature_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_feedback: {
        Row: {
          category: string | null
          comment: string | null
          company_id: string | null
          contact_id: string | null
          created_at: string
          feature_area: string | null
          feature_request_id: string | null
          feedback_type: string
          id: string
          metadata: Json
          rating: number | null
          sentiment: string | null
          source: string
          status: string
          tenant_id: string | null
          ticket_id: string | null
          tool_slug: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          category?: string | null
          comment?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          feature_area?: string | null
          feature_request_id?: string | null
          feedback_type?: string
          id?: string
          metadata?: Json
          rating?: number | null
          sentiment?: string | null
          source?: string
          status?: string
          tenant_id?: string | null
          ticket_id?: string | null
          tool_slug?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          category?: string | null
          comment?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          feature_area?: string | null
          feature_request_id?: string | null
          feedback_type?: string
          id?: string
          metadata?: Json
          rating?: number | null
          sentiment?: string | null
          source?: string
          status?: string
          tenant_id?: string | null
          ticket_id?: string | null
          tool_slug?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cs_feedback_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_feedback_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_feedback_feature_request_id_fkey"
            columns: ["feature_request_id"]
            isOneToOne: false
            referencedRelation: "feature_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_feedback_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "cs_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_health_models: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          name: string
          signals: Json
          tenant_id: string | null
          thresholds: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          signals?: Json
          tenant_id?: string | null
          thresholds?: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          signals?: Json
          tenant_id?: string | null
          thresholds?: Json
          updated_at?: string
        }
        Relationships: []
      }
      cs_health_scores: {
        Row: {
          company_id: string | null
          computed_at: string
          created_at: string
          id: string
          model_id: string | null
          previous_score: number | null
          risk_level: string
          score: number
          signal_breakdown: Json
          status: string
          subject_type: string
          tenant_id: string | null
          trend: string
          user_id: string | null
        }
        Insert: {
          company_id?: string | null
          computed_at?: string
          created_at?: string
          id?: string
          model_id?: string | null
          previous_score?: number | null
          risk_level?: string
          score: number
          signal_breakdown?: Json
          status?: string
          subject_type?: string
          tenant_id?: string | null
          trend?: string
          user_id?: string | null
        }
        Update: {
          company_id?: string | null
          computed_at?: string
          created_at?: string
          id?: string
          model_id?: string | null
          previous_score?: number | null
          risk_level?: string
          score?: number
          signal_breakdown?: Json
          status?: string
          subject_type?: string
          tenant_id?: string | null
          trend?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cs_health_scores_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_health_scores_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "cs_health_models"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_holidays: {
        Row: {
          business_hours_id: string
          created_at: string
          holiday_date: string
          id: string
          name: string
        }
        Insert: {
          business_hours_id: string
          created_at?: string
          holiday_date: string
          id?: string
          name: string
        }
        Update: {
          business_hours_id?: string
          created_at?: string
          holiday_date?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_holidays_business_hours_id_fkey"
            columns: ["business_hours_id"]
            isOneToOne: false
            referencedRelation: "cs_business_hours"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_kb_article_feedback: {
        Row: {
          article_id: string | null
          article_path: string | null
          article_type: string
          comment: string | null
          created_at: string
          helpful: boolean
          id: string
          user_id: string | null
        }
        Insert: {
          article_id?: string | null
          article_path?: string | null
          article_type?: string
          comment?: string | null
          created_at?: string
          helpful: boolean
          id?: string
          user_id?: string | null
        }
        Update: {
          article_id?: string | null
          article_path?: string | null
          article_type?: string
          comment?: string | null
          created_at?: string
          helpful?: boolean
          id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      cs_kb_article_views: {
        Row: {
          article_id: string | null
          article_path: string | null
          article_type: string
          created_at: string
          id: string
          source: string
          ticket_id: string | null
          user_id: string | null
        }
        Insert: {
          article_id?: string | null
          article_path?: string | null
          article_type?: string
          created_at?: string
          id?: string
          source?: string
          ticket_id?: string | null
          user_id?: string | null
        }
        Update: {
          article_id?: string | null
          article_path?: string | null
          article_type?: string
          created_at?: string
          id?: string
          source?: string
          ticket_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cs_kb_article_views_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "cs_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_nps_campaigns: {
        Row: {
          audience: Json
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          min_days_between_surveys: number
          name: string
          question: string
          tenant_id: string | null
          trigger_config: Json
          trigger_type: string
          updated_at: string
        }
        Insert: {
          audience?: Json
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          min_days_between_surveys?: number
          name: string
          question?: string
          tenant_id?: string | null
          trigger_config?: Json
          trigger_type?: string
          updated_at?: string
        }
        Update: {
          audience?: Json
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          min_days_between_surveys?: number
          name?: string
          question?: string
          tenant_id?: string | null
          trigger_config?: Json
          trigger_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      cs_nps_responses: {
        Row: {
          campaign_id: string | null
          classification: string
          comment: string | null
          company_id: string | null
          contact_id: string | null
          created_at: string
          id: string
          score: number
          segment: string | null
          tenant_id: string | null
          user_id: string | null
        }
        Insert: {
          campaign_id?: string | null
          classification?: string
          comment?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          id?: string
          score: number
          segment?: string | null
          tenant_id?: string | null
          user_id?: string | null
        }
        Update: {
          campaign_id?: string | null
          classification?: string
          comment?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          id?: string
          score?: number
          segment?: string | null
          tenant_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cs_nps_responses_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "cs_nps_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_nps_responses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_nps_responses_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_queues: {
        Row: {
          assignment_strategy: string
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          is_active: boolean
          is_default: boolean
          match_rules: Json
          name: string
          position: number
          required_skills: string[]
          slug: string
          team_id: string | null
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          assignment_strategy?: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          match_rules?: Json
          name: string
          position?: number
          required_skills?: string[]
          slug: string
          team_id?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          assignment_strategy?: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          match_rules?: Json
          name?: string
          position?: number
          required_skills?: string[]
          slug?: string
          team_id?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_queues_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "cs_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_sla_policies: {
        Row: {
          business_hours_id: string | null
          company_id: string | null
          created_at: string
          description: string | null
          escalate_after_minutes: number | null
          first_response_minutes: number
          id: string
          is_active: boolean
          name: string
          next_response_minutes: number | null
          plan_slug: string | null
          position: number
          priority_slug: string | null
          resolution_minutes: number
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          business_hours_id?: string | null
          company_id?: string | null
          created_at?: string
          description?: string | null
          escalate_after_minutes?: number | null
          first_response_minutes?: number
          id?: string
          is_active?: boolean
          name: string
          next_response_minutes?: number | null
          plan_slug?: string | null
          position?: number
          priority_slug?: string | null
          resolution_minutes?: number
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          business_hours_id?: string | null
          company_id?: string | null
          created_at?: string
          description?: string | null
          escalate_after_minutes?: number | null
          first_response_minutes?: number
          id?: string
          is_active?: boolean
          name?: string
          next_response_minutes?: number | null
          plan_slug?: string | null
          position?: number
          priority_slug?: string | null
          resolution_minutes?: number
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_sla_policies_business_hours_id_fkey"
            columns: ["business_hours_id"]
            isOneToOne: false
            referencedRelation: "cs_business_hours"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_sla_policies_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_success_activities: {
        Row: {
          activity_type: string
          company_id: string | null
          contact_id: string | null
          created_at: string
          created_by: string | null
          crm_activity_id: string | null
          id: string
          notes: string | null
          occurred_at: string
          outcome: string | null
          owner_id: string | null
          plan_id: string | null
          subject: string
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          activity_type?: string
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          crm_activity_id?: string | null
          id?: string
          notes?: string | null
          occurred_at?: string
          outcome?: string | null
          owner_id?: string | null
          plan_id?: string | null
          subject: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          activity_type?: string
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          crm_activity_id?: string | null
          id?: string
          notes?: string | null
          occurred_at?: string
          outcome?: string | null
          owner_id?: string | null
          plan_id?: string | null
          subject?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_success_activities_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_success_activities_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_success_activities_crm_activity_id_fkey"
            columns: ["crm_activity_id"]
            isOneToOne: false
            referencedRelation: "crm_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_success_activities_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "cs_success_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_success_milestones: {
        Row: {
          completed_at: string | null
          created_at: string
          description: string | null
          id: string
          plan_id: string
          position: number
          status: string
          target_date: string | null
          title: string
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          plan_id: string
          position?: number
          status?: string
          target_date?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          plan_id?: string
          position?: number
          status?: string
          target_date?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_success_milestones_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "cs_success_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_success_plans: {
        Row: {
          company_id: string | null
          contact_id: string | null
          created_at: string
          created_by: string | null
          health_status: string | null
          id: string
          name: string
          objective: string | null
          outcomes: Json
          owner_id: string | null
          progress_pct: number
          risks: Json
          start_date: string | null
          status: string
          target_date: string | null
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          health_status?: string | null
          id?: string
          name: string
          objective?: string | null
          outcomes?: Json
          owner_id?: string | null
          progress_pct?: number
          risks?: Json
          start_date?: string | null
          status?: string
          target_date?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          health_status?: string | null
          id?: string
          name?: string
          objective?: string | null
          outcomes?: Json
          owner_id?: string | null
          progress_pct?: number
          risks?: Json
          start_date?: string | null
          status?: string
          target_date?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_success_plans_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_success_plans_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_success_tasks: {
        Row: {
          company_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          milestone_id: string | null
          owner_id: string | null
          plan_id: string | null
          priority: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          company_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          milestone_id?: string | null
          owner_id?: string | null
          plan_id?: string | null
          priority?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          company_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          milestone_id?: string | null
          owner_id?: string | null
          plan_id?: string | null
          priority?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_success_tasks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_success_tasks_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "cs_success_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_success_tasks_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "cs_success_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_teams: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          is_active: boolean
          name: string
          routing_strategy: string
          slug: string
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          routing_strategy?: string
          slug: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          routing_strategy?: string
          slug?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      cs_ticket_assignments: {
        Row: {
          agent_id: string | null
          assigned_by: string | null
          created_at: string
          id: string
          reason: string | null
          strategy: string
          team_id: string | null
          ticket_id: string
          unassigned_at: string | null
        }
        Insert: {
          agent_id?: string | null
          assigned_by?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          strategy?: string
          team_id?: string | null
          ticket_id: string
          unassigned_at?: string | null
        }
        Update: {
          agent_id?: string | null
          assigned_by?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          strategy?: string
          team_id?: string | null
          ticket_id?: string
          unassigned_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cs_ticket_assignments_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "cs_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_ticket_assignments_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "cs_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_ticket_attachments: {
        Row: {
          created_at: string
          file_asset_id: string | null
          file_name: string
          id: string
          message_id: string | null
          mime_type: string | null
          size_bytes: number | null
          storage_path: string | null
          ticket_id: string
          uploaded_by: string | null
          virus_status: string
          visibility: string
        }
        Insert: {
          created_at?: string
          file_asset_id?: string | null
          file_name: string
          id?: string
          message_id?: string | null
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string | null
          ticket_id: string
          uploaded_by?: string | null
          virus_status?: string
          visibility?: string
        }
        Update: {
          created_at?: string
          file_asset_id?: string | null
          file_name?: string
          id?: string
          message_id?: string | null
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string | null
          ticket_id?: string
          uploaded_by?: string | null
          virus_status?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_ticket_attachments_file_asset_id_fkey"
            columns: ["file_asset_id"]
            isOneToOne: false
            referencedRelation: "file_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_ticket_attachments_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "cs_ticket_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_ticket_attachments_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "cs_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_ticket_events: {
        Row: {
          actor_id: string | null
          actor_type: string
          created_at: string
          event_type: string
          id: string
          payload: Json
          ticket_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_type?: string
          created_at?: string
          event_type: string
          id?: string
          payload?: Json
          ticket_id: string
        }
        Update: {
          actor_id?: string | null
          actor_type?: string
          created_at?: string
          event_type?: string
          id?: string
          payload?: Json
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_ticket_events_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "cs_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_ticket_links: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          link_type: string
          target_id: string | null
          target_ref: string | null
          target_type: string
          ticket_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          link_type: string
          target_id?: string | null
          target_ref?: string | null
          target_type: string
          ticket_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          link_type?: string
          target_id?: string | null
          target_ref?: string | null
          target_type?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_ticket_links_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "cs_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_ticket_messages: {
        Row: {
          ai_generated: boolean
          author_id: string | null
          author_type: string
          body: string
          body_html: string | null
          channel: string
          created_at: string
          deleted_at: string | null
          delivery_status: string
          external_message_id: string | null
          id: string
          mentions: string[]
          metadata: Json
          ticket_id: string
          updated_at: string
          visibility: string
        }
        Insert: {
          ai_generated?: boolean
          author_id?: string | null
          author_type?: string
          body: string
          body_html?: string | null
          channel?: string
          created_at?: string
          deleted_at?: string | null
          delivery_status?: string
          external_message_id?: string | null
          id?: string
          mentions?: string[]
          metadata?: Json
          ticket_id: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          ai_generated?: boolean
          author_id?: string | null
          author_type?: string
          body?: string
          body_html?: string | null
          channel?: string
          created_at?: string
          deleted_at?: string | null
          delivery_status?: string
          external_message_id?: string | null
          id?: string
          mentions?: string[]
          metadata?: Json
          ticket_id?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_ticket_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "cs_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_ticket_priorities: {
        Row: {
          color: string | null
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          label: string
          slug: string
          tenant_id: string | null
          updated_at: string
          weight: number
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          label: string
          slug: string
          tenant_id?: string | null
          updated_at?: string
          weight?: number
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          label?: string
          slug?: string
          tenant_id?: string | null
          updated_at?: string
          weight?: number
        }
        Relationships: []
      }
      cs_ticket_statuses: {
        Row: {
          category: string
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          is_terminal: boolean
          label: string
          pauses_sla: boolean
          position: number
          slug: string
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_terminal?: boolean
          label: string
          pauses_sla?: boolean
          position?: number
          slug: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_terminal?: boolean
          label?: string
          pauses_sla?: boolean
          position?: number
          slug?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      cs_ticket_watchers: {
        Row: {
          created_at: string
          ticket_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          ticket_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          ticket_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_ticket_watchers_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "cs_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      cs_tickets: {
        Row: {
          ai_confidence: number | null
          ai_intent: string | null
          ai_sentiment: string | null
          ai_summary: string | null
          assignee_id: string | null
          breach_reason: string | null
          category: string | null
          closed_at: string | null
          company_id: string | null
          contact_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          first_responded_at: string | null
          first_response_breached: boolean
          first_response_due_at: string | null
          id: string
          incident_id: string | null
          last_agent_reply_at: string | null
          last_customer_reply_at: string | null
          metadata: Json
          org_id: string | null
          parent_ticket_id: string | null
          priority_slug: string
          queue_id: string | null
          reference: number
          reopened_count: number
          requester_email: string | null
          requester_id: string | null
          requester_name: string | null
          resolution_breached: boolean
          resolution_due_at: string | null
          resolved_at: string | null
          search_vector: unknown
          sla_paused_at: string | null
          sla_paused_ms: number
          sla_policy_id: string | null
          source: string
          source_ref: string | null
          status_slug: string
          subject: string
          tags: string[]
          team_id: string | null
          tenant_id: string | null
          tool_slug: string | null
          updated_at: string
        }
        Insert: {
          ai_confidence?: number | null
          ai_intent?: string | null
          ai_sentiment?: string | null
          ai_summary?: string | null
          assignee_id?: string | null
          breach_reason?: string | null
          category?: string | null
          closed_at?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          first_responded_at?: string | null
          first_response_breached?: boolean
          first_response_due_at?: string | null
          id?: string
          incident_id?: string | null
          last_agent_reply_at?: string | null
          last_customer_reply_at?: string | null
          metadata?: Json
          org_id?: string | null
          parent_ticket_id?: string | null
          priority_slug?: string
          queue_id?: string | null
          reference?: number
          reopened_count?: number
          requester_email?: string | null
          requester_id?: string | null
          requester_name?: string | null
          resolution_breached?: boolean
          resolution_due_at?: string | null
          resolved_at?: string | null
          search_vector?: unknown
          sla_paused_at?: string | null
          sla_paused_ms?: number
          sla_policy_id?: string | null
          source?: string
          source_ref?: string | null
          status_slug?: string
          subject: string
          tags?: string[]
          team_id?: string | null
          tenant_id?: string | null
          tool_slug?: string | null
          updated_at?: string
        }
        Update: {
          ai_confidence?: number | null
          ai_intent?: string | null
          ai_sentiment?: string | null
          ai_summary?: string | null
          assignee_id?: string | null
          breach_reason?: string | null
          category?: string | null
          closed_at?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          first_responded_at?: string | null
          first_response_breached?: boolean
          first_response_due_at?: string | null
          id?: string
          incident_id?: string | null
          last_agent_reply_at?: string | null
          last_customer_reply_at?: string | null
          metadata?: Json
          org_id?: string | null
          parent_ticket_id?: string | null
          priority_slug?: string
          queue_id?: string | null
          reference?: number
          reopened_count?: number
          requester_email?: string | null
          requester_id?: string | null
          requester_name?: string | null
          resolution_breached?: boolean
          resolution_due_at?: string | null
          resolved_at?: string | null
          search_vector?: unknown
          sla_paused_at?: string | null
          sla_paused_ms?: number
          sla_policy_id?: string | null
          source?: string
          source_ref?: string | null
          status_slug?: string
          subject?: string
          tags?: string[]
          team_id?: string | null
          tenant_id?: string | null
          tool_slug?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cs_tickets_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "crm_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_tickets_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_tickets_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_tickets_parent_ticket_id_fkey"
            columns: ["parent_ticket_id"]
            isOneToOne: false
            referencedRelation: "cs_tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_tickets_queue_id_fkey"
            columns: ["queue_id"]
            isOneToOne: false
            referencedRelation: "cs_queues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_tickets_sla_policy_id_fkey"
            columns: ["sla_policy_id"]
            isOneToOne: false
            referencedRelation: "cs_sla_policies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cs_tickets_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "cs_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      department_members: {
        Row: {
          department_id: string
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        Insert: {
          department_id: string
          id?: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          department_id?: string
          id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "department_members_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          business_unit: string | null
          code: string | null
          cost_center: string | null
          created_at: string
          deleted_at: string | null
          id: string
          manager_user_id: string | null
          name: string
          org_id: string
          parent_department_id: string | null
          updated_at: string
        }
        Insert: {
          business_unit?: string | null
          code?: string | null
          cost_center?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          manager_user_id?: string | null
          name: string
          org_id: string
          parent_department_id?: string | null
          updated_at?: string
        }
        Update: {
          business_unit?: string | null
          code?: string | null
          cost_center?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          manager_user_id?: string | null
          name?: string
          org_id?: string
          parent_department_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "departments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "departments_parent_department_id_fkey"
            columns: ["parent_department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      developer_applications: {
        Row: {
          categories: string[]
          country: string
          created_at: string
          display_name: string
          id: string
          legal_name: string
          motivation: string
          portfolio_url: string | null
          reviewed_at: string | null
          reviewer_id: string | null
          reviewer_notes: string | null
          status: string
          updated_at: string
          user_id: string
          website: string | null
        }
        Insert: {
          categories?: string[]
          country: string
          created_at?: string
          display_name: string
          id?: string
          legal_name: string
          motivation: string
          portfolio_url?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          status?: string
          updated_at?: string
          user_id: string
          website?: string | null
        }
        Update: {
          categories?: string[]
          country?: string
          created_at?: string
          display_name?: string
          id?: string
          legal_name?: string
          motivation?: string
          portfolio_url?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Relationships: []
      }
      developer_payout_methods: {
        Row: {
          created_at: string
          details: Json
          developer_id: string
          id: string
          is_default: boolean
          kind: string
          label: string
          updated_at: string
          verified: boolean
        }
        Insert: {
          created_at?: string
          details?: Json
          developer_id: string
          id?: string
          is_default?: boolean
          kind: string
          label: string
          updated_at?: string
          verified?: boolean
        }
        Update: {
          created_at?: string
          details?: Json
          developer_id?: string
          id?: string
          is_default?: boolean
          kind?: string
          label?: string
          updated_at?: string
          verified?: boolean
        }
        Relationships: []
      }
      developer_payout_runs: {
        Row: {
          created_at: string
          created_by: string | null
          currency: string
          id: string
          notes: string | null
          period_end: string
          period_start: string
          status: string
          totals_cents: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          notes?: string | null
          period_end: string
          period_start: string
          status?: string
          totals_cents?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          notes?: string | null
          period_end?: string
          period_start?: string
          status?: string
          totals_cents?: number
          updated_at?: string
        }
        Relationships: []
      }
      developer_payouts: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          developer_id: string
          external_ref: string | null
          id: string
          listing_id: string | null
          notes: string | null
          paid_at: string | null
          run_id: string
          status: string
          updated_at: string
        }
        Insert: {
          amount_cents?: number
          created_at?: string
          currency?: string
          developer_id: string
          external_ref?: string | null
          id?: string
          listing_id?: string | null
          notes?: string | null
          paid_at?: string | null
          run_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          developer_id?: string
          external_ref?: string | null
          id?: string
          listing_id?: string | null
          notes?: string | null
          paid_at?: string | null
          run_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "developer_payouts_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "marketplace_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "developer_payouts_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "developer_payout_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      developer_tax_forms: {
        Row: {
          business_name: string | null
          country: string | null
          created_at: string
          developer_id: string
          expires_at: string | null
          file_url: string | null
          form_type: string
          id: string
          legal_name: string | null
          notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string
          tax_id_last4: string | null
          updated_at: string
        }
        Insert: {
          business_name?: string | null
          country?: string | null
          created_at?: string
          developer_id: string
          expires_at?: string | null
          file_url?: string | null
          form_type: string
          id?: string
          legal_name?: string | null
          notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string
          tax_id_last4?: string | null
          updated_at?: string
        }
        Update: {
          business_name?: string | null
          country?: string | null
          created_at?: string
          developer_id?: string
          expires_at?: string | null
          file_url?: string | null
          form_type?: string
          id?: string
          legal_name?: string | null
          notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string
          tax_id_last4?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      doc_feedback: {
        Row: {
          comment: string | null
          created_at: string
          helpful: boolean
          id: string
          page_id: string
          session_id: string | null
          user_id: string | null
        }
        Insert: {
          comment?: string | null
          created_at?: string
          helpful: boolean
          id?: string
          page_id: string
          session_id?: string | null
          user_id?: string | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          helpful?: boolean
          id?: string
          page_id?: string
          session_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "doc_feedback_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "doc_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      doc_page_links: {
        Row: {
          id: string
          label: string | null
          linked_page_id: string
          page_id: string
          sort_order: number
        }
        Insert: {
          id?: string
          label?: string | null
          linked_page_id: string
          page_id: string
          sort_order?: number
        }
        Update: {
          id?: string
          label?: string | null
          linked_page_id?: string
          page_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "doc_page_links_linked_page_id_fkey"
            columns: ["linked_page_id"]
            isOneToOne: false
            referencedRelation: "doc_pages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doc_page_links_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "doc_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      doc_pages: {
        Row: {
          author_id: string | null
          body_mdx: string | null
          created_at: string
          deleted_at: string | null
          excerpt: string | null
          helpful_count: number
          id: string
          latest_published_revision_no: number | null
          og_image: string | null
          published_at: string | null
          reading_time_min: number | null
          section_id: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
          space_id: string
          status: string
          title: string
          toc: Json
          unhelpful_count: number
          updated_at: string
          version: number
          view_count: number
        }
        Insert: {
          author_id?: string | null
          body_mdx?: string | null
          created_at?: string
          deleted_at?: string | null
          excerpt?: string | null
          helpful_count?: number
          id?: string
          latest_published_revision_no?: number | null
          og_image?: string | null
          published_at?: string | null
          reading_time_min?: number | null
          section_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
          space_id: string
          status?: string
          title: string
          toc?: Json
          unhelpful_count?: number
          updated_at?: string
          version?: number
          view_count?: number
        }
        Update: {
          author_id?: string | null
          body_mdx?: string | null
          created_at?: string
          deleted_at?: string | null
          excerpt?: string | null
          helpful_count?: number
          id?: string
          latest_published_revision_no?: number | null
          og_image?: string | null
          published_at?: string | null
          reading_time_min?: number | null
          section_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
          space_id?: string
          status?: string
          title?: string
          toc?: Json
          unhelpful_count?: number
          updated_at?: string
          version?: number
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "doc_pages_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "doc_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doc_pages_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "doc_spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      doc_sections: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
          space_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
          space_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
          space_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "doc_sections_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "doc_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doc_sections_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "doc_spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      doc_spaces: {
        Row: {
          created_at: string
          description: string | null
          icon: string | null
          id: string
          name: string
          slug: string
          sort_order: number
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          slug: string
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          slug?: string
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      domain_contexts: {
        Row: {
          boundary_rule: string | null
          created_at: string
          depends_on: string[]
          id: string
          lifecycle: string
          name: string
          owner_team: string | null
          purpose: string | null
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          boundary_rule?: string | null
          created_at?: string
          depends_on?: string[]
          id?: string
          lifecycle?: string
          name: string
          owner_team?: string | null
          purpose?: string | null
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          boundary_rule?: string | null
          created_at?: string
          depends_on?: string[]
          id?: string
          lifecycle?: string
          name?: string
          owner_team?: string | null
          purpose?: string | null
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      domain_entities: {
        Row: {
          context_id: string
          created_at: string
          description: string | null
          id: string
          invariants: string[]
          is_aggregate_root: boolean
          lifecycle: string
          name: string
          physical_table: string | null
          slug: string
          updated_at: string
        }
        Insert: {
          context_id: string
          created_at?: string
          description?: string | null
          id?: string
          invariants?: string[]
          is_aggregate_root?: boolean
          lifecycle?: string
          name: string
          physical_table?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          context_id?: string
          created_at?: string
          description?: string | null
          id?: string
          invariants?: string[]
          is_aggregate_root?: boolean
          lifecycle?: string
          name?: string
          physical_table?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "domain_entities_context_id_fkey"
            columns: ["context_id"]
            isOneToOne: false
            referencedRelation: "domain_contexts"
            referencedColumns: ["id"]
          },
        ]
      }
      dr_failover_events: {
        Row: {
          created_at: string
          finished_at: string | null
          from_region: string
          id: string
          notes: string | null
          rpo_seconds: number | null
          rto_seconds: number | null
          started_at: string
          status: string
          to_region: string
          triggered_by: string | null
        }
        Insert: {
          created_at?: string
          finished_at?: string | null
          from_region: string
          id?: string
          notes?: string | null
          rpo_seconds?: number | null
          rto_seconds?: number | null
          started_at?: string
          status?: string
          to_region: string
          triggered_by?: string | null
        }
        Update: {
          created_at?: string
          finished_at?: string | null
          from_region?: string
          id?: string
          notes?: string | null
          rpo_seconds?: number | null
          rto_seconds?: number | null
          started_at?: string
          status?: string
          to_region?: string
          triggered_by?: string | null
        }
        Relationships: []
      }
      dsr_exports: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          request_id: string
          size_bytes: number | null
          storage_path: string | null
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          request_id: string
          size_bytes?: number | null
          storage_path?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          request_id?: string
          size_bytes?: number | null
          storage_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dsr_exports_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "dsr_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      dsr_requests: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          kind: string
          notes: string | null
          region: string | null
          requested_at: string
          retention_notes: Json | null
          status: string
          subject_email: string
          subject_user_id: string | null
          updated_at: string
          verified_at: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          kind: string
          notes?: string | null
          region?: string | null
          requested_at?: string
          retention_notes?: Json | null
          status?: string
          subject_email: string
          subject_user_id?: string | null
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          kind?: string
          notes?: string | null
          region?: string | null
          requested_at?: string
          retention_notes?: Json | null
          status?: string
          subject_email?: string
          subject_user_id?: string | null
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      email_logs: {
        Row: {
          created_at: string
          error: string | null
          from_email: string | null
          id: string
          provider: string
          provider_message_id: string | null
          sent_at: string | null
          status: string
          subject: string | null
          template_slug: string | null
          to_email: string
          user_id: string | null
          variables: Json
        }
        Insert: {
          created_at?: string
          error?: string | null
          from_email?: string | null
          id?: string
          provider?: string
          provider_message_id?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
          template_slug?: string | null
          to_email: string
          user_id?: string | null
          variables?: Json
        }
        Update: {
          created_at?: string
          error?: string | null
          from_email?: string | null
          id?: string
          provider?: string
          provider_message_id?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
          template_slug?: string | null
          to_email?: string
          user_id?: string | null
          variables?: Json
        }
        Relationships: []
      }
      email_templates: {
        Row: {
          created_at: string
          html_body: string
          id: string
          is_active: boolean
          name: string
          slug: string
          subject: string
          text_body: string | null
          updated_at: string
          variables: Json
        }
        Insert: {
          created_at?: string
          html_body: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          subject: string
          text_body?: string | null
          updated_at?: string
          variables?: Json
        }
        Update: {
          created_at?: string
          html_body?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          subject?: string
          text_body?: string | null
          updated_at?: string
          variables?: Json
        }
        Relationships: []
      }
      enterprise_quotes: {
        Row: {
          company_name: string
          contact_email: string
          contact_name: string | null
          created_at: string
          custom_features: Json
          id: string
          notes: string | null
          quoted_at: string | null
          quoted_price_cents: number | null
          seats: number | null
          status: string
          updated_at: string
        }
        Insert: {
          company_name: string
          contact_email: string
          contact_name?: string | null
          created_at?: string
          custom_features?: Json
          id?: string
          notes?: string | null
          quoted_at?: string | null
          quoted_price_cents?: number | null
          seats?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          company_name?: string
          contact_email?: string
          contact_name?: string | null
          created_at?: string
          custom_features?: Json
          id?: string
          notes?: string | null
          quoted_at?: string | null
          quoted_price_cents?: number | null
          seats?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      env_config_history: {
        Row: {
          created_at: string
          environment: string
          id: string
          key: string
          resolved_from: string
          resolver: string | null
          value: Json | null
        }
        Insert: {
          created_at?: string
          environment: string
          id?: string
          key: string
          resolved_from: string
          resolver?: string | null
          value?: Json | null
        }
        Update: {
          created_at?: string
          environment?: string
          id?: string
          key?: string
          resolved_from?: string
          resolver?: string | null
          value?: Json | null
        }
        Relationships: []
      }
      error_groups: {
        Row: {
          created_at: string
          event_count: number
          fingerprint: string
          first_seen_at: string
          id: string
          last_seen_at: string
          level: string
          message: string
          resolved_at: string | null
          sample: Json | null
          service: string | null
        }
        Insert: {
          created_at?: string
          event_count?: number
          fingerprint: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          level?: string
          message: string
          resolved_at?: string | null
          sample?: Json | null
          service?: string | null
        }
        Update: {
          created_at?: string
          event_count?: number
          fingerprint?: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          level?: string
          message?: string
          resolved_at?: string | null
          sample?: Json | null
          service?: string | null
        }
        Relationships: []
      }
      error_reports: {
        Row: {
          count: number
          created_at: string
          fingerprint: string
          first_seen_at: string
          id: string
          last_seen_at: string
          message: string
          metadata: Json
          resolved: boolean
          service: string
          stack: string | null
          updated_at: string
        }
        Insert: {
          count?: number
          created_at?: string
          fingerprint: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          message: string
          metadata?: Json
          resolved?: boolean
          service: string
          stack?: string | null
          updated_at?: string
        }
        Update: {
          count?: number
          created_at?: string
          fingerprint?: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          message?: string
          metadata?: Json
          resolved?: boolean
          service?: string
          stack?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      event_catalog: {
        Row: {
          created_at: string
          description: string | null
          event_name: string
          producer: string | null
          schema: Json
          status: string
          updated_at: string
          version: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          event_name: string
          producer?: string | null
          schema?: Json
          status?: string
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          event_name?: string
          producer?: string | null
          schema?: Json
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      evidence_artifacts: {
        Row: {
          artifact_type: string
          collected_at: string
          control_id: string
          created_at: string
          id: string
          is_public: boolean
          payload: Json
          summary: string
        }
        Insert: {
          artifact_type: string
          collected_at?: string
          control_id: string
          created_at?: string
          id?: string
          is_public?: boolean
          payload?: Json
          summary: string
        }
        Update: {
          artifact_type?: string
          collected_at?: string
          control_id?: string
          created_at?: string
          id?: string
          is_public?: boolean
          payload?: Json
          summary?: string
        }
        Relationships: []
      }
      execution_admin_overrides: {
        Row: {
          created_at: string
          expires_at: string | null
          granted_by: string | null
          id: string
          multiplier: number | null
          override_type: string
          reason: string | null
          scope_id: string
          scope_type: string
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          multiplier?: number | null
          override_type: string
          reason?: string | null
          scope_id: string
          scope_type: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          multiplier?: number | null
          override_type?: string
          reason?: string | null
          scope_id?: string
          scope_type?: string
        }
        Relationships: []
      }
      execution_artifacts: {
        Row: {
          bytes: number | null
          checksum: string | null
          created_at: string
          encryption: string | null
          execution_id: string
          expires_at: string | null
          id: string
          kind: Database["public"]["Enums"]["execution_artifact_kind"]
          metadata: Json
          mime: string | null
          storage_bucket: string | null
          storage_key: string
        }
        Insert: {
          bytes?: number | null
          checksum?: string | null
          created_at?: string
          encryption?: string | null
          execution_id: string
          expires_at?: string | null
          id?: string
          kind: Database["public"]["Enums"]["execution_artifact_kind"]
          metadata?: Json
          mime?: string | null
          storage_bucket?: string | null
          storage_key: string
        }
        Update: {
          bytes?: number | null
          checksum?: string | null
          created_at?: string
          encryption?: string | null
          execution_id?: string
          expires_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["execution_artifact_kind"]
          metadata?: Json
          mime?: string | null
          storage_bucket?: string | null
          storage_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "execution_artifacts_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "tool_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      execution_events: {
        Row: {
          correlation_id: string | null
          created_at: string
          event_type: string
          execution_id: string
          id: string
          payload: Json
        }
        Insert: {
          correlation_id?: string | null
          created_at?: string
          event_type: string
          execution_id: string
          id?: string
          payload?: Json
        }
        Update: {
          correlation_id?: string | null
          created_at?: string
          event_type?: string
          execution_id?: string
          id?: string
          payload?: Json
        }
        Relationships: [
          {
            foreignKeyName: "execution_events_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "tool_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      execution_jobs: {
        Row: {
          attempt: number
          available_at: string
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          execution_id: string
          id: string
          last_error: Json | null
          payload: Json
          priority: Database["public"]["Enums"]["execution_priority"]
          queue: string
          status: string
          updated_at: string
        }
        Insert: {
          attempt?: number
          available_at?: string
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          execution_id: string
          id?: string
          last_error?: Json | null
          payload?: Json
          priority?: Database["public"]["Enums"]["execution_priority"]
          queue?: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempt?: number
          available_at?: string
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          execution_id?: string
          id?: string
          last_error?: Json | null
          payload?: Json
          priority?: Database["public"]["Enums"]["execution_priority"]
          queue?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "execution_jobs_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "tool_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      execution_quota_usage: {
        Row: {
          ai_credits_used: number
          bytes_processed: number
          executions_count: number
          id: string
          ms_processed: number
          period_day: string
          period_month: string
          tenant_id: string | null
          tool_slug: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          ai_credits_used?: number
          bytes_processed?: number
          executions_count?: number
          id?: string
          ms_processed?: number
          period_day: string
          period_month: string
          tenant_id?: string | null
          tool_slug?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          ai_credits_used?: number
          bytes_processed?: number
          executions_count?: number
          id?: string
          ms_processed?: number
          period_day?: string
          period_month?: string
          tenant_id?: string | null
          tool_slug?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      execution_rate_limits: {
        Row: {
          bucket_key: string
          capacity: number
          last_refill_at: string
          metadata: Json
          refill_per_sec: number
          tokens: number
          updated_at: string
        }
        Insert: {
          bucket_key: string
          capacity: number
          last_refill_at?: string
          metadata?: Json
          refill_per_sec: number
          tokens?: number
          updated_at?: string
        }
        Update: {
          bucket_key?: string
          capacity?: number
          last_refill_at?: string
          metadata?: Json
          refill_per_sec?: number
          tokens?: number
          updated_at?: string
        }
        Relationships: []
      }
      execution_result_cache: {
        Row: {
          cache_key: string
          created_at: string
          expires_at: string | null
          hits: number
          input_hash: string
          params_hash: string
          result: Json | null
          result_ref: string
          tenant_id: string | null
          tool_slug: string
          tool_version: string | null
          updated_at: string
        }
        Insert: {
          cache_key: string
          created_at?: string
          expires_at?: string | null
          hits?: number
          input_hash: string
          params_hash: string
          result?: Json | null
          result_ref: string
          tenant_id?: string | null
          tool_slug: string
          tool_version?: string | null
          updated_at?: string
        }
        Update: {
          cache_key?: string
          created_at?: string
          expires_at?: string | null
          hits?: number
          input_hash?: string
          params_hash?: string
          result?: Json | null
          result_ref?: string
          tenant_id?: string | null
          tool_slug?: string
          tool_version?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      execution_retries: {
        Row: {
          attempt: number
          backoff_ms: number | null
          created_at: string
          error: Json | null
          execution_id: string
          id: string
          reason: string | null
          scheduled_at: string | null
        }
        Insert: {
          attempt: number
          backoff_ms?: number | null
          created_at?: string
          error?: Json | null
          execution_id: string
          id?: string
          reason?: string | null
          scheduled_at?: string | null
        }
        Update: {
          attempt?: number
          backoff_ms?: number | null
          created_at?: string
          error?: Json | null
          execution_id?: string
          id?: string
          reason?: string | null
          scheduled_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "execution_retries_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "tool_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      execution_rollout_rollbacks: {
        Row: {
          created_at: string
          flag_slug: string
          id: string
          metrics: Json
          new_percentage: number
          previous_percentage: number
          reason: string
        }
        Insert: {
          created_at?: string
          flag_slug: string
          id?: string
          metrics?: Json
          new_percentage: number
          previous_percentage: number
          reason: string
        }
        Update: {
          created_at?: string
          flag_slug?: string
          id?: string
          metrics?: Json
          new_percentage?: number
          previous_percentage?: number
          reason?: string
        }
        Relationships: []
      }
      execution_stages: {
        Row: {
          created_at: string
          data: Json
          ended_at: string | null
          execution_id: string
          id: string
          message: string | null
          pct: number
          stage: string
          started_at: string
          status: Database["public"]["Enums"]["execution_status"]
        }
        Insert: {
          created_at?: string
          data?: Json
          ended_at?: string | null
          execution_id: string
          id?: string
          message?: string | null
          pct?: number
          stage: string
          started_at?: string
          status?: Database["public"]["Enums"]["execution_status"]
        }
        Update: {
          created_at?: string
          data?: Json
          ended_at?: string | null
          execution_id?: string
          id?: string
          message?: string | null
          pct?: number
          stage?: string
          started_at?: string
          status?: Database["public"]["Enums"]["execution_status"]
        }
        Relationships: [
          {
            foreignKeyName: "execution_stages_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "tool_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      experiment_assignments: {
        Row: {
          assigned_at: string
          experiment_id: string
          id: string
          session_id: string
          user_id: string | null
          variant: string
        }
        Insert: {
          assigned_at?: string
          experiment_id: string
          id?: string
          session_id: string
          user_id?: string | null
          variant: string
        }
        Update: {
          assigned_at?: string
          experiment_id?: string
          id?: string
          session_id?: string
          user_id?: string | null
          variant?: string
        }
        Relationships: [
          {
            foreignKeyName: "experiment_assignments_experiment_id_fkey"
            columns: ["experiment_id"]
            isOneToOne: false
            referencedRelation: "experiments"
            referencedColumns: ["id"]
          },
        ]
      }
      experiments: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          end_at: string | null
          id: string
          key: string
          name: string
          notes: string | null
          primary_metric: string
          secondary_metrics: string[]
          start_at: string | null
          status: string
          traffic_allocation: number
          updated_at: string
          variants: Json
          winner_variant: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_at?: string | null
          id?: string
          key: string
          name: string
          notes?: string | null
          primary_metric?: string
          secondary_metrics?: string[]
          start_at?: string | null
          status?: string
          traffic_allocation?: number
          updated_at?: string
          variants?: Json
          winner_variant?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_at?: string | null
          id?: string
          key?: string
          name?: string
          notes?: string | null
          primary_metric?: string
          secondary_metrics?: string[]
          start_at?: string | null
          status?: string
          traffic_allocation?: number
          updated_at?: string
          variants?: Json
          winner_variant?: string | null
        }
        Relationships: []
      }
      faqs: {
        Row: {
          answer: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          question: string
          scope: string
          scope_ref: string | null
          sort_order: number
          updated_at: string
          updated_by: string | null
          version: number
        }
        Insert: {
          answer: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          question: string
          scope: string
          scope_ref?: string | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          answer?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          question?: string
          scope?: string
          scope_ref?: string | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          tool_slug: string
          user_id: string
        }
        Insert: {
          created_at?: string
          tool_slug: string
          user_id: string
        }
        Update: {
          created_at?: string
          tool_slug?: string
          user_id?: string
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          audience: Json
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          is_enabled: boolean
          rollout_percentage: number
          rollout_strategy: Json
          slug: string
          updated_at: string
          version: number
        }
        Insert: {
          audience?: Json
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_enabled?: boolean
          rollout_percentage?: number
          rollout_strategy?: Json
          slug: string
          updated_at?: string
          version?: number
        }
        Update: {
          audience?: Json
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_enabled?: boolean
          rollout_percentage?: number
          rollout_strategy?: Json
          slug?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      feature_request_votes: {
        Row: {
          created_at: string
          request_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          request_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          request_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feature_request_votes_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "feature_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_requests: {
        Row: {
          author_id: string
          created_at: string
          customer_impact: number
          description: string
          duplicate_of: string | null
          id: string
          priority_slug: string | null
          product_area: string | null
          roadmap_state: string
          slug: string
          status: string
          title: string
          updated_at: string
          vote_count: number
        }
        Insert: {
          author_id: string
          created_at?: string
          customer_impact?: number
          description: string
          duplicate_of?: string | null
          id?: string
          priority_slug?: string | null
          product_area?: string | null
          roadmap_state?: string
          slug: string
          status?: string
          title: string
          updated_at?: string
          vote_count?: number
        }
        Update: {
          author_id?: string
          created_at?: string
          customer_impact?: number
          description?: string
          duplicate_of?: string | null
          id?: string
          priority_slug?: string | null
          product_area?: string | null
          roadmap_state?: string
          slug?: string
          status?: string
          title?: string
          updated_at?: string
          vote_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "feature_requests_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "feature_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      features: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          slug: string
          unit: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          slug: string
          unit?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          slug?: string
          unit?: string | null
        }
        Relationships: []
      }
      file_assets: {
        Row: {
          ai_metadata: Json
          archived_at: string | null
          bucket: string
          created_at: string
          current_version_id: string | null
          deleted_at: string | null
          display_name: string | null
          download_count: number
          expires_at: string | null
          extension: string | null
          folder_id: string | null
          id: string
          last_accessed_at: string | null
          metadata: Json
          mime_type: string
          ocr_text: string | null
          original_name: string
          owner_id: string
          preview_path: string | null
          sha256: string | null
          size_bytes: number
          status: Database["public"]["Enums"]["file_status"]
          storage_path: string
          thumbnail_path: string | null
          updated_at: string
          virus_scan_result: Json | null
          virus_scan_status: Database["public"]["Enums"]["file_virus_status"]
          visibility: Database["public"]["Enums"]["file_visibility"]
          workspace_id: string | null
        }
        Insert: {
          ai_metadata?: Json
          archived_at?: string | null
          bucket: string
          created_at?: string
          current_version_id?: string | null
          deleted_at?: string | null
          display_name?: string | null
          download_count?: number
          expires_at?: string | null
          extension?: string | null
          folder_id?: string | null
          id?: string
          last_accessed_at?: string | null
          metadata?: Json
          mime_type: string
          ocr_text?: string | null
          original_name: string
          owner_id: string
          preview_path?: string | null
          sha256?: string | null
          size_bytes?: number
          status?: Database["public"]["Enums"]["file_status"]
          storage_path: string
          thumbnail_path?: string | null
          updated_at?: string
          virus_scan_result?: Json | null
          virus_scan_status?: Database["public"]["Enums"]["file_virus_status"]
          visibility?: Database["public"]["Enums"]["file_visibility"]
          workspace_id?: string | null
        }
        Update: {
          ai_metadata?: Json
          archived_at?: string | null
          bucket?: string
          created_at?: string
          current_version_id?: string | null
          deleted_at?: string | null
          display_name?: string | null
          download_count?: number
          expires_at?: string | null
          extension?: string | null
          folder_id?: string | null
          id?: string
          last_accessed_at?: string | null
          metadata?: Json
          mime_type?: string
          ocr_text?: string | null
          original_name?: string
          owner_id?: string
          preview_path?: string | null
          sha256?: string | null
          size_bytes?: number
          status?: Database["public"]["Enums"]["file_status"]
          storage_path?: string
          thumbnail_path?: string | null
          updated_at?: string
          virus_scan_result?: Json | null
          virus_scan_status?: Database["public"]["Enums"]["file_virus_status"]
          visibility?: Database["public"]["Enums"]["file_visibility"]
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "file_assets_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "file_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_current_version"
            columns: ["current_version_id"]
            isOneToOne: false
            referencedRelation: "file_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      file_events: {
        Row: {
          actor_id: string | null
          event_type: string
          file_id: string | null
          id: string
          occurred_at: string
          payload: Json
        }
        Insert: {
          actor_id?: string | null
          event_type: string
          file_id?: string | null
          id?: string
          occurred_at?: string
          payload?: Json
        }
        Update: {
          actor_id?: string | null
          event_type?: string
          file_id?: string | null
          id?: string
          occurred_at?: string
          payload?: Json
        }
        Relationships: [
          {
            foreignKeyName: "file_events_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "file_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      file_folder_closure: {
        Row: {
          ancestor_id: string
          depth: number
          descendant_id: string
        }
        Insert: {
          ancestor_id: string
          depth: number
          descendant_id: string
        }
        Update: {
          ancestor_id?: string
          depth?: number
          descendant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "file_folder_closure_ancestor_id_fkey"
            columns: ["ancestor_id"]
            isOneToOne: false
            referencedRelation: "file_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "file_folder_closure_descendant_id_fkey"
            columns: ["descendant_id"]
            isOneToOne: false
            referencedRelation: "file_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      file_folders: {
        Row: {
          created_at: string
          id: string
          is_system: boolean
          metadata: Json
          name: string
          owner_id: string
          parent_id: string | null
          path: string
          updated_at: string
          workspace_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_system?: boolean
          metadata?: Json
          name: string
          owner_id: string
          parent_id?: string | null
          path?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_system?: boolean
          metadata?: Json
          name?: string
          owner_id?: string
          parent_id?: string | null
          path?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "file_folders_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "file_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      file_lifecycle_rules: {
        Row: {
          action: string
          after_days: number
          created_at: string
          id: string
          is_active: boolean
          match: Json
          name: string
          scope: string
          updated_at: string
        }
        Insert: {
          action: string
          after_days: number
          created_at?: string
          id?: string
          is_active?: boolean
          match?: Json
          name: string
          scope: string
          updated_at?: string
        }
        Update: {
          action?: string
          after_days?: number
          created_at?: string
          id?: string
          is_active?: boolean
          match?: Json
          name?: string
          scope?: string
          updated_at?: string
        }
        Relationships: []
      }
      file_permissions: {
        Row: {
          created_at: string
          expires_at: string | null
          file_id: string | null
          folder_id: string | null
          granted_by: string | null
          id: string
          principal_id: string | null
          principal_type: Database["public"]["Enums"]["file_principal_type"]
          role: Database["public"]["Enums"]["file_permission_role"]
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          file_id?: string | null
          folder_id?: string | null
          granted_by?: string | null
          id?: string
          principal_id?: string | null
          principal_type: Database["public"]["Enums"]["file_principal_type"]
          role: Database["public"]["Enums"]["file_permission_role"]
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          file_id?: string | null
          folder_id?: string | null
          granted_by?: string | null
          id?: string
          principal_id?: string | null
          principal_type?: Database["public"]["Enums"]["file_principal_type"]
          role?: Database["public"]["Enums"]["file_permission_role"]
        }
        Relationships: [
          {
            foreignKeyName: "file_permissions_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "file_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "file_permissions_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "file_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      file_quota_usage: {
        Row: {
          bytes_limit: number
          bytes_used: number
          files_count: number
          id: string
          owner_id: string
          updated_at: string
          workspace_id: string | null
        }
        Insert: {
          bytes_limit?: number
          bytes_used?: number
          files_count?: number
          id?: string
          owner_id: string
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          bytes_limit?: number
          bytes_used?: number
          files_count?: number
          id?: string
          owner_id?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      file_shares: {
        Row: {
          created_at: string
          created_by: string
          download_count: number
          expires_at: string | null
          file_id: string
          id: string
          max_downloads: number | null
          password_hash: string | null
          permission: Database["public"]["Enums"]["file_permission_role"]
          revoked_at: string | null
          token: string
          updated_at: string
          watermark: boolean
        }
        Insert: {
          created_at?: string
          created_by: string
          download_count?: number
          expires_at?: string | null
          file_id: string
          id?: string
          max_downloads?: number | null
          password_hash?: string | null
          permission?: Database["public"]["Enums"]["file_permission_role"]
          revoked_at?: string | null
          token: string
          updated_at?: string
          watermark?: boolean
        }
        Update: {
          created_at?: string
          created_by?: string
          download_count?: number
          expires_at?: string | null
          file_id?: string
          id?: string
          max_downloads?: number | null
          password_hash?: string | null
          permission?: Database["public"]["Enums"]["file_permission_role"]
          revoked_at?: string | null
          token?: string
          updated_at?: string
          watermark?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "file_shares_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "file_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      file_upload_sessions: {
        Row: {
          chunk_map: Json
          chunk_size: number | null
          created_at: string
          expires_at: string
          id: string
          mime_type: string | null
          original_name: string
          status: string
          target_bucket: string
          target_path: string
          total_bytes: number
          updated_at: string
          uploaded_bytes: number
          user_id: string
        }
        Insert: {
          chunk_map?: Json
          chunk_size?: number | null
          created_at?: string
          expires_at?: string
          id?: string
          mime_type?: string | null
          original_name: string
          status?: string
          target_bucket: string
          target_path: string
          total_bytes: number
          updated_at?: string
          uploaded_bytes?: number
          user_id: string
        }
        Update: {
          chunk_map?: Json
          chunk_size?: number | null
          created_at?: string
          expires_at?: string
          id?: string
          mime_type?: string | null
          original_name?: string
          status?: string
          target_bucket?: string
          target_path?: string
          total_bytes?: number
          updated_at?: string
          uploaded_bytes?: number
          user_id?: string
        }
        Relationships: []
      }
      file_versions: {
        Row: {
          comment: string | null
          created_at: string
          created_by: string | null
          file_id: string
          id: string
          is_current: boolean
          mime_type: string | null
          sha256: string | null
          size_bytes: number
          storage_path: string
          version_no: number
        }
        Insert: {
          comment?: string | null
          created_at?: string
          created_by?: string | null
          file_id: string
          id?: string
          is_current?: boolean
          mime_type?: string | null
          sha256?: string | null
          size_bytes: number
          storage_path: string
          version_no: number
        }
        Update: {
          comment?: string | null
          created_at?: string
          created_by?: string | null
          file_id?: string
          id?: string
          is_current?: boolean
          mime_type?: string | null
          sha256?: string | null
          size_bytes?: number
          storage_path?: string
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "file_versions_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "file_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      finops_budget_alerts: {
        Row: {
          budget_id: string
          fired_at: string
          id: string
          period_month: string
          tenant_id: string | null
          threshold_pct: number
          usd_budget: number
          usd_spent: number
        }
        Insert: {
          budget_id: string
          fired_at?: string
          id?: string
          period_month: string
          tenant_id?: string | null
          threshold_pct: number
          usd_budget: number
          usd_spent: number
        }
        Update: {
          budget_id?: string
          fired_at?: string
          id?: string
          period_month?: string
          tenant_id?: string | null
          threshold_pct?: number
          usd_budget?: number
          usd_spent?: number
        }
        Relationships: [
          {
            foreignKeyName: "finops_budget_alerts_budget_id_fkey"
            columns: ["budget_id"]
            isOneToOne: false
            referencedRelation: "finops_budgets"
            referencedColumns: ["id"]
          },
        ]
      }
      finops_budgets: {
        Row: {
          active: boolean
          alert_thresholds: number[]
          created_at: string
          created_by: string | null
          id: string
          monthly_usd: number
          name: string
          notify_emails: string[]
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          alert_thresholds?: number[]
          created_at?: string
          created_by?: string | null
          id?: string
          monthly_usd: number
          name: string
          notify_emails?: string[]
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          alert_thresholds?: number[]
          created_at?: string
          created_by?: string | null
          id?: string
          monthly_usd?: number
          name?: string
          notify_emails?: string[]
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      follows: {
        Row: {
          created_at: string
          followee_id: string
          follower_id: string
        }
        Insert: {
          created_at?: string
          followee_id: string
          follower_id: string
        }
        Update: {
          created_at?: string
          followee_id?: string
          follower_id?: string
        }
        Relationships: []
      }
      forum_categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      forum_post_votes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
          value: number
        }
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
          value: number
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "forum_post_votes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "forum_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          parent_id: string | null
          status: string
          thread_id: string
          updated_at: string
          vote_score: number
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          parent_id?: string | null
          status?: string
          thread_id: string
          updated_at?: string
          vote_score?: number
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          status?: string
          thread_id?: string
          updated_at?: string
          vote_score?: number
        }
        Relationships: [
          {
            foreignKeyName: "forum_posts_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "forum_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_posts_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "forum_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_reports: {
        Row: {
          created_at: string
          id: string
          reason: string
          reporter_id: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          target_id: string
          target_type: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          reason: string
          reporter_id: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_id: string
          target_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          reporter_id?: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_id?: string
          target_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      forum_threads: {
        Row: {
          author_id: string
          body: string
          category_id: string
          created_at: string
          id: string
          is_locked: boolean
          is_pinned: boolean
          last_activity_at: string
          reply_count: number
          slug: string
          status: string
          title: string
          updated_at: string
          view_count: number
        }
        Insert: {
          author_id: string
          body: string
          category_id: string
          created_at?: string
          id?: string
          is_locked?: boolean
          is_pinned?: boolean
          last_activity_at?: string
          reply_count?: number
          slug: string
          status?: string
          title: string
          updated_at?: string
          view_count?: number
        }
        Update: {
          author_id?: string
          body?: string
          category_id?: string
          created_at?: string
          id?: string
          is_locked?: boolean
          is_pinned?: boolean
          last_activity_at?: string
          reply_count?: number
          slug?: string
          status?: string
          title?: string
          updated_at?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "forum_threads_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "forum_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      i18n_locales: {
        Row: {
          code: string
          created_at: string
          direction: string
          is_default: boolean
          is_enabled: boolean
          name: string
          native_name: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          direction?: string
          is_default?: boolean
          is_enabled?: boolean
          name: string
          native_name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          direction?: string
          is_default?: boolean
          is_enabled?: boolean
          name?: string
          native_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      i18n_namespaces: {
        Row: {
          created_at: string
          description: string | null
          id: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      i18n_strings: {
        Row: {
          created_at: string
          description: string | null
          id: string
          key: string
          namespace_id: string
          source_value: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          key: string
          namespace_id: string
          source_value: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          key?: string
          namespace_id?: string
          source_value?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "i18n_strings_namespace_id_fkey"
            columns: ["namespace_id"]
            isOneToOne: false
            referencedRelation: "i18n_namespaces"
            referencedColumns: ["id"]
          },
        ]
      }
      i18n_translations: {
        Row: {
          created_at: string
          id: string
          locale_code: string
          status: string
          string_id: string
          updated_at: string
          updated_by: string | null
          value: string
        }
        Insert: {
          created_at?: string
          id?: string
          locale_code: string
          status?: string
          string_id: string
          updated_at?: string
          updated_by?: string | null
          value: string
        }
        Update: {
          created_at?: string
          id?: string
          locale_code?: string
          status?: string
          string_id?: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "i18n_translations_locale_code_fkey"
            columns: ["locale_code"]
            isOneToOne: false
            referencedRelation: "i18n_locales"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "i18n_translations_string_id_fkey"
            columns: ["string_id"]
            isOneToOne: false
            referencedRelation: "i18n_strings"
            referencedColumns: ["id"]
          },
        ]
      }
      idempotency_keys: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          key: string
          request_hash: string | null
          response: Json | null
          scope: string
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          key: string
          request_hash?: string | null
          response?: Json | null
          scope: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          key?: string
          request_hash?: string | null
          response?: Json | null
          scope?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      incident_updates: {
        Row: {
          body: string
          created_at: string
          id: string
          incident_id: string
          posted_by: string | null
          status: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          incident_id: string
          posted_by?: string | null
          status: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          incident_id?: string
          posted_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "incident_updates_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
        ]
      }
      incidents: {
        Row: {
          affected_services: string[]
          commander_id: string | null
          created_at: string
          created_by: string | null
          id: string
          is_public: boolean
          resolved_at: string | null
          severity: string
          started_at: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          affected_services?: string[]
          commander_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_public?: boolean
          resolved_at?: string | null
          severity: string
          started_at?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          affected_services?: string[]
          commander_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_public?: boolean
          resolved_at?: string | null
          severity?: string
          started_at?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          org_id: string
          revoked_at: string | null
          revoked_by: string | null
          role: Database["public"]["Enums"]["org_role"]
          team_id: string | null
          token_hash: string
          updated_at: string
          workspace_id: string | null
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          invited_by?: string | null
          org_id: string
          revoked_at?: string | null
          revoked_by?: string | null
          role?: Database["public"]["Enums"]["org_role"]
          team_id?: string | null
          token_hash: string
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          org_id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          role?: Database["public"]["Enums"]["org_role"]
          team_id?: string | null
          token_hash?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invitations_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          external_id: string | null
          hosted_url: string | null
          id: string
          issued_at: string | null
          metadata: Json
          number: string | null
          paid_at: string | null
          pdf_url: string | null
          provider: string
          status: string
          subscription_id: string | null
          updated_at: string
          user_id: string | null
          workspace_id: string | null
        }
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          external_id?: string | null
          hosted_url?: string | null
          id?: string
          issued_at?: string | null
          metadata?: Json
          number?: string | null
          paid_at?: string | null
          pdf_url?: string | null
          provider: string
          status: string
          subscription_id?: string | null
          updated_at?: string
          user_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          external_id?: string | null
          hosted_url?: string | null
          id?: string
          issued_at?: string | null
          metadata?: Json
          number?: string | null
          paid_at?: string | null
          pdf_url?: string | null
          provider?: string
          status?: string
          subscription_id?: string | null
          updated_at?: string
          user_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_holds: {
        Row: {
          citation: string | null
          created_at: string
          created_by: string | null
          id: string
          reason: string
          release_reason: string | null
          released_at: string | null
          scope: string
          subject_id: string | null
          updated_at: string
        }
        Insert: {
          citation?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          reason: string
          release_reason?: string | null
          released_at?: string | null
          scope: string
          subject_id?: string | null
          updated_at?: string
        }
        Update: {
          citation?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          reason?: string
          release_reason?: string | null
          released_at?: string | null
          scope?: string
          subject_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      listing_install_daily: {
        Row: {
          created_at: string
          day: string
          installs: number
          listing_id: string
          unique_workspaces: number
        }
        Insert: {
          created_at?: string
          day: string
          installs?: number
          listing_id: string
          unique_workspaces?: number
        }
        Update: {
          created_at?: string
          day?: string
          installs?: number
          listing_id?: string
          unique_workspaces?: number
        }
        Relationships: [
          {
            foreignKeyName: "listing_install_daily_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "marketplace_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_installs: {
        Row: {
          id: string
          installed_at: string
          installed_by: string | null
          listing_id: string
          version: string | null
          workspace_id: string
        }
        Insert: {
          id?: string
          installed_at?: string
          installed_by?: string | null
          listing_id: string
          version?: string | null
          workspace_id: string
        }
        Update: {
          id?: string
          installed_at?: string
          installed_by?: string | null
          listing_id?: string
          version?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_installs_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "marketplace_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listing_installs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_moderation_actions: {
        Row: {
          action: string
          created_at: string
          id: string
          listing_id: string
          moderator_id: string | null
          notes: string | null
          reason: string | null
          version_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          id?: string
          listing_id: string
          moderator_id?: string | null
          notes?: string | null
          reason?: string | null
          version_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          listing_id?: string
          moderator_id?: string | null
          notes?: string | null
          reason?: string | null
          version_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "listing_moderation_actions_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "marketplace_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listing_moderation_actions_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "listing_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_reviews: {
        Row: {
          created_at: string
          id: string
          listing_id: string
          rating: number
          review: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          listing_id: string
          rating: number
          review?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string
          rating?: number
          review?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_reviews_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "marketplace_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_versions: {
        Row: {
          changelog: string | null
          created_at: string
          id: string
          listing_id: string
          manifest: Json
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string | null
          version: string
        }
        Insert: {
          changelog?: string | null
          created_at?: string
          id?: string
          listing_id: string
          manifest?: Json
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          version: string
        }
        Update: {
          changelog?: string | null
          created_at?: string
          id?: string
          listing_id?: string
          manifest?: Json
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_versions_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "marketplace_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_listings: {
        Row: {
          category: string | null
          created_at: string
          currency: string
          description: string | null
          developer_id: string
          id: string
          is_featured: boolean
          metadata: Json
          name: string
          price_cents: number
          slug: string
          status: string
          tags: string[]
          thumbnail: string | null
          updated_at: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          developer_id: string
          id?: string
          is_featured?: boolean
          metadata?: Json
          name: string
          price_cents?: number
          slug: string
          status?: string
          tags?: string[]
          thumbnail?: string | null
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          developer_id?: string
          id?: string
          is_featured?: boolean
          metadata?: Json
          name?: string
          price_cents?: number
          slug?: string
          status?: string
          tags?: string[]
          thumbnail?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      media_asset_tags: {
        Row: {
          asset_id: string
          created_at: string
          tag_id: string
        }
        Insert: {
          asset_id: string
          created_at?: string
          tag_id: string
        }
        Update: {
          asset_id?: string
          created_at?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_asset_tags_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_asset_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "media_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      media_assets: {
        Row: {
          alt_text: string | null
          bucket: string
          checksum: string
          created_at: string
          deleted_at: string | null
          duration_seconds: number | null
          folder_id: string | null
          height: number | null
          id: string
          kind: string
          mime: string
          processing_error: string | null
          processing_status: string
          scan_status: string
          scanned_at: string | null
          size_bytes: number
          storage_path: string
          title: string | null
          updated_at: string
          uploaded_by: string | null
          version: number
          width: number | null
        }
        Insert: {
          alt_text?: string | null
          bucket: string
          checksum: string
          created_at?: string
          deleted_at?: string | null
          duration_seconds?: number | null
          folder_id?: string | null
          height?: number | null
          id?: string
          kind: string
          mime: string
          processing_error?: string | null
          processing_status?: string
          scan_status?: string
          scanned_at?: string | null
          size_bytes: number
          storage_path: string
          title?: string | null
          updated_at?: string
          uploaded_by?: string | null
          version?: number
          width?: number | null
        }
        Update: {
          alt_text?: string | null
          bucket?: string
          checksum?: string
          created_at?: string
          deleted_at?: string | null
          duration_seconds?: number | null
          folder_id?: string | null
          height?: number | null
          id?: string
          kind?: string
          mime?: string
          processing_error?: string | null
          processing_status?: string
          scan_status?: string
          scanned_at?: string | null
          size_bytes?: number
          storage_path?: string
          title?: string | null
          updated_at?: string
          uploaded_by?: string | null
          version?: number
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "media_assets_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "media_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      media_assets_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          before: Json | null
          created_at: string
          entity_id: string
          id: string
          reason: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id: string
          id?: string
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id?: string
          id?: string
          reason?: string | null
        }
        Relationships: []
      }
      media_folders: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          name: string
          parent_id: string | null
          slug: string
          updated_at: string
          version: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name: string
          parent_id?: string | null
          slug: string
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name?: string
          parent_id?: string | null
          slug?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "media_folders_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "media_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      media_tags: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      media_variants: {
        Row: {
          asset_id: string
          cdn_url: string
          created_at: string
          height: number | null
          id: string
          mime: string
          size_bytes: number | null
          variant_kind: string
          width: number | null
        }
        Insert: {
          asset_id: string
          cdn_url: string
          created_at?: string
          height?: number | null
          id?: string
          mime: string
          size_bytes?: number | null
          variant_kind: string
          width?: number | null
        }
        Update: {
          asset_id?: string
          cdn_url?: string
          created_at?: string
          height?: number | null
          id?: string
          mime?: string
          size_bytes?: number | null
          variant_kind?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "media_variants_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      mfa_recovery_codes: {
        Row: {
          code_hash: string
          created_at: string
          id: string
          used_at: string | null
          user_id: string
        }
        Insert: {
          code_hash: string
          created_at?: string
          id?: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          code_hash?: string
          created_at?: string
          id?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      mkt_affiliate_commissions: {
        Row: {
          affiliate_id: string
          amount_usd: number
          approved_at: string | null
          created_at: string
          id: string
          note: string | null
          paid_at: string | null
          period_month: string | null
          rate: number
          referred_user_id: string | null
          state: string
          updated_at: string
        }
        Insert: {
          affiliate_id: string
          amount_usd?: number
          approved_at?: string | null
          created_at?: string
          id?: string
          note?: string | null
          paid_at?: string | null
          period_month?: string | null
          rate?: number
          referred_user_id?: string | null
          state?: string
          updated_at?: string
        }
        Update: {
          affiliate_id?: string
          amount_usd?: number
          approved_at?: string | null
          created_at?: string
          id?: string
          note?: string | null
          paid_at?: string | null
          period_month?: string | null
          rate?: number
          referred_user_id?: string | null
          state?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mkt_affiliate_commissions_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "mkt_affiliates"
            referencedColumns: ["id"]
          },
        ]
      }
      mkt_affiliates: {
        Row: {
          approved_at: string | null
          code: string
          commission_rate: number
          company_name: string | null
          created_at: string
          id: string
          payout_details: Json
          payout_method: string | null
          status: string
          total_clicks: number
          total_commission_usd: number
          total_signups: number
          updated_at: string
          user_id: string
          website: string | null
        }
        Insert: {
          approved_at?: string | null
          code: string
          commission_rate?: number
          company_name?: string | null
          created_at?: string
          id?: string
          payout_details?: Json
          payout_method?: string | null
          status?: string
          total_clicks?: number
          total_commission_usd?: number
          total_signups?: number
          updated_at?: string
          user_id: string
          website?: string | null
        }
        Update: {
          approved_at?: string | null
          code?: string
          commission_rate?: number
          company_name?: string | null
          created_at?: string
          id?: string
          payout_details?: Json
          payout_method?: string | null
          status?: string
          total_clicks?: number
          total_commission_usd?: number
          total_signups?: number
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Relationships: []
      }
      mkt_automation_runs: {
        Row: {
          automation_id: string
          error: string | null
          finished_at: string | null
          id: string
          log: Json
          started_at: string
          status: string
          trigger_payload: Json
        }
        Insert: {
          automation_id: string
          error?: string | null
          finished_at?: string | null
          id?: string
          log?: Json
          started_at?: string
          status?: string
          trigger_payload?: Json
        }
        Update: {
          automation_id?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          log?: Json
          started_at?: string
          status?: string
          trigger_payload?: Json
        }
        Relationships: [
          {
            foreignKeyName: "mkt_automation_runs_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "mkt_automations"
            referencedColumns: ["id"]
          },
        ]
      }
      mkt_automations: {
        Row: {
          conditions: Json
          created_at: string
          created_by: string | null
          description: string | null
          enabled: boolean
          id: string
          last_run_at: string | null
          name: string
          run_count: number
          steps: Json
          trigger_config: Json
          trigger_type: string
          updated_at: string
        }
        Insert: {
          conditions?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          name: string
          run_count?: number
          steps?: Json
          trigger_config?: Json
          trigger_type: string
          updated_at?: string
        }
        Update: {
          conditions?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          name?: string
          run_count?: number
          steps?: Json
          trigger_config?: Json
          trigger_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      mkt_campaigns: {
        Row: {
          budget_usd: number
          channel: string
          created_at: string
          ends_at: string | null
          id: string
          metrics: Json
          name: string
          objective: string | null
          owner_id: string | null
          slug: string | null
          spend_usd: number
          starts_at: string | null
          status: string
          updated_at: string
          utm: Json
        }
        Insert: {
          budget_usd?: number
          channel?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          metrics?: Json
          name: string
          objective?: string | null
          owner_id?: string | null
          slug?: string | null
          spend_usd?: number
          starts_at?: string | null
          status?: string
          updated_at?: string
          utm?: Json
        }
        Update: {
          budget_usd?: number
          channel?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          metrics?: Json
          name?: string
          objective?: string | null
          owner_id?: string | null
          slug?: string | null
          spend_usd?: number
          starts_at?: string | null
          status?: string
          updated_at?: string
          utm?: Json
        }
        Relationships: []
      }
      mkt_coupon_campaigns: {
        Row: {
          active: boolean
          campaign_id: string | null
          code: string
          created_at: string
          discount_type: string
          discount_value: number
          ends_at: string | null
          id: string
          max_redemptions: number | null
          redemption_count: number
          starts_at: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          campaign_id?: string | null
          code: string
          created_at?: string
          discount_type?: string
          discount_value?: number
          ends_at?: string | null
          id?: string
          max_redemptions?: number | null
          redemption_count?: number
          starts_at?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          campaign_id?: string | null
          code?: string
          created_at?: string
          discount_type?: string
          discount_value?: number
          ends_at?: string | null
          id?: string
          max_redemptions?: number | null
          redemption_count?: number
          starts_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mkt_coupon_campaigns_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "mkt_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      mkt_email_broadcasts: {
        Row: {
          audience_filter: Json
          bounce_count: number
          campaign_id: string | null
          click_count: number
          created_at: string
          created_by: string | null
          id: string
          name: string
          open_count: number
          scheduled_at: string | null
          sent_at: string | null
          sent_count: number
          status: string
          subject: string
          template_id: string | null
          unsubscribe_count: number
          updated_at: string
        }
        Insert: {
          audience_filter?: Json
          bounce_count?: number
          campaign_id?: string | null
          click_count?: number
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          open_count?: number
          scheduled_at?: string | null
          sent_at?: string | null
          sent_count?: number
          status?: string
          subject: string
          template_id?: string | null
          unsubscribe_count?: number
          updated_at?: string
        }
        Update: {
          audience_filter?: Json
          bounce_count?: number
          campaign_id?: string | null
          click_count?: number
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          open_count?: number
          scheduled_at?: string | null
          sent_at?: string | null
          sent_count?: number
          status?: string
          subject?: string
          template_id?: string | null
          unsubscribe_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mkt_email_broadcasts_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "mkt_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mkt_email_broadcasts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "mkt_email_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      mkt_email_recipients: {
        Row: {
          bounced_at: string | null
          broadcast_id: string
          clicked_at: string | null
          contact_id: string | null
          created_at: string
          email: string
          error: string | null
          id: string
          opened_at: string | null
          sent_at: string | null
          state: string
          unsubscribed_at: string | null
        }
        Insert: {
          bounced_at?: string | null
          broadcast_id: string
          clicked_at?: string | null
          contact_id?: string | null
          created_at?: string
          email: string
          error?: string | null
          id?: string
          opened_at?: string | null
          sent_at?: string | null
          state?: string
          unsubscribed_at?: string | null
        }
        Update: {
          bounced_at?: string | null
          broadcast_id?: string
          clicked_at?: string | null
          contact_id?: string | null
          created_at?: string
          email?: string
          error?: string | null
          id?: string
          opened_at?: string | null
          sent_at?: string | null
          state?: string
          unsubscribed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mkt_email_recipients_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "mkt_email_broadcasts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mkt_email_recipients_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      mkt_email_templates: {
        Row: {
          archived: boolean
          created_at: string
          created_by: string | null
          html_body: string
          id: string
          name: string
          preheader: string | null
          subject: string
          text_body: string | null
          updated_at: string
          variables: Json
        }
        Insert: {
          archived?: boolean
          created_at?: string
          created_by?: string | null
          html_body?: string
          id?: string
          name: string
          preheader?: string | null
          subject: string
          text_body?: string | null
          updated_at?: string
          variables?: Json
        }
        Update: {
          archived?: boolean
          created_at?: string
          created_by?: string | null
          html_body?: string
          id?: string
          name?: string
          preheader?: string | null
          subject?: string
          text_body?: string | null
          updated_at?: string
          variables?: Json
        }
        Relationships: []
      }
      mkt_landing_pages: {
        Row: {
          campaign_id: string | null
          conversion_count: number
          created_at: string
          created_by: string | null
          cta_href: string | null
          cta_label: string | null
          headline: string | null
          id: string
          published_at: string | null
          sections: Json
          seo: Json
          slug: string
          status: string
          subheadline: string | null
          theme: Json
          title: string
          updated_at: string
          view_count: number
        }
        Insert: {
          campaign_id?: string | null
          conversion_count?: number
          created_at?: string
          created_by?: string | null
          cta_href?: string | null
          cta_label?: string | null
          headline?: string | null
          id?: string
          published_at?: string | null
          sections?: Json
          seo?: Json
          slug: string
          status?: string
          subheadline?: string | null
          theme?: Json
          title: string
          updated_at?: string
          view_count?: number
        }
        Update: {
          campaign_id?: string | null
          conversion_count?: number
          created_at?: string
          created_by?: string | null
          cta_href?: string | null
          cta_label?: string | null
          headline?: string | null
          id?: string
          published_at?: string | null
          sections?: Json
          seo?: Json
          slug?: string
          status?: string
          subheadline?: string | null
          theme?: Json
          title?: string
          updated_at?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "mkt_landing_pages_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "mkt_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      mkt_newsletter_issues: {
        Row: {
          broadcast_id: string | null
          content_md: string
          created_at: string
          created_by: string | null
          id: string
          issue_number: number | null
          published_at: string | null
          slug: string
          status: string
          summary: string | null
          title: string
          updated_at: string
        }
        Insert: {
          broadcast_id?: string | null
          content_md?: string
          created_at?: string
          created_by?: string | null
          id?: string
          issue_number?: number | null
          published_at?: string | null
          slug: string
          status?: string
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          broadcast_id?: string | null
          content_md?: string
          created_at?: string
          created_by?: string | null
          id?: string
          issue_number?: number | null
          published_at?: string | null
          slug?: string
          status?: string
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mkt_newsletter_issues_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "mkt_email_broadcasts"
            referencedColumns: ["id"]
          },
        ]
      }
      mkt_referral_programs: {
        Row: {
          active: boolean
          code_prefix: string
          created_at: string
          ends_at: string | null
          id: string
          min_qualifying_action: string | null
          name: string
          referred_reward: number
          referrer_reward: number
          reward_type: string
          starts_at: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          code_prefix?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          min_qualifying_action?: string | null
          name: string
          referred_reward?: number
          referrer_reward?: number
          reward_type?: string
          starts_at?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          code_prefix?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          min_qualifying_action?: string | null
          name?: string
          referred_reward?: number
          referrer_reward?: number
          reward_type?: string
          starts_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      mkt_referrals: {
        Row: {
          code: string
          created_at: string
          id: string
          program_id: string | null
          qualified_at: string | null
          referred_email: string | null
          referred_user_id: string | null
          referrer_user_id: string
          reward_amount: number
          reward_granted: boolean
          status: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          program_id?: string | null
          qualified_at?: string | null
          referred_email?: string | null
          referred_user_id?: string | null
          referrer_user_id: string
          reward_amount?: number
          reward_granted?: boolean
          status?: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          program_id?: string | null
          qualified_at?: string | null
          referred_email?: string | null
          referred_user_id?: string | null
          referrer_user_id?: string
          reward_amount?: number
          reward_granted?: boolean
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mkt_referrals_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "mkt_referral_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      mon_check_runs: {
        Row: {
          check_id: string
          details: Json
          error: string | null
          id: string
          latency_ms: number | null
          ran_at: string
          status: string
        }
        Insert: {
          check_id: string
          details?: Json
          error?: string | null
          id?: string
          latency_ms?: number | null
          ran_at?: string
          status: string
        }
        Update: {
          check_id?: string
          details?: Json
          error?: string | null
          id?: string
          latency_ms?: number | null
          ran_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "mon_check_runs_check_id_fkey"
            columns: ["check_id"]
            isOneToOne: false
            referencedRelation: "mon_checks"
            referencedColumns: ["id"]
          },
        ]
      }
      mon_checks: {
        Row: {
          check_type: string
          config: Json
          created_at: string
          degraded_latency_ms: number | null
          failure_threshold: number
          id: string
          interval_seconds: number
          is_active: boolean
          is_public: boolean
          name: string
          service_id: string | null
          slug: string
          target: string | null
          timeout_ms: number
          updated_at: string
        }
        Insert: {
          check_type?: string
          config?: Json
          created_at?: string
          degraded_latency_ms?: number | null
          failure_threshold?: number
          id?: string
          interval_seconds?: number
          is_active?: boolean
          is_public?: boolean
          name: string
          service_id?: string | null
          slug: string
          target?: string | null
          timeout_ms?: number
          updated_at?: string
        }
        Update: {
          check_type?: string
          config?: Json
          created_at?: string
          degraded_latency_ms?: number | null
          failure_threshold?: number
          id?: string
          interval_seconds?: number
          is_active?: boolean
          is_public?: boolean
          name?: string
          service_id?: string | null
          slug?: string
          target?: string | null
          timeout_ms?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mon_checks_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mon_services"
            referencedColumns: ["id"]
          },
        ]
      }
      mon_cron_jobs: {
        Row: {
          consecutive_failures: number
          created_at: string
          environment: string
          expected_interval_seconds: number
          grace_seconds: number
          id: string
          is_active: boolean
          last_failure_at: string | null
          last_run_at: string | null
          last_success_at: string | null
          max_duration_seconds: number
          metadata: Json
          name: string
          next_expected_at: string | null
          owner_team: string | null
          schedule: string
          service_slug: string | null
          slug: string
          updated_at: string
        }
        Insert: {
          consecutive_failures?: number
          created_at?: string
          environment?: string
          expected_interval_seconds?: number
          grace_seconds?: number
          id?: string
          is_active?: boolean
          last_failure_at?: string | null
          last_run_at?: string | null
          last_success_at?: string | null
          max_duration_seconds?: number
          metadata?: Json
          name: string
          next_expected_at?: string | null
          owner_team?: string | null
          schedule: string
          service_slug?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          consecutive_failures?: number
          created_at?: string
          environment?: string
          expected_interval_seconds?: number
          grace_seconds?: number
          id?: string
          is_active?: boolean
          last_failure_at?: string | null
          last_run_at?: string | null
          last_success_at?: string | null
          max_duration_seconds?: number
          metadata?: Json
          name?: string
          next_expected_at?: string | null
          owner_team?: string | null
          schedule?: string
          service_slug?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      mon_cron_runs: {
        Row: {
          anomalies: string[]
          created_at: string
          duration_ms: number | null
          error: string | null
          execution_id: string | null
          finished_at: string | null
          id: string
          job_id: string
          metadata: Json
          retry_count: number
          started_at: string
          status: string
          trace_id: string | null
        }
        Insert: {
          anomalies?: string[]
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          execution_id?: string | null
          finished_at?: string | null
          id?: string
          job_id: string
          metadata?: Json
          retry_count?: number
          started_at?: string
          status?: string
          trace_id?: string | null
        }
        Update: {
          anomalies?: string[]
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          execution_id?: string | null
          finished_at?: string | null
          id?: string
          job_id?: string
          metadata?: Json
          retry_count?: number
          started_at?: string
          status?: string
          trace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mon_cron_runs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "mon_cron_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      mon_dependencies: {
        Row: {
          availability_pct: number | null
          category: string
          created_at: string
          error_rate: number | null
          id: string
          is_active: boolean
          is_critical: boolean
          last_checked_at: string | null
          last_error: string | null
          latency_ms: number | null
          metadata: Json
          name: string
          probe_url: string | null
          provider: string | null
          rate_limit_remaining: number | null
          rate_limited: boolean
          slug: string
          status: string
          status_page_url: string | null
          updated_at: string
        }
        Insert: {
          availability_pct?: number | null
          category?: string
          created_at?: string
          error_rate?: number | null
          id?: string
          is_active?: boolean
          is_critical?: boolean
          last_checked_at?: string | null
          last_error?: string | null
          latency_ms?: number | null
          metadata?: Json
          name: string
          probe_url?: string | null
          provider?: string | null
          rate_limit_remaining?: number | null
          rate_limited?: boolean
          slug: string
          status?: string
          status_page_url?: string | null
          updated_at?: string
        }
        Update: {
          availability_pct?: number | null
          category?: string
          created_at?: string
          error_rate?: number | null
          id?: string
          is_active?: boolean
          is_critical?: boolean
          last_checked_at?: string | null
          last_error?: string | null
          latency_ms?: number | null
          metadata?: Json
          name?: string
          probe_url?: string | null
          provider?: string | null
          rate_limit_remaining?: number | null
          rate_limited?: boolean
          slug?: string
          status?: string
          status_page_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      mon_deployments: {
        Row: {
          commit_sha: string | null
          created_at: string
          deployment_ref: string
          environment: string
          error_rate_after: number | null
          error_rate_before: number | null
          finished_at: string | null
          id: string
          metadata: Json
          notes: string | null
          p95_after_ms: number | null
          p95_before_ms: number | null
          released_by: string | null
          service_slug: string
          started_at: string
          status: string
          updated_at: string
          version: string | null
        }
        Insert: {
          commit_sha?: string | null
          created_at?: string
          deployment_ref: string
          environment?: string
          error_rate_after?: number | null
          error_rate_before?: number | null
          finished_at?: string | null
          id?: string
          metadata?: Json
          notes?: string | null
          p95_after_ms?: number | null
          p95_before_ms?: number | null
          released_by?: string | null
          service_slug: string
          started_at?: string
          status?: string
          updated_at?: string
          version?: string | null
        }
        Update: {
          commit_sha?: string | null
          created_at?: string
          deployment_ref?: string
          environment?: string
          error_rate_after?: number | null
          error_rate_before?: number | null
          finished_at?: string | null
          id?: string
          metadata?: Json
          notes?: string | null
          p95_after_ms?: number | null
          p95_before_ms?: number | null
          released_by?: string | null
          service_slug?: string
          started_at?: string
          status?: string
          updated_at?: string
          version?: string | null
        }
        Relationships: []
      }
      mon_events: {
        Row: {
          attributes: Json | null
          correlation_id: string | null
          created_at: string
          environment: string
          id: string
          name: string
          organization_id: string | null
          request_id: string | null
          service: string
          severity: string | null
          span_id: string | null
          tenant_id: string | null
          timestamp: string
          trace_id: string | null
          user_id: string | null
        }
        Insert: {
          attributes?: Json | null
          correlation_id?: string | null
          created_at?: string
          environment?: string
          id?: string
          name: string
          organization_id?: string | null
          request_id?: string | null
          service: string
          severity?: string | null
          span_id?: string | null
          tenant_id?: string | null
          timestamp?: string
          trace_id?: string | null
          user_id?: string | null
        }
        Update: {
          attributes?: Json | null
          correlation_id?: string | null
          created_at?: string
          environment?: string
          id?: string
          name?: string
          organization_id?: string | null
          request_id?: string | null
          service?: string
          severity?: string | null
          span_id?: string | null
          tenant_id?: string | null
          timestamp?: string
          trace_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      mon_logs: {
        Row: {
          container: string | null
          correlation_id: string | null
          created_at: string
          deployment_id: string | null
          environment: string
          error_message: string | null
          error_name: string | null
          error_stack: string | null
          fingerprint: string | null
          host: string | null
          id: string
          log_id: string
          message: string
          metadata: Json | null
          module: string | null
          organization_id: string | null
          parent_span_id: string | null
          process: string | null
          request_id: string | null
          service: string
          severity: string
          span_id: string | null
          tenant_id: string | null
          timestamp: string
          trace_id: string | null
          user_id: string | null
          version: string | null
        }
        Insert: {
          container?: string | null
          correlation_id?: string | null
          created_at?: string
          deployment_id?: string | null
          environment?: string
          error_message?: string | null
          error_name?: string | null
          error_stack?: string | null
          fingerprint?: string | null
          host?: string | null
          id?: string
          log_id: string
          message: string
          metadata?: Json | null
          module?: string | null
          organization_id?: string | null
          parent_span_id?: string | null
          process?: string | null
          request_id?: string | null
          service: string
          severity: string
          span_id?: string | null
          tenant_id?: string | null
          timestamp?: string
          trace_id?: string | null
          user_id?: string | null
          version?: string | null
        }
        Update: {
          container?: string | null
          correlation_id?: string | null
          created_at?: string
          deployment_id?: string | null
          environment?: string
          error_message?: string | null
          error_name?: string | null
          error_stack?: string | null
          fingerprint?: string | null
          host?: string | null
          id?: string
          log_id?: string
          message?: string
          metadata?: Json | null
          module?: string | null
          organization_id?: string | null
          parent_span_id?: string | null
          process?: string | null
          request_id?: string | null
          service?: string
          severity?: string
          span_id?: string | null
          tenant_id?: string | null
          timestamp?: string
          trace_id?: string | null
          user_id?: string | null
          version?: string | null
        }
        Relationships: []
      }
      mon_metric_points: {
        Row: {
          attributes: Json | null
          created_at: string
          environment: string
          id: string
          kind: string
          name: string
          route: string | null
          service: string
          timestamp: string
          unit: string | null
          value: number
        }
        Insert: {
          attributes?: Json | null
          created_at?: string
          environment?: string
          id?: string
          kind: string
          name: string
          route?: string | null
          service: string
          timestamp?: string
          unit?: string | null
          value: number
        }
        Update: {
          attributes?: Json | null
          created_at?: string
          environment?: string
          id?: string
          kind?: string
          name?: string
          route?: string | null
          service?: string
          timestamp?: string
          unit?: string | null
          value?: number
        }
        Relationships: []
      }
      mon_metric_rollups: {
        Row: {
          active_requests: number | null
          bucket_start: string
          client_error_count: number
          created_at: string
          duration_max_ms: number
          duration_sum_ms: number
          environment: string
          error_count: number
          extra: Json
          granularity: string
          id: string
          p50_ms: number | null
          p75_ms: number | null
          p90_ms: number | null
          p95_ms: number | null
          p99_ms: number | null
          p999_ms: number | null
          request_count: number
          route: string | null
          saturation_pct: number | null
          service_slug: string
          updated_at: string
          utilization_pct: number | null
        }
        Insert: {
          active_requests?: number | null
          bucket_start: string
          client_error_count?: number
          created_at?: string
          duration_max_ms?: number
          duration_sum_ms?: number
          environment?: string
          error_count?: number
          extra?: Json
          granularity?: string
          id?: string
          p50_ms?: number | null
          p75_ms?: number | null
          p90_ms?: number | null
          p95_ms?: number | null
          p99_ms?: number | null
          p999_ms?: number | null
          request_count?: number
          route?: string | null
          saturation_pct?: number | null
          service_slug: string
          updated_at?: string
          utilization_pct?: number | null
        }
        Update: {
          active_requests?: number | null
          bucket_start?: string
          client_error_count?: number
          created_at?: string
          duration_max_ms?: number
          duration_sum_ms?: number
          environment?: string
          error_count?: number
          extra?: Json
          granularity?: string
          id?: string
          p50_ms?: number | null
          p75_ms?: number | null
          p90_ms?: number | null
          p95_ms?: number | null
          p99_ms?: number | null
          p999_ms?: number | null
          request_count?: number
          route?: string | null
          saturation_pct?: number | null
          service_slug?: string
          updated_at?: string
          utilization_pct?: number | null
        }
        Relationships: []
      }
      mon_queues: {
        Row: {
          active_count: number
          completed_count: number
          congested: boolean
          created_at: string
          dead_letter_count: number
          depth: number
          depth_critical_threshold: number
          depth_warn_threshold: number
          environment: string
          failed_count: number
          id: string
          name: string
          oldest_waiting_seconds: number | null
          processing_latency_ms: number | null
          retry_count: number
          sampled_at: string
          service_slug: string | null
          slug: string
          source_table: string | null
          stalled_count: number
          throughput_per_min: number | null
          updated_at: string
          waiting_count: number
          worker_count: number
        }
        Insert: {
          active_count?: number
          completed_count?: number
          congested?: boolean
          created_at?: string
          dead_letter_count?: number
          depth?: number
          depth_critical_threshold?: number
          depth_warn_threshold?: number
          environment?: string
          failed_count?: number
          id?: string
          name: string
          oldest_waiting_seconds?: number | null
          processing_latency_ms?: number | null
          retry_count?: number
          sampled_at?: string
          service_slug?: string | null
          slug: string
          source_table?: string | null
          stalled_count?: number
          throughput_per_min?: number | null
          updated_at?: string
          waiting_count?: number
          worker_count?: number
        }
        Update: {
          active_count?: number
          completed_count?: number
          congested?: boolean
          created_at?: string
          dead_letter_count?: number
          depth?: number
          depth_critical_threshold?: number
          depth_warn_threshold?: number
          environment?: string
          failed_count?: number
          id?: string
          name?: string
          oldest_waiting_seconds?: number | null
          processing_latency_ms?: number | null
          retry_count?: number
          sampled_at?: string
          service_slug?: string | null
          slug?: string
          source_table?: string | null
          stalled_count?: number
          throughput_per_min?: number | null
          updated_at?: string
          waiting_count?: number
          worker_count?: number
        }
        Relationships: []
      }
      mon_sampling_policies: {
        Row: {
          created_at: string
          environment: string
          error_sample_rate: number
          head_sample_rate: number
          id: string
          is_active: boolean
          log_min_severity: string
          metrics_enabled: boolean
          retention_days: number
          service_slug: string | null
          slow_sample_rate: number
          slow_threshold_ms: number
          traces_enabled: boolean
          updated_at: string
        }
        Insert: {
          created_at?: string
          environment?: string
          error_sample_rate?: number
          head_sample_rate?: number
          id?: string
          is_active?: boolean
          log_min_severity?: string
          metrics_enabled?: boolean
          retention_days?: number
          service_slug?: string | null
          slow_sample_rate?: number
          slow_threshold_ms?: number
          traces_enabled?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          environment?: string
          error_sample_rate?: number
          head_sample_rate?: number
          id?: string
          is_active?: boolean
          log_min_severity?: string
          metrics_enabled?: boolean
          retention_days?: number
          service_slug?: string | null
          slow_sample_rate?: number
          slow_threshold_ms?: number
          traces_enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      mon_service_health: {
        Row: {
          checked_at: string
          consecutive_failures: number
          created_at: string
          dependency_health: Json
          environment: string
          id: string
          last_failure_at: string | null
          last_success_at: string | null
          latency_ms: number | null
          message: string | null
          service_id: string
          status: string
          updated_at: string
          version: string | null
        }
        Insert: {
          checked_at?: string
          consecutive_failures?: number
          created_at?: string
          dependency_health?: Json
          environment?: string
          id?: string
          last_failure_at?: string | null
          last_success_at?: string | null
          latency_ms?: number | null
          message?: string | null
          service_id: string
          status?: string
          updated_at?: string
          version?: string | null
        }
        Update: {
          checked_at?: string
          consecutive_failures?: number
          created_at?: string
          dependency_health?: Json
          environment?: string
          id?: string
          last_failure_at?: string | null
          last_success_at?: string | null
          latency_ms?: number | null
          message?: string | null
          service_id?: string
          status?: string
          updated_at?: string
          version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mon_service_health_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "mon_services"
            referencedColumns: ["id"]
          },
        ]
      }
      mon_services: {
        Row: {
          created_at: string
          depends_on: string[]
          description: string | null
          environment: string
          id: string
          is_active: boolean
          is_critical: boolean
          kind: string
          metadata: Json
          name: string
          owner_team: string | null
          repo_path: string | null
          slug: string
          tags: string[]
          tier: string
          updated_at: string
          version: string | null
        }
        Insert: {
          created_at?: string
          depends_on?: string[]
          description?: string | null
          environment?: string
          id?: string
          is_active?: boolean
          is_critical?: boolean
          kind?: string
          metadata?: Json
          name: string
          owner_team?: string | null
          repo_path?: string | null
          slug: string
          tags?: string[]
          tier?: string
          updated_at?: string
          version?: string | null
        }
        Update: {
          created_at?: string
          depends_on?: string[]
          description?: string | null
          environment?: string
          id?: string
          is_active?: boolean
          is_critical?: boolean
          kind?: string
          metadata?: Json
          name?: string
          owner_team?: string | null
          repo_path?: string | null
          slug?: string
          tags?: string[]
          tier?: string
          updated_at?: string
          version?: string | null
        }
        Relationships: []
      }
      mon_spans: {
        Row: {
          attributes: Json | null
          correlation_id: string | null
          created_at: string
          duration_ms: number
          end_time: string
          environment: string
          id: string
          kind: string
          name: string
          organization_id: string | null
          parent_span_id: string | null
          request_id: string | null
          service: string
          span_id: string
          start_time: string
          status: string
          status_message: string | null
          tenant_id: string | null
          trace_id: string
          user_id: string | null
        }
        Insert: {
          attributes?: Json | null
          correlation_id?: string | null
          created_at?: string
          duration_ms: number
          end_time: string
          environment?: string
          id?: string
          kind?: string
          name: string
          organization_id?: string | null
          parent_span_id?: string | null
          request_id?: string | null
          service: string
          span_id: string
          start_time: string
          status?: string
          status_message?: string | null
          tenant_id?: string | null
          trace_id: string
          user_id?: string | null
        }
        Update: {
          attributes?: Json | null
          correlation_id?: string | null
          created_at?: string
          duration_ms?: number
          end_time?: string
          environment?: string
          id?: string
          kind?: string
          name?: string
          organization_id?: string | null
          parent_span_id?: string | null
          request_id?: string | null
          service?: string
          span_id?: string
          start_time?: string
          status?: string
          status_message?: string | null
          tenant_id?: string | null
          trace_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      mon_telemetry_volume: {
        Row: {
          bytes: number
          created_at: string
          day: string
          dropped_count: number
          environment: string
          estimated_cost_usd: number
          event_count: number
          id: string
          query_count: number
          sampled_out_count: number
          service_slug: string | null
          signal: string
          updated_at: string
        }
        Insert: {
          bytes?: number
          created_at?: string
          day: string
          dropped_count?: number
          environment?: string
          estimated_cost_usd?: number
          event_count?: number
          id?: string
          query_count?: number
          sampled_out_count?: number
          service_slug?: string | null
          signal: string
          updated_at?: string
        }
        Update: {
          bytes?: number
          created_at?: string
          day?: string
          dropped_count?: number
          environment?: string
          estimated_cost_usd?: number
          event_count?: number
          id?: string
          query_count?: number
          sampled_out_count?: number
          service_slug?: string | null
          signal?: string
          updated_at?: string
        }
        Relationships: []
      }
      mon_workers: {
        Row: {
          anomalies: string[]
          avg_job_duration_ms: number | null
          cpu_pct: number | null
          created_at: string
          environment: string
          id: string
          jobs_failed: number
          jobs_processed: number
          last_heartbeat_at: string | null
          max_job_duration_ms: number | null
          memory_mb: number | null
          metadata: Json
          name: string
          queue_slug: string | null
          restart_count: number
          service_slug: string | null
          status: string
          updated_at: string
          utilization_pct: number | null
          worker_key: string
        }
        Insert: {
          anomalies?: string[]
          avg_job_duration_ms?: number | null
          cpu_pct?: number | null
          created_at?: string
          environment?: string
          id?: string
          jobs_failed?: number
          jobs_processed?: number
          last_heartbeat_at?: string | null
          max_job_duration_ms?: number | null
          memory_mb?: number | null
          metadata?: Json
          name: string
          queue_slug?: string | null
          restart_count?: number
          service_slug?: string | null
          status?: string
          updated_at?: string
          utilization_pct?: number | null
          worker_key: string
        }
        Update: {
          anomalies?: string[]
          avg_job_duration_ms?: number | null
          cpu_pct?: number | null
          created_at?: string
          environment?: string
          id?: string
          jobs_failed?: number
          jobs_processed?: number
          last_heartbeat_at?: string | null
          max_job_duration_ms?: number | null
          memory_mb?: number | null
          metadata?: Json
          name?: string
          queue_slug?: string | null
          restart_count?: number
          service_slug?: string | null
          status?: string
          updated_at?: string
          utilization_pct?: number | null
          worker_key?: string
        }
        Relationships: []
      }
      newsletter_subscribers: {
        Row: {
          confirm_token: string
          confirmed_at: string | null
          created_at: string
          email: string
          id: string
          source: string | null
          status: string
          unsubscribe_token: string
          unsubscribed_at: string | null
          updated_at: string
        }
        Insert: {
          confirm_token?: string
          confirmed_at?: string | null
          created_at?: string
          email: string
          id?: string
          source?: string | null
          status?: string
          unsubscribe_token?: string
          unsubscribed_at?: string | null
          updated_at?: string
        }
        Update: {
          confirm_token?: string
          confirmed_at?: string | null
          created_at?: string
          email?: string
          id?: string
          source?: string | null
          status?: string
          unsubscribe_token?: string
          unsubscribed_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      notif_analytics_daily: {
        Row: {
          avg_latency_ms: number
          bounced: number
          category: string
          channel: Database["public"]["Enums"]["notif_channel"]
          clicked: number
          created_at: string
          day: string
          delivered: number
          failed: number
          id: string
          opened: number
          provider_slug: string
          queued: number
          retried: number
          sent: number
          suppressed: number
        }
        Insert: {
          avg_latency_ms?: number
          bounced?: number
          category?: string
          channel: Database["public"]["Enums"]["notif_channel"]
          clicked?: number
          created_at?: string
          day: string
          delivered?: number
          failed?: number
          id?: string
          opened?: number
          provider_slug?: string
          queued?: number
          retried?: number
          sent?: number
          suppressed?: number
        }
        Update: {
          avg_latency_ms?: number
          bounced?: number
          category?: string
          channel?: Database["public"]["Enums"]["notif_channel"]
          clicked?: number
          created_at?: string
          day?: string
          delivered?: number
          failed?: number
          id?: string
          opened?: number
          provider_slug?: string
          queued?: number
          retried?: number
          sent?: number
          suppressed?: number
        }
        Relationships: []
      }
      notif_batches: {
        Row: {
          cadence: string
          created_at: string
          id: string
          item_count: number
          items: Json
          sent_at: string | null
          status: Database["public"]["Enums"]["notif_status"]
          user_id: string
          window_end: string
          window_start: string
        }
        Insert: {
          cadence?: string
          created_at?: string
          id?: string
          item_count?: number
          items?: Json
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notif_status"]
          user_id: string
          window_end: string
          window_start: string
        }
        Update: {
          cadence?: string
          created_at?: string
          id?: string
          item_count?: number
          items?: Json
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notif_status"]
          user_id?: string
          window_end?: string
          window_start?: string
        }
        Relationships: []
      }
      notif_campaigns: {
        Row: {
          audience: Json
          category: string
          channel: Database["public"]["Enums"]["notif_channel"]
          created_at: string
          created_by: string | null
          id: string
          name: string
          scheduled_for: string | null
          sent_count: number
          status: Database["public"]["Enums"]["notif_lifecycle"]
          template_slug: string
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          audience?: Json
          category?: string
          channel?: Database["public"]["Enums"]["notif_channel"]
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          scheduled_for?: string | null
          sent_count?: number
          status?: Database["public"]["Enums"]["notif_lifecycle"]
          template_slug: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          audience?: Json
          category?: string
          channel?: Database["public"]["Enums"]["notif_channel"]
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          scheduled_for?: string | null
          sent_count?: number
          status?: Database["public"]["Enums"]["notif_lifecycle"]
          template_slug?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      notif_dead_letters: {
        Row: {
          attempts: number
          channel: Database["public"]["Enums"]["notif_channel"]
          created_at: string
          delivery_id: string | null
          failure_class:
            | Database["public"]["Enums"]["notif_failure_class"]
            | null
          id: string
          last_error: string | null
          message_id: string | null
          payload: Json
          replayed_at: string | null
        }
        Insert: {
          attempts?: number
          channel: Database["public"]["Enums"]["notif_channel"]
          created_at?: string
          delivery_id?: string | null
          failure_class?:
            | Database["public"]["Enums"]["notif_failure_class"]
            | null
          id?: string
          last_error?: string | null
          message_id?: string | null
          payload?: Json
          replayed_at?: string | null
        }
        Update: {
          attempts?: number
          channel?: Database["public"]["Enums"]["notif_channel"]
          created_at?: string
          delivery_id?: string | null
          failure_class?:
            | Database["public"]["Enums"]["notif_failure_class"]
            | null
          id?: string
          last_error?: string | null
          message_id?: string | null
          payload?: Json
          replayed_at?: string | null
        }
        Relationships: []
      }
      notif_deliveries: {
        Row: {
          attempt_count: number
          bounced_at: string | null
          channel: Database["public"]["Enums"]["notif_channel"]
          clicked_at: string | null
          complained_at: string | null
          created_at: string
          delivered_at: string | null
          destination_hash: string | null
          failure_class:
            | Database["public"]["Enums"]["notif_failure_class"]
            | null
          failure_reason: string | null
          id: string
          latency_ms: number | null
          message_id: string
          metadata: Json
          opened_at: string | null
          provider_id: string | null
          provider_message_id: string | null
          provider_slug: string | null
          queued_at: string
          sent_at: string | null
          status: Database["public"]["Enums"]["notif_status"]
          tenant_id: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          attempt_count?: number
          bounced_at?: string | null
          channel: Database["public"]["Enums"]["notif_channel"]
          clicked_at?: string | null
          complained_at?: string | null
          created_at?: string
          delivered_at?: string | null
          destination_hash?: string | null
          failure_class?:
            | Database["public"]["Enums"]["notif_failure_class"]
            | null
          failure_reason?: string | null
          id?: string
          latency_ms?: number | null
          message_id: string
          metadata?: Json
          opened_at?: string | null
          provider_id?: string | null
          provider_message_id?: string | null
          provider_slug?: string | null
          queued_at?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notif_status"]
          tenant_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          attempt_count?: number
          bounced_at?: string | null
          channel?: Database["public"]["Enums"]["notif_channel"]
          clicked_at?: string | null
          complained_at?: string | null
          created_at?: string
          delivered_at?: string | null
          destination_hash?: string | null
          failure_class?:
            | Database["public"]["Enums"]["notif_failure_class"]
            | null
          failure_reason?: string | null
          id?: string
          latency_ms?: number | null
          message_id?: string
          metadata?: Json
          opened_at?: string | null
          provider_id?: string | null
          provider_message_id?: string | null
          provider_slug?: string | null
          queued_at?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notif_status"]
          tenant_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notif_deliveries_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "notif_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notif_deliveries_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "notif_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      notif_delivery_attempts: {
        Row: {
          attempt_no: number
          created_at: string
          delivery_id: string
          duration_ms: number | null
          error: string | null
          failure_class:
            | Database["public"]["Enums"]["notif_failure_class"]
            | null
          http_status: number | null
          id: string
          provider_response: Json
          provider_slug: string | null
          status: Database["public"]["Enums"]["notif_status"]
        }
        Insert: {
          attempt_no: number
          created_at?: string
          delivery_id: string
          duration_ms?: number | null
          error?: string | null
          failure_class?:
            | Database["public"]["Enums"]["notif_failure_class"]
            | null
          http_status?: number | null
          id?: string
          provider_response?: Json
          provider_slug?: string | null
          status: Database["public"]["Enums"]["notif_status"]
        }
        Update: {
          attempt_no?: number
          created_at?: string
          delivery_id?: string
          duration_ms?: number | null
          error?: string | null
          failure_class?:
            | Database["public"]["Enums"]["notif_failure_class"]
            | null
          http_status?: number | null
          id?: string
          provider_response?: Json
          provider_slug?: string | null
          status?: Database["public"]["Enums"]["notif_status"]
        }
        Relationships: [
          {
            foreignKeyName: "notif_delivery_attempts_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "notif_deliveries"
            referencedColumns: ["id"]
          },
        ]
      }
      notif_devices: {
        Row: {
          app_version: string | null
          browser: string | null
          created_at: string
          endpoint: string | null
          expires_at: string | null
          id: string
          keys: Json | null
          last_seen_at: string
          platform: string
          revoked_at: string | null
          token: string
          updated_at: string
          user_id: string
        }
        Insert: {
          app_version?: string | null
          browser?: string | null
          created_at?: string
          endpoint?: string | null
          expires_at?: string | null
          id?: string
          keys?: Json | null
          last_seen_at?: string
          platform: string
          revoked_at?: string | null
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          app_version?: string | null
          browser?: string | null
          created_at?: string
          endpoint?: string | null
          expires_at?: string | null
          id?: string
          keys?: Json | null
          last_seen_at?: string
          platform?: string
          revoked_at?: string | null
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notif_inbox: {
        Row: {
          actions: Json
          archived_at: string | null
          body: string | null
          category: string
          created_at: string
          icon: string | null
          id: string
          link: string | null
          message_id: string | null
          payload: Json
          priority: Database["public"]["Enums"]["notif_priority"]
          read_at: string | null
          tenant_id: string | null
          title: string
          user_id: string
        }
        Insert: {
          actions?: Json
          archived_at?: string | null
          body?: string | null
          category?: string
          created_at?: string
          icon?: string | null
          id?: string
          link?: string | null
          message_id?: string | null
          payload?: Json
          priority?: Database["public"]["Enums"]["notif_priority"]
          read_at?: string | null
          tenant_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          actions?: Json
          archived_at?: string | null
          body?: string | null
          category?: string
          created_at?: string
          icon?: string | null
          id?: string
          link?: string | null
          message_id?: string | null
          payload?: Json
          priority?: Database["public"]["Enums"]["notif_priority"]
          read_at?: string | null
          tenant_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notif_inbox_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "notif_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      notif_messages: {
        Row: {
          batch_id: string | null
          campaign_id: string | null
          category: string
          created_at: string
          dedupe_key: string | null
          event_id: string | null
          event_name: string | null
          id: string
          locale: string
          organization_id: string | null
          priority: Database["public"]["Enums"]["notif_priority"]
          rule_id: string | null
          scheduled_for: string
          status: Database["public"]["Enums"]["notif_status"]
          template_slug: string | null
          template_version: number | null
          tenant_id: string | null
          trace_id: string | null
          updated_at: string
          user_id: string | null
          variables: Json
        }
        Insert: {
          batch_id?: string | null
          campaign_id?: string | null
          category?: string
          created_at?: string
          dedupe_key?: string | null
          event_id?: string | null
          event_name?: string | null
          id?: string
          locale?: string
          organization_id?: string | null
          priority?: Database["public"]["Enums"]["notif_priority"]
          rule_id?: string | null
          scheduled_for?: string
          status?: Database["public"]["Enums"]["notif_status"]
          template_slug?: string | null
          template_version?: number | null
          tenant_id?: string | null
          trace_id?: string | null
          updated_at?: string
          user_id?: string | null
          variables?: Json
        }
        Update: {
          batch_id?: string | null
          campaign_id?: string | null
          category?: string
          created_at?: string
          dedupe_key?: string | null
          event_id?: string | null
          event_name?: string | null
          id?: string
          locale?: string
          organization_id?: string | null
          priority?: Database["public"]["Enums"]["notif_priority"]
          rule_id?: string | null
          scheduled_for?: string
          status?: Database["public"]["Enums"]["notif_status"]
          template_slug?: string | null
          template_version?: number | null
          tenant_id?: string | null
          trace_id?: string | null
          updated_at?: string
          user_id?: string | null
          variables?: Json
        }
        Relationships: [
          {
            foreignKeyName: "notif_messages_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "notif_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      notif_org_policies: {
        Row: {
          allowed_channels: Database["public"]["Enums"]["notif_channel"][]
          approved_providers: string[]
          blocked_categories: string[]
          created_at: string
          id: string
          mandatory_categories: string[]
          max_per_user_per_day: number
          organization_id: string
          quiet_hours_end: number | null
          quiet_hours_start: number | null
          timezone: string
          updated_at: string
        }
        Insert: {
          allowed_channels?: Database["public"]["Enums"]["notif_channel"][]
          approved_providers?: string[]
          blocked_categories?: string[]
          created_at?: string
          id?: string
          mandatory_categories?: string[]
          max_per_user_per_day?: number
          organization_id: string
          quiet_hours_end?: number | null
          quiet_hours_start?: number | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          allowed_channels?: Database["public"]["Enums"]["notif_channel"][]
          approved_providers?: string[]
          blocked_categories?: string[]
          created_at?: string
          id?: string
          mandatory_categories?: string[]
          max_per_user_per_day?: number
          organization_id?: string
          quiet_hours_end?: number | null
          quiet_hours_start?: number | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      notif_platform_events: {
        Row: {
          channel: Database["public"]["Enums"]["notif_channel"] | null
          created_at: string
          delivery_id: string | null
          event_type: string
          id: string
          message_id: string | null
          payload: Json
          provider_slug: string | null
          trace_id: string | null
          user_id: string | null
        }
        Insert: {
          channel?: Database["public"]["Enums"]["notif_channel"] | null
          created_at?: string
          delivery_id?: string | null
          event_type: string
          id?: string
          message_id?: string | null
          payload?: Json
          provider_slug?: string | null
          trace_id?: string | null
          user_id?: string | null
        }
        Update: {
          channel?: Database["public"]["Enums"]["notif_channel"] | null
          created_at?: string
          delivery_id?: string | null
          event_type?: string
          id?: string
          message_id?: string | null
          payload?: Json
          provider_slug?: string | null
          trace_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      notif_preferences: {
        Row: {
          category: string
          channel: Database["public"]["Enums"]["notif_channel"]
          created_at: string
          enabled: boolean
          frequency: string
          id: string
          locale: string | null
          quiet_hours_end: number | null
          quiet_hours_start: number | null
          timezone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          category: string
          channel: Database["public"]["Enums"]["notif_channel"]
          created_at?: string
          enabled?: boolean
          frequency?: string
          id?: string
          locale?: string | null
          quiet_hours_end?: number | null
          quiet_hours_start?: number | null
          timezone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          channel?: Database["public"]["Enums"]["notif_channel"]
          created_at?: string
          enabled?: boolean
          frequency?: string
          id?: string
          locale?: string | null
          quiet_hours_end?: number | null
          quiet_hours_start?: number | null
          timezone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notif_providers: {
        Row: {
          allowed_countries: string[] | null
          channel: Database["public"]["Enums"]["notif_channel"]
          config: Json
          consecutive_failures: number
          created_at: string
          display_name: string
          enabled: boolean
          failure_count: number
          health_state: string
          id: string
          is_primary: boolean
          last_error: string | null
          last_failure_at: string | null
          last_success_at: string | null
          max_per_minute: number
          metadata: Json
          priority: number
          secret_env_key: string | null
          slug: string
          success_count: number
          tenant_id: string | null
          updated_at: string
          vendor: string
        }
        Insert: {
          allowed_countries?: string[] | null
          channel: Database["public"]["Enums"]["notif_channel"]
          config?: Json
          consecutive_failures?: number
          created_at?: string
          display_name: string
          enabled?: boolean
          failure_count?: number
          health_state?: string
          id?: string
          is_primary?: boolean
          last_error?: string | null
          last_failure_at?: string | null
          last_success_at?: string | null
          max_per_minute?: number
          metadata?: Json
          priority?: number
          secret_env_key?: string | null
          slug: string
          success_count?: number
          tenant_id?: string | null
          updated_at?: string
          vendor: string
        }
        Update: {
          allowed_countries?: string[] | null
          channel?: Database["public"]["Enums"]["notif_channel"]
          config?: Json
          consecutive_failures?: number
          created_at?: string
          display_name?: string
          enabled?: boolean
          failure_count?: number
          health_state?: string
          id?: string
          is_primary?: boolean
          last_error?: string | null
          last_failure_at?: string | null
          last_success_at?: string | null
          max_per_minute?: number
          metadata?: Json
          priority?: number
          secret_env_key?: string | null
          slug?: string
          success_count?: number
          tenant_id?: string | null
          updated_at?: string
          vendor?: string
        }
        Relationships: []
      }
      notif_queue: {
        Row: {
          attempts: number
          channel: Database["public"]["Enums"]["notif_channel"]
          created_at: string
          delivery_id: string | null
          id: string
          idempotency_key: string | null
          last_error: string | null
          locked_at: string | null
          locked_by: string | null
          max_attempts: number
          message_id: string | null
          payload: Json
          priority: Database["public"]["Enums"]["notif_priority"]
          queue_name: string
          run_after: string
          status: string
          timeout_seconds: number
          updated_at: string
        }
        Insert: {
          attempts?: number
          channel: Database["public"]["Enums"]["notif_channel"]
          created_at?: string
          delivery_id?: string | null
          id?: string
          idempotency_key?: string | null
          last_error?: string | null
          locked_at?: string | null
          locked_by?: string | null
          max_attempts?: number
          message_id?: string | null
          payload?: Json
          priority?: Database["public"]["Enums"]["notif_priority"]
          queue_name?: string
          run_after?: string
          status?: string
          timeout_seconds?: number
          updated_at?: string
        }
        Update: {
          attempts?: number
          channel?: Database["public"]["Enums"]["notif_channel"]
          created_at?: string
          delivery_id?: string | null
          id?: string
          idempotency_key?: string | null
          last_error?: string | null
          locked_at?: string | null
          locked_by?: string | null
          max_attempts?: number
          message_id?: string | null
          payload?: Json
          priority?: Database["public"]["Enums"]["notif_priority"]
          queue_name?: string
          run_after?: string
          status?: string
          timeout_seconds?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notif_queue_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "notif_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notif_queue_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "notif_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      notif_rate_counters: {
        Row: {
          count: number
          id: string
          limit_value: number
          scope: string
          scope_key: string
          window_seconds: number
          window_start: string
        }
        Insert: {
          count?: number
          id?: string
          limit_value?: number
          scope: string
          scope_key: string
          window_seconds?: number
          window_start: string
        }
        Update: {
          count?: number
          id?: string
          limit_value?: number
          scope?: string
          scope_key?: string
          window_seconds?: number
          window_start?: string
        }
        Relationships: []
      }
      notif_rules: {
        Row: {
          audience: Json
          batch_window: string | null
          category: string
          channels: Database["public"]["Enums"]["notif_channel"][]
          conditions: Json
          created_at: string
          delay_seconds: number
          enabled: boolean
          event_name: string
          id: string
          mandatory: boolean
          name: string
          priority: Database["public"]["Enums"]["notif_priority"]
          template_slug: string
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          audience?: Json
          batch_window?: string | null
          category?: string
          channels?: Database["public"]["Enums"]["notif_channel"][]
          conditions?: Json
          created_at?: string
          delay_seconds?: number
          enabled?: boolean
          event_name: string
          id?: string
          mandatory?: boolean
          name: string
          priority?: Database["public"]["Enums"]["notif_priority"]
          template_slug: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          audience?: Json
          batch_window?: string | null
          category?: string
          channels?: Database["public"]["Enums"]["notif_channel"][]
          conditions?: Json
          created_at?: string
          delay_seconds?: number
          enabled?: boolean
          event_name?: string
          id?: string
          mandatory?: boolean
          name?: string
          priority?: Database["public"]["Enums"]["notif_priority"]
          template_slug?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      notif_schedules: {
        Row: {
          audience: Json
          cadence: string
          channels: Database["public"]["Enums"]["notif_channel"][]
          created_at: string
          cron_expression: string | null
          enabled: boolean
          id: string
          last_run_at: string | null
          name: string
          next_run_at: string | null
          template_slug: string
          tenant_id: string | null
          updated_at: string
          variables: Json
        }
        Insert: {
          audience?: Json
          cadence?: string
          channels?: Database["public"]["Enums"]["notif_channel"][]
          created_at?: string
          cron_expression?: string | null
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          name: string
          next_run_at?: string | null
          template_slug: string
          tenant_id?: string | null
          updated_at?: string
          variables?: Json
        }
        Update: {
          audience?: Json
          cadence?: string
          channels?: Database["public"]["Enums"]["notif_channel"][]
          created_at?: string
          cron_expression?: string | null
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          name?: string
          next_run_at?: string | null
          template_slug?: string
          tenant_id?: string | null
          updated_at?: string
          variables?: Json
        }
        Relationships: []
      }
      notif_suppressions: {
        Row: {
          channel: Database["public"]["Enums"]["notif_channel"]
          created_at: string
          destination_hash: string
          destination_masked: string | null
          expires_at: string | null
          id: string
          reason: string
          source: string
        }
        Insert: {
          channel: Database["public"]["Enums"]["notif_channel"]
          created_at?: string
          destination_hash: string
          destination_masked?: string | null
          expires_at?: string | null
          id?: string
          reason: string
          source?: string
        }
        Update: {
          channel?: Database["public"]["Enums"]["notif_channel"]
          created_at?: string
          destination_hash?: string
          destination_masked?: string | null
          expires_at?: string | null
          id?: string
          reason?: string
          source?: string
        }
        Relationships: []
      }
      notif_template_versions: {
        Row: {
          author_id: string | null
          body_html: string | null
          body_text: string | null
          changelog: string | null
          channel: Database["public"]["Enums"]["notif_channel"]
          created_at: string
          id: string
          locale: string
          payload: Json
          published_at: string | null
          status: Database["public"]["Enums"]["notif_lifecycle"]
          subject: string | null
          template_id: string
          variables: Json
          version: number
        }
        Insert: {
          author_id?: string | null
          body_html?: string | null
          body_text?: string | null
          changelog?: string | null
          channel: Database["public"]["Enums"]["notif_channel"]
          created_at?: string
          id?: string
          locale?: string
          payload?: Json
          published_at?: string | null
          status?: Database["public"]["Enums"]["notif_lifecycle"]
          subject?: string | null
          template_id: string
          variables?: Json
          version: number
        }
        Update: {
          author_id?: string | null
          body_html?: string | null
          body_text?: string | null
          changelog?: string | null
          channel?: Database["public"]["Enums"]["notif_channel"]
          created_at?: string
          id?: string
          locale?: string
          payload?: Json
          published_at?: string | null
          status?: Database["public"]["Enums"]["notif_lifecycle"]
          subject?: string | null
          template_id?: string
          variables?: Json
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "notif_template_versions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "notif_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      notif_templates: {
        Row: {
          category: string
          channels: Database["public"]["Enums"]["notif_channel"][]
          created_at: string
          created_by: string | null
          current_version: number | null
          description: string | null
          id: string
          name: string
          slug: string
          status: Database["public"]["Enums"]["notif_lifecycle"]
          tenant_id: string | null
          updated_at: string
          variables: Json
        }
        Insert: {
          category?: string
          channels?: Database["public"]["Enums"]["notif_channel"][]
          created_at?: string
          created_by?: string | null
          current_version?: number | null
          description?: string | null
          id?: string
          name: string
          slug: string
          status?: Database["public"]["Enums"]["notif_lifecycle"]
          tenant_id?: string | null
          updated_at?: string
          variables?: Json
        }
        Update: {
          category?: string
          channels?: Database["public"]["Enums"]["notif_channel"][]
          created_at?: string
          created_by?: string | null
          current_version?: number | null
          description?: string | null
          id?: string
          name?: string
          slug?: string
          status?: Database["public"]["Enums"]["notif_lifecycle"]
          tenant_id?: string | null
          updated_at?: string
          variables?: Json
        }
        Relationships: []
      }
      notification_digests: {
        Row: {
          created_at: string
          frequency: string
          id: string
          last_sent_at: string | null
          next_send_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          frequency?: string
          id?: string
          last_sent_at?: string | null
          next_send_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          frequency?: string
          id?: string
          last_sent_at?: string | null
          next_send_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_dispatch_jobs: {
        Row: {
          attempts: number
          channel: string
          created_at: string
          event_id: string | null
          id: string
          last_error: string | null
          max_attempts: number
          recipient: string
          scheduled_for: string
          sent_at: string | null
          status: string
          template_slug: string
          updated_at: string
          user_id: string | null
          variables: Json
        }
        Insert: {
          attempts?: number
          channel: string
          created_at?: string
          event_id?: string | null
          id?: string
          last_error?: string | null
          max_attempts?: number
          recipient: string
          scheduled_for?: string
          sent_at?: string | null
          status?: string
          template_slug: string
          updated_at?: string
          user_id?: string | null
          variables?: Json
        }
        Update: {
          attempts?: number
          channel?: string
          created_at?: string
          event_id?: string | null
          id?: string
          last_error?: string | null
          max_attempts?: number
          recipient?: string
          scheduled_for?: string
          sent_at?: string | null
          status?: string
          template_slug?: string
          updated_at?: string
          user_id?: string | null
          variables?: Json
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          category: string
          channel: string
          created_at: string
          enabled: boolean
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          category: string
          channel: string
          created_at?: string
          enabled?: boolean
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          channel?: string
          created_at?: string
          enabled?: boolean
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_unsubscribe_tokens: {
        Row: {
          category: string
          created_at: string
          expires_at: string
          id: string
          token: string
          used_at: string | null
          user_id: string
        }
        Insert: {
          category: string
          created_at?: string
          expires_at?: string
          id?: string
          token?: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          expires_at?: string
          id?: string
          token?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          link: string | null
          payload: Json
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          payload?: Json
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          payload?: Json
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      oauth_access_tokens: {
        Row: {
          app_id: string
          created_at: string
          dpop_jkt: string | null
          expires_at: string
          id: string
          last_used_at: string | null
          revoked_at: string | null
          scopes: string[]
          token_binding_kid: string | null
          token_hash: string
          user_id: string
        }
        Insert: {
          app_id: string
          created_at?: string
          dpop_jkt?: string | null
          expires_at: string
          id?: string
          last_used_at?: string | null
          revoked_at?: string | null
          scopes?: string[]
          token_binding_kid?: string | null
          token_hash: string
          user_id: string
        }
        Update: {
          app_id?: string
          created_at?: string
          dpop_jkt?: string | null
          expires_at?: string
          id?: string
          last_used_at?: string | null
          revoked_at?: string | null
          scopes?: string[]
          token_binding_kid?: string | null
          token_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "oauth_access_tokens_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "oauth_apps"
            referencedColumns: ["id"]
          },
        ]
      }
      oauth_app_usage_daily: {
        Row: {
          active_users: number
          api_calls: number
          app_id: string
          authorizations: number
          created_at: string
          day: string
          errors: number
          id: string
          token_exchanges: number
          updated_at: string
        }
        Insert: {
          active_users?: number
          api_calls?: number
          app_id: string
          authorizations?: number
          created_at?: string
          day: string
          errors?: number
          id?: string
          token_exchanges?: number
          updated_at?: string
        }
        Update: {
          active_users?: number
          api_calls?: number
          app_id?: string
          authorizations?: number
          created_at?: string
          day?: string
          errors?: number
          id?: string
          token_exchanges?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "oauth_app_usage_daily_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "oauth_apps"
            referencedColumns: ["id"]
          },
        ]
      }
      oauth_apps: {
        Row: {
          client_id: string
          client_secret_hash: string
          client_secret_prefix: string
          created_at: string
          description: string | null
          homepage_url: string | null
          id: string
          last_used_at: string | null
          logo_url: string | null
          name: string
          owner_id: string
          redirect_uris: string[]
          scopes: string[]
          status: string
          updated_at: string
        }
        Insert: {
          client_id: string
          client_secret_hash: string
          client_secret_prefix: string
          created_at?: string
          description?: string | null
          homepage_url?: string | null
          id?: string
          last_used_at?: string | null
          logo_url?: string | null
          name: string
          owner_id: string
          redirect_uris?: string[]
          scopes?: string[]
          status?: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          client_secret_hash?: string
          client_secret_prefix?: string
          created_at?: string
          description?: string | null
          homepage_url?: string | null
          id?: string
          last_used_at?: string | null
          logo_url?: string | null
          name?: string
          owner_id?: string
          redirect_uris?: string[]
          scopes?: string[]
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      oauth_authorization_codes: {
        Row: {
          app_id: string
          code: string
          code_challenge: string | null
          code_challenge_method: string | null
          consumed_at: string | null
          created_at: string
          expires_at: string
          redirect_uri: string
          scopes: string[]
          user_id: string
        }
        Insert: {
          app_id: string
          code: string
          code_challenge?: string | null
          code_challenge_method?: string | null
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          redirect_uri: string
          scopes?: string[]
          user_id: string
        }
        Update: {
          app_id?: string
          code?: string
          code_challenge?: string | null
          code_challenge_method?: string | null
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          redirect_uri?: string
          scopes?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "oauth_authorization_codes_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "oauth_apps"
            referencedColumns: ["id"]
          },
        ]
      }
      oauth_device_codes: {
        Row: {
          app_id: string
          approved_user_id: string | null
          created_at: string
          device_code: string
          expires_at: string
          id: string
          interval_seconds: number
          last_polled_at: string | null
          scopes: string[]
          status: string
          user_code: string
        }
        Insert: {
          app_id: string
          approved_user_id?: string | null
          created_at?: string
          device_code: string
          expires_at: string
          id?: string
          interval_seconds?: number
          last_polled_at?: string | null
          scopes?: string[]
          status?: string
          user_code: string
        }
        Update: {
          app_id?: string
          approved_user_id?: string | null
          created_at?: string
          device_code?: string
          expires_at?: string
          id?: string
          interval_seconds?: number
          last_polled_at?: string | null
          scopes?: string[]
          status?: string
          user_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "oauth_device_codes_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "oauth_apps"
            referencedColumns: ["id"]
          },
        ]
      }
      oauth_dpop_nonces: {
        Row: {
          expires_at: string
          id: string
          jkt: string
          jti: string
          seen_at: string
        }
        Insert: {
          expires_at: string
          id?: string
          jkt: string
          jti: string
          seen_at?: string
        }
        Update: {
          expires_at?: string
          id?: string
          jkt?: string
          jti?: string
          seen_at?: string
        }
        Relationships: []
      }
      oauth_grants: {
        Row: {
          app_id: string
          created_at: string
          id: string
          revoked_at: string | null
          scopes: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          app_id: string
          created_at?: string
          id?: string
          revoked_at?: string | null
          scopes?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          app_id?: string
          created_at?: string
          id?: string
          revoked_at?: string | null
          scopes?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "oauth_grants_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "oauth_apps"
            referencedColumns: ["id"]
          },
        ]
      }
      oauth_par_requests: {
        Row: {
          app_id: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          params: Json
          request_uri: string
        }
        Insert: {
          app_id: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          params: Json
          request_uri: string
        }
        Update: {
          app_id?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          params?: Json
          request_uri?: string
        }
        Relationships: [
          {
            foreignKeyName: "oauth_par_requests_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "oauth_apps"
            referencedColumns: ["id"]
          },
        ]
      }
      oauth_refresh_tokens: {
        Row: {
          access_token_id: string | null
          app_id: string
          created_at: string
          expires_at: string
          id: string
          parent_id: string | null
          reuse_detected_at: string | null
          revoked_at: string | null
          rotated_at: string | null
          scopes: string[]
          token_hash: string
          user_id: string
        }
        Insert: {
          access_token_id?: string | null
          app_id: string
          created_at?: string
          expires_at: string
          id?: string
          parent_id?: string | null
          reuse_detected_at?: string | null
          revoked_at?: string | null
          rotated_at?: string | null
          scopes?: string[]
          token_hash: string
          user_id: string
        }
        Update: {
          access_token_id?: string | null
          app_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          parent_id?: string | null
          reuse_detected_at?: string | null
          revoked_at?: string | null
          rotated_at?: string | null
          scopes?: string[]
          token_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "oauth_refresh_tokens_access_token_id_fkey"
            columns: ["access_token_id"]
            isOneToOne: false
            referencedRelation: "oauth_access_tokens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "oauth_refresh_tokens_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "oauth_apps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "oauth_refresh_tokens_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "oauth_refresh_tokens"
            referencedColumns: ["id"]
          },
        ]
      }
      oauth_signing_keys: {
        Row: {
          activated_at: string
          alg: string
          created_at: string
          created_by: string | null
          id: string
          kid: string
          private_key_pem: string
          public_jwk: Json
          retired_at: string | null
          status: string
        }
        Insert: {
          activated_at?: string
          alg: string
          created_at?: string
          created_by?: string | null
          id?: string
          kid: string
          private_key_pem: string
          public_jwk: Json
          retired_at?: string | null
          status?: string
        }
        Update: {
          activated_at?: string
          alg?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kid?: string
          private_key_pem?: string
          public_jwk?: Json
          retired_at?: string | null
          status?: string
        }
        Relationships: []
      }
      oncall_rotations: {
        Row: {
          created_at: string
          handoff_day: number
          handoff_hour: number
          id: string
          name: string
          timezone: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          handoff_day?: number
          handoff_hour?: number
          id?: string
          name: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          handoff_day?: number
          handoff_hour?: number
          id?: string
          name?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      oncall_shifts: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          rotation_id: string
          starts_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          rotation_id: string
          starts_at: string
          user_id: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          rotation_id?: string
          starts_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "oncall_shifts_rotation_id_fkey"
            columns: ["rotation_id"]
            isOneToOne: false
            referencedRelation: "oncall_rotations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_memberships: {
        Row: {
          accepted_at: string | null
          created_at: string
          id: string
          invited_by: string | null
          org_id: string
          role: Database["public"]["Enums"]["org_role"]
          scim_active: boolean
          scim_external_id: string | null
          scim_managed: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          invited_by?: string | null
          org_id: string
          role: Database["public"]["Enums"]["org_role"]
          scim_active?: boolean
          scim_external_id?: string | null
          scim_managed?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          invited_by?: string | null
          org_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          scim_active?: boolean
          scim_external_id?: string | null
          scim_managed?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_memberships_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      orgs: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          name: string
          slug: string
          updated_at: string
          version: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name: string
          slug: string
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name?: string
          slug?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      outbox_events: {
        Row: {
          aggregate_id: string | null
          aggregate_type: string | null
          attempts: number
          created_at: string
          dispatched_at: string | null
          id: string
          last_error: string | null
          max_attempts: number
          next_attempt_at: string
          org_id: string | null
          payload: Json
          schema_version: number
          status: string
          topic: string
          updated_at: string
          workspace_id: string | null
        }
        Insert: {
          aggregate_id?: string | null
          aggregate_type?: string | null
          attempts?: number
          created_at?: string
          dispatched_at?: string | null
          id?: string
          last_error?: string | null
          max_attempts?: number
          next_attempt_at?: string
          org_id?: string | null
          payload?: Json
          schema_version?: number
          status?: string
          topic: string
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          aggregate_id?: string | null
          aggregate_type?: string | null
          attempts?: number
          created_at?: string
          dispatched_at?: string | null
          id?: string
          last_error?: string | null
          max_attempts?: number
          next_attempt_at?: string
          org_id?: string | null
          payload?: Json
          schema_version?: number
          status?: string
          topic?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outbox_events_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_customers: {
        Row: {
          billing_country: string | null
          created_at: string
          default_currency: string
          email: string | null
          external_customer_id: string
          id: string
          metadata: Json
          name: string | null
          org_id: string | null
          provider_account_id: string | null
          provider_id: string
          tax_ids: Json
          updated_at: string
          user_id: string | null
        }
        Insert: {
          billing_country?: string | null
          created_at?: string
          default_currency?: string
          email?: string | null
          external_customer_id: string
          id?: string
          metadata?: Json
          name?: string | null
          org_id?: string | null
          provider_account_id?: string | null
          provider_id: string
          tax_ids?: Json
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          billing_country?: string | null
          created_at?: string
          default_currency?: string
          email?: string | null
          external_customer_id?: string
          id?: string
          metadata?: Json
          name?: string | null
          org_id?: string | null
          provider_account_id?: string | null
          provider_id?: string
          tax_ids?: Json
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pay_customers_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_customers_provider_account_id_fkey"
            columns: ["provider_account_id"]
            isOneToOne: false
            referencedRelation: "pay_provider_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_customers_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "pay_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_fees: {
        Row: {
          amount_minor: number
          created_at: string
          currency: string
          description: string | null
          fee_type: string
          fixed_minor: number | null
          id: string
          payment_id: string | null
          provider_id: string
          rate_bps: number | null
          settlement_id: string | null
          tax_on_fee_minor: number
          transaction_id: string | null
        }
        Insert: {
          amount_minor: number
          created_at?: string
          currency: string
          description?: string | null
          fee_type: string
          fixed_minor?: number | null
          id?: string
          payment_id?: string | null
          provider_id: string
          rate_bps?: number | null
          settlement_id?: string | null
          tax_on_fee_minor?: number
          transaction_id?: string | null
        }
        Update: {
          amount_minor?: number
          created_at?: string
          currency?: string
          description?: string | null
          fee_type?: string
          fixed_minor?: number | null
          id?: string
          payment_id?: string | null
          provider_id?: string
          rate_bps?: number | null
          settlement_id?: string | null
          tax_on_fee_minor?: number
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pay_fees_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "pay_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_fees_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "pay_providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_fees_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "pay_settlements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_fees_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "pay_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_fraud_actions: {
        Row: {
          action: Database["public"]["Enums"]["pay_fraud_action"]
          actor_id: string | null
          assessment_id: string | null
          automated: boolean
          context: Json
          created_at: string
          id: string
          org_id: string | null
          payment_id: string | null
          reason: string
          subject_user_id: string | null
        }
        Insert: {
          action: Database["public"]["Enums"]["pay_fraud_action"]
          actor_id?: string | null
          assessment_id?: string | null
          automated?: boolean
          context?: Json
          created_at?: string
          id?: string
          org_id?: string | null
          payment_id?: string | null
          reason: string
          subject_user_id?: string | null
        }
        Update: {
          action?: Database["public"]["Enums"]["pay_fraud_action"]
          actor_id?: string | null
          assessment_id?: string | null
          automated?: boolean
          context?: Json
          created_at?: string
          id?: string
          org_id?: string | null
          payment_id?: string | null
          reason?: string
          subject_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pay_fraud_actions_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "pay_fraud_assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_fraud_actions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_fraud_actions_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "pay_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_fraud_assessments: {
        Row: {
          created_at: string
          decision: Database["public"]["Enums"]["pay_risk_decision"]
          evaluator_version: string
          id: string
          level: Database["public"]["Enums"]["pay_risk_level"]
          org_id: string | null
          payment_id: string | null
          provider_outcome: Json | null
          provider_risk_level: string | null
          provider_risk_score: number | null
          reasons: Json
          requires_review: boolean
          review_decision:
            | Database["public"]["Enums"]["pay_risk_decision"]
            | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          score: number
          signals: Json
          user_id: string | null
        }
        Insert: {
          created_at?: string
          decision?: Database["public"]["Enums"]["pay_risk_decision"]
          evaluator_version?: string
          id?: string
          level?: Database["public"]["Enums"]["pay_risk_level"]
          org_id?: string | null
          payment_id?: string | null
          provider_outcome?: Json | null
          provider_risk_level?: string | null
          provider_risk_score?: number | null
          reasons?: Json
          requires_review?: boolean
          review_decision?:
            | Database["public"]["Enums"]["pay_risk_decision"]
            | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          score?: number
          signals?: Json
          user_id?: string | null
        }
        Update: {
          created_at?: string
          decision?: Database["public"]["Enums"]["pay_risk_decision"]
          evaluator_version?: string
          id?: string
          level?: Database["public"]["Enums"]["pay_risk_level"]
          org_id?: string | null
          payment_id?: string | null
          provider_outcome?: Json | null
          provider_risk_level?: string | null
          provider_risk_score?: number | null
          reasons?: Json
          requires_review?: boolean
          review_decision?:
            | Database["public"]["Enums"]["pay_risk_decision"]
            | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          score?: number
          signals?: Json
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pay_fraud_assessments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_fraud_assessments_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "pay_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_ledger_accounts: {
        Row: {
          active: boolean
          code: string
          created_at: string
          currency: string | null
          id: string
          name: string
          normal_side: Database["public"]["Enums"]["pay_ledger_side"]
          type: string
        }
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          currency?: string | null
          id?: string
          name: string
          normal_side: Database["public"]["Enums"]["pay_ledger_side"]
          type: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          currency?: string | null
          id?: string
          name?: string
          normal_side?: Database["public"]["Enums"]["pay_ledger_side"]
          type?: string
        }
        Relationships: []
      }
      pay_ledger_entries: {
        Row: {
          amount_minor: number
          created_at: string
          currency: string
          description: string | null
          effective_at: string
          entry_no: number
          id: string
          idempotency_key: string
          kind: string
          metadata: Json
          org_id: string | null
          payment_id: string | null
          posted_by: string | null
          refund_id: string | null
          reverses_entry_id: string | null
          settlement_id: string | null
          transaction_id: string | null
        }
        Insert: {
          amount_minor: number
          created_at?: string
          currency: string
          description?: string | null
          effective_at?: string
          entry_no?: number
          id?: string
          idempotency_key: string
          kind: string
          metadata?: Json
          org_id?: string | null
          payment_id?: string | null
          posted_by?: string | null
          refund_id?: string | null
          reverses_entry_id?: string | null
          settlement_id?: string | null
          transaction_id?: string | null
        }
        Update: {
          amount_minor?: number
          created_at?: string
          currency?: string
          description?: string | null
          effective_at?: string
          entry_no?: number
          id?: string
          idempotency_key?: string
          kind?: string
          metadata?: Json
          org_id?: string | null
          payment_id?: string | null
          posted_by?: string | null
          refund_id?: string | null
          reverses_entry_id?: string | null
          settlement_id?: string | null
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pay_ledger_entries_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_ledger_entries_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "pay_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_ledger_entries_refund_id_fkey"
            columns: ["refund_id"]
            isOneToOne: false
            referencedRelation: "pay_refunds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_ledger_entries_reverses_entry_id_fkey"
            columns: ["reverses_entry_id"]
            isOneToOne: false
            referencedRelation: "pay_ledger_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_ledger_entries_settlement_id_fkey"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "pay_settlements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_ledger_entries_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "pay_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_ledger_lines: {
        Row: {
          account_code: string
          amount_minor: number
          created_at: string
          currency: string
          entry_id: string
          id: string
          memo: string | null
          side: Database["public"]["Enums"]["pay_ledger_side"]
        }
        Insert: {
          account_code: string
          amount_minor: number
          created_at?: string
          currency: string
          entry_id: string
          id?: string
          memo?: string | null
          side: Database["public"]["Enums"]["pay_ledger_side"]
        }
        Update: {
          account_code?: string
          amount_minor?: number
          created_at?: string
          currency?: string
          entry_id?: string
          id?: string
          memo?: string | null
          side?: Database["public"]["Enums"]["pay_ledger_side"]
        }
        Relationships: [
          {
            foreignKeyName: "pay_ledger_lines_account_code_fkey"
            columns: ["account_code"]
            isOneToOne: false
            referencedRelation: "pay_ledger_accounts"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "pay_ledger_lines_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "pay_ledger_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_operations: {
        Row: {
          actor_id: string | null
          attempt: number
          completed_at: string | null
          created_at: string
          error: Json | null
          id: string
          idempotency_key: string
          locked_until: string | null
          operation: string
          org_id: string | null
          payment_id: string | null
          provider_id: string | null
          provider_request_id: string | null
          request_fingerprint: string
          response: Json | null
          state: string
          updated_at: string
        }
        Insert: {
          actor_id?: string | null
          attempt?: number
          completed_at?: string | null
          created_at?: string
          error?: Json | null
          id?: string
          idempotency_key: string
          locked_until?: string | null
          operation: string
          org_id?: string | null
          payment_id?: string | null
          provider_id?: string | null
          provider_request_id?: string | null
          request_fingerprint: string
          response?: Json | null
          state?: string
          updated_at?: string
        }
        Update: {
          actor_id?: string | null
          attempt?: number
          completed_at?: string | null
          created_at?: string
          error?: Json | null
          id?: string
          idempotency_key?: string
          locked_until?: string | null
          operation?: string
          org_id?: string | null
          payment_id?: string | null
          provider_id?: string | null
          provider_request_id?: string | null
          request_fingerprint?: string
          response?: Json | null
          state?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pay_operations_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_operations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "pay_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_operations_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "pay_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_payment_methods: {
        Row: {
          bank_name: string | null
          brand: string | null
          country: string | null
          created_at: string
          customer_id: string
          detached_at: string | null
          exp_month: number | null
          exp_year: number | null
          external_payment_method_id: string
          fingerprint: string | null
          id: string
          is_default: boolean
          last_four: string | null
          metadata: Json
          provider_id: string
          status: string
          type: string
          updated_at: string
          wallet: string | null
        }
        Insert: {
          bank_name?: string | null
          brand?: string | null
          country?: string | null
          created_at?: string
          customer_id: string
          detached_at?: string | null
          exp_month?: number | null
          exp_year?: number | null
          external_payment_method_id: string
          fingerprint?: string | null
          id?: string
          is_default?: boolean
          last_four?: string | null
          metadata?: Json
          provider_id: string
          status?: string
          type: string
          updated_at?: string
          wallet?: string | null
        }
        Update: {
          bank_name?: string | null
          brand?: string | null
          country?: string | null
          created_at?: string
          customer_id?: string
          detached_at?: string | null
          exp_month?: number | null
          exp_year?: number | null
          external_payment_method_id?: string
          fingerprint?: string | null
          id?: string
          is_default?: boolean
          last_four?: string | null
          metadata?: Json
          provider_id?: string
          status?: string
          type?: string
          updated_at?: string
          wallet?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pay_payment_methods_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "pay_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_payment_methods_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "pay_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_payments: {
        Row: {
          amount_authorized_minor: number
          amount_captured_minor: number
          amount_fee_minor: number
          amount_minor: number
          amount_refunded_minor: number
          amount_tax_minor: number
          authorized_at: string | null
          cancelled_at: string | null
          capture_method: string
          captured_at: string | null
          client_reference: string | null
          created_at: string
          currency: string
          customer_id: string | null
          description: string | null
          exchange_rate: number | null
          external_payment_id: string | null
          external_status: string | null
          failed_at: string | null
          failure_code: string | null
          failure_message: string | null
          fingerprint: string | null
          id: string
          idempotency_key: string
          intent_kind: string
          invoice_id: string | null
          metadata: Json
          next_action: Json | null
          org_id: string | null
          payment_method_id: string | null
          provider_account_id: string | null
          provider_id: string
          refunded_at: string | null
          requires_action: boolean
          risk_decision: Database["public"]["Enums"]["pay_risk_decision"] | null
          risk_level: Database["public"]["Enums"]["pay_risk_level"] | null
          sca_exemption: string | null
          settlement_amount_minor: number | null
          settlement_currency: string | null
          status: Database["public"]["Enums"]["pay_status"]
          subscription_ref: string | null
          three_ds_status: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          amount_authorized_minor?: number
          amount_captured_minor?: number
          amount_fee_minor?: number
          amount_minor: number
          amount_refunded_minor?: number
          amount_tax_minor?: number
          authorized_at?: string | null
          cancelled_at?: string | null
          capture_method?: string
          captured_at?: string | null
          client_reference?: string | null
          created_at?: string
          currency: string
          customer_id?: string | null
          description?: string | null
          exchange_rate?: number | null
          external_payment_id?: string | null
          external_status?: string | null
          failed_at?: string | null
          failure_code?: string | null
          failure_message?: string | null
          fingerprint?: string | null
          id?: string
          idempotency_key: string
          intent_kind?: string
          invoice_id?: string | null
          metadata?: Json
          next_action?: Json | null
          org_id?: string | null
          payment_method_id?: string | null
          provider_account_id?: string | null
          provider_id: string
          refunded_at?: string | null
          requires_action?: boolean
          risk_decision?:
            | Database["public"]["Enums"]["pay_risk_decision"]
            | null
          risk_level?: Database["public"]["Enums"]["pay_risk_level"] | null
          sca_exemption?: string | null
          settlement_amount_minor?: number | null
          settlement_currency?: string | null
          status?: Database["public"]["Enums"]["pay_status"]
          subscription_ref?: string | null
          three_ds_status?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount_authorized_minor?: number
          amount_captured_minor?: number
          amount_fee_minor?: number
          amount_minor?: number
          amount_refunded_minor?: number
          amount_tax_minor?: number
          authorized_at?: string | null
          cancelled_at?: string | null
          capture_method?: string
          captured_at?: string | null
          client_reference?: string | null
          created_at?: string
          currency?: string
          customer_id?: string | null
          description?: string | null
          exchange_rate?: number | null
          external_payment_id?: string | null
          external_status?: string | null
          failed_at?: string | null
          failure_code?: string | null
          failure_message?: string | null
          fingerprint?: string | null
          id?: string
          idempotency_key?: string
          intent_kind?: string
          invoice_id?: string | null
          metadata?: Json
          next_action?: Json | null
          org_id?: string | null
          payment_method_id?: string | null
          provider_account_id?: string | null
          provider_id?: string
          refunded_at?: string | null
          requires_action?: boolean
          risk_decision?:
            | Database["public"]["Enums"]["pay_risk_decision"]
            | null
          risk_level?: Database["public"]["Enums"]["pay_risk_level"] | null
          sca_exemption?: string | null
          settlement_amount_minor?: number | null
          settlement_currency?: string | null
          status?: Database["public"]["Enums"]["pay_status"]
          subscription_ref?: string | null
          three_ds_status?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pay_payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "pay_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_payments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_payments_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "pay_payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_payments_provider_account_id_fkey"
            columns: ["provider_account_id"]
            isOneToOne: false
            referencedRelation: "pay_provider_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_payments_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "pay_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_provider_accounts: {
        Row: {
          active: boolean
          consecutive_failures: number
          cost_bps: number
          cost_fixed_minor: number
          created_at: string
          environment: Database["public"]["Enums"]["pay_env"]
          external_account_id: string | null
          health_checked_at: string | null
          health_state: string
          id: string
          label: string
          metadata: Json
          org_id: string | null
          priority: number
          provider_id: string
          secret_ref: string | null
          secret_rotated_at: string | null
          settlement_currency: string
          supported_countries: string[]
          supported_currencies: string[]
          updated_at: string
          webhook_secret_ref: string | null
          webhook_secret_ref_previous: string | null
        }
        Insert: {
          active?: boolean
          consecutive_failures?: number
          cost_bps?: number
          cost_fixed_minor?: number
          created_at?: string
          environment?: Database["public"]["Enums"]["pay_env"]
          external_account_id?: string | null
          health_checked_at?: string | null
          health_state?: string
          id?: string
          label: string
          metadata?: Json
          org_id?: string | null
          priority?: number
          provider_id: string
          secret_ref?: string | null
          secret_rotated_at?: string | null
          settlement_currency?: string
          supported_countries?: string[]
          supported_currencies?: string[]
          updated_at?: string
          webhook_secret_ref?: string | null
          webhook_secret_ref_previous?: string | null
        }
        Update: {
          active?: boolean
          consecutive_failures?: number
          cost_bps?: number
          cost_fixed_minor?: number
          created_at?: string
          environment?: Database["public"]["Enums"]["pay_env"]
          external_account_id?: string | null
          health_checked_at?: string | null
          health_state?: string
          id?: string
          label?: string
          metadata?: Json
          org_id?: string | null
          priority?: number
          provider_id?: string
          secret_ref?: string | null
          secret_rotated_at?: string | null
          settlement_currency?: string
          supported_countries?: string[]
          supported_currencies?: string[]
          updated_at?: string
          webhook_secret_ref?: string | null
          webhook_secret_ref_previous?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pay_provider_accounts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_provider_accounts_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "pay_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_provider_events: {
        Row: {
          api_version: string | null
          attempts: number
          canonical_payload: Json | null
          canonical_type: string | null
          created_at: string
          error: string | null
          event_timestamp: string | null
          event_type: string
          external_event_id: string
          id: string
          next_retry_at: string | null
          payment_id: string | null
          processed_at: string | null
          provider_account_id: string | null
          provider_id: string
          raw_headers: Json
          raw_payload: Json
          received_at: string
          signature_scheme: string | null
          signature_valid: boolean
          state: Database["public"]["Enums"]["pay_event_state"]
        }
        Insert: {
          api_version?: string | null
          attempts?: number
          canonical_payload?: Json | null
          canonical_type?: string | null
          created_at?: string
          error?: string | null
          event_timestamp?: string | null
          event_type: string
          external_event_id: string
          id?: string
          next_retry_at?: string | null
          payment_id?: string | null
          processed_at?: string | null
          provider_account_id?: string | null
          provider_id: string
          raw_headers?: Json
          raw_payload: Json
          received_at?: string
          signature_scheme?: string | null
          signature_valid?: boolean
          state?: Database["public"]["Enums"]["pay_event_state"]
        }
        Update: {
          api_version?: string | null
          attempts?: number
          canonical_payload?: Json | null
          canonical_type?: string | null
          created_at?: string
          error?: string | null
          event_timestamp?: string | null
          event_type?: string
          external_event_id?: string
          id?: string
          next_retry_at?: string | null
          payment_id?: string | null
          processed_at?: string | null
          provider_account_id?: string | null
          provider_id?: string
          raw_headers?: Json
          raw_payload?: Json
          received_at?: string
          signature_scheme?: string | null
          signature_valid?: boolean
          state?: Database["public"]["Enums"]["pay_event_state"]
        }
        Relationships: [
          {
            foreignKeyName: "pay_provider_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "pay_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_provider_events_provider_account_id_fkey"
            columns: ["provider_account_id"]
            isOneToOne: false
            referencedRelation: "pay_provider_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_provider_events_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "pay_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_providers: {
        Row: {
          capabilities: Json
          created_at: string
          display_name: string
          enabled: boolean
          id: string
          is_merchant_of_record: boolean
          kind: Database["public"]["Enums"]["pay_provider_kind"]
          supports_authorize_capture: boolean
          supports_partial_refund: boolean
          supports_subscriptions: boolean
          updated_at: string
          webhook_signature_scheme: string
        }
        Insert: {
          capabilities?: Json
          created_at?: string
          display_name: string
          enabled?: boolean
          id?: string
          is_merchant_of_record?: boolean
          kind: Database["public"]["Enums"]["pay_provider_kind"]
          supports_authorize_capture?: boolean
          supports_partial_refund?: boolean
          supports_subscriptions?: boolean
          updated_at?: string
          webhook_signature_scheme: string
        }
        Update: {
          capabilities?: Json
          created_at?: string
          display_name?: string
          enabled?: boolean
          id?: string
          is_merchant_of_record?: boolean
          kind?: Database["public"]["Enums"]["pay_provider_kind"]
          supports_authorize_capture?: boolean
          supports_partial_refund?: boolean
          supports_subscriptions?: boolean
          updated_at?: string
          webhook_signature_scheme?: string
        }
        Relationships: []
      }
      pay_reconciliation_items: {
        Row: {
          actual: Json | null
          created_at: string
          currency: string | null
          delta_minor: number | null
          expected: Json | null
          external_reference: string | null
          id: string
          mismatch_type: string
          payment_id: string | null
          provider_id: string | null
          resolution_note: string | null
          resolved: boolean
          resolved_at: string | null
          resolved_by: string | null
          run_id: string
          severity: Database["public"]["Enums"]["pay_recon_severity"]
          transaction_id: string | null
        }
        Insert: {
          actual?: Json | null
          created_at?: string
          currency?: string | null
          delta_minor?: number | null
          expected?: Json | null
          external_reference?: string | null
          id?: string
          mismatch_type: string
          payment_id?: string | null
          provider_id?: string | null
          resolution_note?: string | null
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          run_id: string
          severity?: Database["public"]["Enums"]["pay_recon_severity"]
          transaction_id?: string | null
        }
        Update: {
          actual?: Json | null
          created_at?: string
          currency?: string | null
          delta_minor?: number | null
          expected?: Json | null
          external_reference?: string | null
          id?: string
          mismatch_type?: string
          payment_id?: string | null
          provider_id?: string | null
          resolution_note?: string | null
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          run_id?: string
          severity?: Database["public"]["Enums"]["pay_recon_severity"]
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pay_reconciliation_items_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "pay_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_reconciliation_items_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "pay_providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_reconciliation_items_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "pay_reconciliation_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_reconciliation_items_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "pay_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_reconciliation_runs: {
        Row: {
          created_at: string
          finished_at: string | null
          id: string
          internal_count: number
          internal_gross_minor: number
          matched_count: number
          mismatch_count: number
          period_end: string
          period_start: string
          provider_count: number
          provider_gross_minor: number
          provider_id: string | null
          report: Json
          scope: string
          started_at: string
          status: string
        }
        Insert: {
          created_at?: string
          finished_at?: string | null
          id?: string
          internal_count?: number
          internal_gross_minor?: number
          matched_count?: number
          mismatch_count?: number
          period_end: string
          period_start: string
          provider_count?: number
          provider_gross_minor?: number
          provider_id?: string | null
          report?: Json
          scope?: string
          started_at?: string
          status?: string
        }
        Update: {
          created_at?: string
          finished_at?: string | null
          id?: string
          internal_count?: number
          internal_gross_minor?: number
          matched_count?: number
          mismatch_count?: number
          period_end?: string
          period_start?: string
          provider_count?: number
          provider_gross_minor?: number
          provider_id?: string | null
          report?: Json
          scope?: string
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pay_reconciliation_runs_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "pay_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_refunds: {
        Row: {
          amount_minor: number
          created_at: string
          currency: string
          external_refund_id: string | null
          failure_code: string | null
          failure_message: string | null
          id: string
          idempotency_key: string
          metadata: Json
          org_id: string | null
          payment_id: string
          provider_id: string
          reason: string | null
          requested_by: string | null
          status: Database["public"]["Enums"]["pay_refund_status"]
          succeeded_at: string | null
          updated_at: string
        }
        Insert: {
          amount_minor: number
          created_at?: string
          currency: string
          external_refund_id?: string | null
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          idempotency_key: string
          metadata?: Json
          org_id?: string | null
          payment_id: string
          provider_id: string
          reason?: string | null
          requested_by?: string | null
          status?: Database["public"]["Enums"]["pay_refund_status"]
          succeeded_at?: string | null
          updated_at?: string
        }
        Update: {
          amount_minor?: number
          created_at?: string
          currency?: string
          external_refund_id?: string | null
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          idempotency_key?: string
          metadata?: Json
          org_id?: string | null
          payment_id?: string
          provider_id?: string
          reason?: string | null
          requested_by?: string | null
          status?: Database["public"]["Enums"]["pay_refund_status"]
          succeeded_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pay_refunds_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_refunds_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "pay_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_refunds_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "pay_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_settlements: {
        Row: {
          adjustment_minor: number
          created_at: string
          currency: string
          external_payout_id: string | null
          fee_minor: number
          gross_minor: number
          id: string
          metadata: Json
          net_minor: number
          org_id: string | null
          period_end: string | null
          period_start: string | null
          provider_account_id: string | null
          provider_id: string
          refund_minor: number
          report_ref: string | null
          settlement_date: string | null
          status: string
          tax_minor: number
          transaction_count: number
          updated_at: string
        }
        Insert: {
          adjustment_minor?: number
          created_at?: string
          currency: string
          external_payout_id?: string | null
          fee_minor?: number
          gross_minor?: number
          id?: string
          metadata?: Json
          net_minor?: number
          org_id?: string | null
          period_end?: string | null
          period_start?: string | null
          provider_account_id?: string | null
          provider_id: string
          refund_minor?: number
          report_ref?: string | null
          settlement_date?: string | null
          status?: string
          tax_minor?: number
          transaction_count?: number
          updated_at?: string
        }
        Update: {
          adjustment_minor?: number
          created_at?: string
          currency?: string
          external_payout_id?: string | null
          fee_minor?: number
          gross_minor?: number
          id?: string
          metadata?: Json
          net_minor?: number
          org_id?: string | null
          period_end?: string | null
          period_start?: string | null
          provider_account_id?: string | null
          provider_id?: string
          refund_minor?: number
          report_ref?: string | null
          settlement_date?: string | null
          status?: string
          tax_minor?: number
          transaction_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pay_settlements_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_settlements_provider_account_id_fkey"
            columns: ["provider_account_id"]
            isOneToOne: false
            referencedRelation: "pay_provider_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_settlements_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "pay_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_transactions: {
        Row: {
          amount_minor: number
          created_at: string
          currency: string
          exchange_rate: number | null
          external_balance_txn_id: string | null
          external_transaction_id: string | null
          fee_minor: number
          id: string
          kind: Database["public"]["Enums"]["pay_txn_kind"]
          metadata: Json
          net_minor: number
          occurred_at: string
          org_id: string | null
          payment_id: string | null
          provider_account_id: string | null
          provider_id: string
          reversal_of: string | null
          settled_at: string | null
          settlement_amount_minor: number | null
          settlement_currency: string | null
          settlement_id: string | null
          source_event_id: string | null
          tax_minor: number
        }
        Insert: {
          amount_minor: number
          created_at?: string
          currency: string
          exchange_rate?: number | null
          external_balance_txn_id?: string | null
          external_transaction_id?: string | null
          fee_minor?: number
          id?: string
          kind: Database["public"]["Enums"]["pay_txn_kind"]
          metadata?: Json
          net_minor?: number
          occurred_at?: string
          org_id?: string | null
          payment_id?: string | null
          provider_account_id?: string | null
          provider_id: string
          reversal_of?: string | null
          settled_at?: string | null
          settlement_amount_minor?: number | null
          settlement_currency?: string | null
          settlement_id?: string | null
          source_event_id?: string | null
          tax_minor?: number
        }
        Update: {
          amount_minor?: number
          created_at?: string
          currency?: string
          exchange_rate?: number | null
          external_balance_txn_id?: string | null
          external_transaction_id?: string | null
          fee_minor?: number
          id?: string
          kind?: Database["public"]["Enums"]["pay_txn_kind"]
          metadata?: Json
          net_minor?: number
          occurred_at?: string
          org_id?: string | null
          payment_id?: string | null
          provider_account_id?: string | null
          provider_id?: string
          reversal_of?: string | null
          settled_at?: string | null
          settlement_amount_minor?: number | null
          settlement_currency?: string | null
          settlement_id?: string | null
          source_event_id?: string | null
          tax_minor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pay_transactions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_transactions_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "pay_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_transactions_provider_account_id_fkey"
            columns: ["provider_account_id"]
            isOneToOne: false
            referencedRelation: "pay_provider_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_transactions_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "pay_providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_transactions_reversal_of_fkey"
            columns: ["reversal_of"]
            isOneToOne: false
            referencedRelation: "pay_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_transactions_settlement_fk"
            columns: ["settlement_id"]
            isOneToOne: false
            referencedRelation: "pay_settlements"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          created_at: string
          description: string | null
          group_name: string
          id: string
          label: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          group_name?: string
          id?: string
          label: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          group_name?: string
          id?: string
          label?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      persona_tools: {
        Row: {
          persona_id: string
          sort_order: number
          tool_slug: string
        }
        Insert: {
          persona_id: string
          sort_order?: number
          tool_slug: string
        }
        Update: {
          persona_id?: string
          sort_order?: number
          tool_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "persona_tools_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
      personas: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      pipeline_steps: {
        Row: {
          config: Json
          created_at: string
          id: string
          pipeline_id: string
          position: number
          tool_slug: string
        }
        Insert: {
          config?: Json
          created_at?: string
          id?: string
          pipeline_id: string
          position: number
          tool_slug: string
        }
        Update: {
          config?: Json
          created_at?: string
          id?: string
          pipeline_id?: string
          position?: number
          tool_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_steps_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      pipelines: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_public: boolean
          name: string
          owner_id: string
          run_count: number
          tags: string[]
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          name: string
          owner_id: string
          run_count?: number
          tags?: string[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          name?: string
          owner_id?: string
          run_count?: number
          tags?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      plans: {
        Row: {
          code: string
          created_at: string
          credits_included: number
          currency: string
          description: string | null
          features: Json
          id: string
          interval: string
          is_active: boolean
          name: string
          price_cents: number
          sort_order: number
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          credits_included?: number
          currency?: string
          description?: string | null
          features?: Json
          id?: string
          interval?: string
          is_active?: boolean
          name: string
          price_cents?: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          credits_included?: number
          currency?: string
          description?: string | null
          features?: Json
          id?: string
          interval?: string
          is_active?: boolean
          name?: string
          price_cents?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      platform_config_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          before: Json | null
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          reason: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          reason?: string | null
        }
        Relationships: []
      }
      postmortems: {
        Row: {
          action_items: Json
          authored_by: string | null
          created_at: string
          id: string
          incident_id: string
          published: boolean
          root_cause: string | null
          summary: string
          timeline: string | null
          updated_at: string
        }
        Insert: {
          action_items?: Json
          authored_by?: string | null
          created_at?: string
          id?: string
          incident_id: string
          published?: boolean
          root_cause?: string | null
          summary: string
          timeline?: string | null
          updated_at?: string
        }
        Update: {
          action_items?: Json
          authored_by?: string | null
          created_at?: string
          id?: string
          incident_id?: string
          published?: boolean
          root_cause?: string | null
          summary?: string
          timeline?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "postmortems_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: true
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          last_login_at: string | null
          plan_id: string | null
          suspended_at: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          last_login_at?: string | null
          plan_id?: string | null
          suspended_at?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          last_login_at?: string | null
          plan_id?: string | null
          suspended_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      recent_activity: {
        Row: {
          id: string
          tool_slug: string
          used_at: string
          user_id: string
        }
        Insert: {
          id?: string
          tool_slug: string
          used_at?: string
          user_id: string
        }
        Update: {
          id?: string
          tool_slug?: string
          used_at?: string
          user_id?: string
        }
        Relationships: []
      }
      recent_tools: {
        Row: {
          tool_slug: string
          use_count: number
          used_at: string
          user_id: string
        }
        Insert: {
          tool_slug: string
          use_count?: number
          used_at?: string
          user_id: string
        }
        Update: {
          tool_slug?: string
          use_count?: number
          used_at?: string
          user_id?: string
        }
        Relationships: []
      }
      redirects: {
        Row: {
          created_at: string
          from_path: string
          hit_count: number
          id: string
          is_active: boolean
          notes: string | null
          status_code: number
          to_path: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          from_path: string
          hit_count?: number
          id?: string
          is_active?: boolean
          notes?: string | null
          status_code?: number
          to_path: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          from_path?: string
          hit_count?: number
          id?: string
          is_active?: boolean
          notes?: string | null
          status_code?: number
          to_path?: string
          updated_at?: string
        }
        Relationships: []
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          credits_earned: number
          updated_at: string
          user_id: string
          uses: number
        }
        Insert: {
          code: string
          created_at?: string
          credits_earned?: number
          updated_at?: string
          user_id: string
          uses?: number
        }
        Update: {
          code?: string
          created_at?: string
          credits_earned?: number
          updated_at?: string
          user_id?: string
          uses?: number
        }
        Relationships: []
      }
      referral_signups: {
        Row: {
          code: string
          created_at: string
          credited: boolean
          credits_granted: number
          id: string
          referee_id: string
          referrer_id: string
        }
        Insert: {
          code: string
          created_at?: string
          credited?: boolean
          credits_granted?: number
          id?: string
          referee_id: string
          referrer_id: string
        }
        Update: {
          code?: string
          created_at?: string
          credited?: boolean
          credits_granted?: number
          id?: string
          referee_id?: string
          referrer_id?: string
        }
        Relationships: []
      }
      refresh_tokens: {
        Row: {
          expires_at: string
          id: string
          ip: unknown
          issued_at: string
          parent_id: string | null
          revoked_at: string | null
          revoked_reason: string | null
          token_hash: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          expires_at: string
          id?: string
          ip?: unknown
          issued_at?: string
          parent_id?: string | null
          revoked_at?: string | null
          revoked_reason?: string | null
          token_hash: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          expires_at?: string
          id?: string
          ip?: unknown
          issued_at?: string
          parent_id?: string | null
          revoked_at?: string | null
          revoked_reason?: string | null
          token_hash?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "refresh_tokens_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "refresh_tokens"
            referencedColumns: ["id"]
          },
        ]
      }
      request_rate_limits: {
        Row: {
          bucket_key: string
          count: number
          window_start: string
        }
        Insert: {
          bucket_key: string
          count?: number
          window_start?: string
        }
        Update: {
          bucket_key?: string
          count?: number
          window_start?: string
        }
        Relationships: []
      }
      restore_drills: {
        Row: {
          artifact_url: string | null
          checksum: string | null
          created_at: string
          drill_type: string
          duration_ms: number | null
          finished_at: string | null
          id: string
          notes: string | null
          region: string | null
          row_counts: Json
          started_at: string
          status: string
          triggered_by: string | null
        }
        Insert: {
          artifact_url?: string | null
          checksum?: string | null
          created_at?: string
          drill_type?: string
          duration_ms?: number | null
          finished_at?: string | null
          id?: string
          notes?: string | null
          region?: string | null
          row_counts?: Json
          started_at?: string
          status?: string
          triggered_by?: string | null
        }
        Update: {
          artifact_url?: string | null
          checksum?: string | null
          created_at?: string
          drill_type?: string
          duration_ms?: number | null
          finished_at?: string | null
          id?: string
          notes?: string | null
          region?: string | null
          row_counts?: Json
          started_at?: string
          status?: string
          triggered_by?: string | null
        }
        Relationships: []
      }
      revenue_share_config: {
        Row: {
          created_at: string
          developer_bps: number
          effective_from: string
          id: string
          listing_id: string | null
          notes: string | null
          platform_bps: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          developer_bps?: number
          effective_from?: string
          id?: string
          listing_id?: string | null
          notes?: string | null
          platform_bps?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          developer_bps?: number
          effective_from?: string
          id?: string
          listing_id?: string | null
          notes?: string | null
          platform_bps?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "revenue_share_config_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: true
            referencedRelation: "marketplace_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      revenue_share_ledger: {
        Row: {
          created_at: string
          currency: string
          developer_bps: number
          developer_id: string
          developer_share_cents: number
          gross_cents: number
          id: string
          installs: number
          listing_id: string
          notes: string | null
          payout_run_id: string | null
          period_end: string
          period_start: string
          platform_share_cents: number
          reconciled_at: string
          status: string
        }
        Insert: {
          created_at?: string
          currency?: string
          developer_bps?: number
          developer_id: string
          developer_share_cents?: number
          gross_cents?: number
          id?: string
          installs?: number
          listing_id: string
          notes?: string | null
          payout_run_id?: string | null
          period_end: string
          period_start: string
          platform_share_cents?: number
          reconciled_at?: string
          status?: string
        }
        Update: {
          created_at?: string
          currency?: string
          developer_bps?: number
          developer_id?: string
          developer_share_cents?: number
          gross_cents?: number
          id?: string
          installs?: number
          listing_id?: string
          notes?: string | null
          payout_run_id?: string | null
          period_end?: string
          period_start?: string
          platform_share_cents?: number
          reconciled_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "revenue_share_ledger_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "marketplace_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revenue_share_ledger_payout_run_id_fkey"
            columns: ["payout_run_id"]
            isOneToOne: false
            referencedRelation: "developer_payout_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap_items: {
        Row: {
          created_at: string
          description: string | null
          id: string
          quarter: string | null
          sort_order: number
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          quarter?: string | null
          sort_order?: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          quarter?: string | null
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      roadmap_milestones: {
        Row: {
          completion: number
          created_at: string
          depends_on: string | null
          due_date: string | null
          id: string
          notes: string | null
          owner: string | null
          phase_id: string
          sort_order: number
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          completion?: number
          created_at?: string
          depends_on?: string | null
          due_date?: string | null
          id?: string
          notes?: string | null
          owner?: string | null
          phase_id: string
          sort_order?: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          completion?: number
          created_at?: string
          depends_on?: string | null
          due_date?: string | null
          id?: string
          notes?: string | null
          owner?: string | null
          phase_id?: string
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_milestones_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "roadmap_phases"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap_phases: {
        Row: {
          created_at: string
          id: string
          owner: string | null
          sort_order: number
          status: string
          summary: string | null
          target_date: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          owner?: string | null
          sort_order?: number
          status?: string
          summary?: string | null
          target_date?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          owner?: string | null
          sort_order?: number
          status?: string
          summary?: string | null
          target_date?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          created_at: string
          id: string
          permission_slug: string
          role: string
        }
        Insert: {
          created_at?: string
          id?: string
          permission_slug: string
          role: string
        }
        Update: {
          created_at?: string
          id?: string
          permission_slug?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_slug_fkey"
            columns: ["permission_slug"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["slug"]
          },
        ]
      }
      scim_group_members: {
        Row: {
          created_at: string
          group_id: string
          membership_id: string
        }
        Insert: {
          created_at?: string
          group_id: string
          membership_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scim_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "scim_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scim_group_members_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "org_memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      scim_groups: {
        Row: {
          created_at: string
          display_name: string
          external_id: string | null
          id: string
          org_id: string
          team_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_name: string
          external_id?: string | null
          id?: string
          org_id: string
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          external_id?: string | null
          id?: string
          org_id?: string
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scim_groups_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scim_groups_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      scim_tokens: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          last_used_at: string | null
          name: string
          org_id: string
          revoked_at: string | null
          scopes: string[]
          token_hash: string
          token_prefix: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          last_used_at?: string | null
          name: string
          org_id: string
          revoked_at?: string | null
          scopes?: string[]
          token_hash: string
          token_prefix: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          last_used_at?: string | null
          name?: string
          org_id?: string
          revoked_at?: string | null
          scopes?: string[]
          token_hash?: string
          token_prefix?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scim_tokens_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      scim_users: {
        Row: {
          active: boolean
          created_at: string
          external_id: string | null
          id: string
          raw: Json
          updated_at: string
          user_id: string
          user_name: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          external_id?: string | null
          id?: string
          raw?: Json
          updated_at?: string
          user_id: string
          user_name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          external_id?: string | null
          id?: string
          raw?: Json
          updated_at?: string
          user_id?: string
          user_name?: string
        }
        Relationships: []
      }
      search_click_log: {
        Row: {
          created_at: string
          document_id: string
          id: string
          position: number
          query_hash: string
          session_hash: string | null
        }
        Insert: {
          created_at?: string
          document_id: string
          id?: string
          position: number
          query_hash: string
          session_hash?: string | null
        }
        Update: {
          created_at?: string
          document_id?: string
          id?: string
          position?: number
          query_hash?: string
          session_hash?: string | null
        }
        Relationships: []
      }
      search_documents: {
        Row: {
          body: string | null
          categories: string[]
          created_at: string
          deleted_at: string | null
          facets: Json
          id: string
          kind: Database["public"]["Enums"]["search_doc_kind"]
          locale: string
          popularity_score: number
          published_at: string | null
          source_id: string
          subtitle: string | null
          tags: string[]
          title: string
          tsv: unknown
          updated_at: string
          version: number
        }
        Insert: {
          body?: string | null
          categories?: string[]
          created_at?: string
          deleted_at?: string | null
          facets?: Json
          id?: string
          kind: Database["public"]["Enums"]["search_doc_kind"]
          locale?: string
          popularity_score?: number
          published_at?: string | null
          source_id: string
          subtitle?: string | null
          tags?: string[]
          title: string
          tsv?: unknown
          updated_at?: string
          version?: number
        }
        Update: {
          body?: string | null
          categories?: string[]
          created_at?: string
          deleted_at?: string | null
          facets?: Json
          id?: string
          kind?: Database["public"]["Enums"]["search_doc_kind"]
          locale?: string
          popularity_score?: number
          published_at?: string | null
          source_id?: string
          subtitle?: string | null
          tags?: string[]
          title?: string
          tsv?: unknown
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      search_query_log: {
        Row: {
          created_at: string
          filters: Json
          id: string
          query_hash: string
          query_text: string | null
          results_count: number
          session_hash: string | null
        }
        Insert: {
          created_at?: string
          filters?: Json
          id?: string
          query_hash: string
          query_text?: string | null
          results_count?: number
          session_hash?: string | null
        }
        Update: {
          created_at?: string
          filters?: Json
          id?: string
          query_hash?: string
          query_text?: string | null
          results_count?: number
          session_hash?: string | null
        }
        Relationships: []
      }
      search_reindex_jobs: {
        Row: {
          error: string | null
          finished_at: string | null
          id: string
          job_name: string
          rows_processed: number
          started_at: string
          status: string
          watermark_from: string | null
          watermark_to: string | null
        }
        Insert: {
          error?: string | null
          finished_at?: string | null
          id?: string
          job_name: string
          rows_processed?: number
          started_at?: string
          status?: string
          watermark_from?: string | null
          watermark_to?: string | null
        }
        Update: {
          error?: string | null
          finished_at?: string | null
          id?: string
          job_name?: string
          rows_processed?: number
          started_at?: string
          status?: string
          watermark_from?: string | null
          watermark_to?: string | null
        }
        Relationships: []
      }
      search_stopwords: {
        Row: {
          id: string
          locale: string
          word: string
        }
        Insert: {
          id?: string
          locale?: string
          word: string
        }
        Update: {
          id?: string
          locale?: string
          word?: string
        }
        Relationships: []
      }
      search_synonyms: {
        Row: {
          created_at: string
          expansion: string
          id: string
          locale: string
          term: string
        }
        Insert: {
          created_at?: string
          expansion: string
          id?: string
          locale?: string
          term: string
        }
        Update: {
          created_at?: string
          expansion?: string
          id?: string
          locale?: string
          term?: string
        }
        Relationships: []
      }
      sec_audit_chain: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          event_id: string | null
          hash: string
          payload: Json
          prev_hash: string | null
          seq: number
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          event_id?: string | null
          hash: string
          payload?: Json
          prev_hash?: string | null
          seq?: number
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          event_id?: string | null
          hash?: string
          payload?: Json
          prev_hash?: string | null
          seq?: number
        }
        Relationships: [
          {
            foreignKeyName: "sec_audit_chain_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "sec_events"
            referencedColumns: ["id"]
          },
        ]
      }
      sec_controls: {
        Row: {
          control_ref: string
          created_at: string
          description: string | null
          evidence_query: string | null
          framework: string
          id: string
          last_reviewed_at: string | null
          owner: string | null
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          control_ref: string
          created_at?: string
          description?: string | null
          evidence_query?: string | null
          framework: string
          id?: string
          last_reviewed_at?: string | null
          owner?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          control_ref?: string
          created_at?: string
          description?: string | null
          evidence_query?: string | null
          framework?: string
          id?: string
          last_reviewed_at?: string | null
          owner?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      sec_detection_rules: {
        Row: {
          category: string
          conditions: Json
          created_at: string
          description: string | null
          enabled: boolean
          group_by: string
          id: string
          match_action: string | null
          match_category: string | null
          match_outcome: string | null
          name: string
          risk_weight: number
          severity: Database["public"]["Enums"]["sec_severity"]
          slug: string
          threshold: number
          updated_at: string
          window_minutes: number
        }
        Insert: {
          category?: string
          conditions?: Json
          created_at?: string
          description?: string | null
          enabled?: boolean
          group_by?: string
          id?: string
          match_action?: string | null
          match_category?: string | null
          match_outcome?: string | null
          name: string
          risk_weight?: number
          severity?: Database["public"]["Enums"]["sec_severity"]
          slug: string
          threshold?: number
          updated_at?: string
          window_minutes?: number
        }
        Update: {
          category?: string
          conditions?: Json
          created_at?: string
          description?: string | null
          enabled?: boolean
          group_by?: string
          id?: string
          match_action?: string | null
          match_category?: string | null
          match_outcome?: string | null
          name?: string
          risk_weight?: number
          severity?: Database["public"]["Enums"]["sec_severity"]
          slug?: string
          threshold?: number
          updated_at?: string
          window_minutes?: number
        }
        Relationships: []
      }
      sec_detections: {
        Row: {
          assigned_to: string | null
          created_at: string
          dedupe_key: string | null
          event_count: number
          evidence: Json
          first_seen_at: string
          id: string
          last_seen_at: string
          resolution_notes: string | null
          resolved_at: string | null
          rule_id: string | null
          rule_slug: string
          severity: Database["public"]["Enums"]["sec_severity"]
          status: Database["public"]["Enums"]["sec_status"]
          subject_id: string | null
          subject_type: string
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          dedupe_key?: string | null
          event_count?: number
          evidence?: Json
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          resolution_notes?: string | null
          resolved_at?: string | null
          rule_id?: string | null
          rule_slug: string
          severity?: Database["public"]["Enums"]["sec_severity"]
          status?: Database["public"]["Enums"]["sec_status"]
          subject_id?: string | null
          subject_type?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          dedupe_key?: string | null
          event_count?: number
          evidence?: Json
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          resolution_notes?: string | null
          resolved_at?: string | null
          rule_id?: string | null
          rule_slug?: string
          severity?: Database["public"]["Enums"]["sec_severity"]
          status?: Database["public"]["Enums"]["sec_status"]
          subject_id?: string | null
          subject_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sec_detections_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "sec_detection_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      sec_events: {
        Row: {
          action: string
          actor_id: string | null
          actor_type: string
          category: string
          country: string | null
          created_at: string
          device_id: string | null
          environment: string
          event_key: string | null
          id: string
          ip: unknown
          ip_hash: string | null
          metadata: Json
          occurred_at: string
          outcome: string
          risk_score: number
          session_id: string | null
          severity: Database["public"]["Enums"]["sec_severity"]
          source: string
          target_id: string | null
          target_type: string | null
          trace_id: string | null
          user_agent: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          actor_type?: string
          category: string
          country?: string | null
          created_at?: string
          device_id?: string | null
          environment?: string
          event_key?: string | null
          id?: string
          ip?: unknown
          ip_hash?: string | null
          metadata?: Json
          occurred_at?: string
          outcome?: string
          risk_score?: number
          session_id?: string | null
          severity?: Database["public"]["Enums"]["sec_severity"]
          source?: string
          target_id?: string | null
          target_type?: string | null
          trace_id?: string | null
          user_agent?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_type?: string
          category?: string
          country?: string | null
          created_at?: string
          device_id?: string | null
          environment?: string
          event_key?: string | null
          id?: string
          ip?: unknown
          ip_hash?: string | null
          metadata?: Json
          occurred_at?: string
          outcome?: string
          risk_score?: number
          session_id?: string | null
          severity?: Database["public"]["Enums"]["sec_severity"]
          source?: string
          target_id?: string | null
          target_type?: string | null
          trace_id?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      sec_risk_signals: {
        Row: {
          decayed_at: string
          id: string
          level: Database["public"]["Enums"]["sec_severity"]
          reasons: Json
          score: number
          subject_id: string
          subject_type: string
          updated_at: string
        }
        Insert: {
          decayed_at?: string
          id?: string
          level?: Database["public"]["Enums"]["sec_severity"]
          reasons?: Json
          score?: number
          subject_id: string
          subject_type?: string
          updated_at?: string
        }
        Update: {
          decayed_at?: string
          id?: string
          level?: Database["public"]["Enums"]["sec_severity"]
          reasons?: Json
          score?: number
          subject_id?: string
          subject_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      seo_audits: {
        Row: {
          finished_at: string | null
          id: string
          issues_found: number
          pages_scanned: number
          scope: string
          score: number | null
          started_at: string
          status: string
          summary: Json
          tenant_id: string | null
          triggered_by: string | null
        }
        Insert: {
          finished_at?: string | null
          id?: string
          issues_found?: number
          pages_scanned?: number
          scope?: string
          score?: number | null
          started_at?: string
          status?: string
          summary?: Json
          tenant_id?: string | null
          triggered_by?: string | null
        }
        Update: {
          finished_at?: string | null
          id?: string
          issues_found?: number
          pages_scanned?: number
          scope?: string
          score?: number | null
          started_at?: string
          status?: string
          summary?: Json
          tenant_id?: string | null
          triggered_by?: string | null
        }
        Relationships: []
      }
      seo_canonicals: {
        Row: {
          canonical_path: string
          created_at: string
          id: string
          path: string
          reason: string | null
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          canonical_path: string
          created_at?: string
          id?: string
          path: string
          reason?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          canonical_path?: string
          created_at?: string
          id?: string
          path?: string
          reason?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      seo_content_chunks: {
        Row: {
          canonical_url: string | null
          chunk_index: number
          chunk_kind: string
          content: string
          content_hash: string
          content_type: string
          content_version: number
          created_at: string
          document_id: string | null
          entity_id: string | null
          entity_ids: string[]
          heading_path: string[]
          id: string
          tenant_id: string | null
          token_count: number | null
          url: string
        }
        Insert: {
          canonical_url?: string | null
          chunk_index?: number
          chunk_kind?: string
          content: string
          content_hash: string
          content_type: string
          content_version?: number
          created_at?: string
          document_id?: string | null
          entity_id?: string | null
          entity_ids?: string[]
          heading_path?: string[]
          id?: string
          tenant_id?: string | null
          token_count?: number | null
          url: string
        }
        Update: {
          canonical_url?: string | null
          chunk_index?: number
          chunk_kind?: string
          content?: string
          content_hash?: string
          content_type?: string
          content_version?: number
          created_at?: string
          document_id?: string | null
          entity_id?: string | null
          entity_ids?: string[]
          heading_path?: string[]
          id?: string
          tenant_id?: string | null
          token_count?: number | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "seo_content_chunks_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "seo_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_documents: {
        Row: {
          canonical_path: string | null
          content_type: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          entity_id: string
          entity_ids: string[]
          health_issues: Json
          health_score: number | null
          id: string
          indexable: boolean
          jsonld: Json | null
          keywords: string[]
          lastmod: string | null
          locale: string
          og: Json
          path: string
          robots: string
          robots_extras: Json
          tenant_id: string | null
          title: string | null
          twitter: Json
          updated_at: string
          variables: Json
          version: number
        }
        Insert: {
          canonical_path?: string | null
          content_type: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          entity_id: string
          entity_ids?: string[]
          health_issues?: Json
          health_score?: number | null
          id?: string
          indexable?: boolean
          jsonld?: Json | null
          keywords?: string[]
          lastmod?: string | null
          locale?: string
          og?: Json
          path: string
          robots?: string
          robots_extras?: Json
          tenant_id?: string | null
          title?: string | null
          twitter?: Json
          updated_at?: string
          variables?: Json
          version?: number
        }
        Update: {
          canonical_path?: string | null
          content_type?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          entity_id?: string
          entity_ids?: string[]
          health_issues?: Json
          health_score?: number | null
          id?: string
          indexable?: boolean
          jsonld?: Json | null
          keywords?: string[]
          lastmod?: string | null
          locale?: string
          og?: Json
          path?: string
          robots?: string
          robots_extras?: Json
          tenant_id?: string | null
          title?: string | null
          twitter?: Json
          updated_at?: string
          variables?: Json
          version?: number
        }
        Relationships: []
      }
      seo_entities: {
        Row: {
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          is_active: boolean
          kind: string
          name: string
          properties: Json
          same_as: string[]
          slug: string
          tenant_id: string | null
          updated_at: string
          url: string | null
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          kind: string
          name: string
          properties?: Json
          same_as?: string[]
          slug: string
          tenant_id?: string | null
          updated_at?: string
          url?: string | null
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          name?: string
          properties?: Json
          same_as?: string[]
          slug?: string
          tenant_id?: string | null
          updated_at?: string
          url?: string | null
        }
        Relationships: []
      }
      seo_entity_relations: {
        Row: {
          created_at: string
          from_entity: string
          id: string
          properties: Json
          relation: string
          tenant_id: string | null
          to_entity: string
          weight: number
        }
        Insert: {
          created_at?: string
          from_entity: string
          id?: string
          properties?: Json
          relation: string
          tenant_id?: string | null
          to_entity: string
          weight?: number
        }
        Update: {
          created_at?: string
          from_entity?: string
          id?: string
          properties?: Json
          relation?: string
          tenant_id?: string | null
          to_entity?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "seo_entity_relations_from_entity_fkey"
            columns: ["from_entity"]
            isOneToOne: false
            referencedRelation: "seo_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seo_entity_relations_to_entity_fkey"
            columns: ["to_entity"]
            isOneToOne: false
            referencedRelation: "seo_entities"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_internal_links: {
        Row: {
          anchor: string
          created_at: string
          from_path: string
          id: string
          is_auto: boolean
          is_published: boolean
          kind: string
          score: number
          tenant_id: string | null
          to_path: string
          updated_at: string
        }
        Insert: {
          anchor: string
          created_at?: string
          from_path: string
          id?: string
          is_auto?: boolean
          is_published?: boolean
          kind?: string
          score?: number
          tenant_id?: string | null
          to_path: string
          updated_at?: string
        }
        Update: {
          anchor?: string
          created_at?: string
          from_path?: string
          id?: string
          is_auto?: boolean
          is_published?: boolean
          kind?: string
          score?: number
          tenant_id?: string | null
          to_path?: string
          updated_at?: string
        }
        Relationships: []
      }
      seo_issues: {
        Row: {
          audit_id: string | null
          code: string
          content_type: string | null
          created_at: string
          details: Json
          id: string
          message: string
          path: string | null
          recommendation: string | null
          resolved_at: string | null
          severity: string
          status: string
          tenant_id: string | null
        }
        Insert: {
          audit_id?: string | null
          code: string
          content_type?: string | null
          created_at?: string
          details?: Json
          id?: string
          message: string
          path?: string | null
          recommendation?: string | null
          resolved_at?: string | null
          severity?: string
          status?: string
          tenant_id?: string | null
        }
        Update: {
          audit_id?: string | null
          code?: string
          content_type?: string | null
          created_at?: string
          details?: Json
          id?: string
          message?: string
          path?: string | null
          recommendation?: string | null
          resolved_at?: string | null
          severity?: string
          status?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "seo_issues_audit_id_fkey"
            columns: ["audit_id"]
            isOneToOne: false
            referencedRelation: "seo_audits"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_keyword_watchlist: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          keyword: string
          priority: string
          rank_note: string | null
          target_path: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          keyword: string
          priority?: string
          rank_note?: string | null
          target_path?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          keyword?: string
          priority?: string
          rank_note?: string | null
          target_path?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      seo_metadata: {
        Row: {
          canonical_url: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          jsonld: Json | null
          og_image: string | null
          path: string
          robots: string
          title: string | null
          updated_at: string
        }
        Insert: {
          canonical_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          jsonld?: Json | null
          og_image?: string | null
          path: string
          robots?: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          canonical_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          jsonld?: Json | null
          og_image?: string | null
          path?: string
          robots?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      seo_redirects: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string | null
          hit_count: number
          id: string
          is_active: boolean
          last_hit_at: string | null
          reason: string | null
          source_path: string
          status_code: number
          target_path: string
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          hit_count?: number
          id?: string
          is_active?: boolean
          last_hit_at?: string | null
          reason?: string | null
          source_path: string
          status_code?: number
          target_path: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          hit_count?: number
          id?: string
          is_active?: boolean
          last_hit_at?: string | null
          reason?: string | null
          source_path?: string
          status_code?: number
          target_path?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      seo_robots_rules: {
        Row: {
          created_at: string
          directive: string
          environment: string
          id: string
          is_active: boolean
          sort_order: number
          tenant_id: string | null
          updated_at: string
          user_agent: string
          value: string
        }
        Insert: {
          created_at?: string
          directive: string
          environment?: string
          id?: string
          is_active?: boolean
          sort_order?: number
          tenant_id?: string | null
          updated_at?: string
          user_agent?: string
          value: string
        }
        Update: {
          created_at?: string
          directive?: string
          environment?: string
          id?: string
          is_active?: boolean
          sort_order?: number
          tenant_id?: string | null
          updated_at?: string
          user_agent?: string
          value?: string
        }
        Relationships: []
      }
      seo_sitemap_partitions: {
        Row: {
          content_type: string | null
          generated_at: string
          id: string
          lastmod: string | null
          name: string
          part_index: number
          tenant_id: string | null
          url_count: number
          xml: string | null
        }
        Insert: {
          content_type?: string | null
          generated_at?: string
          id?: string
          lastmod?: string | null
          name: string
          part_index?: number
          tenant_id?: string | null
          url_count?: number
          xml?: string | null
        }
        Update: {
          content_type?: string | null
          generated_at?: string
          id?: string
          lastmod?: string | null
          name?: string
          part_index?: number
          tenant_id?: string | null
          url_count?: number
          xml?: string | null
        }
        Relationships: []
      }
      seo_templates: {
        Row: {
          changefreq: string | null
          content_type: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description_template: string
          id: string
          is_active: boolean
          keywords_template: string[]
          locale: string
          og_type: string
          priority: number
          robots: string
          tenant_id: string | null
          title_template: string
          updated_at: string
          version: number
        }
        Insert: {
          changefreq?: string | null
          content_type: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description_template: string
          id?: string
          is_active?: boolean
          keywords_template?: string[]
          locale?: string
          og_type?: string
          priority?: number
          robots?: string
          tenant_id?: string | null
          title_template: string
          updated_at?: string
          version?: number
        }
        Update: {
          changefreq?: string | null
          content_type?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description_template?: string
          id?: string
          is_active?: boolean
          keywords_template?: string[]
          locale?: string
          og_type?: string
          priority?: number
          robots?: string
          tenant_id?: string | null
          title_template?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      siem_push_connectors: {
        Row: {
          active: boolean
          auth_token_encrypted: string
          created_at: string
          created_by: string | null
          endpoint_url: string
          extra_headers: Json
          id: string
          index_or_source: string | null
          kind: string
          last_batch_size: number | null
          last_cursor: string
          last_error: string | null
          last_pushed_at: string | null
          name: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          auth_token_encrypted: string
          created_at?: string
          created_by?: string | null
          endpoint_url: string
          extra_headers?: Json
          id?: string
          index_or_source?: string | null
          kind: string
          last_batch_size?: number | null
          last_cursor?: string
          last_error?: string | null
          last_pushed_at?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          auth_token_encrypted?: string
          created_at?: string
          created_by?: string | null
          endpoint_url?: string
          extra_headers?: Json
          id?: string
          index_or_source?: string | null
          kind?: string
          last_batch_size?: number | null
          last_cursor?: string
          last_error?: string | null
          last_pushed_at?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      siem_tokens: {
        Row: {
          created_at: string
          created_by: string
          id: string
          last_used_at: string | null
          name: string
          revoked_at: string | null
          token_hash: string
          token_prefix: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          last_used_at?: string | null
          name: string
          revoked_at?: string | null
          token_hash: string
          token_prefix: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          last_used_at?: string | null
          name?: string
          revoked_at?: string | null
          token_hash?: string
          token_prefix?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          category: string
          description: string | null
          environment: string
          is_public: boolean
          is_secret: boolean
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
          value_type: string
          version: number
        }
        Insert: {
          category?: string
          description?: string | null
          environment?: string
          is_public?: boolean
          is_secret?: boolean
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
          value_type?: string
          version?: number
        }
        Update: {
          category?: string
          description?: string | null
          environment?: string
          is_public?: boolean
          is_secret?: boolean
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
          value_type?: string
          version?: number
        }
        Relationships: []
      }
      site_settings_history: {
        Row: {
          change_type: string
          changed_by: string | null
          created_at: string
          id: string
          key: string
          new_value: Json | null
          new_version: number | null
          old_value: Json | null
          old_version: number | null
        }
        Insert: {
          change_type: string
          changed_by?: string | null
          created_at?: string
          id?: string
          key: string
          new_value?: Json | null
          new_version?: number | null
          old_value?: Json | null
          old_version?: number | null
        }
        Update: {
          change_type?: string
          changed_by?: string | null
          created_at?: string
          id?: string
          key?: string
          new_value?: Json | null
          new_version?: number | null
          old_value?: Json | null
          old_version?: number | null
        }
        Relationships: []
      }
      sitemap_overrides: {
        Row: {
          changefreq: string | null
          is_excluded: boolean
          path: string
          priority: number | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          changefreq?: string | null
          is_excluded?: boolean
          path: string
          priority?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          changefreq?: string | null
          is_excluded?: boolean
          path?: string
          priority?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      slo_definitions: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          indicator: string
          name: string
          objective: number
          service: string
          updated_at: string
          window_days: number
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          indicator?: string
          name: string
          objective: number
          service: string
          updated_at?: string
          window_days?: number
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          indicator?: string
          name?: string
          objective?: number
          service?: string
          updated_at?: string
          window_days?: number
        }
        Relationships: []
      }
      slo_measurements: {
        Row: {
          attainment: number
          created_at: string
          error_budget_remaining: number
          good_events: number
          id: string
          measured_at: string
          slo_id: string
          total_events: number
        }
        Insert: {
          attainment?: number
          created_at?: string
          error_budget_remaining?: number
          good_events?: number
          id?: string
          measured_at?: string
          slo_id: string
          total_events?: number
        }
        Update: {
          attainment?: number
          created_at?: string
          error_budget_remaining?: number
          good_events?: number
          id?: string
          measured_at?: string
          slo_id?: string
          total_events?: number
        }
        Relationships: [
          {
            foreignKeyName: "slo_measurements_slo_id_fkey"
            columns: ["slo_id"]
            isOneToOne: false
            referencedRelation: "slo_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      sso_configurations: {
        Row: {
          acs_url: string | null
          certificate: string | null
          config: Json
          created_at: string
          domain: string | null
          entity_id: string | null
          id: string
          is_active: boolean
          metadata_url: string | null
          provider: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          acs_url?: string | null
          certificate?: string | null
          config?: Json
          created_at?: string
          domain?: string | null
          entity_id?: string | null
          id?: string
          is_active?: boolean
          metadata_url?: string | null
          provider: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          acs_url?: string | null
          certificate?: string | null
          config?: Json
          created_at?: string
          domain?: string | null
          entity_id?: string | null
          id?: string
          is_active?: boolean
          metadata_url?: string | null
          provider?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sso_configurations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      subprocessors: {
        Row: {
          created_at: string
          id: string
          name: string
          notice_scheduled_at: string | null
          purpose: string
          region: string
          updated_at: string
          website: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          notice_scheduled_at?: string | null
          purpose: string
          region: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          notice_scheduled_at?: string | null
          purpose?: string
          region?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at: string | null
          canceled_at: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          external_id: string | null
          id: string
          metadata: Json
          plan_id: string
          provider: string
          seats: number
          status: string
          trial_end: string | null
          updated_at: string
          user_id: string | null
          workspace_id: string | null
        }
        Insert: {
          cancel_at?: string | null
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          external_id?: string | null
          id?: string
          metadata?: Json
          plan_id: string
          provider: string
          seats?: number
          status?: string
          trial_end?: string | null
          updated_at?: string
          user_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          cancel_at?: string | null
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          external_id?: string | null
          id?: string
          metadata?: Json
          plan_id?: string
          provider?: string
          seats?: number
          status?: string
          trial_end?: string | null
          updated_at?: string
          user_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      tags: {
        Row: {
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          name: string
          slug: string
          updated_at: string
          version: number
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          name: string
          slug: string
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          name?: string
          slug?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      taxonomies: {
        Row: {
          allow_multi_parent: boolean
          code: string
          created_at: string
          created_by: string | null
          default_locale: string
          description: string | null
          id: string
          is_system: boolean
          kind: Database["public"]["Enums"]["taxonomy_kind"]
          max_depth: number
          metadata_schema: Json
          name: string
          settings: Json
          slug_prefix: string | null
          status: Database["public"]["Enums"]["category_status"]
          supported_locales: string[]
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          allow_multi_parent?: boolean
          code: string
          created_at?: string
          created_by?: string | null
          default_locale?: string
          description?: string | null
          id?: string
          is_system?: boolean
          kind?: Database["public"]["Enums"]["taxonomy_kind"]
          max_depth?: number
          metadata_schema?: Json
          name: string
          settings?: Json
          slug_prefix?: string | null
          status?: Database["public"]["Enums"]["category_status"]
          supported_locales?: string[]
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          allow_multi_parent?: boolean
          code?: string
          created_at?: string
          created_by?: string | null
          default_locale?: string
          description?: string | null
          id?: string
          is_system?: boolean
          kind?: Database["public"]["Enums"]["taxonomy_kind"]
          max_depth?: number
          metadata_schema?: Json
          name?: string
          settings?: Json
          slug_prefix?: string | null
          status?: Database["public"]["Enums"]["category_status"]
          supported_locales?: string[]
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      team_members: {
        Row: {
          id: string
          joined_at: string
          role: string
          team_id: string
          user_id: string
        }
        Insert: {
          id?: string
          joined_at?: string
          role?: string
          team_id: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          role?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          name: string
          org_id: string
          parent_team_id: string | null
          slug: string
          updated_at: string
          workspace_id: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          name: string
          org_id: string
          parent_team_id?: string | null
          slug: string
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          name?: string
          org_id?: string
          parent_team_id?: string | null
          slug?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teams_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_parent_team_id_fkey"
            columns: ["parent_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_cost_daily: {
        Row: {
          ai_cost_usd: number
          ai_tokens_in: number
          ai_tokens_out: number
          created_at: string
          date: string
          execution_cost_usd: number
          execution_count: number
          execution_seconds: number
          id: string
          run_count: number
          storage_cost_usd: number
          storage_gb: number
          tenant_id: string | null
          total_usd: number
        }
        Insert: {
          ai_cost_usd?: number
          ai_tokens_in?: number
          ai_tokens_out?: number
          created_at?: string
          date: string
          execution_cost_usd?: number
          execution_count?: number
          execution_seconds?: number
          id?: string
          run_count?: number
          storage_cost_usd?: number
          storage_gb?: number
          tenant_id?: string | null
          total_usd?: number
        }
        Update: {
          ai_cost_usd?: number
          ai_tokens_in?: number
          ai_tokens_out?: number
          created_at?: string
          date?: string
          execution_cost_usd?: number
          execution_count?: number
          execution_seconds?: number
          id?: string
          run_count?: number
          storage_cost_usd?: number
          storage_gb?: number
          tenant_id?: string | null
          total_usd?: number
        }
        Relationships: []
      }
      tenant_domains: {
        Row: {
          attempts: number
          created_at: string
          domain: string
          id: string
          is_primary: boolean
          is_verified: boolean
          last_checked_at: string | null
          last_error: string | null
          tenant_id: string
          updated_at: string
          verification_status: string
          verification_token: string | null
          verified_at: string | null
        }
        Insert: {
          attempts?: number
          created_at?: string
          domain: string
          id?: string
          is_primary?: boolean
          is_verified?: boolean
          last_checked_at?: string | null
          last_error?: string | null
          tenant_id: string
          updated_at?: string
          verification_status?: string
          verification_token?: string | null
          verified_at?: string | null
        }
        Update: {
          attempts?: number
          created_at?: string
          domain?: string
          id?: string
          is_primary?: boolean
          is_verified?: boolean
          last_checked_at?: string | null
          last_error?: string | null
          tenant_id?: string
          updated_at?: string
          verification_status?: string
          verification_token?: string | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_domains_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_domains_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_regions: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          label: string
          region: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          label: string
          region: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          region?: string
        }
        Relationships: []
      }
      tenant_themes: {
        Row: {
          accent_color: string | null
          background_color: string | null
          created_at: string
          css_overrides: string | null
          favicon_url: string | null
          font_pair: string | null
          id: string
          logo_url: string | null
          metadata: Json
          primary_color: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          accent_color?: string | null
          background_color?: string | null
          created_at?: string
          css_overrides?: string | null
          favicon_url?: string | null
          font_pair?: string | null
          id?: string
          logo_url?: string | null
          metadata?: Json
          primary_color?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          accent_color?: string | null
          background_color?: string | null
          created_at?: string
          css_overrides?: string | null
          favicon_url?: string | null
          font_pair?: string | null
          id?: string
          logo_url?: string | null
          metadata?: Json
          primary_color?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_themes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_themes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          contact_email: string | null
          created_at: string
          id: string
          metadata: Json
          name: string
          plan: string
          scim_enabled: boolean
          slug: string
          status: string
          updated_at: string
        }
        Insert: {
          contact_email?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          name: string
          plan?: string
          scim_enabled?: boolean
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          contact_email?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          name?: string
          plan?: string
          scim_enabled?: boolean
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      tool_ai_configs: {
        Row: {
          created_at: string
          credits_per_run: number
          id: string
          is_active: boolean
          max_tokens: number | null
          model_id: string | null
          moderation_enabled: boolean
          prompt_id: string | null
          prompt_version_id: string | null
          provider: string
          routing: Json
          safety: Json
          temperature: number | null
          tool_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          credits_per_run?: number
          id?: string
          is_active?: boolean
          max_tokens?: number | null
          model_id?: string | null
          moderation_enabled?: boolean
          prompt_id?: string | null
          prompt_version_id?: string | null
          provider?: string
          routing?: Json
          safety?: Json
          temperature?: number | null
          tool_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          credits_per_run?: number
          id?: string
          is_active?: boolean
          max_tokens?: number | null
          model_id?: string | null
          moderation_enabled?: boolean
          prompt_id?: string | null
          prompt_version_id?: string | null
          provider?: string
          routing?: Json
          safety?: Json
          temperature?: number | null
          tool_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_ai_configs_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "ai_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tool_ai_configs_prompt_id_fkey"
            columns: ["prompt_id"]
            isOneToOne: false
            referencedRelation: "ai_prompts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tool_ai_configs_prompt_version_id_fkey"
            columns: ["prompt_version_id"]
            isOneToOne: false
            referencedRelation: "ai_prompt_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tool_ai_configs_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_api_endpoints: {
        Row: {
          auth_required: boolean
          created_at: string
          deprecated_at: string | null
          description: string | null
          id: string
          is_deprecated: boolean
          method: string
          path: string
          rate_limit_per_minute: number | null
          request_schema: Json
          response_schema: Json
          scopes: string[]
          tool_id: string
          updated_at: string
          version: string
          visibility: string
        }
        Insert: {
          auth_required?: boolean
          created_at?: string
          deprecated_at?: string | null
          description?: string | null
          id?: string
          is_deprecated?: boolean
          method: string
          path: string
          rate_limit_per_minute?: number | null
          request_schema?: Json
          response_schema?: Json
          scopes?: string[]
          tool_id: string
          updated_at?: string
          version?: string
          visibility?: string
        }
        Update: {
          auth_required?: boolean
          created_at?: string
          deprecated_at?: string | null
          description?: string | null
          id?: string
          is_deprecated?: boolean
          method?: string
          path?: string
          rate_limit_per_minute?: number | null
          request_schema?: Json
          response_schema?: Json
          scopes?: string[]
          tool_id?: string
          updated_at?: string
          version?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_api_endpoints_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_categories: {
        Row: {
          category_id: string
          created_at: string
          is_primary: boolean
          tool_id: string
        }
        Insert: {
          category_id: string
          created_at?: string
          is_primary?: boolean
          tool_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          is_primary?: boolean
          tool_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tool_categories_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_content: {
        Row: {
          created_at: string
          description: string | null
          faq_json: Json
          how_to_steps: Json
          id: string
          locale: string
          published_at: string | null
          schema_markup: Json | null
          seo_meta: string | null
          seo_title: string | null
          status: string
          tool_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          faq_json?: Json
          how_to_steps?: Json
          id?: string
          locale?: string
          published_at?: string | null
          schema_markup?: Json | null
          seo_meta?: string | null
          seo_title?: string | null
          status?: string
          tool_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          faq_json?: Json
          how_to_steps?: Json
          id?: string
          locale?: string
          published_at?: string | null
          schema_markup?: Json | null
          seo_meta?: string | null
          seo_title?: string | null
          status?: string
          tool_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tool_content_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_content_revisions: {
        Row: {
          author_id: string | null
          created_at: string
          id: string
          revision_no: number
          snapshot: Json
          tool_content_id: string
        }
        Insert: {
          author_id?: string | null
          created_at?: string
          id?: string
          revision_no: number
          snapshot: Json
          tool_content_id: string
        }
        Update: {
          author_id?: string | null
          created_at?: string
          id?: string
          revision_no?: number
          snapshot?: Json
          tool_content_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_content_revisions_tool_content_id_fkey"
            columns: ["tool_content_id"]
            isOneToOne: false
            referencedRelation: "tool_content"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_dependencies: {
        Row: {
          created_at: string
          dependency_kind: string
          depends_on_tool_id: string | null
          external_name: string | null
          id: string
          is_required: boolean
          notes: string | null
          tool_id: string
          updated_at: string
          version_constraint: string | null
        }
        Insert: {
          created_at?: string
          dependency_kind?: string
          depends_on_tool_id?: string | null
          external_name?: string | null
          id?: string
          is_required?: boolean
          notes?: string | null
          tool_id: string
          updated_at?: string
          version_constraint?: string | null
        }
        Update: {
          created_at?: string
          dependency_kind?: string
          depends_on_tool_id?: string | null
          external_name?: string | null
          id?: string
          is_required?: boolean
          notes?: string | null
          tool_id?: string
          updated_at?: string
          version_constraint?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tool_dependencies_depends_on_tool_id_fkey"
            columns: ["depends_on_tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tool_dependencies_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_execution_metrics_daily: {
        Row: {
          ai_tokens_in: number
          ai_tokens_out: number
          created_at: string
          credits_consumed: number
          day: string
          executions: number
          failures: number
          id: string
          metadata: Json
          p50_latency_ms: number | null
          p95_latency_ms: number | null
          p99_latency_ms: number | null
          revenue_cents: number
          successes: number
          tool_id: string
          unique_users: number
          updated_at: string
        }
        Insert: {
          ai_tokens_in?: number
          ai_tokens_out?: number
          created_at?: string
          credits_consumed?: number
          day: string
          executions?: number
          failures?: number
          id?: string
          metadata?: Json
          p50_latency_ms?: number | null
          p95_latency_ms?: number | null
          p99_latency_ms?: number | null
          revenue_cents?: number
          successes?: number
          tool_id: string
          unique_users?: number
          updated_at?: string
        }
        Update: {
          ai_tokens_in?: number
          ai_tokens_out?: number
          created_at?: string
          credits_consumed?: number
          day?: string
          executions?: number
          failures?: number
          id?: string
          metadata?: Json
          p50_latency_ms?: number | null
          p95_latency_ms?: number | null
          p99_latency_ms?: number | null
          revenue_cents?: number
          successes?: number
          tool_id?: string
          unique_users?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_execution_metrics_daily_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_executions: {
        Row: {
          attempt: number
          correlation_id: string
          created_at: string
          duration_ms: number | null
          error: Json | null
          finished_at: string | null
          id: string
          idempotency_key: string | null
          input_ref: string | null
          max_attempts: number
          metadata: Json
          params: Json
          parent_execution_id: string | null
          priority: Database["public"]["Enums"]["execution_priority"]
          queued_at: string
          result_ref: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["execution_status"]
          tenant_id: string | null
          tool_id: string | null
          tool_slug: string
          tool_version: string | null
          ttl_at: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          attempt?: number
          correlation_id?: string
          created_at?: string
          duration_ms?: number | null
          error?: Json | null
          finished_at?: string | null
          id?: string
          idempotency_key?: string | null
          input_ref?: string | null
          max_attempts?: number
          metadata?: Json
          params?: Json
          parent_execution_id?: string | null
          priority?: Database["public"]["Enums"]["execution_priority"]
          queued_at?: string
          result_ref?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["execution_status"]
          tenant_id?: string | null
          tool_id?: string | null
          tool_slug: string
          tool_version?: string | null
          ttl_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          attempt?: number
          correlation_id?: string
          created_at?: string
          duration_ms?: number | null
          error?: Json | null
          finished_at?: string | null
          id?: string
          idempotency_key?: string | null
          input_ref?: string | null
          max_attempts?: number
          metadata?: Json
          params?: Json
          parent_execution_id?: string | null
          priority?: Database["public"]["Enums"]["execution_priority"]
          queued_at?: string
          result_ref?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["execution_status"]
          tenant_id?: string | null
          tool_id?: string | null
          tool_slug?: string
          tool_version?: string | null
          ttl_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tool_executions_parent_execution_id_fkey"
            columns: ["parent_execution_id"]
            isOneToOne: false
            referencedRelation: "tool_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_faqs: {
        Row: {
          answer: string
          created_at: string
          id: string
          question: string
          sort_order: number
          tool_id: string
          updated_at: string
        }
        Insert: {
          answer: string
          created_at?: string
          id?: string
          question: string
          sort_order?: number
          tool_id: string
          updated_at?: string
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          question?: string
          sort_order?: number
          tool_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_faqs_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_feature_flags: {
        Row: {
          created_at: string
          feature_flag_id: string
          id: string
          is_enabled: boolean
          metadata: Json
          rollout_percentage: number
          scope: string
          scope_ref: string | null
          tool_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          feature_flag_id: string
          id?: string
          is_enabled?: boolean
          metadata?: Json
          rollout_percentage?: number
          scope?: string
          scope_ref?: string | null
          tool_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          feature_flag_id?: string
          id?: string
          is_enabled?: boolean
          metadata?: Json
          rollout_percentage?: number
          scope?: string
          scope_ref?: string | null
          tool_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_feature_flags_feature_flag_id_fkey"
            columns: ["feature_flag_id"]
            isOneToOne: false
            referencedRelation: "feature_flags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tool_feature_flags_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_health_checks: {
        Row: {
          consecutive_failures: number
          details: Json
          error_rate: number
          id: string
          last_checked_at: string | null
          latency_ms: number | null
          status: string
          tool_id: string
          updated_at: string
        }
        Insert: {
          consecutive_failures?: number
          details?: Json
          error_rate?: number
          id?: string
          last_checked_at?: string | null
          latency_ms?: number | null
          status?: string
          tool_id: string
          updated_at?: string
        }
        Update: {
          consecutive_failures?: number
          details?: Json
          error_rate?: number
          id?: string
          last_checked_at?: string | null
          latency_ms?: number | null
          status?: string
          tool_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_health_checks_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: true
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_lifecycle_events: {
        Row: {
          actor_id: string | null
          created_at: string
          from_state: string | null
          id: string
          metadata: Json
          reason: string | null
          to_state: string
          tool_id: string
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          from_state?: string | null
          id?: string
          metadata?: Json
          reason?: string | null
          to_state: string
          tool_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          from_state?: string | null
          id?: string
          metadata?: Json
          reason?: string | null
          to_state?: string
          tool_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_lifecycle_events_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_pricing_rules: {
        Row: {
          created_at: string
          credits_per_run: number
          currency: string
          hard_limit: number | null
          id: string
          is_active: boolean
          metadata: Json
          overage_price_cents: number | null
          plan_id: string | null
          pricing_model: string
          quota_per_day: number | null
          quota_per_month: number | null
          tool_id: string
          trial_days: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          credits_per_run?: number
          currency?: string
          hard_limit?: number | null
          id?: string
          is_active?: boolean
          metadata?: Json
          overage_price_cents?: number | null
          plan_id?: string | null
          pricing_model?: string
          quota_per_day?: number | null
          quota_per_month?: number | null
          tool_id: string
          trial_days?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          credits_per_run?: number
          currency?: string
          hard_limit?: number | null
          id?: string
          is_active?: boolean
          metadata?: Json
          overage_price_cents?: number | null
          plan_id?: string | null
          pricing_model?: string
          quota_per_day?: number | null
          quota_per_month?: number | null
          tool_id?: string
          trial_days?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_pricing_rules_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tool_pricing_rules_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_ratings: {
        Row: {
          created_at: string
          id: string
          moderated_at: string | null
          moderated_by: string | null
          rating: number
          review: string | null
          status: string
          tool_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          moderated_at?: string | null
          moderated_by?: string | null
          rating: number
          review?: string | null
          status?: string
          tool_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          moderated_at?: string | null
          moderated_by?: string | null
          rating?: number
          review?: string | null
          status?: string
          tool_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_ratings_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_related: {
        Row: {
          created_at: string
          id: string
          related_tool_id: string
          sort_order: number
          tool_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          related_tool_id: string
          sort_order?: number
          tool_id: string
        }
        Update: {
          created_at?: string
          id?: string
          related_tool_id?: string
          sort_order?: number
          tool_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_related_related_tool_id_fkey"
            columns: ["related_tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tool_related_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_screenshots: {
        Row: {
          alt: string | null
          created_at: string
          id: string
          sort_order: number
          tool_id: string
          url: string
        }
        Insert: {
          alt?: string | null
          created_at?: string
          id?: string
          sort_order?: number
          tool_id: string
          url: string
        }
        Update: {
          alt?: string | null
          created_at?: string
          id?: string
          sort_order?: number
          tool_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_screenshots_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_tags: {
        Row: {
          created_at: string
          tag_id: string
          tool_id: string
        }
        Insert: {
          created_at?: string
          tag_id: string
          tool_id: string
        }
        Update: {
          created_at?: string
          tag_id?: string
          tool_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tool_tags_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_usage_stats: {
        Row: {
          day: string
          run_count: number
          tool_slug: string
          unique_users: number
          updated_at: string
        }
        Insert: {
          day?: string
          run_count?: number
          tool_slug: string
          unique_users?: number
          updated_at?: string
        }
        Update: {
          day?: string
          run_count?: number
          tool_slug?: string
          unique_users?: number
          updated_at?: string
        }
        Relationships: []
      }
      tool_versions: {
        Row: {
          author_id: string | null
          changelog: string | null
          created_at: string
          deprecated_at: string | null
          id: string
          is_published: boolean
          released_at: string | null
          tool_id: string
          version: string
        }
        Insert: {
          author_id?: string | null
          changelog?: string | null
          created_at?: string
          deprecated_at?: string | null
          id?: string
          is_published?: boolean
          released_at?: string | null
          tool_id: string
          version: string
        }
        Update: {
          author_id?: string | null
          changelog?: string | null
          created_at?: string
          deprecated_at?: string | null
          id?: string
          is_published?: boolean
          released_at?: string | null
          tool_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_versions_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tools: {
        Row: {
          author_id: string | null
          banner_url: string | null
          category_id: string | null
          category_label: string | null
          created_at: string
          deleted_at: string | null
          demo_url: string | null
          description: string | null
          developer_id: string | null
          difficulty: string
          display_name: string | null
          docs_url: string | null
          faqs: Json
          help_url: string | null
          hero_image_url: string | null
          icon: string | null
          icon_name: string | null
          id: string
          internal_name: string | null
          is_ai: boolean
          is_featured: boolean
          is_new: boolean
          is_popular: boolean
          is_premium: boolean
          is_published: boolean
          lifecycle_state: string
          link: string | null
          logo_url: string | null
          long_description: string | null
          metadata_jsonb: Json
          name: string
          og_image: string | null
          popularity_score: number
          pricing: string | null
          pricing_model_id: string | null
          schema_jsonb: Json
          screenshot_url: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
          status: string
          tags: string[]
          thumbnail: string | null
          title: string | null
          updated_at: string
          version: string
          visibility: string
        }
        Insert: {
          author_id?: string | null
          banner_url?: string | null
          category_id?: string | null
          category_label?: string | null
          created_at?: string
          deleted_at?: string | null
          demo_url?: string | null
          description?: string | null
          developer_id?: string | null
          difficulty?: string
          display_name?: string | null
          docs_url?: string | null
          faqs?: Json
          help_url?: string | null
          hero_image_url?: string | null
          icon?: string | null
          icon_name?: string | null
          id?: string
          internal_name?: string | null
          is_ai?: boolean
          is_featured?: boolean
          is_new?: boolean
          is_popular?: boolean
          is_premium?: boolean
          is_published?: boolean
          lifecycle_state?: string
          link?: string | null
          logo_url?: string | null
          long_description?: string | null
          metadata_jsonb?: Json
          name: string
          og_image?: string | null
          popularity_score?: number
          pricing?: string | null
          pricing_model_id?: string | null
          schema_jsonb?: Json
          screenshot_url?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
          status?: string
          tags?: string[]
          thumbnail?: string | null
          title?: string | null
          updated_at?: string
          version?: string
          visibility?: string
        }
        Update: {
          author_id?: string | null
          banner_url?: string | null
          category_id?: string | null
          category_label?: string | null
          created_at?: string
          deleted_at?: string | null
          demo_url?: string | null
          description?: string | null
          developer_id?: string | null
          difficulty?: string
          display_name?: string | null
          docs_url?: string | null
          faqs?: Json
          help_url?: string | null
          hero_image_url?: string | null
          icon?: string | null
          icon_name?: string | null
          id?: string
          internal_name?: string | null
          is_ai?: boolean
          is_featured?: boolean
          is_new?: boolean
          is_popular?: boolean
          is_premium?: boolean
          is_published?: boolean
          lifecycle_state?: string
          link?: string | null
          logo_url?: string | null
          long_description?: string | null
          metadata_jsonb?: Json
          name?: string
          og_image?: string | null
          popularity_score?: number
          pricing?: string | null
          pricing_model_id?: string | null
          schema_jsonb?: Json
          screenshot_url?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
          status?: string
          tags?: string[]
          thumbnail?: string | null
          title?: string | null
          updated_at?: string
          version?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "tools_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      tools_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          before: Json | null
          created_at: string
          entity_id: string
          id: string
          reason: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id: string
          id?: string
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity_id?: string
          id?: string
          reason?: string | null
        }
        Relationships: []
      }
      track_conversions: {
        Row: {
          anonymous_id: string | null
          conversion_type: string
          converted_at: string
          created_at: string
          currency: string
          dedup_key: string
          event_row_id: string | null
          experiment_key: string | null
          first_touch: Json
          goal_id: string
          id: string
          last_touch: Json
          org_id: string | null
          session_id: string | null
          tenant_id: string | null
          user_id: string | null
          value_amount: number | null
          variant: string | null
        }
        Insert: {
          anonymous_id?: string | null
          conversion_type?: string
          converted_at?: string
          created_at?: string
          currency?: string
          dedup_key: string
          event_row_id?: string | null
          experiment_key?: string | null
          first_touch?: Json
          goal_id: string
          id?: string
          last_touch?: Json
          org_id?: string | null
          session_id?: string | null
          tenant_id?: string | null
          user_id?: string | null
          value_amount?: number | null
          variant?: string | null
        }
        Update: {
          anonymous_id?: string | null
          conversion_type?: string
          converted_at?: string
          created_at?: string
          currency?: string
          dedup_key?: string
          event_row_id?: string | null
          experiment_key?: string | null
          first_touch?: Json
          goal_id?: string
          id?: string
          last_touch?: Json
          org_id?: string | null
          session_id?: string | null
          tenant_id?: string | null
          user_id?: string | null
          value_amount?: number | null
          variant?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "track_conversions_event_row_id_fkey"
            columns: ["event_row_id"]
            isOneToOne: false
            referencedRelation: "track_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "track_conversions_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "track_goals"
            referencedColumns: ["id"]
          },
        ]
      }
      track_event_defs: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          data_classification: string
          description: string | null
          event_type: string
          id: string
          json_schema: Json
          name: string
          optional_properties: string[]
          owner: string | null
          required_properties: string[]
          retention_days: number
          source: string | null
          status: string
          updated_at: string
          version: number
        }
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          data_classification?: string
          description?: string | null
          event_type?: string
          id?: string
          json_schema?: Json
          name: string
          optional_properties?: string[]
          owner?: string | null
          required_properties?: string[]
          retention_days?: number
          source?: string | null
          status?: string
          updated_at?: string
          version?: number
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          data_classification?: string
          description?: string | null
          event_type?: string
          id?: string
          json_schema?: Json
          name?: string
          optional_properties?: string[]
          owner?: string | null
          required_properties?: string[]
          retention_days?: number
          source?: string | null
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      track_event_dlq: {
        Row: {
          created_at: string
          errors: Json
          event_name: string | null
          id: string
          payload: Json
          reason: string
          replayed_at: string | null
          tenant_id: string | null
        }
        Insert: {
          created_at?: string
          errors?: Json
          event_name?: string | null
          id?: string
          payload: Json
          reason: string
          replayed_at?: string | null
          tenant_id?: string | null
        }
        Update: {
          created_at?: string
          errors?: Json
          event_name?: string | null
          id?: string
          payload?: Json
          reason?: string
          replayed_at?: string | null
          tenant_id?: string | null
        }
        Relationships: []
      }
      track_events: {
        Row: {
          anonymous_id: string | null
          context: Json
          created_at: string
          dedup_key: string
          event_id: string
          event_type: string
          id: string
          metadata: Json
          name: string
          occurred_at: string
          org_id: string | null
          platform: string | null
          properties: Json
          received_at: string
          request_id: string | null
          schema_version: number
          sdk_version: string | null
          sequence_number: number | null
          session_id: string | null
          source: string
          tenant_id: string | null
          trace_id: string | null
          user_id: string | null
        }
        Insert: {
          anonymous_id?: string | null
          context?: Json
          created_at?: string
          dedup_key: string
          event_id: string
          event_type?: string
          id?: string
          metadata?: Json
          name: string
          occurred_at?: string
          org_id?: string | null
          platform?: string | null
          properties?: Json
          received_at?: string
          request_id?: string | null
          schema_version?: number
          sdk_version?: string | null
          sequence_number?: number | null
          session_id?: string | null
          source?: string
          tenant_id?: string | null
          trace_id?: string | null
          user_id?: string | null
        }
        Update: {
          anonymous_id?: string | null
          context?: Json
          created_at?: string
          dedup_key?: string
          event_id?: string
          event_type?: string
          id?: string
          metadata?: Json
          name?: string
          occurred_at?: string
          org_id?: string | null
          platform?: string | null
          properties?: Json
          received_at?: string
          request_id?: string | null
          schema_version?: number
          sdk_version?: string | null
          sequence_number?: number | null
          session_id?: string | null
          source?: string
          tenant_id?: string | null
          trace_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      track_goals: {
        Row: {
          conditions: Json
          conversion_window_hours: number
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          goal_type: string
          id: string
          key: string
          name: string
          owner: string | null
          scope: string
          status: string
          trigger_event: string
          updated_at: string
          value_property: string | null
        }
        Insert: {
          conditions?: Json
          conversion_window_hours?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          goal_type?: string
          id?: string
          key: string
          name: string
          owner?: string | null
          scope?: string
          status?: string
          trigger_event: string
          updated_at?: string
          value_property?: string | null
        }
        Update: {
          conditions?: Json
          conversion_window_hours?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          goal_type?: string
          id?: string
          key?: string
          name?: string
          owner?: string | null
          scope?: string
          status?: string
          trigger_event?: string
          updated_at?: string
          value_property?: string | null
        }
        Relationships: []
      }
      track_identities: {
        Row: {
          anonymous_id: string
          first_seen_at: string
          id: string
          linked_at: string
          merged_from: string | null
          method: string
          org_id: string | null
          tenant_id: string | null
          user_id: string | null
        }
        Insert: {
          anonymous_id: string
          first_seen_at?: string
          id?: string
          linked_at?: string
          merged_from?: string | null
          method?: string
          org_id?: string | null
          tenant_id?: string | null
          user_id?: string | null
        }
        Update: {
          anonymous_id?: string
          first_seen_at?: string
          id?: string
          linked_at?: string
          merged_from?: string | null
          method?: string
          org_id?: string | null
          tenant_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      track_metric_defs: {
        Row: {
          aggregation: string
          created_at: string
          created_by: string | null
          data_type: string
          denominator_event: string | null
          description: string | null
          dimensions: string[]
          formula: string | null
          id: string
          key: string
          name: string
          numerator_event: string | null
          owner: string | null
          percentile: number | null
          retention_days: number
          source_event: string | null
          status: string
          updated_at: string
          value_property: string | null
          version: number
        }
        Insert: {
          aggregation?: string
          created_at?: string
          created_by?: string | null
          data_type?: string
          denominator_event?: string | null
          description?: string | null
          dimensions?: string[]
          formula?: string | null
          id?: string
          key: string
          name: string
          numerator_event?: string | null
          owner?: string | null
          percentile?: number | null
          retention_days?: number
          source_event?: string | null
          status?: string
          updated_at?: string
          value_property?: string | null
          version?: number
        }
        Update: {
          aggregation?: string
          created_at?: string
          created_by?: string | null
          data_type?: string
          denominator_event?: string | null
          description?: string | null
          dimensions?: string[]
          formula?: string | null
          id?: string
          key?: string
          name?: string
          numerator_event?: string | null
          owner?: string | null
          percentile?: number | null
          retention_days?: number
          source_event?: string | null
          status?: string
          updated_at?: string
          value_property?: string | null
          version?: number
        }
        Relationships: []
      }
      track_property_defs: {
        Row: {
          created_at: string
          data_classification: string
          data_type: string
          deprecated_at: string | null
          description: string | null
          enum_values: string[]
          id: string
          is_pii: boolean
          name: string
          owner: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          data_classification?: string
          data_type?: string
          deprecated_at?: string | null
          description?: string | null
          enum_values?: string[]
          id?: string
          is_pii?: boolean
          name: string
          owner?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          data_classification?: string
          data_type?: string
          deprecated_at?: string | null
          description?: string | null
          enum_values?: string[]
          id?: string
          is_pii?: boolean
          name?: string
          owner?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      track_sessions: {
        Row: {
          anonymous_id: string | null
          browser: string | null
          campaign: Json
          country: string | null
          created_at: string
          device: string | null
          duration_seconds: number | null
          ended_at: string | null
          entry_path: string | null
          event_count: number
          exit_path: string | null
          id: string
          last_event_at: string
          org_id: string | null
          os: string | null
          referrer: string | null
          session_id: string
          started_at: string
          tenant_id: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          anonymous_id?: string | null
          browser?: string | null
          campaign?: Json
          country?: string | null
          created_at?: string
          device?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          entry_path?: string | null
          event_count?: number
          exit_path?: string | null
          id?: string
          last_event_at?: string
          org_id?: string | null
          os?: string | null
          referrer?: string | null
          session_id: string
          started_at?: string
          tenant_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          anonymous_id?: string | null
          browser?: string | null
          campaign?: Json
          country?: string | null
          created_at?: string
          device?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          entry_path?: string | null
          event_count?: number
          exit_path?: string | null
          id?: string
          last_event_at?: string
          org_id?: string | null
          os?: string | null
          referrer?: string | null
          session_id?: string
          started_at?: string
          tenant_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      trusted_devices: {
        Row: {
          created_at: string
          device_hash: string
          id: string
          label: string | null
          last_seen_at: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          device_hash: string
          id?: string
          label?: string | null
          last_seen_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          device_hash?: string
          id?: string
          label?: string | null
          last_seen_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          awarded_at: string
          badge_id: string
          id: string
          user_id: string
        }
        Insert: {
          awarded_at?: string
          badge_id: string
          id?: string
          user_id: string
        }
        Update: {
          awarded_at?: string
          badge_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
        ]
      }
      user_reputation: {
        Row: {
          points: number
          trust_level: number
          updated_at: string
          user_id: string
        }
        Insert: {
          points?: number
          trust_level?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          points?: number
          trust_level?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      web_vitals_daily: {
        Row: {
          created_at: string
          date: string
          device: string | null
          good_pct: number | null
          id: string
          metric: string
          p50: number | null
          p75: number | null
          p95: number | null
          path: string
          poor_pct: number | null
          sample_count: number
        }
        Insert: {
          created_at?: string
          date: string
          device?: string | null
          good_pct?: number | null
          id?: string
          metric: string
          p50?: number | null
          p75?: number | null
          p95?: number | null
          path: string
          poor_pct?: number | null
          sample_count?: number
        }
        Update: {
          created_at?: string
          date?: string
          device?: string | null
          good_pct?: number | null
          id?: string
          metric?: string
          p50?: number | null
          p75?: number | null
          p95?: number | null
          path?: string
          poor_pct?: number | null
          sample_count?: number
        }
        Relationships: []
      }
      web_vitals_events: {
        Row: {
          created_at: string
          device: string | null
          id: string
          metric: string
          path: string
          rating: string | null
          session_id: string | null
          tenant_id: string | null
          user_agent: string | null
          user_id: string | null
          value: number
        }
        Insert: {
          created_at?: string
          device?: string | null
          id?: string
          metric: string
          path: string
          rating?: string | null
          session_id?: string | null
          tenant_id?: string | null
          user_agent?: string | null
          user_id?: string | null
          value: number
        }
        Update: {
          created_at?: string
          device?: string | null
          id?: string
          metric?: string
          path?: string
          rating?: string | null
          session_id?: string | null
          tenant_id?: string | null
          user_agent?: string | null
          user_id?: string | null
          value?: number
        }
        Relationships: []
      }
      webauthn_challenges: {
        Row: {
          challenge: string
          expires_at: string
          id: string
          purpose: string
          user_id: string | null
        }
        Insert: {
          challenge: string
          expires_at?: string
          id?: string
          purpose: string
          user_id?: string | null
        }
        Update: {
          challenge?: string
          expires_at?: string
          id?: string
          purpose?: string
          user_id?: string | null
        }
        Relationships: []
      }
      webauthn_credentials: {
        Row: {
          aaguid: string | null
          backed_up: boolean
          counter: number
          created_at: string
          credential_id: string
          device_name: string | null
          id: string
          last_used_at: string | null
          public_key: string
          transports: string[]
          user_id: string
        }
        Insert: {
          aaguid?: string | null
          backed_up?: boolean
          counter?: number
          created_at?: string
          credential_id: string
          device_name?: string | null
          id?: string
          last_used_at?: string | null
          public_key: string
          transports?: string[]
          user_id: string
        }
        Update: {
          aaguid?: string | null
          backed_up?: boolean
          counter?: number
          created_at?: string
          credential_id?: string
          device_name?: string | null
          id?: string
          last_used_at?: string | null
          public_key?: string
          transports?: string[]
          user_id?: string
        }
        Relationships: []
      }
      webhook_deliveries: {
        Row: {
          attempts: number
          created_at: string
          delivered_at: string | null
          event: string
          id: string
          last_error: string | null
          max_attempts: number
          next_retry_at: string | null
          payload: Json
          response_body: string | null
          response_status: number | null
          status: string
          webhook_id: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          event: string
          id?: string
          last_error?: string | null
          max_attempts?: number
          next_retry_at?: string | null
          payload: Json
          response_body?: string | null
          response_status?: number | null
          status?: string
          webhook_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          event?: string
          id?: string
          last_error?: string | null
          max_attempts?: number
          next_retry_at?: string | null
          payload?: Json
          response_body?: string | null
          response_status?: number | null
          status?: string
          webhook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_deliveries_webhook_id_fkey"
            columns: ["webhook_id"]
            isOneToOne: false
            referencedRelation: "webhooks"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_pending_events: {
        Row: {
          created_at: string
          event: string
          id: string
          payload: Json
          webhook_id: string
        }
        Insert: {
          created_at?: string
          event: string
          id?: string
          payload?: Json
          webhook_id: string
        }
        Update: {
          created_at?: string
          event?: string
          id?: string
          payload?: Json
          webhook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_pending_events_webhook_id_fkey"
            columns: ["webhook_id"]
            isOneToOne: false
            referencedRelation: "webhooks"
            referencedColumns: ["id"]
          },
        ]
      }
      webhooks: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          digest_mode: string
          digest_topics: string[]
          events: string[]
          id: string
          is_active: boolean
          org_id: string | null
          secret: string
          updated_at: string
          url: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          digest_mode?: string
          digest_topics?: string[]
          events?: string[]
          id?: string
          is_active?: boolean
          org_id?: string | null
          secret: string
          updated_at?: string
          url: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          digest_mode?: string
          digest_topics?: string[]
          events?: string[]
          id?: string
          is_active?: boolean
          org_id?: string | null
          secret?: string
          updated_at?: string
          url?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhooks_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhooks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      wh_audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          detail: Json
          id: string
          org_id: string | null
          subscription_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          detail?: Json
          id?: string
          org_id?: string | null
          subscription_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          detail?: Json
          id?: string
          org_id?: string | null
          subscription_id?: string | null
        }
        Relationships: []
      }
      wh_deliveries: {
        Row: {
          attempt: number
          created_at: string
          delivered_at: string | null
          error_class: string | null
          event_id: string
          event_type: string
          http_status: number | null
          id: string
          idempotency_key: string
          last_error: string | null
          latency_ms: number | null
          locked_at: string | null
          locked_by: string | null
          max_attempts: number
          next_attempt_at: string
          org_id: string | null
          priority: number
          queue: string
          replay_of: string | null
          replay_request_id: string | null
          status: string
          subscription_id: string
          updated_at: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          delivered_at?: string | null
          error_class?: string | null
          event_id: string
          event_type: string
          http_status?: number | null
          id?: string
          idempotency_key: string
          last_error?: string | null
          latency_ms?: number | null
          locked_at?: string | null
          locked_by?: string | null
          max_attempts?: number
          next_attempt_at?: string
          org_id?: string | null
          priority?: number
          queue?: string
          replay_of?: string | null
          replay_request_id?: string | null
          status?: string
          subscription_id: string
          updated_at?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          delivered_at?: string | null
          error_class?: string | null
          event_id?: string
          event_type?: string
          http_status?: number | null
          id?: string
          idempotency_key?: string
          last_error?: string | null
          latency_ms?: number | null
          locked_at?: string | null
          locked_by?: string | null
          max_attempts?: number
          next_attempt_at?: string
          org_id?: string | null
          priority?: number
          queue?: string
          replay_of?: string | null
          replay_request_id?: string | null
          status?: string
          subscription_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wh_deliveries_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "wh_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wh_deliveries_replay_of_fkey"
            columns: ["replay_of"]
            isOneToOne: false
            referencedRelation: "wh_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wh_deliveries_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "wh_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      wh_delivery_attempts: {
        Row: {
          attempt: number
          created_at: string
          delivery_id: string
          error: string | null
          error_class: string | null
          http_status: number | null
          id: string
          latency_ms: number | null
          org_id: string | null
          request_at: string
          response_at: string | null
          response_snippet: string | null
          subscription_id: string
        }
        Insert: {
          attempt: number
          created_at?: string
          delivery_id: string
          error?: string | null
          error_class?: string | null
          http_status?: number | null
          id?: string
          latency_ms?: number | null
          org_id?: string | null
          request_at?: string
          response_at?: string | null
          response_snippet?: string | null
          subscription_id: string
        }
        Update: {
          attempt?: number
          created_at?: string
          delivery_id?: string
          error?: string | null
          error_class?: string | null
          http_status?: number | null
          id?: string
          latency_ms?: number | null
          org_id?: string | null
          request_at?: string
          response_at?: string | null
          response_snippet?: string | null
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wh_delivery_attempts_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "wh_deliveries"
            referencedColumns: ["id"]
          },
        ]
      }
      wh_endpoint_health: {
        Row: {
          consecutive_failures: number
          failed: number
          health_score: number | null
          last_failure_at: string | null
          last_success_at: string | null
          org_id: string | null
          p95_latency_ms: number | null
          retries: number
          state: string
          subscription_id: string
          succeeded: number
          success_rate: number | null
          timeouts: number
          total: number
          updated_at: string
          window_start: string
        }
        Insert: {
          consecutive_failures?: number
          failed?: number
          health_score?: number | null
          last_failure_at?: string | null
          last_success_at?: string | null
          org_id?: string | null
          p95_latency_ms?: number | null
          retries?: number
          state?: string
          subscription_id: string
          succeeded?: number
          success_rate?: number | null
          timeouts?: number
          total?: number
          updated_at?: string
          window_start?: string
        }
        Update: {
          consecutive_failures?: number
          failed?: number
          health_score?: number | null
          last_failure_at?: string | null
          last_success_at?: string | null
          org_id?: string | null
          p95_latency_ms?: number | null
          retries?: number
          state?: string
          subscription_id?: string
          succeeded?: number
          success_rate?: number | null
          timeouts?: number
          total?: number
          updated_at?: string
          window_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "wh_endpoint_health_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: true
            referencedRelation: "wh_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      wh_event_defs: {
        Row: {
          category: string
          classification: string
          created_at: string
          description: string | null
          event_type: string
          payload_schema: Json
          retention_days: number
          status: string
          updated_at: string
          version: number
        }
        Insert: {
          category: string
          classification?: string
          created_at?: string
          description?: string | null
          event_type: string
          payload_schema?: Json
          retention_days?: number
          status?: string
          updated_at?: string
          version?: number
        }
        Update: {
          category?: string
          classification?: string
          created_at?: string
          description?: string | null
          event_type?: string
          payload_schema?: Json
          retention_days?: number
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      wh_events: {
        Row: {
          actor_id: string | null
          created_at: string
          data: Json
          dedup_key: string | null
          environment: string
          event_type: string
          event_version: number
          id: string
          metadata: Json
          occurred_at: string
          org_id: string | null
          request_id: string | null
          resource_id: string | null
          tenant_id: string | null
          trace_id: string | null
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          data?: Json
          dedup_key?: string | null
          environment?: string
          event_type: string
          event_version?: number
          id?: string
          metadata?: Json
          occurred_at?: string
          org_id?: string | null
          request_id?: string | null
          resource_id?: string | null
          tenant_id?: string | null
          trace_id?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          data?: Json
          dedup_key?: string | null
          environment?: string
          event_type?: string
          event_version?: number
          id?: string
          metadata?: Json
          occurred_at?: string
          org_id?: string | null
          request_id?: string | null
          resource_id?: string | null
          tenant_id?: string | null
          trace_id?: string | null
        }
        Relationships: []
      }
      wh_replay_requests: {
        Row: {
          created_at: string
          created_count: number
          delivery_id: string | null
          error: string | null
          event_id: string | null
          event_type: string | null
          from_ts: string | null
          id: string
          mode: string
          org_id: string | null
          requested_by: string | null
          status: string
          subscription_id: string | null
          to_ts: string | null
        }
        Insert: {
          created_at?: string
          created_count?: number
          delivery_id?: string | null
          error?: string | null
          event_id?: string | null
          event_type?: string | null
          from_ts?: string | null
          id?: string
          mode: string
          org_id?: string | null
          requested_by?: string | null
          status?: string
          subscription_id?: string | null
          to_ts?: string | null
        }
        Update: {
          created_at?: string
          created_count?: number
          delivery_id?: string | null
          error?: string | null
          event_id?: string | null
          event_type?: string | null
          from_ts?: string | null
          id?: string
          mode?: string
          org_id?: string | null
          requested_by?: string | null
          status?: string
          subscription_id?: string | null
          to_ts?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wh_replay_requests_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "wh_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      wh_subscription_secrets: {
        Row: {
          active: boolean
          created_at: string
          expires_at: string | null
          id: string
          key_version: number
          secret: string
          subscription_id: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          expires_at?: string | null
          id?: string
          key_version?: number
          secret: string
          subscription_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          expires_at?: string | null
          id?: string
          key_version?: number
          secret?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wh_subscription_secrets_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "wh_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      wh_subscriptions: {
        Row: {
          api_app_id: string | null
          backoff_base_ms: number
          backoff_max_ms: number
          concurrency_limit: number
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          environment: string
          event_types: string[]
          filters: Json
          id: string
          max_attempts: number
          name: string
          org_id: string | null
          paused_at: string | null
          payload_version: number
          priority: string
          rate_limit_per_minute: number
          status: string
          suspend_reason: string | null
          suspended_at: string | null
          tenant_id: string | null
          timeout_ms: number
          updated_at: string
          url: string
          verification_method: string
          verification_token: string | null
          verified_at: string | null
        }
        Insert: {
          api_app_id?: string | null
          backoff_base_ms?: number
          backoff_max_ms?: number
          concurrency_limit?: number
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          environment?: string
          event_types?: string[]
          filters?: Json
          id?: string
          max_attempts?: number
          name?: string
          org_id?: string | null
          paused_at?: string | null
          payload_version?: number
          priority?: string
          rate_limit_per_minute?: number
          status?: string
          suspend_reason?: string | null
          suspended_at?: string | null
          tenant_id?: string | null
          timeout_ms?: number
          updated_at?: string
          url: string
          verification_method?: string
          verification_token?: string | null
          verified_at?: string | null
        }
        Update: {
          api_app_id?: string | null
          backoff_base_ms?: number
          backoff_max_ms?: number
          concurrency_limit?: number
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          environment?: string
          event_types?: string[]
          filters?: Json
          id?: string
          max_attempts?: number
          name?: string
          org_id?: string | null
          paused_at?: string | null
          payload_version?: number
          priority?: string
          rate_limit_per_minute?: number
          status?: string
          suspend_reason?: string | null
          suspended_at?: string | null
          tenant_id?: string | null
          timeout_ms?: number
          updated_at?: string
          url?: string
          verification_method?: string
          verification_token?: string | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wh_subscriptions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_definitions: {
        Row: {
          active: boolean
          approval_rules: Json
          content_type: string
          created_at: string
          created_by: string | null
          id: string
          slug: string
          states: Json
          transitions: Json
          updated_at: string
          version: number
        }
        Insert: {
          active?: boolean
          approval_rules?: Json
          content_type: string
          created_at?: string
          created_by?: string | null
          id?: string
          slug: string
          states: Json
          transitions: Json
          updated_at?: string
          version?: number
        }
        Update: {
          active?: boolean
          approval_rules?: Json
          content_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          slug?: string
          states?: Json
          transitions?: Json
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      workflow_instances: {
        Row: {
          assigned_to: string | null
          created_at: string
          current_state: string
          definition_id: string
          due_at: string | null
          id: string
          initiated_by: string | null
          metadata: Json
          org_id: string | null
          target_id: string
          target_type: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          current_state: string
          definition_id: string
          due_at?: string | null
          id?: string
          initiated_by?: string | null
          metadata?: Json
          org_id?: string | null
          target_id: string
          target_type: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          current_state?: string
          definition_id?: string
          due_at?: string | null
          id?: string
          initiated_by?: string | null
          metadata?: Json
          org_id?: string | null
          target_id?: string
          target_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_instances_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "workflow_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_instances_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_transitions: {
        Row: {
          action: string
          actor_id: string | null
          from_state: string | null
          id: string
          instance_id: string
          occurred_at: string
          reason: string | null
          request_id: string | null
          to_state: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          from_state?: string | null
          id?: string
          instance_id: string
          occurred_at?: string
          reason?: string | null
          request_id?: string | null
          to_state: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          from_state?: string | null
          id?: string
          instance_id?: string
          occurred_at?: string
          reason?: string | null
          request_id?: string | null
          to_state?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_transitions_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "workflow_instances"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          created_at: string | null
          id: string
          invite_expires_at: string | null
          invite_token: string | null
          invited_by: string | null
          invited_email: string | null
          role: string
          status: string
          user_id: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          invite_expires_at?: string | null
          invite_token?: string | null
          invited_by?: string | null
          invited_email?: string | null
          role?: string
          status?: string
          user_id?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          invite_expires_at?: string | null
          invite_token?: string | null
          invited_by?: string | null
          invited_email?: string | null
          role?: string
          status?: string
          user_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          created_at: string | null
          deleted_at: string | null
          id: string
          name: string
          org_id: string | null
          owner_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string | null
          deleted_at?: string | null
          id?: string
          name: string
          org_id?: string | null
          owner_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string | null
          deleted_at?: string | null
          id?: string
          name?: string
          org_id?: string | null
          owner_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspaces_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      blog_post_like_counts: {
        Row: {
          like_count: number | null
          post_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      dead_letter_events: {
        Row: {
          attempts: number | null
          created_at: string | null
          id: string | null
          last_error: string | null
          last_failed_at: string | null
          max_attempts: number | null
          name: string | null
          source: string | null
          version: number | null
        }
        Relationships: []
      }
      listing_review_stats: {
        Row: {
          avg_rating: number | null
          listing_id: string | null
          review_count: number | null
        }
        Relationships: [
          {
            foreignKeyName: "listing_reviews_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "marketplace_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants_public: {
        Row: {
          created_at: string | null
          id: string | null
          name: string | null
          slug: string | null
          status: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string | null
          name?: string | null
          slug?: string | null
          status?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string | null
          name?: string | null
          slug?: string | null
          status?: string | null
        }
        Relationships: []
      }
      tool_ratings_public: {
        Row: {
          created_at: string | null
          id: string | null
          rating: number | null
          review: string | null
          tool_id: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string | null
          rating?: number | null
          review?: string | null
          tool_id?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string | null
          rating?: number | null
          review?: string | null
          tool_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tool_ratings_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_workspace_invite: { Args: { _token: string }; Returns: string }
      admin_set_user_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: undefined
      }
      admin_set_user_suspended: {
        Args: { _suspended: boolean; _user_id: string }
        Returns: undefined
      }
      ai_runs_last_24h: { Args: { _user_id: string }; Returns: number }
      approve_developer_application: {
        Args: { p_app_id: string; p_notes?: string }
        Returns: undefined
      }
      archive_old_audit_logs: {
        Args: { _older_than_days?: number }
        Returns: number
      }
      assign_tool_to_category: {
        Args: { _category_id: string; _is_primary?: boolean; _tool_id: string }
        Returns: {
          category_id: string
          created_at: string
          created_by: string | null
          entity_id: string
          entity_type: string
          id: string
          is_primary: boolean
          metadata: Json
          updated_at: string
          weight: number
        }
        SetofOptions: {
          from: "*"
          to: "category_assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      authz_active_break_glass: {
        Args: never
        Returns: {
          created_at: string
          expires_at: string
          granted_by: string
          id: string
          reason: string
          scope_id: string
          scope_type: string
          user_id: string
        }[]
      }
      authz_assign_role: {
        Args: {
          _justification?: string
          _org_id?: string
          _principal: string
          _role_id: string
          _scope_id?: string
          _scope_type?: Database["public"]["Enums"]["authz_scope_type"]
          _valid_until?: string
        }
        Returns: string
      }
      authz_current_can: {
        Args: { _perm: string; _resource?: Json }
        Returns: boolean
      }
      authz_expire_break_glass: { Args: never; Returns: number }
      authz_expire_role_bindings: { Args: never; Returns: number }
      authz_has_permission: {
        Args: { _ctx?: Json; _perm: string; _resource?: Json; _user: string }
        Returns: boolean
      }
      authz_list_permissions: {
        Args: { _scope?: Json; _user: string }
        Returns: string[]
      }
      authz_metrics_can_view: { Args: never; Returns: boolean }
      authz_metrics_daily_timeseries: {
        Args: { _days?: number }
        Returns: {
          day: string
          denies: number
          permits: number
        }[]
      }
      authz_metrics_summary: { Args: never; Returns: Json }
      authz_metrics_top_actors: {
        Args: { _limit?: number }
        Returns: {
          actor_id: string
          decisions: number
          denies: number
        }[]
      }
      authz_metrics_top_denies: {
        Args: { _limit?: number }
        Returns: {
          deny_count: number
          last_seen: string
          permission: string
        }[]
      }
      authz_prune_decision_cache: { Args: never; Returns: number }
      authz_prune_decision_log: {
        Args: { _retain_days?: number }
        Returns: number
      }
      authz_rebuild_effective_permissions: {
        Args: { _principal: string }
        Returns: number
      }
      authz_revoke_role: { Args: { _binding_id: string }; Returns: boolean }
      check_and_consume_ai_budget: {
        Args: { _credits?: number; _tenant_id: string; _tool_slug: string }
        Returns: Json
      }
      check_and_consume_execution_quota: {
        Args: {
          _cost?: number
          _monthly_limit?: number
          _tenant_id: string
          _tool_slug: string
          _user_id: string
        }
        Returns: Json
      }
      check_rate_limit: {
        Args: { _bucket: string; _limit: number; _window_seconds?: number }
        Returns: boolean
      }
      claim_ai_workflow_jobs: {
        Args: { _lease_seconds?: number; _limit?: number; _worker_id: string }
        Returns: {
          attempts: number
          available_at: string
          created_at: string
          id: string
          last_error: string | null
          lease_expires_at: string | null
          max_attempts: number
          priority: number
          run_id: string
          status: string
          step_id: string
          worker_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "ai_workflow_queue"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_billing_webhook_event: {
        Args: {
          _event_type: string
          _external_event_id: string
          _payload: Json
          _provider: string
        }
        Returns: {
          already_processed: boolean
          id: string
        }[]
      }
      claim_execution_jobs: {
        Args: {
          _batch?: number
          _lease_seconds?: number
          _queues?: string[]
          _worker_id: string
        }
        Returns: {
          attempt: number
          available_at: string
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          execution_id: string
          id: string
          last_error: Json | null
          payload: Json
          priority: Database["public"]["Enums"]["execution_priority"]
          queue: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "execution_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_idempotency_key: {
        Args: {
          _key: string
          _request_hash?: string
          _scope: string
          _ttl_seconds?: number
          _user_id?: string
        }
        Returns: {
          claimed: boolean
          response: Json
          status: string
        }[]
      }
      claim_notif_jobs: {
        Args: { _limit?: number; _worker?: string }
        Returns: {
          attempts: number
          channel: Database["public"]["Enums"]["notif_channel"]
          created_at: string
          delivery_id: string | null
          id: string
          idempotency_key: string | null
          last_error: string | null
          locked_at: string | null
          locked_by: string | null
          max_attempts: number
          message_id: string | null
          payload: Json
          priority: Database["public"]["Enums"]["notif_priority"]
          queue_name: string
          run_after: string
          status: string
          timeout_seconds: number
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "notif_queue"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_outbox_batch: {
        Args: { _limit?: number }
        Returns: {
          aggregate_id: string | null
          aggregate_type: string | null
          attempts: number
          created_at: string
          dispatched_at: string | null
          id: string
          last_error: string | null
          max_attempts: number
          next_attempt_at: string
          org_id: string | null
          payload: Json
          schema_version: number
          status: string
          topic: string
          updated_at: string
          workspace_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "outbox_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_webhook_delivery_batch: {
        Args: { _limit?: number }
        Returns: {
          attempts: number
          created_at: string
          delivered_at: string | null
          event: string
          id: string
          last_error: string | null
          max_attempts: number
          next_retry_at: string | null
          payload: Json
          response_body: string | null
          response_status: number | null
          status: string
          webhook_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "webhook_deliveries"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      cleanup_expired_execution_artifacts: { Args: never; Returns: number }
      complete_idempotency_key: {
        Args: {
          _key: string
          _response: Json
          _scope: string
          _status?: string
        }
        Returns: undefined
      }
      compute_developer_payouts: {
        Args: { p_period_end: string; p_period_start: string }
        Returns: string
      }
      confirm_newsletter: { Args: { _token: string }; Returns: Json }
      consume_unsubscribe_token: {
        Args: { _token: string }
        Returns: {
          category: string
          user_id: string
        }[]
      }
      create_oauth_app: {
        Args: {
          _description?: string
          _homepage_url?: string
          _name: string
          _redirect_uris?: string[]
          _scopes?: string[]
        }
        Returns: {
          client_id: string
          client_secret: string
          id: string
        }[]
      }
      crm_is_manager: { Args: never; Returns: boolean }
      crm_is_staff: { Args: never; Returns: boolean }
      cs_is_admin: { Args: { _user_id: string }; Returns: boolean }
      cs_is_agent: { Args: { _user_id: string }; Returns: boolean }
      cs_support_metrics: { Args: { _since?: string }; Returns: Json }
      current_tenant_id: { Args: never; Returns: string }
      db_table_stats: {
        Args: never
        Returns: {
          estimated_rows: number
          table_name: string
          total_bytes: number
          total_pretty: string
        }[]
      }
      debit_ai_credits: {
        Args: {
          _amount: number
          _reason: string
          _ref_id?: string
          _user_id: string
        }
        Returns: number
      }
      emit_service_event: {
        Args: {
          _actor_id?: string
          _aggregate_id?: string
          _aggregate_type?: string
          _event_name: string
          _payload?: Json
        }
        Returns: string
      }
      enqueue_outbox: {
        Args: {
          _aggregate_id?: string
          _aggregate_type?: string
          _payload?: Json
          _topic: string
        }
        Returns: string
      }
      enqueue_webhook_deliveries_from_outbox: {
        Args: { _limit?: number }
        Returns: {
          deliveries_queued: number
          processed: number
        }[]
      }
      evaluate_flag: {
        Args: { _key: string; _user_id?: string; _workspace_id?: string }
        Returns: boolean
      }
      execution_cache_get: {
        Args: { _cache_key: string }
        Returns: {
          expires_at: string
          result: Json
          result_ref: string
        }[]
      }
      execution_cache_put: {
        Args: {
          _cache_key: string
          _input_hash: string
          _params_hash: string
          _result: Json
          _result_ref: string
          _tenant_id: string
          _tool_slug: string
          _tool_version: string
          _ttl_seconds?: number
        }
        Returns: undefined
      }
      finish_analytics_rollup_job: {
        Args: { _error?: string; _id: string; _rows?: number }
        Returns: undefined
      }
      finish_search_reindex_job: {
        Args: { _error?: string; _id: string; _rows?: number }
        Returns: undefined
      }
      flush_webhook_digests: {
        Args: never
        Returns: {
          events_bundled: number
          flushed: number
        }[]
      }
      get_category_path: {
        Args: { _node_id: string }
        Returns: {
          depth: number
          display_name: string
          id: string
          slug: string
        }[]
      }
      get_category_tree: {
        Args: { _taxonomy_code?: string }
        Returns: {
          child_count: number
          color: string
          depth: number
          display_name: string
          emoji: string
          icon: string
          id: string
          is_featured: boolean
          parent_id: string
          path: string
          short_description: string
          slug: string
          sort_order: number
          status: Database["public"]["Enums"]["category_status"]
          visibility: Database["public"]["Enums"]["category_visibility"]
        }[]
      }
      get_community_leaderboard: {
        Args: { _limit?: number }
        Returns: {
          avatar_url: string
          badge_count: number
          full_name: string
          points: number
          rank: number
          trust_level: number
          user_id: string
        }[]
      }
      get_config: { Args: { _key: string }; Returns: Json }
      get_env_config: {
        Args: { _environment?: string; _key: string }
        Returns: Json
      }
      get_my_oauth_events: {
        Args: { _limit?: number }
        Returns: {
          action: string
          created_at: string
          diff: Json
          entity_id: string
          entity_type: string
          id: string
        }[]
      }
      get_public_config: { Args: { _key: string }; Returns: Json }
      get_public_profile: { Args: { _user_id: string }; Returns: Json }
      get_public_status_snapshot: { Args: never; Returns: Json }
      get_trending_categories: {
        Args: { _days?: number; _limit?: number }
        Returns: {
          ai_uses: number
          avg_ctr: number
          category_id: string
          display_name: string
          path: string
          slug: string
          total_clicks: number
          total_views: number
          trend_score: number
        }[]
      }
      get_underperforming_categories: {
        Args: { _days?: number; _limit?: number }
        Returns: {
          avg_ctr: number
          category_id: string
          display_name: string
          path: string
          slug: string
          total_clicks: number
          total_views: number
        }[]
      }
      get_workspace_invite: {
        Args: { _token: string }
        Returns: {
          id: string
          invite_expires_at: string
          invited_email: string
          role: string
          status: string
          workspace_id: string
        }[]
      }
      grant_ai_credits: {
        Args: {
          _amount: number
          _reason: string
          _ref_id?: string
          _user_id: string
        }
        Returns: number
      }
      has_api_scope: {
        Args: { _key_id: string; _slug: string }
        Returns: boolean
      }
      has_org_role: {
        Args: {
          _org: string
          _role: Database["public"]["Enums"]["org_role"]
          _user: string
        }
        Returns: boolean
      }
      has_permission: {
        Args: { _slug: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_ai_credits: {
        Args: { _delta: number; _user_id: string }
        Returns: undefined
      }
      increment_tool_usage: { Args: { _tool_slug: string }; Returns: undefined }
      is_org_admin: { Args: { _org: string; _user: string }; Returns: boolean }
      is_org_member: { Args: { _org: string; _user: string }; Returns: boolean }
      is_same_tenant: { Args: { _tenant_id: string }; Returns: boolean }
      is_workspace_member: {
        Args: { _user_id: string; _workspace_id: string }
        Returns: boolean
      }
      list_env_configs: {
        Args: { _environment?: string }
        Returns: {
          category: string
          key: string
          resolved_from: string
          value: Json
          value_type: string
        }[]
      }
      log_audit: {
        Args: {
          _action: string
          _diff?: Json
          _entity_id?: string
          _entity_type?: string
        }
        Returns: string
      }
      log_search_click: {
        Args: {
          _document_id: string
          _position: number
          _query_hash: string
          _session_hash?: string
        }
        Returns: string
      }
      log_search_query:
        | {
            Args: { _q: string; _results: number; _session?: string }
            Returns: string
          }
        | {
            Args: {
              _filters?: Json
              _query_hash: string
              _query_text?: string
              _results_count?: number
              _session_hash?: string
            }
            Returns: string
          }
      mark_execution_job_failure: {
        Args: { _error: Json; _job_id: string; _max_attempts?: number }
        Returns: undefined
      }
      mark_execution_job_success: {
        Args: { _job_id: string; _result_ref?: string }
        Returns: undefined
      }
      mark_notification_dispatch_failed: {
        Args: { _error: string; _id: string }
        Returns: undefined
      }
      mark_notification_dispatch_success: {
        Args: { _id: string }
        Returns: undefined
      }
      mark_outbox_dispatched: { Args: { _id: string }; Returns: undefined }
      mark_outbox_failed: {
        Args: { _error: string; _id: string }
        Returns: undefined
      }
      mark_webhook_delivery_failed: {
        Args: { _error: string; _id: string; _response_status?: number }
        Returns: undefined
      }
      mark_webhook_delivery_success: {
        Args: { _id: string; _response_body: string; _response_status: number }
        Returns: undefined
      }
      match_ai_knowledge: {
        Args: { p_collection_id: string; p_query: string; p_top_k?: number }
        Returns: {
          content: string
          id: string
          metadata: Json
          similarity: number
          source_id: string
          source_title: string
        }[]
      }
      mon_bump_telemetry_volume: {
        Args: {
          _bytes: number
          _day: string
          _environment: string
          _event_count: number
          _service_slug: string
          _signal: string
        }
        Returns: undefined
      }
      move_node: {
        Args: { _new_parent_id: string; _node_id: string }
        Returns: {
          archived_at: string | null
          banner_image: string | null
          brand_assets: Json
          color: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          depth: number
          display_name: string
          emoji: string | null
          full_description: string | null
          icon: string | null
          icon_library: string | null
          id: string
          internal_name: string
          is_featured: boolean
          is_system: boolean
          keywords: string[]
          metadata: Json
          parent_id: string | null
          path: string
          published_at: string | null
          search_tsv: unknown
          seo: Json
          short_description: string | null
          slug: string
          sort_mode: Database["public"]["Enums"]["category_sort_mode"]
          sort_order: number
          sort_weight: number
          status: Database["public"]["Enums"]["category_status"]
          summary: string | null
          taxonomy_id: string
          tenant_id: string | null
          thumbnail: string | null
          updated_at: string
          updated_by: string | null
          version: number
          visibility: Database["public"]["Enums"]["category_visibility"]
        }
        SetofOptions: {
          from: "*"
          to: "category_nodes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      notif_unread_count: { Args: never; Returns: number }
      page_vitals_daily: {
        Args: { _from?: string; _to?: string }
        Returns: {
          day: string
          metric: string
          p50: number
          p75: number
          p95: number
          path: string
          poor_ratio: number
          samples: number
        }[]
      }
      pay_can_read_org: { Args: { _org: string }; Returns: boolean }
      pay_claim_operation: {
        Args: {
          _actor?: string
          _fingerprint: string
          _key: string
          _lock_seconds?: number
          _operation: string
          _org?: string
          _provider?: string
        }
        Returns: {
          op_id: string
          outcome: string
          payment_id: string
          response: Json
        }[]
      }
      pay_claim_provider_events: {
        Args: { _limit?: number }
        Returns: {
          api_version: string | null
          attempts: number
          canonical_payload: Json | null
          canonical_type: string | null
          created_at: string
          error: string | null
          event_timestamp: string | null
          event_type: string
          external_event_id: string
          id: string
          next_retry_at: string | null
          payment_id: string | null
          processed_at: string | null
          provider_account_id: string | null
          provider_id: string
          raw_headers: Json
          raw_payload: Json
          received_at: string
          signature_scheme: string | null
          signature_valid: boolean
          state: Database["public"]["Enums"]["pay_event_state"]
        }[]
        SetofOptions: {
          from: "*"
          to: "pay_provider_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      pay_complete_operation: {
        Args: {
          _error?: Json
          _op: string
          _payment?: string
          _provider_request_id?: string
          _response?: Json
          _state: string
        }
        Returns: undefined
      }
      pay_is_platform_admin: { Args: never; Returns: boolean }
      pay_post_ledger_entry: {
        Args: {
          _amount_minor: number
          _currency: string
          _description?: string
          _effective_at?: string
          _idempotency_key: string
          _kind: string
          _lines: Json
          _org?: string
          _payment?: string
          _refund?: string
          _reverses?: string
          _settlement?: string
          _transaction?: string
        }
        Returns: string
      }
      pay_record_provider_event: {
        Args: {
          _account?: string
          _api_version?: string
          _event_timestamp?: string
          _event_type: string
          _external_id: string
          _headers: Json
          _payload: Json
          _provider: string
          _signature_scheme: string
          _signature_valid: boolean
        }
        Returns: {
          event_id: string
          is_new: boolean
        }[]
      }
      purge_idempotency_expired: { Args: never; Returns: number }
      purge_old_api_request_logs: {
        Args: { _older_than_days?: number }
        Returns: number
      }
      purge_old_error_reports: {
        Args: { _older_than_days?: number }
        Returns: number
      }
      purge_old_events: { Args: { _older_than_days?: number }; Returns: number }
      purge_old_page_views: {
        Args: { _older_than_days?: number }
        Returns: number
      }
      purge_old_service_logs: {
        Args: { _older_than_days?: number }
        Returns: number
      }
      purge_outbox_dispatched: {
        Args: { _older_than_days?: number }
        Returns: number
      }
      purge_rate_limit_stale: {
        Args: { _older_than_hours?: number }
        Returns: number
      }
      recent_critical_errors: {
        Args: { _limit?: number }
        Returns: {
          count: number
          fingerprint: string
          first_seen_at: string
          id: string
          last_seen_at: string
          message: string
          resolved: boolean
          service: string
        }[]
      }
      reclaim_stale_execution_jobs: { Args: never; Returns: number }
      record_oauth_app_usage: {
        Args: {
          _api_calls?: number
          _app_id: string
          _authorizations?: number
          _errors?: number
          _token_exchanges?: number
        }
        Returns: undefined
      }
      record_usage: {
        Args: { _feature_slug: string; _metadata?: Json; _quantity?: number }
        Returns: string
      }
      recover_ai_workflow_leases: { Args: never; Returns: number }
      redeem_referral: { Args: { _code: string }; Returns: Json }
      redrive_outbox_event: {
        Args: { _id: string }
        Returns: {
          aggregate_id: string | null
          aggregate_type: string | null
          attempts: number
          created_at: string
          dispatched_at: string | null
          id: string
          last_error: string | null
          max_attempts: number
          next_attempt_at: string
          org_id: string | null
          payload: Json
          schema_version: number
          status: string
          topic: string
          updated_at: string
          workspace_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "outbox_events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      redrive_webhook_delivery: {
        Args: { _id: string }
        Returns: {
          attempts: number
          created_at: string
          delivered_at: string | null
          event: string
          id: string
          last_error: string | null
          max_attempts: number
          next_retry_at: string | null
          payload: Json
          response_body: string | null
          response_status: number | null
          status: string
          webhook_id: string
        }
        SetofOptions: {
          from: "*"
          to: "webhook_deliveries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      refresh_tool_metrics_daily: { Args: { _days?: number }; Returns: number }
      refresh_tool_metrics_daily_system: {
        Args: { _days?: number }
        Returns: number
      }
      reject_developer_application: {
        Args: { p_app_id: string; p_notes?: string; p_status?: string }
        Returns: undefined
      }
      reorder_siblings: {
        Args: { _ordered_ids: string[]; _parent_id: string }
        Returns: number
      }
      replay_webhook_delivery:
        | { Args: { _delivery_id: string }; Returns: string }
        | {
            Args: { _actor?: string; _id: string }
            Returns: {
              attempts: number
              created_at: string
              delivered_at: string | null
              event: string
              id: string
              last_error: string | null
              max_attempts: number
              next_retry_at: string | null
              payload: Json
              response_body: string | null
              response_status: number | null
              status: string
              webhook_id: string
            }
            SetofOptions: {
              from: "*"
              to: "webhook_deliveries"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      report_client_error: {
        Args: {
          _fingerprint: string
          _message: string
          _metadata?: Json
          _stack?: string
        }
        Returns: undefined
      }
      rollup_category_analytics: {
        Args: { _day?: string }
        Returns: {
          rolled: number
        }[]
      }
      rollup_events_daily: { Args: { target_day?: string }; Returns: undefined }
      rollup_page_views_daily: {
        Args: { target_day?: string }
        Returns: undefined
      }
      rollup_tool_usage_daily: {
        Args: { target_day?: string }
        Returns: undefined
      }
      rotate_oauth_app_secret: {
        Args: { _app_id: string }
        Returns: {
          client_secret: string
        }[]
      }
      rotate_refresh_token: {
        Args: {
          _ip: unknown
          _new_hash: string
          _old_hash: string
          _ttl_seconds: number
          _ua: string
        }
        Returns: string
      }
      run_data_retention: { Args: never; Returns: Json }
      run_rls_self_test: {
        Args: never
        Returns: {
          detail: string
          passed: boolean
          test_name: string
        }[]
      }
      run_rls_self_test_service: { Args: never; Returns: undefined }
      search_categories: {
        Args: { _limit?: number; _query: string; _taxonomy_code?: string }
        Returns: {
          depth: number
          display_name: string
          id: string
          path: string
          rank: number
          short_description: string
          slug: string
        }[]
      }
      search_ctr: {
        Args: { _limit?: number; _since?: string }
        Returns: {
          clicks: number
          ctr: number
          query_hash: string
          searches: number
        }[]
      }
      search_query: {
        Args: { _kind?: string; _limit?: number; _offset?: number; _q: string }
        Returns: {
          excerpt: string
          id: string
          kind: string
          popularity: number
          score: number
          slug: string
          tags: string[]
          title: string
          url: string
        }[]
      }
      sec_append_audit: {
        Args: {
          _action: string
          _actor_id?: string
          _event_id?: string
          _payload?: Json
        }
        Returns: number
      }
      sec_verify_audit_chain: {
        Args: { _limit?: number }
        Returns: {
          broken_seq: number
          checked: number
        }[]
      }
      seo_count_redirect_hit: { Args: { _source: string }; Returns: undefined }
      seo_health_snapshot: { Args: never; Returns: Json }
      seo_is_editor: { Args: never; Returns: boolean }
      seo_resolve_redirect: {
        Args: { _path: string }
        Returns: {
          hops: number
          status_code: number
          target_path: string
        }[]
      }
      session_is_aal2: { Args: never; Returns: boolean }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      start_analytics_rollup_job: {
        Args: { _from: string; _job_name: string; _to: string }
        Returns: string
      }
      start_search_reindex_job: {
        Args: { _from?: string; _job_name: string; _to?: string }
        Returns: string
      }
      subscribe_newsletter: {
        Args: { _email: string; _source?: string }
        Returns: Json
      }
      top_search_queries: {
        Args: { _limit?: number; _since?: string }
        Returns: {
          avg_results: number
          query_hash: string
          sample_text: string
          searches: number
          zero_result_ratio: number
        }[]
      }
      track_apply_retention: { Args: never; Returns: number }
      track_close_stale_sessions: {
        Args: { p_timeout_minutes?: number }
        Returns: number
      }
      track_experiment_stats: {
        Args: { p_experiment_key: string }
        Returns: {
          conversion_rate: number
          conversions: number
          exposures: number
          lift: number
          significant: boolean
          std_error: number
          variant: string
          z_score: number
        }[]
      }
      unsubscribe_newsletter: { Args: { _token: string }; Returns: Json }
      user_workspace_ids: { Args: { _user_id: string }; Returns: string[] }
      verify_api_key: {
        Args: { _key_hash: string }
        Returns: {
          id: string
          rate_limit_per_min: number
          scopes: string[]
          user_id: string
        }[]
      }
      wh_claim_deliveries: {
        Args: { _limit?: number; _worker?: string }
        Returns: {
          attempt: number
          created_at: string
          delivered_at: string | null
          error_class: string | null
          event_id: string
          event_type: string
          http_status: number | null
          id: string
          idempotency_key: string
          last_error: string | null
          latency_ms: number | null
          locked_at: string | null
          locked_by: string | null
          max_attempts: number
          next_attempt_at: string
          org_id: string | null
          priority: number
          queue: string
          replay_of: string | null
          replay_request_id: string | null
          status: string
          subscription_id: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "wh_deliveries"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      wh_cleanup: {
        Args: never
        Returns: {
          attempts_deleted: number
          deliveries_deleted: number
          events_deleted: number
        }[]
      }
      wh_dashboard_metrics: {
        Args: { _hours?: number; _org: string }
        Returns: Json
      }
      wh_event_matches: {
        Args: {
          _event: Database["public"]["Tables"]["wh_events"]["Row"]
          _filters: Json
        }
        Returns: boolean
      }
      wh_is_org_admin: { Args: { _org: string }; Returns: boolean }
      wh_is_org_member: { Args: { _org: string }; Returns: boolean }
      wh_publish_event: {
        Args: {
          _actor_id?: string
          _data?: Json
          _dedup_key?: string
          _environment?: string
          _event_type: string
          _metadata?: Json
          _org_id?: string
          _request_id?: string
          _resource_id?: string
          _tenant_id?: string
          _trace_id?: string
        }
        Returns: {
          deliveries: number
          event_id: string
        }[]
      }
      wh_recompute_endpoint_health: {
        Args: never
        Returns: {
          evaluated: number
          suspended: number
        }[]
      }
      wh_record_attempt: {
        Args: {
          _delivery_id: string
          _error?: string
          _error_class?: string
          _http_status: number
          _latency_ms: number
          _response_snippet?: string
          _retry_after_s?: number
        }
        Returns: {
          attempt: number
          created_at: string
          delivered_at: string | null
          error_class: string | null
          event_id: string
          event_type: string
          http_status: number | null
          id: string
          idempotency_key: string
          last_error: string | null
          latency_ms: number | null
          locked_at: string | null
          locked_by: string | null
          max_attempts: number
          next_attempt_at: string
          org_id: string | null
          priority: number
          queue: string
          replay_of: string | null
          replay_request_id: string | null
          status: string
          subscription_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "wh_deliveries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      wh_replay: {
        Args: {
          _actor?: string
          _delivery_id?: string
          _event_id?: string
          _event_type?: string
          _from_ts?: string
          _limit?: number
          _mode: string
          _org_id?: string
          _subscription_id?: string
          _to_ts?: string
        }
        Returns: {
          created_at: string
          created_count: number
          delivery_id: string | null
          error: string | null
          event_id: string | null
          event_type: string | null
          from_ts: string | null
          id: string
          mode: string
          org_id: string | null
          requested_by: string | null
          status: string
          subscription_id: string | null
          to_ts: string | null
        }
        SetofOptions: {
          from: "*"
          to: "wh_replay_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      workflow_transition: {
        Args: {
          _action: string
          _instance_id: string
          _reason?: string
          _request_id?: string
        }
        Returns: string
      }
      workspace_seat_limit: { Args: { _workspace_id: string }; Returns: number }
      workspace_seat_usage: { Args: { _workspace_id: string }; Returns: number }
    }
    Enums: {
      app_role:
        | "admin"
        | "moderator"
        | "user"
        | "super_admin"
        | "manager"
        | "editor"
        | "author"
        | "support"
        | "developer"
        | "billing_manager"
        | "marketing_manager"
        | "ai_manager"
        | "premium_user"
        | "enterprise"
        | "content_editor"
        | "seo_specialist"
        | "growth_marketing"
        | "developer_partner"
        | "subscriber_free"
        | "subscriber_pro"
        | "subscriber_team"
      authz_break_glass_status:
        | "requested"
        | "approved"
        | "active"
        | "expired"
        | "revoked"
        | "denied"
      authz_classification:
        | "public"
        | "internal"
        | "confidential"
        | "restricted"
        | "secret"
      authz_effect: "allow" | "deny"
      authz_ownership_role:
        | "owner"
        | "co_owner"
        | "editor"
        | "viewer"
        | "delegate"
      authz_principal_type: "user" | "group" | "service_account"
      authz_scope_type:
        | "global"
        | "org"
        | "workspace"
        | "team"
        | "department"
        | "resource"
      category_permission_action: "view" | "edit" | "delete" | "publish"
      category_permission_effect: "allow" | "deny"
      category_permission_subject:
        | "role"
        | "user"
        | "team"
        | "organization"
        | "tenant"
      category_sort_mode:
        | "manual"
        | "alphabetical"
        | "popularity"
        | "newest"
        | "updated"
        | "ai"
        | "featured"
        | "trending"
        | "custom"
        | "weighted"
      category_status: "draft" | "published" | "archived"
      category_visibility:
        | "public"
        | "private"
        | "organization"
        | "team"
        | "internal"
        | "hidden"
        | "beta"
        | "experimental"
        | "archived"
      execution_artifact_kind: "input" | "output" | "intermediate" | "log"
      execution_priority: "realtime" | "high" | "normal" | "low" | "batch"
      execution_status:
        | "queued"
        | "validating"
        | "running"
        | "succeeded"
        | "failed"
        | "canceled"
        | "timed_out"
        | "dead_lettered"
      file_permission_role: "owner" | "editor" | "viewer" | "commenter"
      file_principal_type: "user" | "workspace" | "team" | "role" | "public"
      file_status:
        | "uploading"
        | "active"
        | "quarantined"
        | "archived"
        | "deleted"
      file_virus_status: "pending" | "clean" | "infected" | "error" | "skipped"
      file_visibility: "private" | "workspace" | "public" | "shared"
      notif_channel:
        | "email"
        | "sms"
        | "push"
        | "inapp"
        | "slack"
        | "discord"
        | "webhook"
      notif_failure_class:
        | "temporary"
        | "permanent"
        | "provider"
        | "rate_limit"
        | "validation"
        | "suppressed"
      notif_lifecycle: "draft" | "published" | "archived"
      notif_priority: "critical" | "high" | "normal" | "low"
      notif_status:
        | "queued"
        | "processing"
        | "sent"
        | "delivered"
        | "failed"
        | "retrying"
        | "cancelled"
        | "suppressed"
        | "bounced"
        | "deferred"
      org_role: "owner" | "editor" | "viewer" | "admin" | "member"
      pay_env: "sandbox" | "live"
      pay_event_state:
        | "received"
        | "verified"
        | "rejected"
        | "normalized"
        | "processed"
        | "failed"
        | "ignored"
      pay_fraud_action:
        | "block_transaction"
        | "require_authentication"
        | "require_manual_review"
        | "hold_payment"
        | "cancel_transaction"
        | "flag_customer"
        | "restrict_account"
        | "release_hold"
      pay_ledger_side: "debit" | "credit"
      pay_provider_kind: "stripe" | "paddle" | "paypal" | "manual"
      pay_recon_severity: "info" | "warning" | "critical"
      pay_refund_status: "pending" | "succeeded" | "failed" | "cancelled"
      pay_risk_decision: "approve" | "review" | "challenge" | "decline"
      pay_risk_level: "low" | "medium" | "high" | "critical"
      pay_status:
        | "created"
        | "pending"
        | "requires_action"
        | "authorized"
        | "capturing"
        | "captured"
        | "failed"
        | "cancelled"
        | "partially_refunded"
        | "refunded"
        | "disputed"
        | "chargeback"
      pay_txn_kind:
        | "authorization"
        | "capture"
        | "sale"
        | "refund"
        | "partial_refund"
        | "void"
        | "chargeback"
        | "chargeback_reversal"
        | "fee"
        | "payout"
        | "adjustment"
      search_doc_kind:
        | "tool"
        | "blog_post"
        | "doc_page"
        | "changelog_entry"
        | "collection"
        | "developer"
      sec_severity: "info" | "low" | "medium" | "high" | "critical"
      sec_status:
        | "open"
        | "investigating"
        | "contained"
        | "resolved"
        | "false_positive"
      taxonomy_kind:
        | "tool"
        | "content"
        | "ai"
        | "doc"
        | "blog"
        | "api"
        | "marketplace"
        | "internal"
        | "system"
        | "custom"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "admin",
        "moderator",
        "user",
        "super_admin",
        "manager",
        "editor",
        "author",
        "support",
        "developer",
        "billing_manager",
        "marketing_manager",
        "ai_manager",
        "premium_user",
        "enterprise",
        "content_editor",
        "seo_specialist",
        "growth_marketing",
        "developer_partner",
        "subscriber_free",
        "subscriber_pro",
        "subscriber_team",
      ],
      authz_break_glass_status: [
        "requested",
        "approved",
        "active",
        "expired",
        "revoked",
        "denied",
      ],
      authz_classification: [
        "public",
        "internal",
        "confidential",
        "restricted",
        "secret",
      ],
      authz_effect: ["allow", "deny"],
      authz_ownership_role: [
        "owner",
        "co_owner",
        "editor",
        "viewer",
        "delegate",
      ],
      authz_principal_type: ["user", "group", "service_account"],
      authz_scope_type: [
        "global",
        "org",
        "workspace",
        "team",
        "department",
        "resource",
      ],
      category_permission_action: ["view", "edit", "delete", "publish"],
      category_permission_effect: ["allow", "deny"],
      category_permission_subject: [
        "role",
        "user",
        "team",
        "organization",
        "tenant",
      ],
      category_sort_mode: [
        "manual",
        "alphabetical",
        "popularity",
        "newest",
        "updated",
        "ai",
        "featured",
        "trending",
        "custom",
        "weighted",
      ],
      category_status: ["draft", "published", "archived"],
      category_visibility: [
        "public",
        "private",
        "organization",
        "team",
        "internal",
        "hidden",
        "beta",
        "experimental",
        "archived",
      ],
      execution_artifact_kind: ["input", "output", "intermediate", "log"],
      execution_priority: ["realtime", "high", "normal", "low", "batch"],
      execution_status: [
        "queued",
        "validating",
        "running",
        "succeeded",
        "failed",
        "canceled",
        "timed_out",
        "dead_lettered",
      ],
      file_permission_role: ["owner", "editor", "viewer", "commenter"],
      file_principal_type: ["user", "workspace", "team", "role", "public"],
      file_status: [
        "uploading",
        "active",
        "quarantined",
        "archived",
        "deleted",
      ],
      file_virus_status: ["pending", "clean", "infected", "error", "skipped"],
      file_visibility: ["private", "workspace", "public", "shared"],
      notif_channel: [
        "email",
        "sms",
        "push",
        "inapp",
        "slack",
        "discord",
        "webhook",
      ],
      notif_failure_class: [
        "temporary",
        "permanent",
        "provider",
        "rate_limit",
        "validation",
        "suppressed",
      ],
      notif_lifecycle: ["draft", "published", "archived"],
      notif_priority: ["critical", "high", "normal", "low"],
      notif_status: [
        "queued",
        "processing",
        "sent",
        "delivered",
        "failed",
        "retrying",
        "cancelled",
        "suppressed",
        "bounced",
        "deferred",
      ],
      org_role: ["owner", "editor", "viewer", "admin", "member"],
      pay_env: ["sandbox", "live"],
      pay_event_state: [
        "received",
        "verified",
        "rejected",
        "normalized",
        "processed",
        "failed",
        "ignored",
      ],
      pay_fraud_action: [
        "block_transaction",
        "require_authentication",
        "require_manual_review",
        "hold_payment",
        "cancel_transaction",
        "flag_customer",
        "restrict_account",
        "release_hold",
      ],
      pay_ledger_side: ["debit", "credit"],
      pay_provider_kind: ["stripe", "paddle", "paypal", "manual"],
      pay_recon_severity: ["info", "warning", "critical"],
      pay_refund_status: ["pending", "succeeded", "failed", "cancelled"],
      pay_risk_decision: ["approve", "review", "challenge", "decline"],
      pay_risk_level: ["low", "medium", "high", "critical"],
      pay_status: [
        "created",
        "pending",
        "requires_action",
        "authorized",
        "capturing",
        "captured",
        "failed",
        "cancelled",
        "partially_refunded",
        "refunded",
        "disputed",
        "chargeback",
      ],
      pay_txn_kind: [
        "authorization",
        "capture",
        "sale",
        "refund",
        "partial_refund",
        "void",
        "chargeback",
        "chargeback_reversal",
        "fee",
        "payout",
        "adjustment",
      ],
      search_doc_kind: [
        "tool",
        "blog_post",
        "doc_page",
        "changelog_entry",
        "collection",
        "developer",
      ],
      sec_severity: ["info", "low", "medium", "high", "critical"],
      sec_status: [
        "open",
        "investigating",
        "contained",
        "resolved",
        "false_positive",
      ],
      taxonomy_kind: [
        "tool",
        "content",
        "ai",
        "doc",
        "blog",
        "api",
        "marketplace",
        "internal",
        "system",
        "custom",
      ],
    },
  },
} as const
