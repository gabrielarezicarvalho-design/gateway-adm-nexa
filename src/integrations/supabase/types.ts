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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      api_key_ips: {
        Row: {
          api_key_id: string
          first_seen_at: string
          id: string
          ip: string
          last_seen_at: string
          requests_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          api_key_id: string
          first_seen_at?: string
          id?: string
          ip: string
          last_seen_at?: string
          requests_count?: number
          user_id: string
        }
        Update: {
          api_key_id?: string
          first_seen_at?: string
          id?: string
          ip?: string
          last_seen_at?: string
          requests_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_key_ips_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      api_key_model_usage: {
        Row: {
          api_key_id: string
          created_at: string
          id: string
          input_tokens: number
          messages_count: number
          model: string
          output_tokens: number
          total_tokens: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          api_key_id: string
          created_at?: string
          id?: string
          input_tokens?: number
          messages_count?: number
          model: string
          output_tokens?: number
          total_tokens?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          api_key_id?: string
          created_at?: string
          id?: string
          input_tokens?: number
          messages_count?: number
          model?: string
          output_tokens?: number
          total_tokens?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_key_model_usage_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      api_key_secrets: {
        Row: {
          api_key_id: string
          ciphertext: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_key_id: string
          ciphertext: string
          updated_at?: string
        }
        Update: {
          api_key_id?: string
          ciphertext?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_key_secrets_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: true
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      api_key_usage: {
        Row: {
          api_key_id: string
          input_tokens: number
          messages_count: number
          output_tokens: number
          started_at: string
          total_tokens: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          api_key_id: string
          input_tokens?: number
          messages_count?: number
          output_tokens?: number
          started_at?: string
          total_tokens?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          api_key_id?: string
          input_tokens?: number
          messages_count?: number
          output_tokens?: number
          started_at?: string
          total_tokens?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_key_usage_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: true
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      api_key_usage_daily: {
        Row: {
          api_key_id: string
          created_at: string
          id: string
          input_tokens: number
          output_tokens: number
          total_tokens: number
          updated_at: string
          usage_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          api_key_id: string
          created_at?: string
          id?: string
          input_tokens?: number
          output_tokens?: number
          total_tokens?: number
          updated_at?: string
          usage_date: string
          user_id: string
        }
        Update: {
          api_key_id?: string
          created_at?: string
          id?: string
          input_tokens?: number
          output_tokens?: number
          total_tokens?: number
          updated_at?: string
          usage_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_key_usage_daily_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      api_keys: {
        Row: {
          abuse_last_excess_at: string | null
          abuse_throttled_at: string | null
          allowance_cycle_started_at: string | null
          allowance_cycle_tokens: number
          allowed_models: string[]
          client_email: string | null
          created_at: string
          expires_at: string | null
          id: string
          ip_restricted: boolean
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          max_concurrent: number | null
          name: string
          plan_code: string
          rate_limit: number
          revoked_at: string | null
          scopes: string[]
          status: string
          token_limit: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          abuse_last_excess_at?: string | null
          abuse_throttled_at?: string | null
          allowance_cycle_started_at?: string | null
          allowance_cycle_tokens?: number
          allowed_models?: string[]
          client_email?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          ip_restricted?: boolean
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          max_concurrent?: number | null
          name: string
          plan_code?: string
          rate_limit?: number
          revoked_at?: string | null
          scopes?: string[]
          status?: string
          token_limit?: number | null
          user_id?: string
        }
        Update: {
          abuse_last_excess_at?: string | null
          abuse_throttled_at?: string | null
          allowance_cycle_started_at?: string | null
          allowance_cycle_tokens?: number
          allowed_models?: string[]
          client_email?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          ip_restricted?: boolean
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          max_concurrent?: number | null
          name?: string
          plan_code?: string
          rate_limit?: number
          revoked_at?: string | null
          scopes?: string[]
          status?: string
          token_limit?: number | null
          user_id?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          created_at: string
          id: string
          message_id: string
          model: string | null
          parts: NonNullable<Json>
          role: string
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          model?: string | null
          parts?: NonNullable<Json>
          role: string
          thread_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          model?: string | null
          parts?: NonNullable<Json>
          role?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_threads: {
        Row: {
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      connections: {
        Row: {
          api_key: string
          base_url: string
          created_at: string
          enabled: boolean
          id: string
          last_checked_at: string | null
          models: string[]
          name: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          api_key: string
          base_url: string
          created_at?: string
          enabled?: boolean
          id?: string
          last_checked_at?: string | null
          models?: string[]
          name: string
          status?: string
          user_id?: string
        }
        Update: {
          api_key?: string
          base_url?: string
          created_at?: string
          enabled?: boolean
          id?: string
          last_checked_at?: string | null
          models?: string[]
          name?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      gateway_rate_windows: {
        Row: {
          api_key_id: string
          requests: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          api_key_id: string
          requests: number
          window_start: string
        }
        Update: {
          api_key_id?: string
          requests?: number
          window_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "gateway_rate_windows_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: true
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      gateway_request_failures: {
        Row: {
          cause: string
          log_id: string
          raw_response: string | null
          truncated: boolean
        }
        ComputedFields: never
        Insert: {
          cause: string
          log_id: string
          raw_response?: string | null
          truncated?: boolean
        }
        Update: {
          cause?: string
          log_id?: string
          raw_response?: string | null
          truncated?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "gateway_request_failures_log_id_fkey"
            columns: ["log_id"]
            isOneToOne: true
            referencedRelation: "gateway_request_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      gateway_request_leases: {
        Row: {
          api_key_id: string
          created_at: string
          expires_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          api_key_id: string
          created_at?: string
          expires_at?: string
          id?: string
          user_id: string
        }
        Update: {
          api_key_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gateway_request_leases_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      gateway_request_logs: {
        Row: {
          api_key_id: string | null
          cache_creation_tokens: number | null
          cache_read_tokens: number | null
          client_name: string
          connection_id: string | null
          created_at: string
          deleted_at: string | null
          duration_ms: number | null
          endpoint: string
          http_status: number | null
          id: string
          input_tokens: number | null
          model: string
          output_tokens: number | null
          provider_model: string
          provider_name: string
          state: string
          updated_at: string
          upstream_status: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          api_key_id?: string | null
          cache_creation_tokens?: number | null
          cache_read_tokens?: number | null
          client_name: string
          connection_id?: string | null
          created_at?: string
          deleted_at?: string | null
          duration_ms?: number | null
          endpoint: string
          http_status?: number | null
          id?: string
          input_tokens?: number | null
          model: string
          output_tokens?: number | null
          provider_model: string
          provider_name: string
          state?: string
          updated_at?: string
          upstream_status?: number | null
          user_id: string
        }
        Update: {
          api_key_id?: string | null
          cache_creation_tokens?: number | null
          cache_read_tokens?: number | null
          client_name?: string
          connection_id?: string | null
          created_at?: string
          deleted_at?: string | null
          duration_ms?: number | null
          endpoint?: string
          http_status?: number | null
          id?: string
          input_tokens?: number | null
          model?: string
          output_tokens?: number | null
          provider_model?: string
          provider_name?: string
          state?: string
          updated_at?: string
          upstream_status?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gateway_request_logs_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gateway_request_logs_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "connections"
            referencedColumns: ["id"]
          },
        ]
      }
      ip_rules: {
        Row: {
          api_key_id: string | null
          created_at: string
          enabled: boolean
          id: string
          ip: string
          note: string | null
          rule_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          api_key_id?: string | null
          created_at?: string
          enabled?: boolean
          id?: string
          ip: string
          note?: string | null
          rule_type?: string
          user_id?: string
        }
        Update: {
          api_key_id?: string | null
          created_at?: string
          enabled?: boolean
          id?: string
          ip?: string
          note?: string | null
          rule_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ip_rules_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      model_aliases: {
        Row: {
          connection_id: string
          created_at: string
          enabled: boolean
          id: string
          model: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          created_at?: string
          enabled?: boolean
          id?: string
          model: string
          name: string
          user_id?: string
        }
        Update: {
          connection_id?: string
          created_at?: string
          enabled?: boolean
          id?: string
          model?: string
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "model_aliases_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "connections"
            referencedColumns: ["id"]
          },
        ]
      }
      model_combos: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          members: NonNullable<Json>
          name: string
          rotate: boolean
          rotation_cursor: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          members?: NonNullable<Json>
          name: string
          rotate?: boolean
          rotation_cursor?: number
          user_id?: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          members?: NonNullable<Json>
          name?: string
          rotate?: boolean
          rotation_cursor?: number
          user_id?: string
        }
        Relationships: []
      }
      plan_payments: {
        Row: {
          amount_cents: number
          api_key_id: string | null
          approved_at: string | null
          created_at: string
          email: string
          id: string
          mp_payment_id: string | null
          name: string
          plan_code: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          api_key_id?: string | null
          approved_at?: string | null
          created_at?: string
          email: string
          id?: string
          mp_payment_id?: string | null
          name: string
          plan_code: string
          status?: string
        }
        Update: {
          amount_cents?: number
          api_key_id?: string | null
          approved_at?: string | null
          created_at?: string
          email?: string
          id?: string
          mp_payment_id?: string | null
          name?: string
          plan_code?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_payments_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      token_usage_daily: {
        Row: {
          created_at: string
          id: string
          input_tokens: number
          output_tokens: number
          total_tokens: number
          updated_at: string
          usage_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          input_tokens?: number
          output_tokens?: number
          total_tokens?: number
          updated_at?: string
          usage_date: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          input_tokens?: number
          output_tokens?: number
          total_tokens?: number
          updated_at?: string
          usage_date?: string
          user_id?: string
        }
        Relationships: []
      }
      token_usage_totals: {
        Row: {
          input_tokens: number
          output_tokens: number
          started_at: string
          total_tokens: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          input_tokens?: number
          output_tokens?: number
          started_at?: string
          total_tokens?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          input_tokens?: number
          output_tokens?: number
          started_at?: string
          total_tokens?: number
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
        ComputedFields: never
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      authorize_gateway_request: {
        Args: {
          p_acquire_slot?: boolean
          p_hash: string
          p_ip?: string
          p_model?: string
          p_scope: string
        }
        Returns: Json
      }
      has_panel_access: { Args: Record<PropertyKey, never>; Returns: boolean }
      key_plan_daily_limit: { Args: { p_plan: string }; Returns: number }
      key_plan_request_limit: { Args: { p_plan: string }; Returns: number }
      next_combo_rotation: { Args: { p_combo_id: string }; Returns: number }
      record_api_key_ip: {
        Args: { p_ip: string; p_key_id: string; p_user_id: string }
        Returns: undefined
      }
      record_api_key_model_usage: {
        Args: {
          p_input: number
          p_key_id: string
          p_model: string
          p_output: number
          p_total: number
          p_user_id: string
        }
        Returns: undefined
      }
      record_api_key_usage: {
        Args: {
          p_input: number
          p_key_id: string
          p_output: number
          p_total: number
          p_user_id: string
        }
        Returns: undefined
      }
      record_token_usage: {
        Args: {
          p_input: number
          p_output: number
          p_total: number
          p_user_id: string
        }
        Returns: undefined
      }
      release_gateway_request_slot: {
        Args: { p_key_id: string; p_lease_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
