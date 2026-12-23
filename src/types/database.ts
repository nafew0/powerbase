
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
            "achievements": {
                  Row: {
                    "created_at": string,"id": string,"key": string,"metadata": NonNullable<Json>,"period_start": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"key": string,"metadata"?: NonNullable<Json>,"period_start"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"key"?: string,"metadata"?: NonNullable<Json>,"period_start"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "achievements_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "achievements_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"activation_product_secrets": {
                  Row: {
                    "license_key": string | null,"product_id": string,"updated_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "license_key"?: string | null,"product_id": string,"updated_at"?: string | null
                  }
                  Update: {
                    "license_key"?: string | null,"product_id"?: string,"updated_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activation_product_secrets_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "activation_products"
      referencedColumns: ["id"]
    }
                  ]
                },"activation_products": {
                  Row: {
                    "created_at": string | null,"description": string | null,"file_name": string | null,"file_url": string | null,"icon_url": string | null,"id": string,"instructions": string | null,"is_active": boolean | null,"monthly_limit": number,"name": string,"product_type": string,"slug": string,"updated_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"description"?: string | null,"file_name"?: string | null,"file_url"?: string | null,"icon_url"?: string | null,"id"?: string,"instructions"?: string | null,"is_active"?: boolean | null,"monthly_limit"?: number,"name": string,"product_type"?: string,"slug": string,"updated_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string | null,"description"?: string | null,"file_name"?: string | null,"file_url"?: string | null,"icon_url"?: string | null,"id"?: string,"instructions"?: string | null,"is_active"?: boolean | null,"monthly_limit"?: number,"name"?: string,"product_type"?: string,"slug"?: string,"updated_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"activation_requests": {
                  Row: {
                    "admin_notes": string | null,"created_at": string | null,"id": string,"notes": string | null,"processed_at": string | null,"processed_by": string | null,"product_id": string,"status": Database["public"]['Enums']["activation_request_status"] | null,"updated_at": string | null,"user_id": string,"website_url": string,"wp_password": string | null,"wp_username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_notes"?: string | null,"created_at"?: string | null,"id"?: string,"notes"?: string | null,"processed_at"?: string | null,"processed_by"?: string | null,"product_id": string,"status"?: Database["public"]['Enums']["activation_request_status"] | null,"updated_at"?: string | null,"user_id": string,"website_url": string,"wp_password"?: string | null,"wp_username": string
                  }
                  Update: {
                    "admin_notes"?: string | null,"created_at"?: string | null,"id"?: string,"notes"?: string | null,"processed_at"?: string | null,"processed_by"?: string | null,"product_id"?: string,"status"?: Database["public"]['Enums']["activation_request_status"] | null,"updated_at"?: string | null,"user_id"?: string,"website_url"?: string,"wp_password"?: string | null,"wp_username"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activation_requests_processed_by_fkey"
      columns: ["processed_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "activation_requests_processed_by_fkey"
      columns: ["processed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activation_requests_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "activation_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activation_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "activation_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"activation_usage": {
                  Row: {
                    "created_at": string | null,"id": string,"month_year": string,"product_id": string,"updated_at": string | null,"usage_count": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"id"?: string,"month_year": string,"product_id": string,"updated_at"?: string | null,"usage_count"?: number | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string | null,"id"?: string,"month_year"?: string,"product_id"?: string,"updated_at"?: string | null,"usage_count"?: number | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activation_usage_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "activation_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activation_usage_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "activation_usage_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"admin_minutes": {
                  Row: {
                    "day": string,"last_at": string,"minutes": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"last_at"?: string,"minutes"?: number,"user_id": string
                  }
                  Update: {
                    "day"?: string,"last_at"?: string,"minutes"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "admin_minutes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "admin_minutes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"alert_rules": {
                  Row: {
                    "alert_pref": string | null,"email_pref": string | null,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alert_pref"?: string | null,"email_pref"?: string | null,"type": string
                  }
                  Update: {
                    "alert_pref"?: string | null,"email_pref"?: string | null,"type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"announcement_dismissals": {
                  Row: {
                    "announcement_id": string,"dismissed_at": string | null,"id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "announcement_id": string,"dismissed_at"?: string | null,"id"?: string,"user_id": string
                  }
                  Update: {
                    "announcement_id"?: string,"dismissed_at"?: string | null,"id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "announcement_dismissals_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "announcements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcement_dismissals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "announcement_dismissals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"announcements": {
                  Row: {
                    "content": string,"created_at": string | null,"created_by": string,"expires_at": string | null,"group_id": string | null,"id": string,"is_active": boolean | null,"is_dismissible": boolean | null,"notified_at": string | null,"scope": Database["public"]['Enums']["announcement_scope"] | null,"starts_at": string | null,"title": string,"type": Database["public"]['Enums']["announcement_type"] | null,"updated_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"created_at"?: string | null,"created_by": string,"expires_at"?: string | null,"group_id"?: string | null,"id"?: string,"is_active"?: boolean | null,"is_dismissible"?: boolean | null,"notified_at"?: string | null,"scope"?: Database["public"]['Enums']["announcement_scope"] | null,"starts_at"?: string | null,"title": string,"type"?: Database["public"]['Enums']["announcement_type"] | null,"updated_at"?: string | null
                  }
                  Update: {
                    "content"?: string,"created_at"?: string | null,"created_by"?: string,"expires_at"?: string | null,"group_id"?: string | null,"id"?: string,"is_active"?: boolean | null,"is_dismissible"?: boolean | null,"notified_at"?: string | null,"scope"?: Database["public"]['Enums']["announcement_scope"] | null,"starts_at"?: string | null,"title"?: string,"type"?: Database["public"]['Enums']["announcement_type"] | null,"updated_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "announcements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "announcements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"applications": {
                  Row: {
                    "avatar_url": string | null,"contribution": string | null,"email": string,"heard_from": string | null,"intent": string,"invite_id": string | null,"league_ids": (string)[],"market_id": string | null,"name": string,"reason": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"source_code": string | null,"status": Database["public"]['Enums']["member_status"],"submitted_at": string,"trade_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"contribution"?: string | null,"email": string,"heard_from"?: string | null,"intent": string,"invite_id"?: string | null,"league_ids": (string)[],"market_id"?: string | null,"name": string,"reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"source_code"?: string | null,"status"?: Database["public"]['Enums']["member_status"],"submitted_at"?: string,"trade_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "avatar_url"?: string | null,"contribution"?: string | null,"email"?: string,"heard_from"?: string | null,"intent"?: string,"invite_id"?: string | null,"league_ids"?: (string)[],"market_id"?: string | null,"name"?: string,"reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"source_code"?: string | null,"status"?: Database["public"]['Enums']["member_status"],"submitted_at"?: string,"trade_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "applications_invite_id_fkey"
      columns: ["invite_id"]
isOneToOne: true
      referencedRelation: "invites"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_market_id_fkey"
      columns: ["market_id"]
isOneToOne: false
      referencedRelation: "markets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "applications_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_source_code_fkey"
      columns: ["source_code"]
isOneToOne: false
      referencedRelation: "qr_sources"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "applications_trade_id_fkey"
      columns: ["trade_id"]
isOneToOne: false
      referencedRelation: "trades"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "applications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"assets": {
                  Row: {
                    "asset_type": Database["public"]['Enums']["asset_type"],"created_at": string | null,"feature_request_id": string | null,"file_size": number | null,"file_url": string,"filename": string,"id": string,"message_id": string | null,"mime_type": string | null,"post_id": string | null,"storage_key": string | null,"uploaded_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_type": Database["public"]['Enums']["asset_type"],"created_at"?: string | null,"feature_request_id"?: string | null,"file_size"?: number | null,"file_url": string,"filename": string,"id"?: string,"message_id"?: string | null,"mime_type"?: string | null,"post_id"?: string | null,"storage_key"?: string | null,"uploaded_by": string
                  }
                  Update: {
                    "asset_type"?: Database["public"]['Enums']["asset_type"],"created_at"?: string | null,"feature_request_id"?: string | null,"file_size"?: number | null,"file_url"?: string,"filename"?: string,"id"?: string,"message_id"?: string | null,"mime_type"?: string | null,"post_id"?: string | null,"storage_key"?: string | null,"uploaded_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assets_feature_request_id_fkey"
      columns: ["feature_request_id"]
isOneToOne: false
      referencedRelation: "feature_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_message_id_fkey"
      columns: ["message_id"]
isOneToOne: false
      referencedRelation: "messages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "assets_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"blocked_words": {
                  Row: {
                    "created_at": string,"created_by": string | null,"word": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"word": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"word"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocked_words_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "blocked_words_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"business_areas": {
                  Row: {
                    "market_id": string,"position": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "market_id": string,"position": number,"user_id": string
                  }
                  Update: {
                    "market_id"?: string,"position"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "business_areas_market_id_fkey"
      columns: ["market_id"]
isOneToOne: false
      referencedRelation: "markets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "business_areas_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "business_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"business_profiles": {
                  Row: {
                    "bio": string | null,"headline": string | null,"intent": string | null,"listing_saved_at": string | null,"market_id": string | null,"photos": (string)[],"social_links": NonNullable<Json>,"trade_id": string | null,"updated_at": string,"user_id": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bio"?: string | null,"headline"?: string | null,"intent"?: string | null,"listing_saved_at"?: string | null,"market_id"?: string | null,"photos"?: (string)[],"social_links"?: NonNullable<Json>,"trade_id"?: string | null,"updated_at"?: string,"user_id": string,"website"?: string | null
                  }
                  Update: {
                    "bio"?: string | null,"headline"?: string | null,"intent"?: string | null,"listing_saved_at"?: string | null,"market_id"?: string | null,"photos"?: (string)[],"social_links"?: NonNullable<Json>,"trade_id"?: string | null,"updated_at"?: string,"user_id"?: string,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "business_profiles_market_id_fkey"
      columns: ["market_id"]
isOneToOne: false
      referencedRelation: "markets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "business_profiles_trade_id_fkey"
      columns: ["trade_id"]
isOneToOne: false
      referencedRelation: "trades"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "business_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "business_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "color": string | null,"created_at": string | null,"display_order": number | null,"group_id": string | null,"icon": string | null,"id": string,"is_active": boolean | null,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string | null,"created_at"?: string | null,"display_order"?: number | null,"group_id"?: string | null,"icon"?: string | null,"id"?: string,"is_active"?: boolean | null,"name": string,"slug": string
                  }
                  Update: {
                    "color"?: string | null,"created_at"?: string | null,"display_order"?: number | null,"group_id"?: string | null,"icon"?: string | null,"id"?: string,"is_active"?: boolean | null,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"checklist_progress": {
                  Row: {
                    "completed_at": string,"step_key": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string,"step_key": string,"user_id": string
                  }
                  Update: {
                    "completed_at"?: string,"step_key"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "checklist_progress_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "checklist_progress_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"closed_weeks": {
                  Row: {
                    "closed_at": string,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string,"week_start": string
                  }
                  Update: {
                    "closed_at"?: string,"week_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"comment_votes": {
                  Row: {
                    "comment_id": string,"created_at": string | null,"id": string,"user_id": string,"vote_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment_id": string,"created_at"?: string | null,"id"?: string,"user_id": string,"vote_type": string
                  }
                  Update: {
                    "comment_id"?: string,"created_at"?: string | null,"id"?: string,"user_id"?: string,"vote_type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comment_votes_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comment_votes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "comment_votes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"comments": {
                  Row: {
                    "author_id": string,"content": string,"created_at": string | null,"hidden_at": string | null,"id": string,"is_edited": boolean | null,"parent_comment_id": string | null,"post_id": string | null,"recording_id": string | null,"updated_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"content": string,"created_at"?: string | null,"hidden_at"?: string | null,"id"?: string,"is_edited"?: boolean | null,"parent_comment_id"?: string | null,"post_id"?: string | null,"recording_id"?: string | null,"updated_at"?: string | null
                  }
                  Update: {
                    "author_id"?: string,"content"?: string,"created_at"?: string | null,"hidden_at"?: string | null,"id"?: string,"is_edited"?: boolean | null,"parent_comment_id"?: string | null,"post_id"?: string | null,"recording_id"?: string | null,"updated_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_parent_comment_id_fkey"
      columns: ["parent_comment_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_recording_id_fkey"
      columns: ["recording_id"]
isOneToOne: false
      referencedRelation: "recordings"
      referencedColumns: ["id"]
    }
                  ]
                },"contact_methods": {
                  Row: {
                    "email": string | null,"messenger": string | null,"phone": string | null,"updated_at": string,"user_id": string,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "email"?: string | null,"messenger"?: string | null,"phone"?: string | null,"updated_at"?: string,"user_id": string,"whatsapp"?: string | null
                  }
                  Update: {
                    "email"?: string | null,"messenger"?: string | null,"phone"?: string | null,"updated_at"?: string,"user_id"?: string,"whatsapp"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "contact_methods_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "contact_methods_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"content_reports": {
                  Row: {
                    "closed_at": string | null,"created_at": string,"id": string,"kind": string,"member_id": string | null,"note": string | null,"reason": string,"reporter_id": string | null,"snapshot": NonNullable<Json>,"status": string,"target_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string | null,"created_at"?: string,"id"?: string,"kind": string,"member_id"?: string | null,"note"?: string | null,"reason": string,"reporter_id"?: string | null,"snapshot"?: NonNullable<Json>,"status"?: string,"target_id": string
                  }
                  Update: {
                    "closed_at"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"member_id"?: string | null,"note"?: string | null,"reason"?: string,"reporter_id"?: string | null,"snapshot"?: NonNullable<Json>,"status"?: string,"target_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "content_reports_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "content_reports_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "content_reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "content_reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"device_tokens": {
                  Row: {
                    "app_version": string | null,"created_at": string,"last_seen_at": string,"platform": string,"token": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app_version"?: string | null,"created_at"?: string,"last_seen_at"?: string,"platform": string,"token": string,"user_id": string
                  }
                  Update: {
                    "app_version"?: string | null,"created_at"?: string,"last_seen_at"?: string,"platform"?: string,"token"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "device_tokens_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "device_tokens_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"event_attendees": {
                  Row: {
                    "created_at": string | null,"event_id": string,"id": string,"status": Database["public"]['Enums']["rsvp_status"] | null,"updated_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"event_id": string,"id"?: string,"status"?: Database["public"]['Enums']["rsvp_status"] | null,"updated_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string | null,"event_id"?: string,"id"?: string,"status"?: Database["public"]['Enums']["rsvp_status"] | null,"updated_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_attendees_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_attendees_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "event_attendees_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "created_at": string | null,"created_by": string,"description": string | null,"end_time": string,"group_id": string | null,"id": string,"is_virtual": boolean | null,"location": string | null,"meeting_url": string | null,"start_time": string,"title": string,"updated_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"created_by": string,"description"?: string | null,"end_time": string,"group_id"?: string | null,"id"?: string,"is_virtual"?: boolean | null,"location"?: string | null,"meeting_url"?: string | null,"start_time": string,"title": string,"updated_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string | null,"created_by"?: string,"description"?: string | null,"end_time"?: string,"group_id"?: string | null,"id"?: string,"is_virtual"?: boolean | null,"location"?: string | null,"meeting_url"?: string | null,"start_time"?: string,"title"?: string,"updated_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"feature_request_comments": {
                  Row: {
                    "author_id": string,"content": string,"created_at": string | null,"feature_request_id": string,"id": string,"is_edited": boolean | null,"parent_comment_id": string | null,"updated_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"content": string,"created_at"?: string | null,"feature_request_id": string,"id"?: string,"is_edited"?: boolean | null,"parent_comment_id"?: string | null,"updated_at"?: string | null
                  }
                  Update: {
                    "author_id"?: string,"content"?: string,"created_at"?: string | null,"feature_request_id"?: string,"id"?: string,"is_edited"?: boolean | null,"parent_comment_id"?: string | null,"updated_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "feature_request_comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "feature_request_comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "feature_request_comments_feature_request_id_fkey"
      columns: ["feature_request_id"]
isOneToOne: false
      referencedRelation: "feature_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "feature_request_comments_parent_comment_id_fkey"
      columns: ["parent_comment_id"]
isOneToOne: false
      referencedRelation: "feature_request_comments"
      referencedColumns: ["id"]
    }
                  ]
                },"feature_requests": {
                  Row: {
                    "admin_response": string | null,"author_id": string,"comment_count": number | null,"created_at": string | null,"description": string,"id": string,"is_pinned": boolean | null,"status": Database["public"]['Enums']["feature_request_status"],"title": string,"type": Database["public"]['Enums']["feature_request_type"],"updated_at": string | null,"vote_count": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_response"?: string | null,"author_id": string,"comment_count"?: number | null,"created_at"?: string | null,"description": string,"id"?: string,"is_pinned"?: boolean | null,"status"?: Database["public"]['Enums']["feature_request_status"],"title": string,"type"?: Database["public"]['Enums']["feature_request_type"],"updated_at"?: string | null,"vote_count"?: number | null
                  }
                  Update: {
                    "admin_response"?: string | null,"author_id"?: string,"comment_count"?: number | null,"created_at"?: string | null,"description"?: string,"id"?: string,"is_pinned"?: boolean | null,"status"?: Database["public"]['Enums']["feature_request_status"],"title"?: string,"type"?: Database["public"]['Enums']["feature_request_type"],"updated_at"?: string | null,"vote_count"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "feature_requests_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "feature_requests_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"file_deletions": {
                  Row: {
                    "also": (string)[],"attempts": number,"created_at": string,"id": number,"keep": (string)[],"next_try_at": string,"prefix": string
                  }
                  ComputedFields: never
                  Insert: {
                    "also"?: (string)[],"attempts"?: number,"created_at"?: string,"id"?: never,"keep"?: (string)[],"next_try_at"?: string,"prefix": string
                  }
                  Update: {
                    "also"?: (string)[],"attempts"?: number,"created_at"?: string,"id"?: never,"keep"?: (string)[],"next_try_at"?: string,"prefix"?: string
                  }
                  Relationships: [
                    
                  ]
                },"follows": {
                  Row: {
                    "created_at": string | null,"follower_id": string,"following_id": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"follower_id": string,"following_id": string,"id"?: string
                  }
                  Update: {
                    "created_at"?: string | null,"follower_id"?: string,"following_id"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "follows_follower_id_fkey"
      columns: ["follower_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "follows_follower_id_fkey"
      columns: ["follower_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follows_following_id_fkey"
      columns: ["following_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "follows_following_id_fkey"
      columns: ["following_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"full_profile_unlocks": {
                  Row: {
                    "full_profile_unlocked_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "full_profile_unlocked_at"?: string,"user_id": string
                  }
                  Update: {
                    "full_profile_unlocked_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "full_profile_unlocks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "full_profile_unlocks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"group_assets": {
                  Row: {
                    "asset_id": string,"created_at": string | null,"group_id": string,"id": string,"module_id": string | null,"uploaded_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id": string,"created_at"?: string | null,"group_id": string,"id"?: string,"module_id"?: string | null,"uploaded_by": string
                  }
                  Update: {
                    "asset_id"?: string,"created_at"?: string | null,"group_id"?: string,"id"?: string,"module_id"?: string | null,"uploaded_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_assets_asset_id_fkey"
      columns: ["asset_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_assets_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_assets_module_id_fkey"
      columns: ["module_id"]
isOneToOne: false
      referencedRelation: "modules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_assets_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "group_assets_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"group_members": {
                  Row: {
                    "group_id": string,"id": string,"joined_at": string | null,"role": Database["public"]['Enums']["group_role"] | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"id"?: string,"joined_at"?: string | null,"role"?: Database["public"]['Enums']["group_role"] | null,"user_id": string
                  }
                  Update: {
                    "group_id"?: string,"id"?: string,"joined_at"?: string | null,"role"?: Database["public"]['Enums']["group_role"] | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_members_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "group_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "avatar_url": string | null,"cover_url": string | null,"created_at": string | null,"created_by": string | null,"description": string | null,"id": string,"is_premium": boolean | null,"is_private": boolean | null,"kind": string,"layout_mode": string,"name": string,"slug": string,"updated_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"cover_url"?: string | null,"created_at"?: string | null,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_premium"?: boolean | null,"is_private"?: boolean | null,"kind"?: string,"layout_mode"?: string,"name": string,"slug": string,"updated_at"?: string | null
                  }
                  Update: {
                    "avatar_url"?: string | null,"cover_url"?: string | null,"created_at"?: string | null,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_premium"?: boolean | null,"is_private"?: boolean | null,"kind"?: string,"layout_mode"?: string,"name"?: string,"slug"?: string,"updated_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "groups_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "groups_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invites": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"league_ids": (string)[],"name": string,"revoked_at": string | null,"sent_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"email": string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"league_ids": (string)[],"name": string,"revoked_at"?: string | null,"sent_at"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"league_ids"?: (string)[],"name"?: string,"revoked_at"?: string | null,"sent_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invites_accepted_by_fkey"
      columns: ["accepted_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "invites_accepted_by_fkey"
      columns: ["accepted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invites_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "invites_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"leaderboard_entries": {
                  Row: {
                    "created_at": string | null,"group_id": string | null,"id": string,"period_end": string,"period_start": string,"rank": number | null,"total_points": number | null,"updated_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"group_id"?: string | null,"id"?: string,"period_end": string,"period_start": string,"rank"?: number | null,"total_points"?: number | null,"updated_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string | null,"group_id"?: string | null,"id"?: string,"period_end"?: string,"period_start"?: string,"rank"?: number | null,"total_points"?: number | null,"updated_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leaderboard_entries_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leaderboard_entries_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "leaderboard_entries_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"lesson_completions": {
                  Row: {
                    "completed_at": string | null,"id": string,"module_id": string,"recording_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"id"?: string,"module_id": string,"recording_id": string,"user_id": string
                  }
                  Update: {
                    "completed_at"?: string | null,"id"?: string,"module_id"?: string,"recording_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_completions_module_id_fkey"
      columns: ["module_id"]
isOneToOne: false
      referencedRelation: "modules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lesson_completions_recording_id_fkey"
      columns: ["recording_id"]
isOneToOne: false
      referencedRelation: "recordings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lesson_completions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "lesson_completions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"library_guide_versions": {
                  Row: {
                    "body": string,"guide_id": string,"saved_at": string,"saved_by": string | null,"summary": string,"title": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"guide_id": string,"saved_at"?: string,"saved_by"?: string | null,"summary": string,"title": string,"version": number
                  }
                  Update: {
                    "body"?: string,"guide_id"?: string,"saved_at"?: string,"saved_by"?: string | null,"summary"?: string,"title"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "library_guide_versions_guide_id_fkey"
      columns: ["guide_id"]
isOneToOne: false
      referencedRelation: "library_guides"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "library_guide_versions_saved_by_fkey"
      columns: ["saved_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "library_guide_versions_saved_by_fkey"
      columns: ["saved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"library_guides": {
                  Row: {
                    "body": string,"id": string,"minutes": number,"position": number,"published_at": string | null,"slug": string,"summary": string,"title": string,"updated_at": string,"version": number,"while_waiting": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"id"?: string,"minutes"?: never,"position": number,"published_at"?: string | null,"slug": string,"summary"?: string,"title": string,"updated_at"?: string,"version"?: number,"while_waiting"?: boolean
                  }
                  Update: {
                    "body"?: string,"id"?: string,"minutes"?: never,"position"?: number,"published_at"?: string | null,"slug"?: string,"summary"?: string,"title"?: string,"updated_at"?: string,"version"?: number,"while_waiting"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"live_session_messages": {
                  Row: {
                    "content": string,"created_at": string | null,"id": string,"session_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"created_at"?: string | null,"id"?: string,"session_id": string,"user_id": string
                  }
                  Update: {
                    "content"?: string,"created_at"?: string | null,"id"?: string,"session_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "live_session_messages_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "live_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "live_session_messages_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "live_session_messages_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"live_session_rsvps": {
                  Row: {
                    "created_at": string | null,"display_name": string | null,"email": string,"id": string,"session_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"display_name"?: string | null,"email": string,"id"?: string,"session_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string | null,"display_name"?: string | null,"email"?: string,"id"?: string,"session_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "live_session_rsvps_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "live_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "live_session_rsvps_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "live_session_rsvps_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"live_sessions": {
                  Row: {
                    "created_at": string | null,"created_by": string | null,"description": string | null,"ended_at": string | null,"id": string,"scheduled_at": string | null,"started_at": string | null,"status": string,"title": string,"updated_at": string | null,"visibility": string,"youtube_embed_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"created_by"?: string | null,"description"?: string | null,"ended_at"?: string | null,"id"?: string,"scheduled_at"?: string | null,"started_at"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string | null,"visibility"?: string,"youtube_embed_url"?: string | null
                  }
                  Update: {
                    "created_at"?: string | null,"created_by"?: string | null,"description"?: string | null,"ended_at"?: string | null,"id"?: string,"scheduled_at"?: string | null,"started_at"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string | null,"visibility"?: string,"youtube_embed_url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "live_sessions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "live_sessions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"markets": {
                  Row: {
                    "group_id": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"id"?: string,"name": string
                  }
                  Update: {
                    "group_id"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "markets_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"member_blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id": string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "member_blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "member_blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "member_blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"member_streaks": {
                  Row: {
                    "current_streak": number,"last_post_day": string | null,"longest_streak": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "current_streak"?: number,"last_post_day"?: string | null,"longest_streak"?: number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "current_streak"?: number,"last_post_day"?: string | null,"longest_streak"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_streaks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "member_streaks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"member_verifications": {
                  Row: {
                    "id": string,"removed_at": string | null,"removed_by": string | null,"user_id": string,"verified_at": string,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"removed_at"?: string | null,"removed_by"?: string | null,"user_id": string,"verified_at"?: string,"verified_by"?: string | null
                  }
                  Update: {
                    "id"?: string,"removed_at"?: string | null,"removed_by"?: string | null,"user_id"?: string,"verified_at"?: string,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_verifications_removed_by_fkey"
      columns: ["removed_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "member_verifications_removed_by_fkey"
      columns: ["removed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "member_verifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "member_verifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "member_verifications_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "member_verifications_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"member_visits": {
                  Row: {
                    "day": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"user_id": string
                  }
                  Update: {
                    "day"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_visits_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "member_visits_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "content": string,"created_at": string | null,"id": string,"is_read": boolean | null,"read_at": string | null,"recipient_id": string,"sender_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"created_at"?: string | null,"id"?: string,"is_read"?: boolean | null,"read_at"?: string | null,"recipient_id": string,"sender_id": string
                  }
                  Update: {
                    "content"?: string,"created_at"?: string | null,"id"?: string,"is_read"?: boolean | null,"read_at"?: string | null,"recipient_id"?: string,"sender_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_recipient_id_fkey"
      columns: ["recipient_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "messages_recipient_id_fkey"
      columns: ["recipient_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"moderation_log": {
                  Row: {
                    "action": string,"admin_id": string | null,"created_at": string,"id": string,"kind": string | null,"member_id": string | null,"reason": string,"target_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"admin_id"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string | null,"member_id"?: string | null,"reason": string,"target_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"admin_id"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string | null,"member_id"?: string | null,"reason"?: string,"target_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "moderation_log_admin_id_fkey"
      columns: ["admin_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "moderation_log_admin_id_fkey"
      columns: ["admin_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "moderation_log_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "moderation_log_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"modules": {
                  Row: {
                    "created_at": string | null,"created_by": string,"description": string | null,"display_order": number,"group_id": string,"id": string,"thumbnail_url": string | null,"title": string,"updated_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"created_by": string,"description"?: string | null,"display_order"?: number,"group_id": string,"id"?: string,"thumbnail_url"?: string | null,"title": string,"updated_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string | null,"created_by"?: string,"description"?: string | null,"display_order"?: number,"group_id"?: string,"id"?: string,"thumbnail_url"?: string | null,"title"?: string,"updated_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "modules_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "modules_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "modules_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_preferences": {
                  Row: {
                    "created_at": string | null,"email_announcements": boolean | null,"email_comments": boolean | null,"email_events": boolean,"email_mentions": boolean | null,"email_messages": boolean | null,"email_replies": boolean | null,"email_reports": boolean,"email_requests": boolean,"email_streak": boolean,"email_week_one": boolean,"id": string,"notify_announcements": boolean,"notify_comments": boolean | null,"notify_events": boolean,"notify_mentions": boolean | null,"notify_messages": boolean | null,"notify_reactions": boolean | null,"notify_replies": boolean | null,"notify_streak": boolean,"updated_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"email_announcements"?: boolean | null,"email_comments"?: boolean | null,"email_events"?: boolean,"email_mentions"?: boolean | null,"email_messages"?: boolean | null,"email_replies"?: boolean | null,"email_reports"?: boolean,"email_requests"?: boolean,"email_streak"?: boolean,"email_week_one"?: boolean,"id"?: string,"notify_announcements"?: boolean,"notify_comments"?: boolean | null,"notify_events"?: boolean,"notify_mentions"?: boolean | null,"notify_messages"?: boolean | null,"notify_reactions"?: boolean | null,"notify_replies"?: boolean | null,"notify_streak"?: boolean,"updated_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string | null,"email_announcements"?: boolean | null,"email_comments"?: boolean | null,"email_events"?: boolean,"email_mentions"?: boolean | null,"email_messages"?: boolean | null,"email_replies"?: boolean | null,"email_reports"?: boolean,"email_requests"?: boolean,"email_streak"?: boolean,"email_week_one"?: boolean,"id"?: string,"notify_announcements"?: boolean,"notify_comments"?: boolean | null,"notify_events"?: boolean,"notify_mentions"?: boolean | null,"notify_messages"?: boolean | null,"notify_reactions"?: boolean | null,"notify_replies"?: boolean | null,"notify_streak"?: boolean,"updated_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "notification_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "actor_id": string | null,"created_at": string | null,"email_pending": boolean | null,"email_sent_at": string | null,"id": string,"is_read": boolean | null,"link": string | null,"message": string | null,"source_id": string | null,"title": string,"type": Database["public"]['Enums']["notification_type"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string | null,"email_pending"?: boolean | null,"email_sent_at"?: string | null,"id"?: string,"is_read"?: boolean | null,"link"?: string | null,"message"?: string | null,"source_id"?: string | null,"title": string,"type": Database["public"]['Enums']["notification_type"],"user_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string | null,"email_pending"?: boolean | null,"email_sent_at"?: string | null,"id"?: string,"is_read"?: boolean | null,"link"?: string | null,"message"?: string | null,"source_id"?: string | null,"title"?: string,"type"?: Database["public"]['Enums']["notification_type"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "notifications_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"password_reset_tokens": {
                  Row: {
                    "created_at": string | null,"expires_at": string,"id": string,"token_hash": string,"used_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"expires_at": string,"id"?: string,"token_hash": string,"used_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string | null,"expires_at"?: string,"id"?: string,"token_hash"?: string,"used_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"point_activities": {
                  Row: {
                    "action_type": Database["public"]['Enums']["point_action_type"],"created_at": string | null,"description": string | null,"group_id": string | null,"id": string,"points": number,"reference_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action_type": Database["public"]['Enums']["point_action_type"],"created_at"?: string | null,"description"?: string | null,"group_id"?: string | null,"id"?: string,"points": number,"reference_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "action_type"?: Database["public"]['Enums']["point_action_type"],"created_at"?: string | null,"description"?: string | null,"group_id"?: string | null,"id"?: string,"points"?: number,"reference_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "point_activities_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "point_activities_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "point_activities_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"point_reports": {
                  Row: {
                    "answer": string | null,"answered_at": string | null,"answered_by": string | null,"created_at": string,"id": string,"message": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer"?: string | null,"answered_at"?: string | null,"answered_by"?: string | null,"created_at"?: string,"id"?: string,"message": string,"user_id": string
                  }
                  Update: {
                    "answer"?: string | null,"answered_at"?: string | null,"answered_by"?: string | null,"created_at"?: string,"id"?: string,"message"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "point_reports_answered_by_fkey"
      columns: ["answered_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "point_reports_answered_by_fkey"
      columns: ["answered_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "point_reports_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "point_reports_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"points_admin_log": {
                  Row: {
                    "action": string,"admin_id": string | null,"created_at": string,"detail": string,"id": string,"reason": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"admin_id"?: string | null,"created_at"?: string,"detail": string,"id"?: string,"reason": string,"user_id": string
                  }
                  Update: {
                    "action"?: string,"admin_id"?: string | null,"created_at"?: string,"detail"?: string,"id"?: string,"reason"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "points_admin_log_admin_id_fkey"
      columns: ["admin_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "points_admin_log_admin_id_fkey"
      columns: ["admin_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "points_admin_log_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "points_admin_log_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"posts": {
                  Row: {
                    "author_id": string,"category_id": string | null,"content": string,"created_at": string | null,"group_id": string,"hidden_at": string | null,"id": string,"is_edited": boolean | null,"is_pinned": boolean | null,"is_welcome": boolean,"title": string | null,"updated_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"category_id"?: string | null,"content": string,"created_at"?: string | null,"group_id": string,"hidden_at"?: string | null,"id"?: string,"is_edited"?: boolean | null,"is_pinned"?: boolean | null,"is_welcome"?: boolean,"title"?: string | null,"updated_at"?: string | null
                  }
                  Update: {
                    "author_id"?: string,"category_id"?: string | null,"content"?: string,"created_at"?: string | null,"group_id"?: string,"hidden_at"?: string | null,"id"?: string,"is_edited"?: boolean | null,"is_pinned"?: boolean | null,"is_welcome"?: boolean,"title"?: string | null,"updated_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "posts_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "posts_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posts_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posts_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "approved_at": string | null,"avatar_url": string | null,"ban_expires_at": string | null,"ban_reason": string | null,"banned_at": string | null,"banned_by": string | null,"bio": string | null,"cover_url": string | null,"created_at": string | null,"display_name": string,"id": string,"invited_at": string | null,"invited_by": string | null,"is_banned": boolean | null,"is_online": boolean | null,"last_seen_at": string | null,"location": string | null,"member_status": Database["public"]['Enums']["member_status"],"membership_type": string | null,"role": Database["public"]['Enums']["user_role"] | null,"terms_accepted_at": string | null,"terms_version": string | null,"two_factor_enabled": boolean | null,"updated_at": string | null,"username": string,"website": string | null,"welcome_completed_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at"?: string | null,"avatar_url"?: string | null,"ban_expires_at"?: string | null,"ban_reason"?: string | null,"banned_at"?: string | null,"banned_by"?: string | null,"bio"?: string | null,"cover_url"?: string | null,"created_at"?: string | null,"display_name": string,"id": string,"invited_at"?: string | null,"invited_by"?: string | null,"is_banned"?: boolean | null,"is_online"?: boolean | null,"last_seen_at"?: string | null,"location"?: string | null,"member_status"?: Database["public"]['Enums']["member_status"],"membership_type"?: string | null,"role"?: Database["public"]['Enums']["user_role"] | null,"terms_accepted_at"?: string | null,"terms_version"?: string | null,"two_factor_enabled"?: boolean | null,"updated_at"?: string | null,"username": string,"website"?: string | null,"welcome_completed_at"?: string | null
                  }
                  Update: {
                    "approved_at"?: string | null,"avatar_url"?: string | null,"ban_expires_at"?: string | null,"ban_reason"?: string | null,"banned_at"?: string | null,"banned_by"?: string | null,"bio"?: string | null,"cover_url"?: string | null,"created_at"?: string | null,"display_name"?: string,"id"?: string,"invited_at"?: string | null,"invited_by"?: string | null,"is_banned"?: boolean | null,"is_online"?: boolean | null,"last_seen_at"?: string | null,"location"?: string | null,"member_status"?: Database["public"]['Enums']["member_status"],"membership_type"?: string | null,"role"?: Database["public"]['Enums']["user_role"] | null,"terms_accepted_at"?: string | null,"terms_version"?: string | null,"two_factor_enabled"?: boolean | null,"updated_at"?: string | null,"username"?: string,"website"?: string | null,"welcome_completed_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_banned_by_fkey"
      columns: ["banned_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "profiles_banned_by_fkey"
      columns: ["banned_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "profiles_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"push_jobs": {
                  Row: {
                    "attempts": number,"created_at": string,"done_at": string | null,"id": number,"next_try_at": string,"notification_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"done_at"?: string | null,"id"?: never,"next_try_at"?: string,"notification_id": string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"done_at"?: string | null,"id"?: never,"next_try_at"?: string,"notification_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_jobs_notification_id_fkey"
      columns: ["notification_id"]
isOneToOne: false
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    }
                  ]
                },"push_muted": {
                  Row: {
                    "topic": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "topic": string,"user_id"?: string
                  }
                  Update: {
                    "topic"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_muted_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "push_muted_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"push_rules": {
                  Row: {
                    "private": boolean,"topic": string | null,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "private"?: boolean,"topic"?: string | null,"type": string
                  }
                  Update: {
                    "private"?: boolean,"topic"?: string | null,"type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_tickets": {
                  Row: {
                    "created_at": string,"id": string,"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"token": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"token"?: string
                  }
                  Relationships: [
                    
                  ]
                },"qr_sources": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string | null,"label": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"label": string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"label"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "qr_sources_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "qr_sources_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reactions": {
                  Row: {
                    "created_at": string | null,"id": string,"reactable_id": string,"reactable_type": Database["public"]['Enums']["reactable_type"],"reaction_type": Database["public"]['Enums']["reaction_type"] | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"id"?: string,"reactable_id": string,"reactable_type": Database["public"]['Enums']["reactable_type"],"reaction_type"?: Database["public"]['Enums']["reaction_type"] | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string | null,"id"?: string,"reactable_id"?: string,"reactable_type"?: Database["public"]['Enums']["reactable_type"],"reaction_type"?: Database["public"]['Enums']["reaction_type"] | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reactions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "reactions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"recordings": {
                  Row: {
                    "content": string | null,"created_at": string | null,"description": string | null,"display_order": number,"group_id": string,"id": string,"module_id": string | null,"published_by": string,"thumbnail_url": string | null,"title": string,"video_id": string | null,"video_platform": string | null,"video_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "content"?: string | null,"created_at"?: string | null,"description"?: string | null,"display_order"?: number,"group_id": string,"id"?: string,"module_id"?: string | null,"published_by": string,"thumbnail_url"?: string | null,"title": string,"video_id"?: string | null,"video_platform"?: string | null,"video_url"?: string | null
                  }
                  Update: {
                    "content"?: string | null,"created_at"?: string | null,"description"?: string | null,"display_order"?: number,"group_id"?: string,"id"?: string,"module_id"?: string | null,"published_by"?: string,"thumbnail_url"?: string | null,"title"?: string,"video_id"?: string | null,"video_platform"?: string | null,"video_url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "recordings_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recordings_module_id_fkey"
      columns: ["module_id"]
isOneToOne: false
      referencedRelation: "modules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recordings_published_by_fkey"
      columns: ["published_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "recordings_published_by_fkey"
      columns: ["published_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"removed_accounts": {
                  Row: {
                    "email_hash": string,"reason": string,"removed_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "email_hash": string,"reason": string,"removed_at": string
                  }
                  Update: {
                    "email_hash"?: string,"reason"?: string,"removed_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"request_followups": {
                  Row: {
                    "answer": string | null,"answered_at": string | null,"asked_at": string,"day": number,"provider_id": string | null,"request_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer"?: string | null,"answered_at"?: string | null,"asked_at"?: string,"day": number,"provider_id"?: string | null,"request_id": string
                  }
                  Update: {
                    "answer"?: string | null,"answered_at"?: string | null,"asked_at"?: string,"day"?: number,"provider_id"?: string | null,"request_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "request_followups_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "request_followups_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_followups_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "service_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"request_interests": {
                  Row: {
                    "created_at": string,"note": string,"provider_id": string,"request_id": string,"withdrawn_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"note": string,"provider_id": string,"request_id": string,"withdrawn_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"note"?: string,"provider_id"?: string,"request_id"?: string,"withdrawn_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "request_interests_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "request_interests_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_interests_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "service_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"request_recommendations": {
                  Row: {
                    "admin_id": string | null,"created_at": string,"member_id": string,"request_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_id"?: string | null,"created_at"?: string,"member_id": string,"request_id": string
                  }
                  Update: {
                    "admin_id"?: string | null,"created_at"?: string,"member_id"?: string,"request_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "request_recommendations_admin_id_fkey"
      columns: ["admin_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "request_recommendations_admin_id_fkey"
      columns: ["admin_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_recommendations_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "request_recommendations_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "request_recommendations_request_id_fkey"
      columns: ["request_id"]
isOneToOne: true
      referencedRelation: "service_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"reward_inbox": {
                  Row: {
                    "created_at": string,"details": NonNullable<Json>,"id": string,"key": string,"kind": string,"points": number,"source_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: NonNullable<Json>,"id"?: string,"key": string,"kind": string,"points"?: number,"source_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"details"?: NonNullable<Json>,"id"?: string,"key"?: string,"kind"?: string,"points"?: number,"source_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reward_inbox_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "reward_inbox_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reward_state": {
                  Row: {
                    "ceremony_week": string | null,"streak_day": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ceremony_week"?: string | null,"streak_day"?: string | null,"user_id": string
                  }
                  Update: {
                    "ceremony_week"?: string | null,"streak_day"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reward_state_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "reward_state_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"saved_contacts": {
                  Row: {
                    "contact_id": string,"created_at": string,"note": string | null,"owner_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_id": string,"created_at"?: string,"note"?: string | null,"owner_id": string,"updated_at"?: string
                  }
                  Update: {
                    "contact_id"?: string,"created_at"?: string,"note"?: string | null,"owner_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_contacts_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "saved_contacts_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "saved_contacts_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "saved_contacts_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"sent_reminders": {
                  Row: {
                    "sent_at": string,"user_id": string,"what": string
                  }
                  ComputedFields: never
                  Insert: {
                    "sent_at"?: string,"user_id": string,"what": string
                  }
                  Update: {
                    "sent_at"?: string,"user_id"?: string,"what"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sent_reminders_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "sent_reminders_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"service_requests": {
                  Row: {
                    "announced_at": string | null,"badge_holder_id": string | null,"buyer_id": string,"close_reason": string | null,"closed_at": string | null,"closes_at": string,"connected_at": string | null,"connected_with": string | null,"created_at": string,"details": string,"first_interest_at": string | null,"group_id": string,"id": string,"market_id": string,"opens_at": string,"status": string,"trade_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "announced_at"?: string | null,"badge_holder_id"?: string | null,"buyer_id": string,"close_reason"?: string | null,"closed_at"?: string | null,"closes_at"?: string,"connected_at"?: string | null,"connected_with"?: string | null,"created_at"?: string,"details": string,"first_interest_at"?: string | null,"group_id": string,"id"?: string,"market_id": string,"opens_at"?: string,"status"?: string,"trade_id": string
                  }
                  Update: {
                    "announced_at"?: string | null,"badge_holder_id"?: string | null,"buyer_id"?: string,"close_reason"?: string | null,"closed_at"?: string | null,"closes_at"?: string,"connected_at"?: string | null,"connected_with"?: string | null,"created_at"?: string,"details"?: string,"first_interest_at"?: string | null,"group_id"?: string,"id"?: string,"market_id"?: string,"opens_at"?: string,"status"?: string,"trade_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_requests_badge_holder_id_fkey"
      columns: ["badge_holder_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "service_requests_badge_holder_id_fkey"
      columns: ["badge_holder_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "service_requests_buyer_id_fkey"
      columns: ["buyer_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "service_requests_buyer_id_fkey"
      columns: ["buyer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "service_requests_connected_with_fkey"
      columns: ["connected_with"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "service_requests_connected_with_fkey"
      columns: ["connected_with"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "service_requests_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "service_requests_market_id_fkey"
      columns: ["market_id"]
isOneToOne: false
      referencedRelation: "markets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "service_requests_trade_id_fkey"
      columns: ["trade_id"]
isOneToOne: false
      referencedRelation: "trades"
      referencedColumns: ["id"]
    }
                  ]
                },"showcase_images": {
                  Row: {
                    "caption": string | null,"created_at": string | null,"display_order": number | null,"id": string,"image_url": string,"showcase_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "caption"?: string | null,"created_at"?: string | null,"display_order"?: number | null,"id"?: string,"image_url": string,"showcase_id": string
                  }
                  Update: {
                    "caption"?: string | null,"created_at"?: string | null,"display_order"?: number | null,"id"?: string,"image_url"?: string,"showcase_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "showcase_images_showcase_id_fkey"
      columns: ["showcase_id"]
isOneToOne: false
      referencedRelation: "showcases"
      referencedColumns: ["id"]
    }
                  ]
                },"showcase_reviews": {
                  Row: {
                    "author_id": string,"content": string,"created_at": string | null,"id": string,"is_edited": boolean | null,"maker_replied_at": string | null,"maker_reply": string | null,"rating": number,"showcase_id": string,"updated_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"content": string,"created_at"?: string | null,"id"?: string,"is_edited"?: boolean | null,"maker_replied_at"?: string | null,"maker_reply"?: string | null,"rating": number,"showcase_id": string,"updated_at"?: string | null
                  }
                  Update: {
                    "author_id"?: string,"content"?: string,"created_at"?: string | null,"id"?: string,"is_edited"?: boolean | null,"maker_replied_at"?: string | null,"maker_reply"?: string | null,"rating"?: number,"showcase_id"?: string,"updated_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "showcase_reviews_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "showcase_reviews_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "showcase_reviews_showcase_id_fkey"
      columns: ["showcase_id"]
isOneToOne: false
      referencedRelation: "showcases"
      referencedColumns: ["id"]
    }
                  ]
                },"showcase_tag_relations": {
                  Row: {
                    "showcase_id": string,"tag_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "showcase_id": string,"tag_id": string
                  }
                  Update: {
                    "showcase_id"?: string,"tag_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "showcase_tag_relations_showcase_id_fkey"
      columns: ["showcase_id"]
isOneToOne: false
      referencedRelation: "showcases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "showcase_tag_relations_tag_id_fkey"
      columns: ["tag_id"]
isOneToOne: false
      referencedRelation: "showcase_tags"
      referencedColumns: ["id"]
    }
                  ]
                },"showcase_tags": {
                  Row: {
                    "color": string | null,"created_at": string | null,"id": string,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string | null,"created_at"?: string | null,"id"?: string,"name": string,"slug": string
                  }
                  Update: {
                    "color"?: string | null,"created_at"?: string | null,"id"?: string,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"showcases": {
                  Row: {
                    "author_id": string,"average_rating": number | null,"category": Database["public"]['Enums']["showcase_category"],"created_at": string | null,"description": string,"featured_at": string | null,"id": string,"is_featured": boolean | null,"launch_date": string | null,"moderated_at": string | null,"moderated_by": string | null,"moderation_notes": string | null,"review_count": number | null,"status": Database["public"]['Enums']["showcase_status"] | null,"tagline": string,"tech_stack": (string)[] | null,"thumbnail_url": string | null,"title": string,"updated_at": string | null,"url": string,"vote_count": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"average_rating"?: number | null,"category": Database["public"]['Enums']["showcase_category"],"created_at"?: string | null,"description": string,"featured_at"?: string | null,"id"?: string,"is_featured"?: boolean | null,"launch_date"?: string | null,"moderated_at"?: string | null,"moderated_by"?: string | null,"moderation_notes"?: string | null,"review_count"?: number | null,"status"?: Database["public"]['Enums']["showcase_status"] | null,"tagline": string,"tech_stack"?: (string)[] | null,"thumbnail_url"?: string | null,"title": string,"updated_at"?: string | null,"url": string,"vote_count"?: number | null
                  }
                  Update: {
                    "author_id"?: string,"average_rating"?: number | null,"category"?: Database["public"]['Enums']["showcase_category"],"created_at"?: string | null,"description"?: string,"featured_at"?: string | null,"id"?: string,"is_featured"?: boolean | null,"launch_date"?: string | null,"moderated_at"?: string | null,"moderated_by"?: string | null,"moderation_notes"?: string | null,"review_count"?: number | null,"status"?: Database["public"]['Enums']["showcase_status"] | null,"tagline"?: string,"tech_stack"?: (string)[] | null,"thumbnail_url"?: string | null,"title"?: string,"updated_at"?: string | null,"url"?: string,"vote_count"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "showcases_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "showcases_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "showcases_moderated_by_fkey"
      columns: ["moderated_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "showcases_moderated_by_fkey"
      columns: ["moderated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"site_settings": {
                  Row: {
                    "id": string,"key": string,"updated_at": string | null,"updated_by": string | null,"value": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"key": string,"updated_at"?: string | null,"updated_by"?: string | null,"value"?: string | null
                  }
                  Update: {
                    "id"?: string,"key"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"value"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "site_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "site_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"streak_restores": {
                  Row: {
                    "created_at": string,"day": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"day"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "streak_restores_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "streak_restores_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"stripe_customers": {
                  Row: {
                    "created_at": string | null,"email": string,"id": string,"stripe_customer_id": string,"updated_at": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"email": string,"id"?: string,"stripe_customer_id": string,"updated_at"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string | null,"email"?: string,"id"?: string,"stripe_customer_id"?: string,"updated_at"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "stripe_customers_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "stripe_customers_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"stripe_subscriptions": {
                  Row: {
                    "cancel_at_period_end": boolean | null,"cancelled_at": string | null,"created_at": string | null,"current_period_end": string | null,"current_period_start": string | null,"ended_at": string | null,"id": string,"status": string,"stripe_customer_id": string,"stripe_price_id": string,"stripe_subscription_id": string,"updated_at": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_at_period_end"?: boolean | null,"cancelled_at"?: string | null,"created_at"?: string | null,"current_period_end"?: string | null,"current_period_start"?: string | null,"ended_at"?: string | null,"id"?: string,"status"?: string,"stripe_customer_id": string,"stripe_price_id": string,"stripe_subscription_id": string,"updated_at"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "cancel_at_period_end"?: boolean | null,"cancelled_at"?: string | null,"created_at"?: string | null,"current_period_end"?: string | null,"current_period_start"?: string | null,"ended_at"?: string | null,"id"?: string,"status"?: string,"stripe_customer_id"?: string,"stripe_price_id"?: string,"stripe_subscription_id"?: string,"updated_at"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "stripe_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "stripe_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"stripe_webhook_logs": {
                  Row: {
                    "created_at": string | null,"error_message": string | null,"event_type": string,"id": string,"ip_address": string | null,"payload": NonNullable<Json>,"processed": boolean | null,"processed_at": string | null,"stripe_event_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"error_message"?: string | null,"event_type": string,"id"?: string,"ip_address"?: string | null,"payload"?: NonNullable<Json>,"processed"?: boolean | null,"processed_at"?: string | null,"stripe_event_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string | null,"error_message"?: string | null,"event_type"?: string,"id"?: string,"ip_address"?: string | null,"payload"?: NonNullable<Json>,"processed"?: boolean | null,"processed_at"?: string | null,"stripe_event_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"trade_badges": {
                  Row: {
                    "assigned_at": string,"assigned_by": string | null,"group_id": string,"id": string,"removed_at": string | null,"removed_by": string | null,"trade_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_at"?: string,"assigned_by"?: string | null,"group_id": string,"id"?: string,"removed_at"?: string | null,"removed_by"?: string | null,"trade_id": string,"user_id": string
                  }
                  Update: {
                    "assigned_at"?: string,"assigned_by"?: string | null,"group_id"?: string,"id"?: string,"removed_at"?: string | null,"removed_by"?: string | null,"trade_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "trade_badges_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "trade_badges_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trade_badges_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trade_badges_removed_by_fkey"
      columns: ["removed_by"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "trade_badges_removed_by_fkey"
      columns: ["removed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trade_badges_trade_id_fkey"
      columns: ["trade_id"]
isOneToOne: false
      referencedRelation: "trades"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trade_badges_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "trade_badges_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"trades": {
                  Row: {
                    "id": string,"name": string,"scope": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string,"scope": string
                  }
                  Update: {
                    "id"?: string,"name"?: string,"scope"?: string
                  }
                  Relationships: [
                    
                  ]
                },"week_one_actions": {
                  Row: {
                    "action": string,"admin_id": string | null,"created_at": string,"id": string,"note": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"admin_id"?: string | null,"created_at"?: string,"id"?: string,"note": string,"user_id": string
                  }
                  Update: {
                    "action"?: string,"admin_id"?: string | null,"created_at"?: string,"id"?: string,"note"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "week_one_actions_admin_id_fkey"
      columns: ["admin_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "week_one_actions_admin_id_fkey"
      columns: ["admin_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "week_one_actions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "week_one_actions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"week_one_checks": {
                  Row: {
                    "check_day": number,"checked_at": string,"needs_review": boolean,"outcome": string,"points": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "check_day": number,"checked_at"?: string,"needs_review": boolean,"outcome": string,"points": number,"user_id": string
                  }
                  Update: {
                    "check_day"?: number,"checked_at"?: string,"needs_review"?: boolean,"outcome"?: string,"points"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "week_one_checks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "week_one_checks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"weekly_standings": {
                  Row: {
                    "badge": string | null,"points": number,"rank": number,"user_id": string,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "badge"?: string | null,"points": number,"rank": number,"user_id": string,"week_start": string
                  }
                  Update: {
                    "badge"?: string | null,"points"?: number,"rank"?: number,"user_id"?: string,"week_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "weekly_standings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "weekly_standings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "weekly_standings_week_start_fkey"
      columns: ["week_start"]
isOneToOne: false
      referencedRelation: "closed_weeks"
      referencedColumns: ["week_start"]
    }
                  ]
                }
          }
          Views: {
            "leaderboard_all_time": {
                  Row: {
                    "avatar_url": string | null,"display_name": string,"points": number | null,"rank": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "point_activities_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "point_activities_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"leaderboard_weekly": {
                  Row: {
                    "avatar_url": string | null,"display_name": string,"points": number | null,"rank": number | null,"user_id": string,"week_start": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "point_activities_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "point_activities_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"member_listings": {
                  Row: {
                    "area": string | null,"avatar_url": string | null,"badges": Json | null,"display_name": string,"full_profile": boolean | null,"headline": string | null,"intent": string | null,"invited": boolean | null,"invited_by": string | null,"market_id": string | null,"tier": number | null,"trade": string | null,"trade_id": string | null,"user_id": string,"username": string,"verified": boolean | null,"words": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "business_profiles_market_id_fkey"
      columns: ["market_id"]
isOneToOne: false
      referencedRelation: "markets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "business_profiles_trade_id_fkey"
      columns: ["trade_id"]
isOneToOne: false
      referencedRelation: "trades"
      referencedColumns: ["id"]
    }
                  ]
                },"week_boards": {
                  Row: {
                    "points": number | null,"rank": number | null,"user_id": string,"week_start": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "point_activities_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "member_listings"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "point_activities_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "accept_terms":
{ Args: { "p_version": string }; Returns: undefined
                           },
"admin_adjust_points":
{ Args: { "p_points": number,"p_reason": string,"p_user": string }; Returns: string
                           },
"admin_answer_points_report":
{ Args: { "p_answer": string,"p_report": string }; Returns: undefined
                           },
"admin_member_points":
{ Args: { "p_user": string }; Returns: {
              "current_streak": number,"last_post_day": string,"longest_streak": number,"this_week": number,"total": number
            }[]
                           },
"admin_metrics":
{ Args: { "p_now"?: string,"p_weeks"?: number }; Returns: Json
                           },
"admin_moderation_log":
{ Args: { "p_limit"?: number,"p_member"?: string,"p_offset"?: number }; Returns: Json
                           },
"admin_reports":
{ Args: { "p_limit"?: number,"p_offset"?: number,"p_state"?: string }; Returns: Json
                           },
"admin_requests":
{ Args: { "p_league"?: string,"p_limit"?: number,"p_offset"?: number,"p_status"?: string,"p_trade"?: string }; Returns: Json
                           },
"admin_restore_streak":
{ Args: { "p_reason": string,"p_user": string }; Returns: number
                           },
"admin_sources":
{ Args: { "p_now"?: string }; Returns: Json
                           },
"admin_waiting":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_week_one_action":
{ Args: { "p_action": string,"p_note": string,"p_user": string }; Returns: undefined
                           },
"announce_request":
{ Args: { "p_now"?: string,"p_request": string }; Returns: number
                           },
"answer_follow_up":
{ Args: { "p_answer": string,"p_member"?: string,"p_request": string }; Returns: undefined
                           },
"award_achievement":
{ Args: { "p_key": string,"p_metadata"?: Json,"p_period_start"?: string,"p_user": string }; Returns: undefined
                           },
"award_points":
{ Args: { "p_action_type": Database["public"]['Enums']["point_action_type"],"p_description"?: string,"p_group_id"?: string,"p_points": number,"p_reference_id"?: string,"p_user_id": string }; Returns: string
                           },
"ban_user":
{ Args: { "admin_user_id": string,"ban_duration"?: string,"ban_reason"?: string,"target_user_id": string }; Returns: boolean
                           },
"block_member":
{ Args: { "p_member": string }; Returns: undefined
                           },
"calculate_user_points":
{ Args: { "p_end_date"?: string,"p_group_id"?: string,"p_start_date"?: string,"p_user_id": string }; Returns: number
                           },
"can_access_group":
{ Args: { "p_group_id": string,"p_user_id": string }; Returns: boolean
                           },
"can_answer_request":
{ Args: { "p_now"?: string,"p_provider": string,"p_request": string }; Returns: boolean
                           },
"can_have_website":
{ Args: { "p_member": string }; Returns: boolean
                           },
"can_manage_event":
{ Args: { "p_group_id": string }; Returns: boolean
                           },
"can_meet":
{ Args: { "p_one": string,"p_other": string }; Returns: boolean
                           },
"can_see_request":
{ Args: { "p_provider": string,"p_request": string }; Returns: boolean
                           },
"can_use_market":
{ Args: { "p_market": string,"p_member": string }; Returns: boolean
                           },
"can_view_business_photo":
{ Args: { "p_key": string,"p_viewer": string }; Returns: boolean
                           },
"can_view_contacts":
{ Args: { "p_member": string,"p_viewer": string }; Returns: boolean
                           },
"can_view_member":
{ Args: { "p_member": string,"p_viewer": string }; Returns: boolean
                           },
"check_group_admin":
{ Args: { "p_group_id": string,"p_user_id": string }; Returns: boolean
                           },
"check_group_membership":
{ Args: { "p_group_id": string,"p_user_id": string }; Returns: boolean
                           },
"check_request_contact":
{ Args: { "p_member": string,"p_request": string }; Returns: undefined
                           },
"check_request_target":
{ Args: { "p_buyer": string,"p_league": string,"p_market": string,"p_trade": string }; Returns: undefined
                           },
"claim_ceremony":
{ Args: { "p_week": string }; Returns: boolean
                           },
"claim_invite":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"claim_notification_emails":
{ Args: { "p_limit"?: number }; Returns: {
              "email": string,"id": string,"link": string,"message": string,"name": string,"title": string,"type": Database["public"]['Enums']["notification_type"]
            }[]
                           },
"claim_push_jobs":
{ Args: { "p_limit"?: number }; Returns: {
              "badge": number,"body": string,"id": number,"link": string,"title": string,"tokens": (string)[]
            }[]
                           },
"claim_rewards":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"clean_reason":
{ Args: { "p_reason": string }; Returns: string
                           },
"cleanup_expired_reset_tokens":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"cleanup_old_notifications":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"close_finished_weeks":
{ Args: { "p_now"?: string }; Returns: number
                           },
"close_request":
{ Args: { "p_member"?: string,"p_outcome": string,"p_request": string }; Returns: undefined
                           },
"close_week":
{ Args: { "p_now"?: string,"p_week": string }; Returns: boolean
                           },
"complete_checklist_step":
{ Args: { "p_step": string,"p_user": string }; Returns: undefined
                           },
"conversation_list":
{ Args: { "p_limit"?: number }; Returns: {
              "last_at": string,"last_message": string,"last_mine": boolean,"last_photo": boolean,"other": Json,"unread": number
            }[]
                           },
"create_guide":
{ Args: { "p_title": string }; Returns: string
                           },
"create_post":
{ Args: { "p_content": string,"p_group": string,"p_photos"?: Json,"p_title": string }; Returns: string
                           },
"delete_member_account":
{ Args: { "p_user": string }; Returns: undefined
                           },
"end_sessions":
{ Args: { "p_user": string }; Returns: undefined
                           },
"et_day":
{ Args: { "p_at": string }; Returns: string
                           },
"et_midnight":
{ Args: { "p_day": string }; Returns: string
                           },
"et_week":
{ Args: { "p_at": string }; Returns: string
                           },
"expire_streaks":
{ Args: { "p_now"?: string }; Returns: number
                           },
"express_interest":
{ Args: { "p_note": string,"p_request": string }; Returns: undefined
                           },
"extract_mentions":
{ Args: { "content": string }; Returns: (string)[]
                           },
"feed_page":
{ Args: { "p_author"?: string,"p_before"?: string,"p_before_id"?: string,"p_group"?: string,"p_limit"?: number,"p_post"?: string }; Returns: {
              "author": Json,"comment_count": number,"content": string,"created_at": string,"id": string,"images": Json,"is_edited": boolean,"is_pinned": boolean,"league": Json,"my_reaction": string,"reactions": Json,"title": string
            }[]
                           },
"first_holder":
{ Args: { "p_buyer": string,"p_league": string,"p_trade": string }; Returns: string
                           },
"full_profile_progress":
{ Args: Record<PropertyKey, never>; Returns: {
              "days_left": number,"points": number,"points_left": number,"unlocked": boolean,"unlocked_at": string
            }[]
                           },
"game_board":
{ Args: { "p_group"?: string,"p_limit"?: number,"p_period"?: string }; Returns: {
              "avatar_url": string,"badge": string,"display_name": string,"is_me": boolean,"points": number,"previous_rank": number,"rank": number,"user_id": string,"username": string
            }[]
                           },
"get_activation_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_active_announcements":
{ Args: { "p_group_id"?: string,"user_id": string }; Returns: {
              "content": string,"created_at": string,"group_id": string,"id": string,"is_dismissible": boolean,"scope": Database["public"]['Enums']["announcement_scope"],"title": string,"type": Database["public"]['Enums']["announcement_type"]
            }[]
                           },
"get_activity_stats":
{ Args: { "days"?: number }; Returns: {
              "comments": number,"date": string,"posts": number
            }[]
                           },
"get_admin_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_group_member_count":
{ Args: { "p_group_id": string }; Returns: number
                           },
"get_group_online_count":
{ Args: { "p_group_id": string }; Returns: number
                           },
"get_leaderboard_for_period":
{ Args: { "p_group_id"?: string,"p_limit"?: number,"p_offset"?: number,"p_period_start"?: string }; Returns: {
              "activity_count": number,"total_points": number,"user": Json,"user_id": string
            }[]
                           },
"get_notification_preferences":
{ Args: { "p_user_id": string }; Returns: {
              "created_at": string | null,
"email_announcements": boolean | null,
"email_comments": boolean | null,
"email_events": boolean,
"email_mentions": boolean | null,
"email_messages": boolean | null,
"email_replies": boolean | null,
"email_reports": boolean,
"email_requests": boolean,
"email_streak": boolean,
"email_week_one": boolean,
"id": string,
"notify_announcements": boolean,
"notify_comments": boolean | null,
"notify_events": boolean,
"notify_mentions": boolean | null,
"notify_messages": boolean | null,
"notify_reactions": boolean | null,
"notify_replies": boolean | null,
"notify_streak": boolean,
"updated_at": string | null,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "notification_preferences"
        isOneToOne: true
        isSetofReturn: false
      } },
"get_pending_notification_emails":
{ Args: { "batch_size"?: number }; Returns: {
              "created_at": string,"link": string,"message": string,"notification_id": string,"notification_type": Database["public"]['Enums']["notification_type"],"title": string,"user_email": string,"user_id": string,"user_name": string
            }[]
                           },
"get_remaining_activations":
{ Args: { "p_product_id": string,"p_user_id": string }; Returns: number
                           },
"get_request":
{ Args: { "p_request": string }; Returns: Json
                           },
"get_user_comment_count":
{ Args: { "p_user_id": string }; Returns: number
                           },
"get_user_growth":
{ Args: { "days"?: number }; Returns: {
              "count": number,"date": string
            }[]
                           },
"get_user_id_by_email":
{ Args: { "user_email": string }; Returns: {
              "email": string,"id": string
            }[]
                           },
"get_user_post_count":
{ Args: { "p_user_id": string }; Returns: number
                           },
"get_user_rank":
{ Args: { "p_group_id"?: string,"p_period_end"?: string,"p_period_start"?: string,"p_user_id": string }; Returns: {
              "points": number,"rank": number,"total_users": number
            }[]
                           },
"get_user_role":
{ Args: { "user_uuid": string }; Returns: string
                           },
"guide_body_ok":
{ Args: { "p_body": string }; Returns: boolean
                           },
"guide_word_count":
{ Args: { "p_body": string }; Returns: number
                           },
"has_active_request":
{ Args: { "p_product_id": string,"p_user_id": string }; Returns: boolean
                           },
"has_active_subscription":
{ Args: { "p_user_id": string }; Returns: boolean
                           },
"has_contact_details":
{ Args: { "p_text": string }; Returns: boolean
                           },
"has_premium_access":
{ Args: { "p_user_id": string }; Returns: boolean
                           },
"holds_badge":
{ Args: { "p_league": string,"p_member": string,"p_trade": string }; Returns: boolean
                           },
"is_applicant":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_feature_available":
{ Args: { "p_key": string }; Returns: boolean
                           },
"is_full_profile_open":
{ Args: { "p_member": string }; Returns: boolean
                           },
"is_group_admin_or_mod":
{ Args: { "group_id": string,"user_id": string }; Returns: boolean
                           },
"is_group_member":
{ Args: { "group_id": string,"user_id": string }; Returns: boolean
                           },
"is_group_public":
{ Args: { "p_group_id": string }; Returns: boolean
                           },
"is_live_activity":
{ Args: { "p_activity": string }; Returns: boolean
                           },
"is_platform_admin":
{ Args: { "user_uuid": string }; Returns: boolean
                           },
"is_platform_moderator":
{ Args: { "user_uuid": string }; Returns: boolean
                           },
"is_session_allowed":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_superadmin":
{ Args: { "user_uuid": string }; Returns: boolean
                           },
"is_user_banned":
{ Args: { "user_uuid": string }; Returns: boolean
                           },
"join_choices":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"list_saved_contacts":
{ Args: Record<PropertyKey, never>; Returns: {
              "area": string,"avatar_url": string,"badges": Json,"display_name": string,"full_profile": boolean,"headline": string,"invited": boolean,"invited_by": string,"note": string,"saved_at": string,"trade": string,"user_id": string,"username": string,"verified": boolean
            }[]
                           },
"lock_member_points":
{ Args: { "p_user": string }; Returns: undefined
                           },
"log_admin_minute":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"mark_all_notifications_read":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"mark_message_read":
{ Args: { "p_message_id": string }; Returns: undefined
                           },
"mark_notification_email_sent":
{ Args: { "p_notification_id": string }; Returns: undefined
                           },
"mark_rules_read":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"member_business_profile":
{ Args: { "p_member": string }; Returns: Json
                           },
"member_points":
{ Args: { "p_user": string }; Returns: number
                           },
"moderate_item":
{ Args: { "p_action": string,"p_kind": string,"p_reason": string,"p_target": string }; Returns: undefined
                           },
"my_ban_reason":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_blocked_members":
{ Args: Record<PropertyKey, never>; Returns: {
              "avatar_url": string,"blocked_at": string,"display_name": string,"user_id": string,"username": string
            }[]
                           },
"my_game":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_points":
{ Args: Record<PropertyKey, never>; Returns: {
              "this_week": number,"total": number
            }[]
                           },
"my_requests":
{ Args: Record<PropertyKey, never>; Returns: Json[]
                           },
"my_unread":
{ Args: Record<PropertyKey, never>; Returns: {
              "alerts": number,"messages": number
            }[]
                           },
"next_two_steps":
{ Args: { "p_user": string }; Returns: string
                           },
"notify_request":
{ Args: { "p_message": string,"p_request": string,"p_title": string,"p_type": Database["public"]['Enums']["notification_type"],"p_user": string }; Returns: undefined
                           },
"onboarding_allowed":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"open_follow_up":
{ Args: { "p_request": string }; Returns: number
                           },
"order_guides":
{ Args: { "p_guides": (string)[] }; Returns: undefined
                           },
"prefill_listing":
{ Args: { "p_user": string }; Returns: undefined
                           },
"preview_request":
{ Args: { "p_league": string,"p_market": string,"p_trade": string }; Returns: Json
                           },
"process_activation_request":
{ Args: { "p_admin_notes"?: string,"p_processor_id": string,"p_request_id": string,"p_status": Database["public"]['Enums']["activation_request_status"] }; Returns: boolean
                           },
"publish_guide":
{ Args: { "p_guide": string,"p_on": boolean }; Returns: undefined
                           },
"queue_milestone":
{ Args: { "p_detail"?: string,"p_title": string,"p_user": string }; Returns: undefined
                           },
"recommend_member":
{ Args: { "p_member": string,"p_request": string }; Returns: undefined
                           },
"refresh_member_streak":
{ Args: { "p_today"?: string,"p_user": string }; Returns: number
                           },
"register_device":
{ Args: { "p_platform": string,"p_token": string,"p_version"?: string }; Returns: undefined
                           },
"release_requests":
{ Args: { "p_now"?: string }; Returns: undefined
                           },
"remind_events":
{ Args: { "p_now"?: string }; Returns: number
                           },
"remind_streaks":
{ Args: { "p_now"?: string }; Returns: number
                           },
"remove_contact":
{ Args: { "p_contact": string }; Returns: undefined
                           },
"remove_trade_badge":
{ Args: { "p_badge": string }; Returns: undefined
                           },
"report_item":
{ Args: { "p_kind": string,"p_note"?: string,"p_reason": string,"p_target": string }; Returns: undefined
                           },
"report_points":
{ Args: { "p_message": string }; Returns: string
                           },
"request_activation":
{ Args: { "p_notes"?: string,"p_product_id": string,"p_user_id": string,"p_website_url": string,"p_wp_password": string,"p_wp_username": string }; Returns: string
                           },
"request_base":
{ Args: { "p_request": string }; Returns: Json
                           },
"request_for_buyer":
{ Args: { "p_request": string,"p_viewer": string }; Returns: Json
                           },
"request_for_provider":
{ Args: { "p_request": string,"p_viewer": string }; Returns: Json
                           },
"request_label":
{ Args: { "p_request": string }; Returns: string
                           },
"request_member_card":
{ Args: { "p_member": string,"p_viewer": string }; Returns: Json
                           },
"request_providers":
{ Args: { "p_buyer": string,"p_league": string,"p_market": string,"p_trade": string }; Returns: string[]
                           },
"request_reaches":
{ Args: { "p_buyer": string,"p_league": string,"p_market": string,"p_member": string,"p_trade": string }; Returns: boolean
                           },
"requests_for_me":
{ Args: Record<PropertyKey, never>; Returns: Json[]
                           },
"require_admin":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"require_points_admin":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"restore_content_points":
{ Args: { "p_reference": string }; Returns: number
                           },
"return_notification_email":
{ Args: { "p_id": string }; Returns: undefined
                           },
"reverse_content_points":
{ Args: { "p_reason"?: string,"p_reference": string }; Returns: number
                           },
"review_application":
{ Args: { "p_actor": string,"p_approve": boolean,"p_reason": string,"p_user": string }; Returns: string
                           },
"rules_read_at":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"run_alert_jobs":
{ Args: { "p_now"?: string }; Returns: number
                           },
"run_request_jobs":
{ Args: { "p_now"?: string }; Returns: number
                           },
"run_week_one_checks":
{ Args: { "p_now"?: string }; Returns: number
                           },
"save_business_listing":
{ Args: { "p_headline": string,"p_intent": string,"p_market": string,"p_trade": string }; Returns: undefined
                           },
"save_contact":
{ Args: { "p_contact": string,"p_note"?: string }; Returns: undefined
                           },
"save_contact_methods":
{ Args: { "p_email": string,"p_messenger": string,"p_phone": string,"p_whatsapp": string }; Returns: undefined
                           },
"save_full_profile":
{ Args: { "p_areas": (string)[],"p_bio": string,"p_photos": (string)[],"p_social_links": Json,"p_website": string }; Returns: undefined
                           },
"save_guide":
{ Args: { "p_body": string,"p_guide": string,"p_summary": string,"p_title": string,"p_version": number }; Returns: number
                           },
"search_directory":
{ Args: { "p_area"?: string,"p_league"?: string,"p_limit"?: number,"p_offset"?: number,"p_query"?: string,"p_trade"?: string }; Returns: {
              "area": string,"avatar_url": string,"badges": Json,"display_name": string,"full_profile": boolean,"headline": string,"invited": boolean,"invited_by": string,"saved": boolean,"total": number,"trade": string,"user_id": string,"username": string,"verified": boolean
            }[]
                           },
"search_posts":
{ Args: { "p_group_id"?: string,"p_search_term": string }; Returns: {
              "author_id": string,"content": string,"created_at": string,"group_id": string,"id": string,"rank": number,"title": string
            }[]
                           },
"search_users":
{ Args: { "p_search_term": string }; Returns: {
              "avatar_url": string,"bio": string,"display_name": string,"id": string,"username": string
            }[]
                           },
"send_announcements":
{ Args: { "p_now"?: string }; Returns: number
                           },
"send_message":
{ Args: { "p_content": string,"p_photos"?: Json,"p_to": string }; Returns: string
                           },
"send_request":
{ Args: { "p_details": string,"p_first": string,"p_league": string,"p_market": string,"p_trade": string }; Returns: string
                           },
"set_member_verified":
{ Args: { "p_member": string,"p_verified": boolean }; Returns: undefined
                           },
"set_trade_badge":
{ Args: { "p_league": string,"p_member": string,"p_trade": string }; Returns: undefined
                           },
"set_welcome_post":
{ Args: { "p_on": boolean,"p_post": string }; Returns: undefined
                           },
"setup_first_admin":
{ Args: { "admin_email": string }; Returns: string
                           },
"streak_gap_covered":
{ Args: { "p_from": string,"p_to": string,"p_user": string }; Returns: boolean
                           },
"streak_stats":
{ Args: { "p_day": string,"p_user": string }; Returns: Record<string, unknown>
                           },
"submit_join":
{ Args: { "p_avatar": string,"p_contribution": string,"p_heard": string,"p_intent": string,"p_leagues": (string)[],"p_market": string,"p_name": string,"p_source": string,"p_trade": string }; Returns: undefined
                           },
"toggle_comment_vote":
{ Args: { "p_comment_id": string,"p_user_id": string,"p_vote_type": string }; Returns: Json
                           },
"toggle_reaction":
{ Args: { "p_reactable_id": string,"p_reactable_type": string,"p_reaction_type": string,"p_user_id": string }; Returns: Json
                           },
"trade_badge_holder":
{ Args: { "p_league": string,"p_trade": string }; Returns: string
                           },
"unban_user":
{ Args: { "admin_user_id": string,"target_user_id": string }; Returns: boolean
                           },
"unblock_member":
{ Args: { "p_member": string }; Returns: undefined
                           },
"unlock_full_profiles":
{ Args: { "p_now"?: string,"p_user"?: string }; Returns: number
                           },
"update_leaderboard_entry":
{ Args: { "p_group_id"?: string,"p_period_end"?: string,"p_period_start"?: string,"p_user_id": string }; Returns: undefined
                           },
"valid_business_photos":
{ Args: { "p_photos": (string)[],"p_user": string }; Returns: boolean
                           },
"valid_social_links":
{ Args: { "p_links": Json }; Returns: boolean
                           },
"visible_text":
{ Args: { "p_html": string }; Returns: string
                           },
"weekly_results":
{ Args: { "week_start"?: string }; Returns: {
              "avatar_url": string,"badge": string,"display_name": string,"is_me": boolean,"points": number,"rank": number,"user_id": string,"week": string
            }[]
                           },
"withdraw_interest":
{ Args: { "p_request": string }; Returns: undefined
                           }
          }
          Enums: {
            "activation_request_status": "pending"|"in_progress"|"completed"|"rejected","announcement_scope": "global"|"group","announcement_type": "info"|"warning"|"success"|"error","asset_type": "image"|"video"|"document"|"other","feature_request_status": "under_review"|"planned"|"in_progress"|"released"|"declined"|"duplicate","feature_request_type": "feature_request"|"bug_report"|"improvement","group_role": "admin"|"moderator"|"member","member_status": "pending"|"approved"|"declined","notification_type": "new_comment"|"new_reaction"|"new_message"|"new_follower"|"mention"|"group_invite"|"group_join"|"event_reminder"|"comment_reply"|"application_decision"|"week_one"|"points_report"|"request_routed"|"request_open"|"request_interest"|"request_recommendation"|"request_follow_up"|"announcement"|"new_event"|"streak_reminder"|"content_report"|"moderation_notice","point_action_type": "post_created"|"comment_created"|"reaction_given"|"reaction_received"|"event_attended"|"daily_login"|"profile_completed"|"manual_adjustment"|"showcase_approved"|"streak_bonus"|"first_comment_bonus"|"points_reversed"|"points_restored","reactable_type": "post"|"comment"|"showcase"|"feature_request","reaction_type": "like"|"love"|"fire"|"clap"|"think"|"haha","rsvp_status": "going"|"maybe"|"not_going","showcase_category": "web_app"|"mobile_app"|"saas"|"tool"|"api"|"website"|"game"|"extension"|"other","showcase_status": "pending"|"approved"|"rejected"|"featured","user_role": "user"|"moderator"|"admin"|"superadmin"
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
            "activation_request_status": ["pending", "in_progress", "completed", "rejected"],"announcement_scope": ["global", "group"],"announcement_type": ["info", "warning", "success", "error"],"asset_type": ["image", "video", "document", "other"],"feature_request_status": ["under_review", "planned", "in_progress", "released", "declined", "duplicate"],"feature_request_type": ["feature_request", "bug_report", "improvement"],"group_role": ["admin", "moderator", "member"],"member_status": ["pending", "approved", "declined"],"notification_type": ["new_comment", "new_reaction", "new_message", "new_follower", "mention", "group_invite", "group_join", "event_reminder", "comment_reply", "application_decision", "week_one", "points_report", "request_routed", "request_open", "request_interest", "request_recommendation", "request_follow_up", "announcement", "new_event", "streak_reminder", "content_report", "moderation_notice"],"point_action_type": ["post_created", "comment_created", "reaction_given", "reaction_received", "event_attended", "daily_login", "profile_completed", "manual_adjustment", "showcase_approved", "streak_bonus", "first_comment_bonus", "points_reversed", "points_restored"],"reactable_type": ["post", "comment", "showcase", "feature_request"],"reaction_type": ["like", "love", "fire", "clap", "think", "haha"],"rsvp_status": ["going", "maybe", "not_going"],"showcase_category": ["web_app", "mobile_app", "saas", "tool", "api", "website", "game", "extension", "other"],"showcase_status": ["pending", "approved", "rejected", "featured"],"user_role": ["user", "moderator", "admin", "superadmin"]
          }
        }
} as const
