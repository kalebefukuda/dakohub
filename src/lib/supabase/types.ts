
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "audit_log": {
                  Row: {
                    "actor_id": string | null,"changes": NonNullable<Json>,"created_at": string,"id": number,"record_id": string,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"changes": NonNullable<Json>,"created_at"?: string,"id"?: never,"record_id": string,"table_name": string
                  }
                  Update: {
                    "actor_id"?: string | null,"changes"?: NonNullable<Json>,"created_at"?: string,"id"?: never,"record_id"?: string,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"part_costs": {
                  Row: {
                    "cost": number,"part_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cost": number,"part_id": string
                  }
                  Update: {
                    "cost"?: number,"part_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "part_costs_part_id_fkey"
      columns: ["part_id"]
isOneToOne: true
      referencedRelation: "parts"
      referencedColumns: ["id"]
    }
                  ]
                },"part_taxes": {
                  Row: {
                    "icms_code": string | null,"icms_treatment": string | null,"ncm": string | null,"part_id": string,"status": Database["public"]['Enums']["tax_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "icms_code"?: string | null,"icms_treatment"?: string | null,"ncm"?: string | null,"part_id": string,"status"?: Database["public"]['Enums']["tax_status"]
                  }
                  Update: {
                    "icms_code"?: string | null,"icms_treatment"?: string | null,"ncm"?: string | null,"part_id"?: string,"status"?: Database["public"]['Enums']["tax_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "part_taxes_part_id_fkey"
      columns: ["part_id"]
isOneToOne: true
      referencedRelation: "parts"
      referencedColumns: ["id"]
    }
                  ]
                },"parts": {
                  Row: {
                    "active": boolean,"barcode": string | null,"code": string,"created_at": string,"edited_at": string | null,"group_name": string | null,"id": string,"manufacturer_code": string | null,"name": string,"notes": string | null,"price": number | null,"search_text": string,"unit": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"barcode"?: string | null,"code": string,"created_at"?: string,"edited_at"?: string | null,"group_name"?: string | null,"id"?: string,"manufacturer_code"?: string | null,"name": string,"notes"?: string | null,"price"?: number | null,"search_text"?: never,"unit"?: string
                  }
                  Update: {
                    "active"?: boolean,"barcode"?: string | null,"code"?: string,"created_at"?: string,"edited_at"?: string | null,"group_name"?: string | null,"id"?: string,"manufacturer_code"?: string | null,"name"?: string,"notes"?: string | null,"price"?: number | null,"search_text"?: never,"unit"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "active": boolean,"created_at": string,"full_name": string,"role": Database["public"]['Enums']["user_role"],"store_id": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"full_name": string,"role": Database["public"]['Enums']["user_role"],"store_id"?: number | null,"user_id": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"full_name"?: string,"role"?: Database["public"]['Enums']["user_role"],"store_id"?: number | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"stock": {
                  Row: {
                    "counted_at": string | null,"minimum": number,"part_id": string,"quantity": number,"store_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "counted_at"?: string | null,"minimum"?: number,"part_id": string,"quantity"?: number,"store_id": number
                  }
                  Update: {
                    "counted_at"?: string | null,"minimum"?: number,"part_id"?: string,"quantity"?: number,"store_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_part_id_fkey"
      columns: ["part_id"]
isOneToOne: false
      referencedRelation: "parts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_movements": {
                  Row: {
                    "actor_id": string | null,"actor_name": string,"balance": number,"created_at": string,"delta": number,"id": number,"kind": Database["public"]['Enums']["movement_kind"],"note": string | null,"part_id": string,"store_id": number,"transfer_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"actor_name": string,"balance": number,"created_at"?: string,"delta": number,"id"?: never,"kind": Database["public"]['Enums']["movement_kind"],"note"?: string | null,"part_id": string,"store_id": number,"transfer_id"?: string | null
                  }
                  Update: {
                    "actor_id"?: string | null,"actor_name"?: string,"balance"?: number,"created_at"?: string,"delta"?: number,"id"?: never,"kind"?: Database["public"]['Enums']["movement_kind"],"note"?: string | null,"part_id"?: string,"store_id"?: number,"transfer_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_movements_part_id_fkey"
      columns: ["part_id"]
isOneToOne: false
      referencedRelation: "parts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"stores": {
                  Row: {
                    "cnpj": string | null,"id": number,"is_main": boolean,"name": string,"state_registration": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cnpj"?: string | null,"id": number,"is_main"?: boolean,"name": string,"state_registration"?: string | null
                  }
                  Update: {
                    "cnpj"?: string | null,"id"?: number,"is_main"?: boolean,"name"?: string,"state_registration"?: string | null
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "adjust_stock":
{ Args: { "p_delta": number,"p_note": string,"p_part": string,"p_store": number }; Returns: number
                           },
"count_stock":
{ Args: { "p_note"?: string,"p_part": string,"p_quantity": number,"p_store": number }; Returns: number
                           },
"import_parts":
{ Args: { "p_rows": Json }; Returns: Json
                           },
"part_groups":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"save_part":
{ Args: { "p_active": boolean,"p_barcode": string,"p_code": string,"p_cost": number,"p_group": string,"p_id": string,"p_manufacturer_code": string,"p_name": string,"p_notes": string,"p_price": number,"p_unit": string }; Returns: string
                           },
"search_parts":
{ Args: { "p_filter"?: string,"p_limit"?: number,"p_offset"?: number,"p_query"?: string,"p_store"?: number }; Returns: {
              "active": boolean,"code": string,"group_name": string,"id": string,"manufacturer_code": string,"name": string,"price": number,"stock": Json,"total": number,"unit": string
            }[]
                           },
"set_minimum":
{ Args: { "p_minimum": number,"p_part": string,"p_store": number }; Returns: undefined
                           },
"store_summary":
{ Args: Record<PropertyKey, never>; Returns: {
              "active_parts": number,"counted": number,"low": number,"negative": number,"parts_in_stock": number,"store_id": number,"store_name": string
            }[]
                           },
"transfer_stock":
{ Args: { "p_from": number,"p_note"?: string,"p_part": string,"p_quantity": number,"p_to": number }; Returns: undefined
                           },
"update_user":
{ Args: { "p_active": boolean,"p_name": string,"p_role": Database["public"]['Enums']["user_role"],"p_store": number,"p_user": string }; Returns: undefined
                           }
          }
          Enums: {
            "movement_kind": "import"|"count"|"adjustment"|"transfer_out"|"transfer_in","tax_status": "unreviewed"|"doubtful"|"reviewed","user_role": "employee"|"owner"|"accountant"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "movement_kind": ["import", "count", "adjustment", "transfer_out", "transfer_in"],"tax_status": ["unreviewed", "doubtful", "reviewed"],"user_role": ["employee", "owner", "accountant"]
          }
        }
} as const
