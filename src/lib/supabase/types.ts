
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
                },"bills": {
                  Row: {
                    "amount": number,"cancelled_at": string | null,"cancelled_by": string | null,"created_at": string,"created_by": string,"description": string,"due_on": string,"id": string,"paid_amount": number | null,"paid_by": string | null,"paid_on": string | null,"purchase_id": string | null,"store_id": number,"supplier_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"created_at"?: string,"created_by": string,"description": string,"due_on": string,"id"?: string,"paid_amount"?: number | null,"paid_by"?: string | null,"paid_on"?: string | null,"purchase_id"?: string | null,"store_id": number,"supplier_id"?: string | null
                  }
                  Update: {
                    "amount"?: number,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"created_at"?: string,"created_by"?: string,"description"?: string,"due_on"?: string,"id"?: string,"paid_amount"?: number | null,"paid_by"?: string | null,"paid_on"?: string | null,"purchase_id"?: string | null,"store_id"?: number,"supplier_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "bills_purchase_id_fkey"
      columns: ["purchase_id"]
isOneToOne: false
      referencedRelation: "purchases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bills_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bills_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"cash_entries": {
                  Row: {
                    "actor_id": string | null,"actor_name": string,"amount": number,"bill_id": string | null,"category": Database["public"]['Enums']["cash_category"],"created_at": string,"description": string | null,"id": number,"method": Database["public"]['Enums']["payment_method"],"order_id": string | null,"repair_id": string | null,"reverses_id": number | null,"session_id": number,"store_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"actor_name": string,"amount": number,"bill_id"?: string | null,"category": Database["public"]['Enums']["cash_category"],"created_at"?: string,"description"?: string | null,"id"?: never,"method": Database["public"]['Enums']["payment_method"],"order_id"?: string | null,"repair_id"?: string | null,"reverses_id"?: number | null,"session_id": number,"store_id": number
                  }
                  Update: {
                    "actor_id"?: string | null,"actor_name"?: string,"amount"?: number,"bill_id"?: string | null,"category"?: Database["public"]['Enums']["cash_category"],"created_at"?: string,"description"?: string | null,"id"?: never,"method"?: Database["public"]['Enums']["payment_method"],"order_id"?: string | null,"repair_id"?: string | null,"reverses_id"?: number | null,"session_id"?: number,"store_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "cash_entries_bill_id_fkey"
      columns: ["bill_id"]
isOneToOne: false
      referencedRelation: "bills"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_entries_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_entries_repair_id_fkey"
      columns: ["repair_id"]
isOneToOne: false
      referencedRelation: "repairs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_entries_reverses_id_fkey"
      columns: ["reverses_id"]
isOneToOne: true
      referencedRelation: "cash_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_entries_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "cash_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_entries_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"cash_sessions": {
                  Row: {
                    "closed_at": string | null,"closed_by": string | null,"counted_amount": number | null,"expected_amount": number | null,"id": number,"note": string | null,"opened_at": string,"opened_by": string,"opening_amount": number,"store_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string | null,"closed_by"?: string | null,"counted_amount"?: number | null,"expected_amount"?: number | null,"id"?: never,"note"?: string | null,"opened_at"?: string,"opened_by": string,"opening_amount": number,"store_id": number
                  }
                  Update: {
                    "closed_at"?: string | null,"closed_by"?: string | null,"counted_amount"?: number | null,"expected_amount"?: number | null,"id"?: never,"note"?: string | null,"opened_at"?: string,"opened_by"?: string,"opening_amount"?: number,"store_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "cash_sessions_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "created_at": string,"created_by": string,"document": string | null,"id": string,"name": string,"phone": string | null,"search_text": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"document"?: string | null,"id"?: string,"name": string,"phone"?: string | null,"search_text"?: never
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"document"?: string | null,"id"?: string,"name"?: string,"phone"?: string | null,"search_text"?: never
                  }
                  Relationships: [
                    
                  ]
                },"invoices": {
                  Row: {
                    "blocked_parts": (string)[],"created_at": string,"order_id": string,"status": Database["public"]['Enums']["invoice_status"],"store_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_parts"?: (string)[],"created_at"?: string,"order_id": string,"status": Database["public"]['Enums']["invoice_status"],"store_id": number
                  }
                  Update: {
                    "blocked_parts"?: (string)[],"created_at"?: string,"order_id"?: string,"status"?: Database["public"]['Enums']["invoice_status"],"store_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "code": string,"line": number,"name": string,"order_id": string,"part_id": string,"quantity": number,"source_store_id": number,"total": number,"unit": string,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"line": number,"name": string,"order_id": string,"part_id": string,"quantity": number,"source_store_id": number,"total": number,"unit": string,"unit_price": number
                  }
                  Update: {
                    "code"?: string,"line"?: number,"name"?: string,"order_id"?: string,"part_id"?: string,"quantity"?: number,"source_store_id"?: number,"total"?: number,"unit"?: string,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_part_id_fkey"
      columns: ["part_id"]
isOneToOne: false
      referencedRelation: "parts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_source_store_id_fkey"
      columns: ["source_store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "cancel_reason": string | null,"cancelled_at": string | null,"cancelled_by": string | null,"cashier_id": string | null,"cashier_name": string | null,"created_at": string,"customer_document": string | null,"customer_id": string | null,"customer_name": string | null,"discount": number,"id": string,"number": number,"offline_sold_at": string | null,"paid_at": string | null,"review": (string)[],"seller_id": string | null,"seller_name": string,"status": Database["public"]['Enums']["order_status"],"store_id": number,"subtotal": number,"technician": boolean,"total": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"cashier_id"?: string | null,"cashier_name"?: string | null,"created_at"?: string,"customer_document"?: string | null,"customer_id"?: string | null,"customer_name"?: string | null,"discount"?: number,"id": string,"number"?: never,"offline_sold_at"?: string | null,"paid_at"?: string | null,"review"?: (string)[],"seller_id"?: string | null,"seller_name": string,"status"?: Database["public"]['Enums']["order_status"],"store_id": number,"subtotal": number,"technician"?: boolean,"total": number
                  }
                  Update: {
                    "cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"cashier_id"?: string | null,"cashier_name"?: string | null,"created_at"?: string,"customer_document"?: string | null,"customer_id"?: string | null,"customer_name"?: string | null,"discount"?: number,"id"?: string,"number"?: never,"offline_sold_at"?: string | null,"paid_at"?: string | null,"review"?: (string)[],"seller_id"?: string | null,"seller_name"?: string,"status"?: Database["public"]['Enums']["order_status"],"store_id"?: number,"subtotal"?: number,"technician"?: boolean,"total"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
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
                    "confirmed_at": string | null,"confirmed_by": string | null,"icms_code": string | null,"icms_treatment": string | null,"ncm": string | null,"part_id": string,"status": Database["public"]['Enums']["tax_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_at"?: string | null,"confirmed_by"?: string | null,"icms_code"?: string | null,"icms_treatment"?: string | null,"ncm"?: string | null,"part_id": string,"status"?: Database["public"]['Enums']["tax_status"]
                  }
                  Update: {
                    "confirmed_at"?: string | null,"confirmed_by"?: string | null,"icms_code"?: string | null,"icms_treatment"?: string | null,"ncm"?: string | null,"part_id"?: string,"status"?: Database["public"]['Enums']["tax_status"]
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
                    "active": boolean,"barcode": string | null,"code": string,"created_at": string,"edited_at": string | null,"group_name": string | null,"id": string,"manufacturer_code": string | null,"name": string,"notes": string | null,"photo": string | null,"price": number | null,"search_text": string,"unit": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"barcode"?: string | null,"code": string,"created_at"?: string,"edited_at"?: string | null,"group_name"?: string | null,"id"?: string,"manufacturer_code"?: string | null,"name": string,"notes"?: string | null,"photo"?: string | null,"price"?: number | null,"search_text"?: never,"unit"?: string
                  }
                  Update: {
                    "active"?: boolean,"barcode"?: string | null,"code"?: string,"created_at"?: string,"edited_at"?: string | null,"group_name"?: string | null,"id"?: string,"manufacturer_code"?: string | null,"name"?: string,"notes"?: string | null,"photo"?: string | null,"price"?: number | null,"search_text"?: never,"unit"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "active": boolean,"created_at": string,"duty": Database["public"]['Enums']["duty"],"full_name": string,"role": Database["public"]['Enums']["user_role"],"store_id": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"duty"?: Database["public"]['Enums']["duty"],"full_name": string,"role": Database["public"]['Enums']["user_role"],"store_id"?: number | null,"user_id": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"duty"?: Database["public"]['Enums']["duty"],"full_name"?: string,"role"?: Database["public"]['Enums']["user_role"],"store_id"?: number | null,"user_id"?: string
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
                },"purchase_items": {
                  Row: {
                    "description": string,"line": number,"pack": number,"part_id": string | null,"purchase_id": string,"quantity": number,"stocked": boolean,"supplier_code": string | null,"total": number,"unit": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"line": number,"pack"?: number,"part_id"?: string | null,"purchase_id": string,"quantity": number,"stocked"?: boolean,"supplier_code"?: string | null,"total": number,"unit": string
                  }
                  Update: {
                    "description"?: string,"line"?: number,"pack"?: number,"part_id"?: string | null,"purchase_id"?: string,"quantity"?: number,"stocked"?: boolean,"supplier_code"?: string | null,"total"?: number,"unit"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_items_part_id_fkey"
      columns: ["part_id"]
isOneToOne: false
      referencedRelation: "parts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_items_purchase_id_fkey"
      columns: ["purchase_id"]
isOneToOne: false
      referencedRelation: "purchases"
      referencedColumns: ["id"]
    }
                  ]
                },"purchases": {
                  Row: {
                    "cancelled_at": string | null,"cancelled_by": string | null,"created_at": string,"created_by": string,"id": string,"installments": NonNullable<Json>,"invoice_key": string | null,"invoice_number": string | null,"issued_on": string | null,"number": number,"received_at": string | null,"received_by": string | null,"status": Database["public"]['Enums']["purchase_status"],"store_id": number,"supplier_id": string,"total": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_at"?: string | null,"cancelled_by"?: string | null,"created_at"?: string,"created_by": string,"id"?: string,"installments"?: NonNullable<Json>,"invoice_key"?: string | null,"invoice_number"?: string | null,"issued_on"?: string | null,"number"?: never,"received_at"?: string | null,"received_by"?: string | null,"status"?: Database["public"]['Enums']["purchase_status"],"store_id": number,"supplier_id": string,"total": number
                  }
                  Update: {
                    "cancelled_at"?: string | null,"cancelled_by"?: string | null,"created_at"?: string,"created_by"?: string,"id"?: string,"installments"?: NonNullable<Json>,"invoice_key"?: string | null,"invoice_number"?: string | null,"issued_on"?: string | null,"number"?: never,"received_at"?: string | null,"received_by"?: string | null,"status"?: Database["public"]['Enums']["purchase_status"],"store_id"?: number,"supplier_id"?: string,"total"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchases_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchases_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"repair_items": {
                  Row: {
                    "code": string,"line": number,"name": string,"part_id": string,"quantity": number,"repair_id": string,"total": number,"unit": string,"unit_price": number,"used": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"line": number,"name": string,"part_id": string,"quantity": number,"repair_id": string,"total": number,"unit": string,"unit_price": number,"used"?: boolean
                  }
                  Update: {
                    "code"?: string,"line"?: number,"name"?: string,"part_id"?: string,"quantity"?: number,"repair_id"?: string,"total"?: number,"unit"?: string,"unit_price"?: number,"used"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "repair_items_part_id_fkey"
      columns: ["part_id"]
isOneToOne: false
      referencedRelation: "parts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_items_repair_id_fkey"
      columns: ["repair_id"]
isOneToOne: false
      referencedRelation: "repairs"
      referencedColumns: ["id"]
    }
                  ]
                },"repairs": {
                  Row: {
                    "accessories": string | null,"appliance": string,"approved_total": number | null,"brand_model": string | null,"cancel_reason": string | null,"cancelled_at": string | null,"cancelled_by": string | null,"category": Database["public"]['Enums']["cash_category"],"created_at": string,"created_by": string,"customer_name": string,"customer_phone": string | null,"defect": string,"delivered_at": string | null,"delivered_by": string | null,"diagnosis": string | null,"id": string,"labor": number,"number": number,"parts_total": number,"status": Database["public"]['Enums']["repair_status"],"store_id": number,"technician_id": number | null,"total": number,"warranty_days": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accessories"?: string | null,"appliance": string,"approved_total"?: number | null,"brand_model"?: string | null,"cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"category": Database["public"]['Enums']["cash_category"],"created_at"?: string,"created_by": string,"customer_name": string,"customer_phone"?: string | null,"defect": string,"delivered_at"?: string | null,"delivered_by"?: string | null,"diagnosis"?: string | null,"id"?: string,"labor"?: number,"number"?: never,"parts_total"?: number,"status"?: Database["public"]['Enums']["repair_status"],"store_id": number,"technician_id"?: number | null,"total"?: number,"warranty_days"?: number | null
                  }
                  Update: {
                    "accessories"?: string | null,"appliance"?: string,"approved_total"?: number | null,"brand_model"?: string | null,"cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"category"?: Database["public"]['Enums']["cash_category"],"created_at"?: string,"created_by"?: string,"customer_name"?: string,"customer_phone"?: string | null,"defect"?: string,"delivered_at"?: string | null,"delivered_by"?: string | null,"diagnosis"?: string | null,"id"?: string,"labor"?: number,"number"?: never,"parts_total"?: number,"status"?: Database["public"]['Enums']["repair_status"],"store_id"?: number,"technician_id"?: number | null,"total"?: number,"warranty_days"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "repairs_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repairs_technician_id_fkey"
      columns: ["technician_id"]
isOneToOne: false
      referencedRelation: "technicians"
      referencedColumns: ["id"]
    }
                  ]
                },"settings": {
                  Row: {
                    "employee_discount_limit": number,"id": boolean,"repair_warranty_days": number | null,"technician_discount": number
                  }
                  ComputedFields: never
                  Insert: {
                    "employee_discount_limit"?: number,"id"?: boolean,"repair_warranty_days"?: number | null,"technician_discount"?: number
                  }
                  Update: {
                    "employee_discount_limit"?: number,"id"?: boolean,"repair_warranty_days"?: number | null,"technician_discount"?: number
                  }
                  Relationships: [
                    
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
                    "actor_id": string | null,"actor_name": string,"balance": number,"created_at": string,"delta": number,"id": number,"kind": Database["public"]['Enums']["movement_kind"],"note": string | null,"order_id": string | null,"part_id": string,"store_id": number,"transfer_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"actor_name": string,"balance": number,"created_at"?: string,"delta": number,"id"?: never,"kind": Database["public"]['Enums']["movement_kind"],"note"?: string | null,"order_id"?: string | null,"part_id": string,"store_id": number,"transfer_id"?: string | null
                  }
                  Update: {
                    "actor_id"?: string | null,"actor_name"?: string,"balance"?: number,"created_at"?: string,"delta"?: number,"id"?: never,"kind"?: Database["public"]['Enums']["movement_kind"],"note"?: string | null,"order_id"?: string | null,"part_id"?: string,"store_id"?: number,"transfer_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_movements_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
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
                },"supplier_parts": {
                  Row: {
                    "pack": number,"part_id": string,"supplier_code": string,"supplier_id": string,"unit": string
                  }
                  ComputedFields: never
                  Insert: {
                    "pack": number,"part_id": string,"supplier_code": string,"supplier_id": string,"unit": string
                  }
                  Update: {
                    "pack"?: number,"part_id"?: string,"supplier_code"?: string,"supplier_id"?: string,"unit"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "supplier_parts_part_id_fkey"
      columns: ["part_id"]
isOneToOne: false
      referencedRelation: "parts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "supplier_parts_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"suppliers": {
                  Row: {
                    "created_at": string,"document": string | null,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"document"?: string | null,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"document"?: string | null,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"technicians": {
                  Row: {
                    "active": boolean,"id": number,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"id"?: never,"name": string
                  }
                  Update: {
                    "active"?: boolean,"id"?: never,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_cash_entry":
{ Args: { "p_amount": number,"p_category": Database["public"]['Enums']["cash_category"],"p_description"?: string,"p_method": Database["public"]['Enums']["payment_method"],"p_store": number }; Returns: undefined
                           },
"add_technician":
{ Args: { "p_name": string }; Returns: undefined
                           },
"adjust_stock":
{ Args: { "p_delta": number,"p_note": string,"p_part": string,"p_store": number }; Returns: number
                           },
"approve_repair":
{ Args: { "p_repair": string,"p_total": number }; Returns: undefined
                           },
"cancel_bill":
{ Args: { "p_bill": string }; Returns: undefined
                           },
"cancel_order":
{ Args: { "p_order": string,"p_reason"?: string }; Returns: undefined
                           },
"cancel_purchase":
{ Args: { "p_purchase": string }; Returns: undefined
                           },
"cancel_repair":
{ Args: { "p_reason": string,"p_repair": string }; Returns: undefined
                           },
"close_cash":
{ Args: { "p_counted": number,"p_note"?: string,"p_store": number }; Returns: undefined
                           },
"count_stock":
{ Args: { "p_note"?: string,"p_part": string,"p_quantity": number,"p_store": number }; Returns: number
                           },
"delete_customer":
{ Args: { "p_customer": string }; Returns: undefined
                           },
"deliver_repair":
{ Args: { "p_payments": Json,"p_repair": string,"p_total": number }; Returns: undefined
                           },
"finish_repair":
{ Args: { "p_repair": string }; Returns: undefined
                           },
"import_ncm":
{ Args: { "p_rows": Json }; Returns: Json
                           },
"import_parts":
{ Args: { "p_rows": Json }; Returns: Json
                           },
"offline_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"open_cash":
{ Args: { "p_amount": number,"p_store": number }; Returns: undefined
                           },
"part_groups":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"pay_bill":
{ Args: { "p_amount": number,"p_bill": string,"p_from_drawer": boolean,"p_paid_on": string }; Returns: undefined
                           },
"pay_order":
{ Args: { "p_order": string,"p_payments": Json,"p_total": number }; Returns: undefined
                           },
"receive_purchase":
{ Args: { "p_purchase": string }; Returns: undefined
                           },
"record_offline_sale":
{ Args: { "p_customer_document": string,"p_customer_name": string,"p_discount": number,"p_id": string,"p_items": Json,"p_payments": Json,"p_sold_at": string,"p_sold_by": string,"p_store": number,"p_technician": boolean,"p_total": number }; Returns: number
                           },
"refuse_repair":
{ Args: { "p_fee"?: number,"p_repair": string }; Returns: undefined
                           },
"reopen_repair":
{ Args: { "p_repair": string }; Returns: undefined
                           },
"reverse_cash_entry":
{ Args: { "p_entry": number }; Returns: undefined
                           },
"save_bill":
{ Args: { "p_amount": number,"p_description": string,"p_due_on": string,"p_id"?: string,"p_store": number,"p_supplier_name"?: string }; Returns: undefined
                           },
"save_customer":
{ Args: { "p_document"?: string,"p_id"?: string,"p_name": string,"p_phone"?: string }; Returns: string
                           },
"save_order":
{ Args: { "p_customer"?: string,"p_customer_document"?: string,"p_customer_name"?: string,"p_discount"?: number,"p_id": string,"p_items": Json,"p_store": number,"p_technician"?: boolean }; Returns: number
                           },
"save_part":
{ Args: { "p_active": boolean,"p_barcode": string,"p_code": string,"p_cost": number,"p_group": string,"p_id": string,"p_manufacturer_code": string,"p_name": string,"p_notes": string,"p_price": number,"p_unit": string }; Returns: string
                           },
"save_purchase":
{ Args: { "p_id"?: string,"p_installments": Json,"p_invoice_key"?: string,"p_invoice_number"?: string,"p_issued_on"?: string,"p_items": Json,"p_store": number,"p_supplier_document": string,"p_supplier_name": string,"p_total": number }; Returns: string
                           },
"save_repair":
{ Args: { "p_accessories": string,"p_appliance": string,"p_brand_model": string,"p_category": Database["public"]['Enums']["cash_category"],"p_customer_name": string,"p_customer_phone": string,"p_defect": string,"p_id"?: string,"p_store": number }; Returns: string
                           },
"save_repair_quote":
{ Args: { "p_diagnosis": string,"p_items": Json,"p_labor": number,"p_repair": string,"p_technician"?: number }; Returns: undefined
                           },
"search_customers":
{ Args: { "p_limit"?: number,"p_offset"?: number,"p_query"?: string }; Returns: {
              "document": string,"id": string,"last_purchase_at": string,"name": string,"phone": string,"total": number
            }[]
                           },
"search_parts":
{ Args: { "p_filter"?: string,"p_groups"?: (string)[],"p_limit"?: number,"p_offset"?: number,"p_query"?: string,"p_sort"?: string,"p_store"?: number }; Returns: {
              "active": boolean,"code": string,"group_name": string,"id": string,"manufacturer_code": string,"name": string,"notes": string,"photo": string,"price": number,"stock": Json,"total": number,"unit": string
            }[]
                           },
"set_discounts":
{ Args: { "p_employee_limit": number,"p_technician": number }; Returns: undefined
                           },
"set_duty":
{ Args: { "p_duty": Database["public"]['Enums']["duty"],"p_user": string }; Returns: undefined
                           },
"set_minimum":
{ Args: { "p_minimum": number,"p_part": string,"p_store": number }; Returns: undefined
                           },
"set_ncm":
{ Args: { "p_ncm"?: string,"p_parts": (string)[],"p_reviewed"?: boolean }; Returns: number
                           },
"set_part_photo":
{ Args: { "p_part": string,"p_photo": string }; Returns: undefined
                           },
"set_repair_warranty":
{ Args: { "p_days"?: number }; Returns: undefined
                           },
"set_technician_active":
{ Args: { "p_active": boolean,"p_technician": number }; Returns: undefined
                           },
"store_summary":
{ Args: Record<PropertyKey, never>; Returns: {
              "active_parts": number,"counted": number,"low": number,"negative": number,"parts_in_stock": number,"store_id": number,"store_name": string
            }[]
                           },
"transfer_stock":
{ Args: { "p_from": number,"p_note"?: string,"p_part": string,"p_quantity": number,"p_to": number }; Returns: undefined
                           },
"undo_bill_payment":
{ Args: { "p_bill": string }; Returns: undefined
                           },
"undo_purchase":
{ Args: { "p_purchase": string }; Returns: undefined
                           },
"undo_repair_delivery":
{ Args: { "p_reason": string,"p_repair": string }; Returns: undefined
                           },
"update_user":
{ Args: { "p_active": boolean,"p_name": string,"p_role": Database["public"]['Enums']["user_role"],"p_store": number,"p_user": string }; Returns: undefined
                           },
"use_repair_part":
{ Args: { "p_part": string,"p_repair": string,"p_used": boolean }; Returns: undefined
                           }
          }
          Enums: {
            "cash_category": "part_sale"|"service_appliance"|"service_refrigeration"|"service_workshop"|"service_external"|"other_income"|"expense"|"cash_supply"|"cash_withdrawal","duty": "both"|"seller"|"cashier","invoice_status": "simulated"|"blocked"|"cancelled","movement_kind": "import"|"count"|"adjustment"|"transfer_out"|"transfer_in"|"sale"|"sale_return"|"repair_use"|"repair_return"|"purchase"|"purchase_return","order_status": "open"|"paid"|"cancelled","payment_method": "cash"|"pix"|"debit"|"credit","purchase_status": "draft"|"received"|"cancelled","repair_status": "received"|"quoted"|"approved"|"ready"|"refused"|"delivered"|"cancelled","tax_status": "unreviewed"|"doubtful"|"reviewed","user_role": "employee"|"owner"|"accountant"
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
            "cash_category": ["part_sale", "service_appliance", "service_refrigeration", "service_workshop", "service_external", "other_income", "expense", "cash_supply", "cash_withdrawal"],"duty": ["both", "seller", "cashier"],"invoice_status": ["simulated", "blocked", "cancelled"],"movement_kind": ["import", "count", "adjustment", "transfer_out", "transfer_in", "sale", "sale_return", "repair_use", "repair_return", "purchase", "purchase_return"],"order_status": ["open", "paid", "cancelled"],"payment_method": ["cash", "pix", "debit", "credit"],"purchase_status": ["draft", "received", "cancelled"],"repair_status": ["received", "quoted", "approved", "ready", "refused", "delivered", "cancelled"],"tax_status": ["unreviewed", "doubtful", "reviewed"],"user_role": ["employee", "owner", "accountant"]
          }
        }
} as const
