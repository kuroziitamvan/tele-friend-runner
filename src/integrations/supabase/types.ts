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
      bot_owners: {
        Row: {
          added_at: string
          user_id: number
        }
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
          user_id: number
          username: string | null
        }
        Insert: {
          added_at?: string
          added_by?: number | null
          user_id: number
          username?: string | null
        }
        Update: {
          added_at?: string
          added_by?: number | null
          user_id?: number
          username?: string | null
        }
        Relationships: []
      }
      bot_settings: {
        Row: {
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
        Insert: {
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
      free_daily_claims: {
        Row: {
          accounts_given: number
          claimed_at: string
          usage_date: string
          user_id: number
          username: string | null
        }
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
