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
      account_bans: {
        Row: {
          banned_at: string
          banned_by: string
          reason: string
          user_id: string
        }
        Insert: {
          banned_at?: string
          banned_by: string
          reason: string
          user_id: string
        }
        Update: {
          banned_at?: string
          banned_by?: string
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_bans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      admin_account_actions: {
        Row: {
          action: string
          created_at: string
          id: string
          investment_id: string | null
          performed_by: string
          reason: string
          user_id: string
        }
        Insert: {
          action: string
          created_at?: string
          id?: string
          investment_id?: string | null
          performed_by: string
          reason: string
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          investment_id?: string | null
          performed_by?: string
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_account_actions_investment_id_fkey"
            columns: ["investment_id"]
            isOneToOne: false
            referencedRelation: "investments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_account_actions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      checkins: {
        Row: {
          amount: number
          created_at: string
          id: string
          paid: boolean
          paid_at: string | null
          user_email: string | null
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          paid?: boolean
          paid_at?: string | null
          user_email?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          paid?: boolean
          paid_at?: string | null
          user_email?: string | null
          user_id?: string
        }
        Relationships: []
      }
      code_rewards: {
        Row: {
          amount: number
          code_date: string
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          amount: number
          code_date: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          amount?: number
          code_date?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      community_messages: {
        Row: {
          body: string
          created_at: string
          hidden_at: string | null
          id: string
          receipt_path: string | null
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          receipt_path?: string | null
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          receipt_path?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      community_notifications: {
        Row: {
          created_at: string
          id: string
          message_id: string
          read_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_notifications_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "community_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      daily_codes: {
        Row: {
          code: string
          code_date: string
          created_at: string
        }
        Insert: {
          code: string
          code_date: string
          created_at?: string
        }
        Update: {
          code?: string
          code_date?: string
          created_at?: string
        }
        Relationships: []
      }
      earning_adjustments: {
        Row: {
          amount: number
          corrected_amount: number
          created_at: string
          created_by: string
          earning_id: string
          id: string
          investment_id: string
          previous_amount: number
          reason: string
          request_id: string
          user_id: string
        }
        Insert: {
          amount: number
          corrected_amount: number
          created_at?: string
          created_by: string
          earning_id: string
          id?: string
          investment_id: string
          previous_amount: number
          reason: string
          request_id: string
          user_id: string
        }
        Update: {
          amount?: number
          corrected_amount?: number
          created_at?: string
          created_by?: string
          earning_id?: string
          id?: string
          investment_id?: string
          previous_amount?: number
          reason?: string
          request_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "earning_adjustments_earning_id_fkey"
            columns: ["earning_id"]
            isOneToOne: false
            referencedRelation: "investment_earnings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "earning_adjustments_investment_id_fkey"
            columns: ["investment_id"]
            isOneToOne: false
            referencedRelation: "investments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "earning_adjustments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      investment_earnings: {
        Row: {
          amount: number
          created_at: string
          created_by: string
          earning_date: string
          id: string
          investment_id: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by: string
          earning_date: string
          id?: string
          investment_id: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string
          earning_date?: string
          id?: string
          investment_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "investment_earnings_investment_id_fkey"
            columns: ["investment_id"]
            isOneToOne: false
            referencedRelation: "investments"
            referencedColumns: ["id"]
          },
        ]
      }
      investments: {
        Row: {
          amount: number
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          confirmed_at: string | null
          contracted_annual_rate: number | null
          contracted_duration_days: number | null
          contracted_plan_name: string | null
          created_at: string
          id: string
          plan_id: string
          status: string
          user_email: string | null
          user_id: string
        }
        Insert: {
          amount: number
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          confirmed_at?: string | null
          contracted_annual_rate?: number | null
          contracted_duration_days?: number | null
          contracted_plan_name?: string | null
          created_at?: string
          id?: string
          plan_id: string
          status?: string
          user_email?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          confirmed_at?: string | null
          contracted_annual_rate?: number | null
          contracted_duration_days?: number | null
          contracted_plan_name?: string | null
          created_at?: string
          id?: string
          plan_id?: string
          status?: string
          user_email?: string | null
          user_id?: string
        }
        Relationships: []
      }
      plan_expiry_reads: {
        Row: {
          investment_id: string
          read_at: string
          user_id: string
        }
        Insert: {
          investment_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          investment_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_expiry_reads_investment_id_fkey"
            columns: ["investment_id"]
            isOneToOne: true
            referencedRelation: "investments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_expiry_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      platform_presence: {
        Row: {
          seen_at: string
          user_id: string
        }
        Insert: {
          seen_at?: string
          user_id: string
        }
        Update: {
          seen_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_presence_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          code: string
          created_at: string
          email: string | null
          referred_by: string | null
          user_id: string
        }
        Insert: {
          code: string
          created_at?: string
          email?: string | null
          referred_by?: string | null
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          email?: string | null
          referred_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      referral_spins: {
        Row: {
          amount: number | null
          created_at: string
          id: string
          investment_id: string
          referred_user_id: string
          spun_at: string | null
          user_id: string
        }
        Insert: {
          amount?: number | null
          created_at?: string
          id?: string
          investment_id: string
          referred_user_id: string
          spun_at?: string | null
          user_id: string
        }
        Update: {
          amount?: number | null
          created_at?: string
          id?: string
          investment_id?: string
          referred_user_id?: string
          spun_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_spins_investment_id_fkey"
            columns: ["investment_id"]
            isOneToOne: false
            referencedRelation: "investments"
            referencedColumns: ["id"]
          },
        ]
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
      withdrawal_receipts: {
        Row: {
          created_at: string
          file_path: string
          uploaded_by: string
          withdrawal_id: string
        }
        Insert: {
          created_at?: string
          file_path: string
          uploaded_by: string
          withdrawal_id: string
        }
        Update: {
          created_at?: string
          file_path?: string
          uploaded_by?: string
          withdrawal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "withdrawal_receipts_withdrawal_id_fkey"
            columns: ["withdrawal_id"]
            isOneToOne: true
            referencedRelation: "withdrawals"
            referencedColumns: ["id"]
          },
        ]
      }
      withdrawals: {
        Row: {
          amount: number
          fee: number
          id: string
          investment_id: string | null
          net_amount: number
          pix_key: string
          processed_at: string | null
          rejection_reason: string | null
          requested_at: string
          status: string
          user_email: string | null
          user_id: string
          user_seen_at: string | null
        }
        Insert: {
          amount: number
          fee: number
          id?: string
          investment_id?: string | null
          net_amount: number
          pix_key: string
          processed_at?: string | null
          rejection_reason?: string | null
          requested_at?: string
          status?: string
          user_email?: string | null
          user_id: string
          user_seen_at?: string | null
        }
        Update: {
          amount?: number
          fee?: number
          id?: string
          investment_id?: string | null
          net_amount?: number
          pix_key?: string
          processed_at?: string | null
          rejection_reason?: string | null
          requested_at?: string
          status?: string
          user_email?: string | null
          user_id?: string
          user_seen_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      account_access_allowed: { Args: never; Returns: boolean }
      activate_free_plan: {
        Args: never
        Returns: {
          amount: number
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          confirmed_at: string | null
          contracted_annual_rate: number | null
          contracted_duration_days: number | null
          contracted_plan_name: string | null
          created_at: string
          id: string
          plan_id: string
          status: string
          user_email: string | null
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "investments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_customer_balances: {
        Args: never
        Returns: {
          balance: number
          user_id: string
        }[]
      }
      admin_daily_code: {
        Args: never
        Returns: {
          code: string
          code_date: string
          created_at: string
        }
        SetofOptions: {
          from: "*"
          to: "daily_codes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      assert_account_access: { Args: never; Returns: undefined }
      assert_special_withdrawal_eligible: { Args: never; Returns: undefined }
      attach_withdrawal_receipt: {
        Args: { _file_path: string; _withdrawal_id: string }
        Returns: undefined
      }
      award_referral_spin: { Args: { _referred: string }; Returns: undefined }
      can_read_community_receipt: { Args: { _path: string }; Returns: boolean }
      cancel_customer_plan: {
        Args: { _investment_id: string; _reason: string }
        Returns: undefined
      }
      collective_activity_banner: {
        Args: never
        Returns: {
          amount_floor: number
          category: string
          customers_floor: number
          week_start: string
        }[]
      }
      community_member_counts: {
        Args: never
        Returns: {
          members: number
          online: number
        }[]
      }
      confirmed_investment_banner: {
        Args: never
        Returns: {
          amount: number
          client_code: string
        }[]
      }
      confirmed_investment_banner_with_time: {
        Args: never
        Returns: {
          amount: number
          client_code: string
          invested_at: string
        }[]
      }
      correct_daily_earning: {
        Args: {
          _corrected_amount: number
          _earning_id: string
          _expected_amount: number
          _reason: string
          _request_id: string
        }
        Returns: {
          amount: number
          corrected_amount: number
          created_at: string
          created_by: string
          earning_id: string
          id: string
          investment_id: string
          previous_amount: number
          reason: string
          request_id: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "earning_adjustments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      credit_daily_earning: {
        Args: { _amount: number; _date: string; _investment_id: string }
        Returns: {
          amount: number
          created_at: string
          created_by: string
          earning_date: string
          id: string
          investment_id: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "investment_earnings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      daily_code_remaining: { Args: never; Returns: number }
      do_checkin: {
        Args: never
        Returns: {
          amount: number
          created_at: string
          id: string
          paid: boolean
          paid_at: string | null
          user_email: string | null
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "checkins"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      earnings_account_balance: { Args: { _uid: string }; Returns: number }
      ensure_daily_code: {
        Args: never
        Returns: {
          code: string
          code_date: string
          created_at: string
        }
        SetofOptions: {
          from: "*"
          to: "daily_codes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      has_paid_plan: { Args: { _uid: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hide_community_message: { Args: { _id: string }; Returns: undefined }
      investment_cycle_days: { Args: { _plan_id: string }; Returns: number }
      list_community_messages: {
        Args: never
        Returns: {
          body: string
          id: string
          mine: boolean
          sender_code: string
          sent_at: string
        }[]
      }
      list_community_messages_with_receipts: {
        Args: never
        Returns: {
          body: string
          id: string
          mine: boolean
          receipt_path: string
          sender_code: string
          sent_at: string
        }[]
      }
      list_community_notification_targets: {
        Args: never
        Returns: {
          id: string
          message_id: string
          sender_code: string
          sent_at: string
        }[]
      }
      list_community_notifications: {
        Args: never
        Returns: {
          id: string
          sender_code: string
          sent_at: string
        }[]
      }
      mark_plan_expiry_read: {
        Args: { _investment_id: string }
        Returns: undefined
      }
      mark_withdrawals_seen: { Args: never; Returns: undefined }
      my_plan_expiry_notices: {
        Args: never
        Returns: {
          expires_at: string
          investment_id: string
          plan_name: string
          read_at: string
        }[]
      }
      my_referral_stats: {
        Args: never
        Returns: {
          ativados: number
          cadastrados: number
        }[]
      }
      my_withdrawal_balance: { Args: never; Returns: number }
      new_profile_code: { Args: never; Returns: string }
      paid_withdrawal_banner: {
        Args: never
        Returns: {
          amount: number
          client_code: string
        }[]
      }
      paid_withdrawal_banner_with_time: {
        Args: never
        Returns: {
          amount: number
          client_code: string
          paid_at: string
        }[]
      }
      read_community_notification: {
        Args: { _notification_id: string }
        Returns: string
      }
      read_community_notifications: { Args: never; Returns: undefined }
      record_account_ban: {
        Args: {
          _actor: string
          _banned: boolean
          _reason: string
          _user_id: string
        }
        Returns: undefined
      }
      redeem_daily_code: {
        Args: { _code: string }
        Returns: {
          amount: number
          code_date: string
          created_at: string
          id: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "code_rewards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      request_investment_redemption: {
        Args: { _investment_id: string; _pix_key: string }
        Returns: {
          amount: number
          fee: number
          id: string
          investment_id: string | null
          net_amount: number
          pix_key: string
          processed_at: string | null
          rejection_reason: string | null
          requested_at: string
          status: string
          user_email: string | null
          user_id: string
          user_seen_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "withdrawals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      request_withdrawal: {
        Args: { _amount: number; _pix_key: string }
        Returns: {
          amount: number
          fee: number
          id: string
          investment_id: string | null
          net_amount: number
          pix_key: string
          processed_at: string | null
          rejection_reason: string | null
          requested_at: string
          status: string
          user_email: string | null
          user_id: string
          user_seen_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "withdrawals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      send_community_message: { Args: { _body: string }; Returns: string }
      send_community_receipt: { Args: { _path: string }; Returns: string }
      set_referrer: { Args: { _code: string }; Returns: boolean }
      set_withdrawals_paused: { Args: { _paused: boolean }; Returns: boolean }
      special_withdrawal_eligible: { Args: { _at: string }; Returns: boolean }
      spin_referral_roulette: {
        Args: { _spin_id: string }
        Returns: {
          amount: number | null
          created_at: string
          id: string
          investment_id: string
          referred_user_id: string
          spun_at: string | null
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "referral_spins"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      touch_platform_presence: { Args: never; Returns: undefined }
      withdrawal_window_open: { Args: { _at: string }; Returns: boolean }
      withdrawals_paused: { Args: never; Returns: boolean }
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
