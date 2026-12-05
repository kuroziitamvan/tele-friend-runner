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
      am_accounts: {
        Row: {
          created_at: string
          email: string
          id: number
          login_url: string
          sent_at: string | null
          sent_to_chat_id: number | null
          sent_to_username: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: number
          login_url: string
          sent_at?: string | null
          sent_to_chat_id?: number | null
          sent_to_username?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: number
          login_url?: string
          sent_at?: string | null
          sent_to_chat_id?: number | null
          sent_to_username?: string | null
        }
        Relationships: []
      }
      bot_admin_audit_logs: {
        Row: {
          command: string
          created_at: string
          id: number
          owner_id: number
        }
        ComputedFields: never
        Insert: {
          command: string
          created_at?: string
          id?: number
          owner_id: number
        }
        Update: {
          command?: string
          created_at?: string
          id?: number
          owner_id?: number
        }
        Relationships: []
      }
      bot_owners: {
        Row: {
          added_at: string
          user_id: number
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          user_id: number
        }
        Update: {
          added_at?: string
          user_id?: number
        }
        Relationships: []
      }
      bot_sellers: {
        Row: {
          added_at: string
          added_by: number | null
          expires_at: string | null
          reminder_3_sent_at: string | null
          reminder_5_sent_at: string | null
          user_id: number
          username: string | null
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_by?: number | null
          expires_at?: string | null
          reminder_3_sent_at?: string | null
          reminder_5_sent_at?: string | null
          user_id: number
          username?: string | null
        }
        Update: {
          added_at?: string
          added_by?: number | null
          expires_at?: string | null
          reminder_3_sent_at?: string | null
          reminder_5_sent_at?: string | null
          user_id?: number
          username?: string | null
        }
        Relationships: []
      }
      bot_settings: {
        Row: {
          bot_bio_updated_at: string | null
          bot_started_at: string
          free_accounts_max: number
          free_accounts_min: number
          free_channel: string
          free_daily_limit: number
          free_instructions: string
          id: number
          last_channel_message_id: number | null
          last_limit_full_date: string | null
          last_online_date: string | null
          mode: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bot_bio_updated_at?: string | null
          bot_started_at?: string
          free_accounts_max?: number
          free_accounts_min?: number
          free_channel?: string
          free_daily_limit?: number
          free_instructions?: string
          id?: number
          last_channel_message_id?: number | null
          last_limit_full_date?: string | null
          last_online_date?: string | null
          mode?: string
          updated_at?: string
        }
        Update: {
          bot_bio_updated_at?: string | null
          bot_started_at?: string
          free_accounts_max?: number
          free_accounts_min?: number
          free_channel?: string
          free_daily_limit?: number
          free_instructions?: string
          id?: number
          last_channel_message_id?: number | null
          last_limit_full_date?: string | null
          last_online_date?: string | null
          mode?: string
          updated_at?: string
        }
        Relationships: []
      }
      bot_users: {
        Row: {
          chat_id: number
          created_at: string
          first_name: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          created_at?: string
          first_name?: string | null
          username?: string | null
        }
        Update: {
          chat_id?: number
          created_at?: string
          first_name?: string | null
          username?: string | null
        }
        Relationships: []
      }
      control_actions: {
        Row: {
          action: string
          actor: string
          created_at: string
          finished_at: string | null
          id: string
          outcome: string
          response: Json | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor: string
          created_at?: string
          finished_at?: string | null
          id?: string
          outcome?: string
          response?: Json | null
        }
        Update: {
          action?: string
          actor?: string
          created_at?: string
          finished_at?: string | null
          id?: string
          outcome?: string
          response?: Json | null
        }
        Relationships: []
      }
      control_chats: {
        Row: {
          chat_id: number
          chat_type: string
          display_name: string | null
          first_seen: string
          last_seen: string
          message_count: number
          user_id: number | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          chat_type: string
          display_name?: string | null
          first_seen?: string
          last_seen?: string
          message_count?: number
          user_id?: number | null
          username?: string | null
        }
        Update: {
          chat_id?: number
          chat_type?: string
          display_name?: string | null
          first_seen?: string
          last_seen?: string
          message_count?: number
          user_id?: number | null
          username?: string | null
        }
        Relationships: []
      }
      control_daily: {
        Row: {
          day: string
          messages: number
        }
        ComputedFields: never
        Insert: {
          day: string
          messages?: number
        }
        Update: {
          day?: string
          messages?: number
        }
        Relationships: []
      }
      control_events: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          id: number
          level: string
          message: string
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          level: string
          message: string
          source: string
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          level?: string
          message?: string
          source?: string
        }
        Relationships: []
      }
      control_heartbeats: {
        Row: {
          cpu_percent: number | null
          id: number
          memory_mb: number | null
          memory_percent: number | null
          received_at: string
          state: string
          uptime_seconds: number | null
        }
        ComputedFields: never
        Insert: {
          cpu_percent?: number | null
          id?: never
          memory_mb?: number | null
          memory_percent?: number | null
          received_at?: string
          state: string
          uptime_seconds?: number | null
        }
        Update: {
          cpu_percent?: number | null
          id?: never
          memory_mb?: number | null
          memory_percent?: number | null
          received_at?: string
          state?: string
          uptime_seconds?: number | null
        }
        Relationships: []
      }
      control_settings: {
        Row: {
          id: number
          polling_seconds: number
        }
        ComputedFields: never
        Insert: {
          id: number
          polling_seconds?: number
        }
        Update: {
          id?: number
          polling_seconds?: number
        }
        Relationships: []
      }
      control_updates: {
        Row: {
          created_at: string
          update_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          update_id: number
        }
        Update: {
          created_at?: string
          update_id?: number
        }
        Relationships: []
      }
      control_users: {
        Row: {
          display_name: string | null
          first_seen: string
          last_seen: string
          message_count: number
          user_id: number
          username: string | null
        }
        ComputedFields: never
        Insert: {
          display_name?: string | null
          first_seen?: string
          last_seen?: string
          message_count?: number
          user_id: number
          username?: string | null
        }
        Update: {
          display_name?: string | null
          first_seen?: string
          last_seen?: string
          message_count?: number
          user_id?: number
          username?: string | null
        }
        Relationships: []
      }
      control_warnings: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          active: boolean
          code: string
          first_seen: string
          last_seen: string
          message: string
          resolved_at: string | null
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          active?: boolean
          code: string
          first_seen?: string
          last_seen?: string
          message: string
          resolved_at?: string | null
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          active?: boolean
          code?: string
          first_seen?: string
          last_seen?: string
          message?: string
          resolved_at?: string | null
        }
        Relationships: []
      }
      free_daily_claims: {
        Row: {
          accounts_given: number
          claimed_at: string
          usage_date: string
          user_id: number
          username: string | null
        }
        ComputedFields: never
        Insert: {
          accounts_given: number
          claimed_at?: string
          usage_date: string
          user_id: number
          username?: string | null
        }
        Update: {
          accounts_given?: number
          claimed_at?: string
          usage_date?: string
          user_id?: number
          username?: string | null
        }
        Relationships: []
      }
      free_redeem_codes: {
        Row: {
          accounts_to_give: number
          code: string
          created_at: string
          expires_at: string
          redeemed_at: string | null
          user_id: number
          username: string | null
        }
        ComputedFields: never
        Insert: {
          accounts_to_give: number
          code: string
          created_at?: string
          expires_at?: string
          redeemed_at?: string | null
          user_id: number
          username?: string | null
        }
        Update: {
          accounts_to_give?: number
          code?: string
          created_at?: string
          expires_at?: string
          redeemed_at?: string | null
          user_id?: number
          username?: string | null
        }
        Relationships: []
      }
      gift_prize_claims: {
        Row: {
          claimed_at: string
          device_id: string
          ip_hash: string
          prize: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          device_id: string
          ip_hash: string
          prize: string
        }
        Update: {
          claimed_at?: string
          device_id?: string
          ip_hash?: string
          prize?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_prize_claims_prize_fkey"
            columns: ["prize"]
            isOneToOne: true
            referencedRelation: "gift_prize_inventory"
            referencedColumns: ["prize"]
          },
        ]
      }
      gift_prize_inventory: {
        Row: {
          claimed_at: string | null
          prize: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          prize: string
        }
        Update: {
          claimed_at?: string | null
          prize?: string
        }
        Relationships: []
      }
      seller_abuse_log: {
        Row: {
          already_used: number
          attempted: number
          command: string
          created_at: string
          id: number
          limit_per_day: number
          seller_id: number
          seller_username: string | null
        }
        ComputedFields: never
        Insert: {
          already_used: number
          attempted: number
          command: string
          created_at?: string
          id?: number
          limit_per_day: number
          seller_id: number
          seller_username?: string | null
        }
        Update: {
          already_used?: number
          attempted?: number
          command?: string
          created_at?: string
          id?: number
          limit_per_day?: number
          seller_id?: number
          seller_username?: string | null
        }
        Relationships: []
      }
      seller_daily_usage: {
        Row: {
          count: number
          seller_id: number
          updated_at: string
          usage_date: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          seller_id: number
          updated_at?: string
          usage_date?: string
        }
        Update: {
          count?: number
          seller_id?: number
          updated_at?: string
          usage_date?: string
        }
        Relationships: []
      }
      telegram_bot_runtime: {
        Row: {
          id: number
          started_at: string
        }
        ComputedFields: never
        Insert: {
          id: number
          started_at?: string
        }
        Update: {
          id?: number
          started_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          role: string
          user_id: string
        }
        Update: {
          role?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_random_gift: {
        Args: { p_device_id: string; p_ip_hash: string }
        Returns: Json
      }
      control_claim_action: {
        Args: { p_action: string; p_actor: string }
        Returns: string
      }
      control_is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      control_prune: { Args: Record<PropertyKey, never>; Returns: undefined }
      control_record_update: {
        Args: {
          p_chat_id: number
          p_is_message: boolean
          p_name: string
          p_type: string
          p_update_id: number
          p_user_id: number
          p_username: string
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
