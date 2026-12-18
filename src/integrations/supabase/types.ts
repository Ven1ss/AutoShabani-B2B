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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      ai_query_logs: {
        Row: {
          created_at: string
          id: string
          query_text: string
          query_type: string
          response_text: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          query_text: string
          query_type?: string
          response_text: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          query_text?: string
          query_type?: string
          response_text?: string
          user_id?: string
        }
        Relationships: []
      }
      cart_items: {
        Row: {
          created_at: string
          id: string
          product_id: string
          quantity: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          quantity?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "ai_product_margins"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "ai_slow_moving_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "ai_inactive_customers"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "cart_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "ai_top_customers"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "cart_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          id: string
          user_id: string
          product_id: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          product_id: string
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          product_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          order_id: string
          price: number
          product_id: string
          quantity: number
        }
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          price: number
          product_id: string
          quantity: number
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          price?: number
          product_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "ai_unpaid_orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "ai_product_margins"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "ai_slow_moving_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_public"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          status: Database["public"]["Enums"]["order_status"]
          total_amount: number
          updated_at: string
          user_id: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          status?: Database["public"]["Enums"]["order_status"]
          total_amount: number
          updated_at?: string
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          status?: Database["public"]["Enums"]["order_status"]
          total_amount?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "ai_inactive_customers"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "ai_top_customers"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          brand: string
          category: string | null
          code: string
          created_at: string
          cross_reference_1: string | null
          cross_reference_2: string | null
          hidden_references: string | null
          id: string
          image_url: string | null
          name: string
          oem_number: string | null
          price: number
          purchase_price: number
          stock_quantity: number
          updated_at: string
        }
        Insert: {
          brand: string
          category?: string | null
          code: string
          created_at?: string
          cross_reference_1?: string | null
          cross_reference_2?: string | null
          hidden_references?: string | null
          id?: string
          image_url?: string | null
          name: string
          oem_number?: string | null
          price: number
          purchase_price: number
          stock_quantity?: number
          updated_at?: string
        }
        Update: {
          brand?: string
          category?: string | null
          code?: string
          created_at?: string
          cross_reference_1?: string | null
          cross_reference_2?: string | null
          hidden_references?: string | null
          id?: string
          image_url?: string | null
          name?: string
          oem_number?: string | null
          price?: number
          purchase_price?: number
          stock_quantity?: number
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address: string
          comment: string | null
          company_name: string
          created_at: string
          email: string
          fiscal_number: string | null
          first_name: string | null
          full_name: string | null
          id: string
          is_vat_registered: boolean | null
          last_name: string | null
          marketing_consent: boolean
          marketing_consent_at: string | null
          phone: string
          privacy_accepted_at: string | null
          status: Database["public"]["Enums"]["approval_status"]
          terms_accepted_at: string | null
          terms_version: string | null
          updated_at: string
          vat_number: string | null
        }
        Insert: {
          address: string
          comment?: string | null
          company_name: string
          created_at?: string
          email: string
          fiscal_number?: string | null
          first_name?: string | null
          full_name?: string | null
          id: string
          is_vat_registered?: boolean | null
          last_name?: string | null
          marketing_consent?: boolean
          marketing_consent_at?: string | null
          phone: string
          privacy_accepted_at?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          terms_accepted_at?: string | null
          terms_version?: string | null
          updated_at?: string
          vat_number?: string | null
        }
        Update: {
          address?: string
          comment?: string | null
          company_name?: string
          created_at?: string
          email?: string
          fiscal_number?: string | null
          first_name?: string | null
          full_name?: string | null
          id?: string
          is_vat_registered?: boolean | null
          last_name?: string | null
          marketing_consent?: boolean
          marketing_consent_at?: string | null
          phone?: string
          privacy_accepted_at?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          terms_accepted_at?: string | null
          terms_version?: string | null
          updated_at?: string
          vat_number?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          client_name: string | null
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          client_name?: string | null
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          client_name?: string | null
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "ai_inactive_customers"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "ai_top_customers"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      ai_inactive_customers: {
        Row: {
          company_name: string | null
          customer_id: string | null
          days_since_last_order: number | null
          email: string | null
          last_order_date: string | null
          phone: string | null
        }
        Relationships: []
      }
      ai_product_margins: {
        Row: {
          brand: string | null
          category: string | null
          code: string | null
          id: string | null
          margin: number | null
          margin_percentage: number | null
          name: string | null
          price: number | null
          purchase_price: number | null
          stock_quantity: number | null
        }
        Insert: {
          brand?: string | null
          category?: string | null
          code?: string | null
          id?: string | null
          margin?: never
          margin_percentage?: never
          name?: string | null
          price?: number | null
          purchase_price?: number | null
          stock_quantity?: number | null
        }
        Update: {
          brand?: string | null
          category?: string | null
          code?: string | null
          id?: string | null
          margin?: never
          margin_percentage?: never
          name?: string | null
          price?: number | null
          purchase_price?: number | null
          stock_quantity?: number | null
        }
        Relationships: []
      }
      ai_slow_moving_stock: {
        Row: {
          brand: string | null
          code: string | null
          id: string | null
          name: string | null
          price: number | null
          purchase_price: number | null
          stock_quantity: number | null
          stock_value: number | null
          total_sold_last_90_days: number | null
        }
        Relationships: []
      }
      ai_top_customers: {
        Row: {
          company_name: string | null
          customer_id: string | null
          email: string | null
          last_order_date: string | null
          phone: string | null
          total_orders: number | null
          total_revenue: number | null
        }
        Relationships: []
      }
      ai_unpaid_orders: {
        Row: {
          company_name: string | null
          created_at: string | null
          email: string | null
          order_id: string | null
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          phone: string | null
          total_amount: number | null
        }
        Relationships: []
      }
      products_public: {
        Row: {
          brand: string | null
          category: string | null
          code: string | null
          created_at: string | null
          cross_reference_1: string | null
          cross_reference_2: string | null
          id: string | null
          image_url: string | null
          name: string | null
          oem_number: string | null
          price: number | null
          stock_quantity: number | null
          updated_at: string | null
        }
        Insert: {
          brand?: string | null
          category?: string | null
          code?: string | null
          created_at?: string | null
          cross_reference_1?: string | null
          cross_reference_2?: string | null
          id?: string | null
          image_url?: string | null
          name?: string | null
          oem_number?: string | null
          price?: number | null
          stock_quantity?: number | null
          updated_at?: string | null
        }
        Update: {
          brand?: string | null
          category?: string | null
          code?: string | null
          created_at?: string | null
          cross_reference_1?: string | null
          cross_reference_2?: string | null
          id?: string | null
          image_url?: string | null
          name?: string | null
          oem_number?: string | null
          price?: number | null
          stock_quantity?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      get_all_products_secure: {
        Args: never
        Returns: {
          brand: string
          category: string
          code: string
          created_at: string
          cross_reference_1: string
          cross_reference_2: string
          id: string
          image_url: string
          name: string
          oem_number: string
          price: number
          purchase_price: number
          stock_quantity: number
          updated_at: string
        }[]
      }
      filter_products_secure: {
        Args: {
          p_search_term?: string | null
          p_brands?: string[] | null
          p_category?: string | null
        }
        Returns: {
          brand: string
          category: string
          code: string
          created_at: string
          cross_reference_1: string
          cross_reference_2: string
          id: string
          image_url: string
          name: string
          oem_number: string
          price: number
          purchase_price: number
          stock_quantity: number
          updated_at: string
        }[]
      }
      get_catalog_filter_options_secure: {
        Args: never
        Returns: Json
      }
      get_products_for_user: {
        Args: never
        Returns: {
          brand: string
          category: string
          code: string
          created_at: string
          cross_reference_1: string
          cross_reference_2: string
          id: string
          image_url: string
          name: string
          oem_number: string
          price: number
          stock_quantity: number
          updated_at: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      check_rate_limit: {
        Args: {
          p_user_id: string
          p_endpoint: string
          p_max_requests?: number
          p_window_minutes?: number
        }
        Returns: boolean
      }
      debt_find_matches: {
        Args: {
          p_full_name: string
          p_phone: string
          p_email: string
          p_company_name: string
          p_exclude?: string | null
        }
        Returns: Json
      }
      debt_import_ledger: {
        Args: { p_ledger: Json }
        Returns: Json
      }
      debt_save_customer: {
        Args: {
          p_id: string | null
          p_full_name: string
          p_company_name: string
          p_phone: string
          p_address: string
          p_username: string
          p_email: string
          p_notes: string
          p_acknowledge?: boolean
        }
        Returns: Json
      }
      debt_archive_customer: {
        Args: { p_id: string; p_archive: boolean }
        Returns: Json
      }
      debt_create_invoice: {
        Args: {
          p_customer_id: string
          p_invoice_number: string
          p_purchase_date: string
          p_due_date: string | null
          p_description: string
          p_notes: string
          p_items: Json
        }
        Returns: Json
      }
      debt_update_invoice: {
        Args: {
          p_invoice_id: string
          p_invoice_number: string
          p_purchase_date: string
          p_due_date: string | null
          p_description: string
          p_notes: string
          p_items: Json | null
        }
        Returns: Json
      }
      debt_void_invoice: {
        Args: { p_invoice_id: string; p_reason: string }
        Returns: Json
      }
      debt_record_payment: {
        Args: {
          p_customer_id: string
          p_payment_date: string
          p_amount: number
          p_method: string
          p_reference: string
          p_notes: string
          p_allocations: Json
        }
        Returns: Json
      }
      debt_reverse_payment: {
        Args: { p_payment_id: string; p_reason: string }
        Returns: Json
      }
      debt_customer_detail: {
        Args: { p_customer_id: string }
        Returns: Json
      }
      debt_search_customers: {
        Args: {
          p_query?: string
          p_filter?: string
          p_sort?: string
          p_limit?: number
          p_offset?: number
        }
        Returns: Json
      }
      debt_dashboard: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      debt_aging: {
        Args: { p_bucket?: string | null }
        Returns: Json
      }
      debt_report: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      debt_audit_log: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: Json
      }
      complete_account_details: {
        Args: {
          p_first_name: string
          p_last_name: string
          p_phone: string
          p_accept_terms: boolean
          p_accept_privacy: boolean
          p_marketing?: boolean
        }
        Returns: undefined
      }
      place_order_secure: {
        Args: {
          p_payment_method?: Database["public"]["Enums"]["payment_method"]
          p_comment?: string | null
        }
        Returns: string
      }
      is_admin_or_viewer: { Args: { _user_id: string }; Returns: boolean }
      normalize_search_text: { Args: { text_input: string }; Returns: string }
      search_products: {
        Args: { search_term: string }
        Returns: {
          brand: string
          category: string | null
          code: string
          created_at: string
          cross_reference_1: string | null
          cross_reference_2: string | null
          hidden_references: string | null
          id: string
          image_url: string | null
          name: string
          oem_number: string | null
          price: number
          purchase_price: number
          stock_quantity: number
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "products"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_products_secure: {
        Args: { search_term: string }
        Returns: {
          brand: string
          category: string
          code: string
          created_at: string
          cross_reference_1: string
          cross_reference_2: string
          id: string
          image_url: string
          name: string
          oem_number: string
          price: number
          purchase_price: number
          stock_quantity: number
          updated_at: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "user" | "viewer"
      approval_status: "pending" | "approved" | "rejected"
      order_status: "pending" | "completed" | "cancelled"
      payment_method: "cash" | "bank"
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
      app_role: ["admin", "user", "viewer"],
      approval_status: ["pending", "approved", "rejected"],
      order_status: ["pending", "completed", "cancelled"],
      payment_method: ["cash", "bank"],
    },
  },
} as const
