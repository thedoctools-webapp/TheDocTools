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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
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
      analytics_retention_policies: {
        Row: {
          id: string
          notes: string | null
          retention_days: number
          table_name: string
          updated_at: string
        }
        Insert: {
          id?: string
          notes?: string | null
          retention_days: number
          table_name: string
          updated_at?: string
        }
        Update: {
          id?: string
          notes?: string | null
          retention_days?: number
          table_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      analytics_rollup_jobs: {
        Row: {
          error: string | null
          finished_at: string | null
          id: string
          job_name: string
          rows_processed: number
          started_at: string
          status: string
          watermark_from: string
          watermark_to: string
        }
        Insert: {
          error?: string | null
          finished_at?: string | null
          id?: string
          job_name: string
          rows_processed?: number
          started_at?: string
          status?: string
          watermark_from: string
          watermark_to: string
        }
        Update: {
          error?: string | null
          finished_at?: string | null
          id?: string
          job_name?: string
          rows_processed?: number
          started_at?: string
          status?: string
          watermark_from?: string
          watermark_to?: string
        }
        Relationships: []
      }
      api_keys: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          key_hash: string
          last_used_at: string | null
          name: string
          prefix: string
          rate_limit_per_min: number
          revoked_at: string | null
          scopes: string[]
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          key_hash: string
          last_used_at?: string | null
          name: string
          prefix: string
          rate_limit_per_min?: number
          revoked_at?: string | null
          scopes?: string[]
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          key_hash?: string
          last_used_at?: string | null
          name?: string
          prefix?: string
          rate_limit_per_min?: number
          revoked_at?: string | null
          scopes?: string[]
          user_id?: string
        }
        Relationships: []
      }
      api_request_logs: {
        Row: {
          api_key_id: string | null
          created_at: string
          duration_ms: number | null
          endpoint: string
          id: string
          ip: unknown
          method: string
          status_code: number | null
          user_id: string | null
        }
        Insert: {
          api_key_id?: string | null
          created_at?: string
          duration_ms?: number | null
          endpoint: string
          id?: string
          ip?: unknown
          method: string
          status_code?: number | null
          user_id?: string | null
        }
        Update: {
          api_key_id?: string | null
          created_at?: string
          duration_ms?: number | null
          endpoint?: string
          id?: string
          ip?: unknown
          method?: string
          status_code?: number | null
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
      api_scopes: {
        Row: {
          created_at: string
          description: string | null
          id: string
          slug: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          slug: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          slug?: string
        }
        Relationships: []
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
      billing_webhook_events: {
        Row: {
          event_type: string
          external_event_id: string
          id: string
          payload: Json
          processed_at: string | null
          processing_error: string | null
          provider: string
          received_at: string
        }
        Insert: {
          event_type: string
          external_event_id: string
          id?: string
          payload: Json
          processed_at?: string | null
          processing_error?: string | null
          provider: string
          received_at?: string
        }
        Update: {
          event_type?: string
          external_event_id?: string
          id?: string
          payload?: Json
          processed_at?: string | null
          processing_error?: string | null
          provider?: string
          received_at?: string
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
          redeemed_at: string
          subscription_id: string | null
          workspace_id: string
        }
        Insert: {
          coupon_id: string
          id?: string
          redeemed_at?: string
          subscription_id?: string | null
          workspace_id: string
        }
        Update: {
          coupon_id?: string
          id?: string
          redeemed_at?: string
          subscription_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coupon_redemptions_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          code: string
          created_at: string
          description: string | null
          discount_type: string
          discount_value: number
          id: string
          is_active: boolean
          max_redemptions: number | null
          redemptions_count: number
          updated_at: string
          valid_from: string | null
          valid_until: string | null
        }
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          id?: string
          is_active?: boolean
          max_redemptions?: number | null
          redemptions_count?: number
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          id?: string
          is_active?: boolean
          max_redemptions?: number | null
          redemptions_count?: number
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: []
      }
      developer_applications: {
        Row: {
          client_id: string
          client_secret_hash: string
          created_at: string
          description: string | null
          homepage_url: string | null
          id: string
          is_confidential: boolean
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
          created_at?: string
          description?: string | null
          homepage_url?: string | null
          id?: string
          is_confidential?: boolean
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
          created_at?: string
          description?: string | null
          homepage_url?: string | null
          id?: string
          is_confidential?: boolean
          name?: string
          owner_id?: string
          redirect_uris?: string[]
          scopes?: string[]
          status?: string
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
          id: string
          metadata: Json
          period_end: string
          period_start: string
          provider: string | null
          provider_payout_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          developer_id: string
          id?: string
          metadata?: Json
          period_end: string
          period_start: string
          provider?: string | null
          provider_payout_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          developer_id?: string
          id?: string
          metadata?: Json
          period_end?: string
          period_start?: string
          provider?: string | null
          provider_payout_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      developers: {
        Row: {
          bio: string | null
          created_at: string
          deleted_at: string | null
          id: string
          logo_url: string | null
          name: string
          slug: string
          updated_at: string
          verified: boolean
          version: number
          website_url: string | null
        }
        Insert: {
          bio?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          logo_url?: string | null
          name: string
          slug: string
          updated_at?: string
          verified?: boolean
          version?: number
          website_url?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          slug?: string
          updated_at?: string
          verified?: boolean
          version?: number
          website_url?: string | null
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
      events: {
        Row: {
          created_at: string
          id: string
          ip_hash: string | null
          name: string
          occurred_at: string
          path: string | null
          properties: Json
          session_hash: string | null
          session_id: string | null
          user_agent_hash: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          name: string
          occurred_at?: string
          path?: string | null
          properties?: Json
          session_hash?: string | null
          session_id?: string | null
          user_agent_hash?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          name?: string
          occurred_at?: string
          path?: string | null
          properties?: Json
          session_hash?: string | null
          session_id?: string | null
          user_agent_hash?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      events_daily: {
        Row: {
          count: number
          day: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          count?: number
          day: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          count?: number
          day?: string
          id?: string
          name?: string
          updated_at?: string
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
      feature_flag_overrides: {
        Row: {
          created_at: string
          flag_slug: string
          id: string
          is_enabled: boolean
          user_id: string
        }
        Insert: {
          created_at?: string
          flag_slug: string
          id?: string
          is_enabled: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          flag_slug?: string
          id?: string
          is_enabled?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feature_flag_overrides_flag_slug_fkey"
            columns: ["flag_slug"]
            isOneToOne: false
            referencedRelation: "feature_flags"
            referencedColumns: ["slug"]
          },
        ]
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
          description: string
          id: string
          slug: string
          status: string
          title: string
          updated_at: string
          vote_count: number
        }
        Insert: {
          author_id: string
          created_at?: string
          description: string
          id?: string
          slug: string
          status?: string
          title: string
          updated_at?: string
          vote_count?: number
        }
        Update: {
          author_id?: string
          created_at?: string
          description?: string
          id?: string
          slug?: string
          status?: string
          title?: string
          updated_at?: string
          vote_count?: number
        }
        Relationships: []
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
      invoices: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          deleted_at: string | null
          external_id: string | null
          hosted_url: string | null
          id: string
          invoice_number: string | null
          issued_at: string | null
          metadata: Json
          paid_at: string | null
          pdf_url: string | null
          provider: string | null
          provider_invoice_id: string | null
          status: string
          subscription_id: string | null
          updated_at: string
          user_id: string
          version: number
        }
        Insert: {
          amount_cents?: number
          created_at?: string
          currency?: string
          deleted_at?: string | null
          external_id?: string | null
          hosted_url?: string | null
          id?: string
          invoice_number?: string | null
          issued_at?: string | null
          metadata?: Json
          paid_at?: string | null
          pdf_url?: string | null
          provider?: string | null
          provider_invoice_id?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          deleted_at?: string | null
          external_id?: string | null
          hosted_url?: string | null
          id?: string
          invoice_number?: string | null
          issued_at?: string | null
          metadata?: Json
          paid_at?: string | null
          pdf_url?: string | null
          provider?: string | null
          provider_invoice_id?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoices_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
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
          status: string
          version: string
        }
        Insert: {
          changelog?: string | null
          created_at?: string
          id?: string
          listing_id: string
          manifest?: Json
          status?: string
          version: string
        }
        Update: {
          changelog?: string | null
          created_at?: string
          id?: string
          listing_id?: string
          manifest?: Json
          status?: string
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
      notification_digests: {
        Row: {
          cadence: string
          created_at: string
          id: string
          items: Json
          sent_at: string | null
          user_id: string
          window_end: string
          window_start: string
        }
        Insert: {
          cadence: string
          created_at?: string
          id?: string
          items?: Json
          sent_at?: string | null
          user_id: string
          window_end: string
          window_start: string
        }
        Update: {
          cadence?: string
          created_at?: string
          id?: string
          items?: Json
          sent_at?: string | null
          user_id?: string
          window_end?: string
          window_start?: string
        }
        Relationships: []
      }
      notification_dispatch_jobs: {
        Row: {
          attempts: number
          channel: string
          created_at: string
          event_id: string | null
          event_name: string
          id: string
          last_error: string | null
          max_attempts: number
          next_attempt_at: string
          payload: Json
          processed_at: string | null
          scheduled_at: string
          status: string
          user_id: string
        }
        Insert: {
          attempts?: number
          channel: string
          created_at?: string
          event_id?: string | null
          event_name: string
          id?: string
          last_error?: string | null
          max_attempts?: number
          next_attempt_at?: string
          payload: Json
          processed_at?: string | null
          scheduled_at?: string
          status?: string
          user_id: string
        }
        Update: {
          attempts?: number
          channel?: string
          created_at?: string
          event_id?: string | null
          event_name?: string
          id?: string
          last_error?: string | null
          max_attempts?: number
          next_attempt_at?: string
          payload?: Json
          processed_at?: string | null
          scheduled_at?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          channels: Json
          digest_frequency: string
          email_enabled: boolean
          marketing_enabled: boolean
          push_enabled: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          channels?: Json
          digest_frequency?: string
          email_enabled?: boolean
          marketing_enabled?: boolean
          push_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          channels?: Json
          digest_frequency?: string
          email_enabled?: boolean
          marketing_enabled?: boolean
          push_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_unsubscribe_tokens: {
        Row: {
          created_at: string
          expires_at: string
          scope: string
          token: string
          used_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at?: string
          scope: string
          token: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          scope?: string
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
      openapi_specs: {
        Row: {
          created_at: string
          id: string
          is_current: boolean
          notes: string | null
          spec: Json
          updated_at: string
          version: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_current?: boolean
          notes?: string | null
          spec: Json
          updated_at?: string
          version: string
        }
        Update: {
          created_at?: string
          id?: string
          is_current?: boolean
          notes?: string | null
          spec?: Json
          updated_at?: string
          version?: string
        }
        Relationships: []
      }
      org_memberships: {
        Row: {
          accepted_at: string | null
          created_at: string
          id: string
          invited_by: string | null
          org_id: string
          role: Database["public"]["Enums"]["org_role"]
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
          payload: Json
          status: string
          topic: string
          updated_at: string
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
          payload?: Json
          status?: string
          topic: string
          updated_at?: string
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
          payload?: Json
          status?: string
          topic?: string
          updated_at?: string
        }
        Relationships: []
      }
      page_views: {
        Row: {
          country: string | null
          created_at: string
          id: string
          ip_hash: string | null
          occurred_at: string
          path: string
          referrer: string | null
          session_hash: string | null
          session_id: string | null
          user_agent_hash: string | null
          user_id: string | null
        }
        Insert: {
          country?: string | null
          created_at?: string
          id?: string
          ip_hash?: string | null
          occurred_at?: string
          path: string
          referrer?: string | null
          session_hash?: string | null
          session_id?: string | null
          user_agent_hash?: string | null
          user_id?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string
          id?: string
          ip_hash?: string | null
          occurred_at?: string
          path?: string
          referrer?: string | null
          session_hash?: string | null
          session_id?: string | null
          user_agent_hash?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      page_views_daily: {
        Row: {
          day: string
          id: string
          path: string
          unique_sessions: number
          updated_at: string
          views: number
        }
        Insert: {
          day: string
          id?: string
          path: string
          unique_sessions?: number
          updated_at?: string
          views?: number
        }
        Update: {
          day?: string
          id?: string
          path?: string
          unique_sessions?: number
          updated_at?: string
          views?: number
        }
        Relationships: []
      }
      payment_methods: {
        Row: {
          brand: string | null
          created_at: string
          exp_month: number | null
          exp_year: number | null
          id: string
          is_default: boolean
          last4: string | null
          provider: string
          provider_payment_method_id: string | null
          user_id: string
        }
        Insert: {
          brand?: string | null
          created_at?: string
          exp_month?: number | null
          exp_year?: number | null
          id?: string
          is_default?: boolean
          last4?: string | null
          provider: string
          provider_payment_method_id?: string | null
          user_id: string
        }
        Update: {
          brand?: string | null
          created_at?: string
          exp_month?: number | null
          exp_year?: number | null
          id?: string
          is_default?: boolean
          last4?: string | null
          provider?: string
          provider_payment_method_id?: string | null
          user_id?: string
        }
        Relationships: []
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
      plan_features: {
        Row: {
          feature_id: string
          is_unlimited: boolean
          limit_value: number | null
          plan_id: string
        }
        Insert: {
          feature_id: string
          is_unlimited?: boolean
          limit_value?: number | null
          plan_id: string
        }
        Update: {
          feature_id?: string
          is_unlimited?: boolean
          limit_value?: number | null
          plan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_features_feature_id_fkey"
            columns: ["feature_id"]
            isOneToOne: false
            referencedRelation: "features"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_features_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          created_at: string
          currency: string
          description: string | null
          id: string
          is_active: boolean
          is_public: boolean
          metadata: Json
          name: string
          price_monthly_cents: number
          price_yearly_cents: number
          provider: string | null
          provider_price_monthly_id: string | null
          provider_price_yearly_id: string | null
          slug: string
          sort_order: number
          trial_days: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_public?: boolean
          metadata?: Json
          name: string
          price_monthly_cents?: number
          price_yearly_cents?: number
          provider?: string | null
          provider_price_monthly_id?: string | null
          provider_price_yearly_id?: string | null
          slug: string
          sort_order?: number
          trial_days?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_public?: boolean
          metadata?: Json
          name?: string
          price_monthly_cents?: number
          price_yearly_cents?: number
          provider?: string | null
          provider_price_monthly_id?: string | null
          provider_price_yearly_id?: string | null
          slug?: string
          sort_order?: number
          trial_days?: number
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
      pricing_models: {
        Row: {
          created_at: string
          description: string | null
          id: string
          label: string
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          label: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          label?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      project_files: {
        Row: {
          created_at: string
          id: string
          metadata: Json
          mime_type: string | null
          name: string
          project_id: string
          size_bytes: number | null
          storage_path: string
          uploaded_by: string
        }
        Insert: {
          created_at?: string
          id?: string
          metadata?: Json
          mime_type?: string | null
          name: string
          project_id: string
          size_bytes?: number | null
          storage_path: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: Json
          mime_type?: string | null
          name?: string
          project_id?: string
          size_bytes?: number | null
          storage_path?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_files_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_runs: {
        Row: {
          created_at: string
          duration_ms: number | null
          id: string
          input: Json | null
          output: Json | null
          project_id: string
          status: string
          tool_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          duration_ms?: number | null
          id?: string
          input?: Json | null
          output?: Json | null
          project_id: string
          status?: string
          tool_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          id?: string
          input?: Json | null
          output?: Json | null
          project_id?: string
          status?: string
          tool_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_runs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_runs_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      project_shares: {
        Row: {
          access_level: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          project_id: string
          revoked_at: string | null
          token: string
        }
        Insert: {
          access_level?: string
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          project_id: string
          revoked_at?: string | null
          token: string
        }
        Update: {
          access_level?: string
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          project_id?: string
          revoked_at?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_shares_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_versions: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          project_id: string
          snapshot: Json
          version: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          project_id: string
          snapshot?: Json
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          project_id?: string
          snapshot?: Json
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "project_versions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          created_at: string
          description: string | null
          id: string
          metadata: Json
          name: string
          owner_id: string
          slug: string
          status: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json
          name: string
          owner_id: string
          slug: string
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json
          name?: string
          owner_id?: string
          slug?: string
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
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
      service_alert_events: {
        Row: {
          fired_at: string
          id: string
          meta: Json
          metric: string
          observed_value: number | null
          resolved_at: string | null
          rule_id: string | null
          severity: string
          slug: string
          status: string
          threshold: number | null
        }
        Insert: {
          fired_at?: string
          id?: string
          meta?: Json
          metric: string
          observed_value?: number | null
          resolved_at?: string | null
          rule_id?: string | null
          severity: string
          slug: string
          status?: string
          threshold?: number | null
        }
        Update: {
          fired_at?: string
          id?: string
          meta?: Json
          metric?: string
          observed_value?: number | null
          resolved_at?: string | null
          rule_id?: string | null
          severity?: string
          slug?: string
          status?: string
          threshold?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "service_alert_events_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "service_alert_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      service_alert_rules: {
        Row: {
          comparator: string
          created_at: string
          id: string
          is_active: boolean
          metric: string
          name: string
          notify_channels: string[]
          severity: string
          slo_id: string | null
          slug: string
          threshold: number
          updated_at: string
          window_seconds: number
        }
        Insert: {
          comparator: string
          created_at?: string
          id?: string
          is_active?: boolean
          metric: string
          name: string
          notify_channels?: string[]
          severity?: string
          slo_id?: string | null
          slug: string
          threshold: number
          updated_at?: string
          window_seconds?: number
        }
        Update: {
          comparator?: string
          created_at?: string
          id?: string
          is_active?: boolean
          metric?: string
          name?: string
          notify_channels?: string[]
          severity?: string
          slo_id?: string | null
          slug?: string
          threshold?: number
          updated_at?: string
          window_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "service_alert_rules_slo_id_fkey"
            columns: ["slo_id"]
            isOneToOne: false
            referencedRelation: "service_slos"
            referencedColumns: ["id"]
          },
        ]
      }
      service_events: {
        Row: {
          actor_id: string | null
          aggregate_id: string | null
          aggregate_type: string | null
          created_at: string
          event_name: string
          id: string
          payload: Json
        }
        Insert: {
          actor_id?: string | null
          aggregate_id?: string | null
          aggregate_type?: string | null
          created_at?: string
          event_name: string
          id?: string
          payload?: Json
        }
        Update: {
          actor_id?: string | null
          aggregate_id?: string | null
          aggregate_type?: string | null
          created_at?: string
          event_name?: string
          id?: string
          payload?: Json
        }
        Relationships: []
      }
      service_logs: {
        Row: {
          context: Json
          created_at: string
          id: string
          level: string
          message: string
          request_id: string | null
          service: string
          user_id: string | null
        }
        Insert: {
          context?: Json
          created_at?: string
          id?: string
          level?: string
          message: string
          request_id?: string | null
          service: string
          user_id?: string | null
        }
        Update: {
          context?: Json
          created_at?: string
          id?: string
          level?: string
          message?: string
          request_id?: string | null
          service?: string
          user_id?: string | null
        }
        Relationships: []
      }
      service_slos: {
        Row: {
          created_at: string
          current_pct: number | null
          description: string | null
          error_budget_remaining_pct: number | null
          id: string
          is_active: boolean
          measured_at: string | null
          metric: string
          name: string
          owner: string | null
          slug: string
          target_pct: number
          updated_at: string
          window_days: number
        }
        Insert: {
          created_at?: string
          current_pct?: number | null
          description?: string | null
          error_budget_remaining_pct?: number | null
          id?: string
          is_active?: boolean
          measured_at?: string | null
          metric: string
          name: string
          owner?: string | null
          slug: string
          target_pct: number
          updated_at?: string
          window_days?: number
        }
        Update: {
          created_at?: string
          current_pct?: number | null
          description?: string | null
          error_budget_remaining_pct?: number | null
          id?: string
          is_active?: boolean
          measured_at?: string | null
          metric?: string
          name?: string
          owner?: string | null
          slug?: string
          target_pct?: number
          updated_at?: string
          window_days?: number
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
          billing_cycle: string
          cancel_at_period_end: boolean
          canceled_at: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string
          deleted_at: string | null
          external_id: string | null
          id: string
          metadata: Json
          plan_id: string
          provider: string | null
          provider_customer_id: string | null
          provider_subscription_id: string | null
          status: string
          trial_ends_at: string | null
          updated_at: string
          user_id: string
          version: number
        }
        Insert: {
          billing_cycle?: string
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string
          deleted_at?: string | null
          external_id?: string | null
          id?: string
          metadata?: Json
          plan_id: string
          provider?: string | null
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          billing_cycle?: string
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string
          deleted_at?: string | null
          external_id?: string | null
          id?: string
          metadata?: Json
          plan_id?: string
          provider?: string | null
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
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
      tenant_domains: {
        Row: {
          created_at: string
          domain: string
          id: string
          is_primary: boolean
          is_verified: boolean
          tenant_id: string
          updated_at: string
          verification_token: string | null
        }
        Insert: {
          created_at?: string
          domain: string
          id?: string
          is_primary?: boolean
          is_verified?: boolean
          tenant_id: string
          updated_at?: string
          verification_token?: string | null
        }
        Update: {
          created_at?: string
          domain?: string
          id?: string
          is_primary?: boolean
          is_verified?: boolean
          tenant_id?: string
          updated_at?: string
          verification_token?: string | null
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
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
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
      tool_usage: {
        Row: {
          created_at: string | null
          id: string
          tool_name: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          tool_name: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          tool_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      tool_usage_daily: {
        Row: {
          day: string
          id: string
          tool_name: string
          unique_users: number
          updated_at: string
          usage_count: number
        }
        Insert: {
          day: string
          id?: string
          tool_name: string
          unique_users?: number
          updated_at?: string
          usage_count?: number
        }
        Update: {
          day?: string
          id?: string
          tool_name?: string
          unique_users?: number
          updated_at?: string
          usage_count?: number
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
          category_id: string | null
          created_at: string
          deleted_at: string | null
          demo_url: string | null
          description: string | null
          developer_id: string | null
          difficulty: string
          faqs: Json
          icon: string | null
          id: string
          is_ai: boolean
          is_featured: boolean
          is_new: boolean
          is_popular: boolean
          is_premium: boolean
          long_description: string | null
          name: string
          og_image: string | null
          popularity_score: number
          pricing_model_id: string | null
          schema_jsonb: Json
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
          status: string
          tags: string[]
          thumbnail: string | null
          updated_at: string
          version: string
        }
        Insert: {
          author_id?: string | null
          category_id?: string | null
          created_at?: string
          deleted_at?: string | null
          demo_url?: string | null
          description?: string | null
          developer_id?: string | null
          difficulty?: string
          faqs?: Json
          icon?: string | null
          id?: string
          is_ai?: boolean
          is_featured?: boolean
          is_new?: boolean
          is_popular?: boolean
          is_premium?: boolean
          long_description?: string | null
          name: string
          og_image?: string | null
          popularity_score?: number
          pricing_model_id?: string | null
          schema_jsonb?: Json
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
          status?: string
          tags?: string[]
          thumbnail?: string | null
          updated_at?: string
          version?: string
        }
        Update: {
          author_id?: string | null
          category_id?: string | null
          created_at?: string
          deleted_at?: string | null
          demo_url?: string | null
          description?: string | null
          developer_id?: string | null
          difficulty?: string
          faqs?: Json
          icon?: string | null
          id?: string
          is_ai?: boolean
          is_featured?: boolean
          is_new?: boolean
          is_popular?: boolean
          is_premium?: boolean
          long_description?: string | null
          name?: string
          og_image?: string | null
          popularity_score?: number
          pricing_model_id?: string | null
          schema_jsonb?: Json
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
          status?: string
          tags?: string[]
          thumbnail?: string | null
          updated_at?: string
          version?: string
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
      usage_records: {
        Row: {
          created_at: string
          feature_slug: string
          id: string
          metadata: Json
          quantity: number
          user_id: string
        }
        Insert: {
          created_at?: string
          feature_slug: string
          id?: string
          metadata?: Json
          quantity?: number
          user_id: string
        }
        Update: {
          created_at?: string
          feature_slug?: string
          id?: string
          metadata?: Json
          quantity?: number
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
      webhooks: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          events: string[]
          id: string
          is_active: boolean
          secret: string
          updated_at: string
          url: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          events?: string[]
          id?: string
          is_active?: boolean
          secret: string
          updated_at?: string
          url: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          events?: string[]
          id?: string
          is_active?: boolean
          secret?: string
          updated_at?: string
          url?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhooks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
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
      workspace_subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          metadata: Json
          plan_id: string | null
          provider: string | null
          provider_subscription_id: string | null
          seat_count: number
          seats_used: number
          status: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          metadata?: Json
          plan_id?: string | null
          provider?: string | null
          provider_subscription_id?: string | null
          seat_count?: number
          seats_used?: number
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          metadata?: Json
          plan_id?: string | null
          provider?: string | null
          provider_subscription_id?: string | null
          seat_count?: number
          seats_used?: number
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_subscriptions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          created_at: string | null
          id: string
          name: string
          owner_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          owner_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          owner_id?: string
        }
        Relationships: []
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
      ai_runs_last_24h: { Args: { _user_id: string }; Returns: number }
      archive_old_audit_logs: {
        Args: { _older_than_days?: number }
        Returns: number
      }
      check_rate_limit: {
        Args: { _bucket: string; _limit: number; _window_seconds?: number }
        Returns: boolean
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
      claim_notification_dispatch_batch: {
        Args: { _limit?: number }
        Returns: {
          attempts: number
          channel: string
          created_at: string
          event_id: string | null
          event_name: string
          id: string
          last_error: string | null
          max_attempts: number
          next_attempt_at: string
          payload: Json
          processed_at: string | null
          scheduled_at: string
          status: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "notification_dispatch_jobs"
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
          payload: Json
          status: string
          topic: string
          updated_at: string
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
      complete_idempotency_key: {
        Args: {
          _key: string
          _response: Json
          _scope: string
          _status?: string
        }
        Returns: undefined
      }
      confirm_newsletter: { Args: { _token: string }; Returns: Json }
      consume_unsubscribe_token: { Args: { _token: string }; Returns: Json }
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
      evaluate_flag: {
        Args: { _key: string; _user_id?: string; _workspace_id?: string }
        Returns: boolean
      }
      finish_analytics_rollup_job: {
        Args: { _error?: string; _id: string; _rows?: number }
        Returns: undefined
      }
      finish_search_reindex_job: {
        Args: { _error?: string; _id: string; _rows?: number }
        Returns: undefined
      }
      get_config: { Args: { _key: string }; Returns: Json }
      get_env_config: {
        Args: { _environment?: string; _key: string }
        Returns: Json
      }
      get_public_config: { Args: { _key: string }; Returns: Json }
      get_public_status_snapshot: { Args: never; Returns: Json }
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
      log_search_query: {
        Args: {
          _filters?: Json
          _query_hash: string
          _query_text?: string
          _results_count?: number
          _session_hash?: string
        }
        Returns: string
      }
      mark_all_notifications_read: { Args: never; Returns: number }
      mark_billing_webhook_processed: {
        Args: { _error?: string; _id: string }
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
      mark_notification_read: { Args: { _id: string }; Returns: undefined }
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
      record_usage: {
        Args: { _feature_slug: string; _metadata?: Json; _quantity?: number }
        Returns: string
      }
      redeem_coupon: {
        Args: {
          _code: string
          _subscription_id?: string
          _workspace_id: string
        }
        Returns: Json
      }
      redeem_referral: { Args: { _code: string }; Returns: Json }
      report_client_error: {
        Args: {
          _fingerprint: string
          _message: string
          _metadata?: Json
          _stack?: string
        }
        Returns: undefined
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
      search_ctr: {
        Args: { _limit?: number; _since?: string }
        Returns: {
          clicks: number
          ctr: number
          query_hash: string
          searches: number
        }[]
      }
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
      unread_notification_count: { Args: never; Returns: number }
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
      workflow_transition: {
        Args: {
          _action: string
          _instance_id: string
          _reason?: string
          _request_id?: string
        }
        Returns: string
      }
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
      org_role: "owner" | "editor" | "viewer"
      search_doc_kind:
        | "tool"
        | "blog_post"
        | "doc_page"
        | "changelog_entry"
        | "collection"
        | "developer"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      ],
      org_role: ["owner", "editor", "viewer"],
      search_doc_kind: [
        "tool",
        "blog_post",
        "doc_page",
        "changelog_entry",
        "collection",
        "developer",
      ],
    },
  },
} as const
