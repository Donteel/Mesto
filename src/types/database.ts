export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      account_avatar_assets: {
        Row: {
          byte_size: number;
          created_at: string;
          height: number;
          id: string;
          owner_id: string;
          width: number;
        };
        ComputedFields: never;
        Insert: {
          byte_size: number;
          created_at?: string;
          height: number;
          id?: string;
          owner_id: string;
          width: number;
        };
        Update: {
          byte_size?: number;
          created_at?: string;
          height?: number;
          id?: string;
          owner_id?: string;
          width?: number;
        };
        Relationships: [];
      };
      account_identities: {
        Row: {
          avatar_asset_id: string | null;
          display_name: string;
          revision: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_asset_id?: string | null;
          display_name?: string;
          revision?: number;
          user_id: string;
        };
        Update: {
          avatar_asset_id?: string | null;
          display_name?: string;
          revision?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "account_identities_avatar_asset_id_fkey";
            columns: ["avatar_asset_id"];
            isOneToOne: false;
            referencedRelation: "account_avatar_assets";
            referencedColumns: ["id"];
          },
        ];
      };
      account_roles: {
        Row: {
          granted_at: string;
          granted_by: string | null;
          role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          granted_at?: string;
          granted_by?: string | null;
          role: string;
          user_id: string;
        };
        Update: {
          granted_at?: string;
          granted_by?: string | null;
          role?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      analytics_banner_events: {
        Row: {
          banner_id: string;
          count: number;
          day: string;
          event: string;
        };
        ComputedFields: never;
        Insert: {
          banner_id: string;
          count?: number;
          day?: string;
          event: string;
        };
        Update: {
          banner_id?: string;
          count?: number;
          day?: string;
          event?: string;
        };
        Relationships: [
          {
            foreignKeyName: "analytics_banner_events_banner_id_fkey";
            columns: ["banner_id"];
            isOneToOne: false;
            referencedRelation: "site_banners";
            referencedColumns: ["id"];
          },
        ];
      };
      analytics_category_searches: {
        Row: {
          category_code: string;
          city: string;
          count: number;
          day: string;
        };
        ComputedFields: never;
        Insert: {
          category_code: string;
          city?: string;
          count: number;
          day?: string;
        };
        Update: {
          category_code?: string;
          city?: string;
          count?: number;
          day?: string;
        };
        Relationships: [
          {
            foreignKeyName: "analytics_category_searches_category_code_fkey";
            columns: ["category_code"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["code"];
          },
        ];
      };
      analytics_daily: {
        Row: {
          count: number;
          day: string;
          event: string;
          has_category: boolean;
          has_city: boolean;
          has_query: boolean;
          locale: string;
        };
        ComputedFields: never;
        Insert: {
          count: number;
          day?: string;
          event: string;
          has_category?: boolean;
          has_city?: boolean;
          has_query?: boolean;
          locale: string;
        };
        Update: {
          count?: number;
          day?: string;
          event?: string;
          has_category?: boolean;
          has_city?: boolean;
          has_query?: boolean;
          locale?: string;
        };
        Relationships: [];
      };
      analytics_post_events: {
        Row: {
          count: number;
          day: string;
          event: string;
          post_id: string;
        };
        ComputedFields: never;
        Insert: {
          count: number;
          day?: string;
          event: string;
          post_id: string;
        };
        Update: {
          count?: number;
          day?: string;
          event?: string;
          post_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "analytics_post_events_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "feed_posts";
            referencedColumns: ["id"];
          },
        ];
      };
      analytics_profile_events: {
        Row: {
          count: number;
          day: string;
          event: string;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          count: number;
          day?: string;
          event: string;
          profile_id: string;
        };
        Update: {
          count?: number;
          day?: string;
          event?: string;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "analytics_profile_events_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      analytics_profile_views: {
        Row: {
          count: number;
          day: string;
          profile_slug: string;
        };
        ComputedFields: never;
        Insert: {
          count: number;
          day?: string;
          profile_slug: string;
        };
        Update: {
          count?: number;
          day?: string;
          profile_slug?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          active: boolean;
          code: string;
          name_he: string;
          name_ru: string;
          revision: number;
          search_terms: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          code: string;
          name_he: string;
          name_ru: string;
          revision?: number;
          search_terms?: string;
        };
        Update: {
          active?: boolean;
          code?: string;
          name_he?: string;
          name_ru?: string;
          revision?: number;
          search_terms?: string;
        };
        Relationships: [];
      };
      chat_email_notifications: {
        Row: {
          attempts: number;
          closed_at: string | null;
          delivered_at: string | null;
          due_at: string;
          first_attempt_at: string | null;
          first_message_id: number;
          id: string;
          last_attempt_at: string | null;
          last_message_id: number;
          lease_token: string | null;
          lease_until: string | null;
          payload: Json | null;
          provider_payload: Json | null;
          thread_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          closed_at?: string | null;
          delivered_at?: string | null;
          due_at: string;
          first_attempt_at?: string | null;
          first_message_id: number;
          id?: string;
          last_attempt_at?: string | null;
          last_message_id: number;
          lease_token?: string | null;
          lease_until?: string | null;
          payload?: Json | null;
          provider_payload?: Json | null;
          thread_id: string;
        };
        Update: {
          attempts?: number;
          closed_at?: string | null;
          delivered_at?: string | null;
          due_at?: string;
          first_attempt_at?: string | null;
          first_message_id?: number;
          id?: string;
          last_attempt_at?: string | null;
          last_message_id?: number;
          lease_token?: string | null;
          lease_until?: string | null;
          payload?: Json | null;
          provider_payload?: Json | null;
          thread_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_email_notifications_thread_id_fkey";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "chat_threads";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_messages: {
        Row: {
          body: string;
          card: Json | null;
          created_at: string;
          id: number;
          nonce: string;
          product: Json | null;
          sender_id: string | null;
          sent_by: string | null;
          thread_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          card?: Json | null;
          created_at?: string;
          id?: never;
          nonce: string;
          product?: Json | null;
          sender_id?: string | null;
          sent_by?: string | null;
          thread_id: string;
        };
        Update: {
          body?: string;
          card?: Json | null;
          created_at?: string;
          id?: never;
          nonce?: string;
          product?: Json | null;
          sender_id?: string | null;
          sent_by?: string | null;
          thread_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_messages_thread_id_fkey";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "chat_threads";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_threads: {
        Row: {
          created_at: string;
          customer_background: string;
          customer_blocked: boolean;
          customer_id: string | null;
          customer_name: string;
          customer_read_id: number;
          id: string;
          last_message_id: number;
          professional_background: string;
          professional_blocked: boolean;
          professional_id: string | null;
          professional_name: string;
          professional_read_id: number;
          profile_id: string | null;
          profile_slug: string;
          team: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          customer_background?: string;
          customer_blocked?: boolean;
          customer_id?: string | null;
          customer_name: string;
          customer_read_id?: number;
          id?: string;
          last_message_id?: number;
          professional_background?: string;
          professional_blocked?: boolean;
          professional_id?: string | null;
          professional_name: string;
          professional_read_id?: number;
          profile_id?: string | null;
          profile_slug: string;
          team?: boolean;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          customer_background?: string;
          customer_blocked?: boolean;
          customer_id?: string | null;
          customer_name?: string;
          customer_read_id?: number;
          id?: string;
          last_message_id?: number;
          professional_background?: string;
          professional_blocked?: boolean;
          professional_id?: string | null;
          professional_name?: string;
          professional_read_id?: number;
          profile_id?: string | null;
          profile_slug?: string;
          team?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_threads_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      cities: {
        Row: {
          active: boolean;
          code: string;
          locality_id: number | null;
          name_en: string;
          name_he: string;
          name_ru: string;
          region_code: string | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          code: string;
          locality_id?: number | null;
          name_en?: string;
          name_he: string;
          name_ru: string;
          region_code?: string | null;
        };
        Update: {
          active?: boolean;
          code?: string;
          locality_id?: number | null;
          name_en?: string;
          name_he?: string;
          name_ru?: string;
          region_code?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "cities_region_code_fkey";
            columns: ["region_code"];
            isOneToOne: false;
            referencedRelation: "service_regions";
            referencedColumns: ["code"];
          },
        ];
      };
      feed_media_trash: {
        Row: {
          object_path: string;
          queued_at: string;
        };
        ComputedFields: never;
        Insert: {
          object_path: string;
          queued_at?: string;
        };
        Update: {
          object_path?: string;
          queued_at?: string;
        };
        Relationships: [];
      };
      feed_post_likes: {
        Row: {
          created_at: string;
          post_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          post_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          post_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "feed_post_likes_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "feed_posts";
            referencedColumns: ["id"];
          },
        ];
      };
      feed_post_media: {
        Row: {
          byte_size: number;
          caption: string;
          created_at: string;
          height: number;
          id: string;
          kind: string;
          object_path: string;
          position: number;
          post_id: string | null;
          profile_id: string;
          width: number;
        };
        ComputedFields: never;
        Insert: {
          byte_size: number;
          caption?: string;
          created_at?: string;
          height: number;
          id: string;
          kind?: string;
          object_path: string;
          position?: number;
          post_id?: string | null;
          profile_id: string;
          width: number;
        };
        Update: {
          byte_size?: number;
          caption?: string;
          created_at?: string;
          height?: number;
          id?: string;
          kind?: string;
          object_path?: string;
          position?: number;
          post_id?: string | null;
          profile_id?: string;
          width?: number;
        };
        Relationships: [
          {
            foreignKeyName: "feed_post_media_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "feed_posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "feed_post_media_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      feed_post_reports: {
        Row: {
          created_at: string;
          id: number;
          note: string;
          post_id: string;
          reason: string;
          reporter_id: string | null;
          reporter_key: string;
          resolved_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          note?: string;
          post_id: string;
          reason: string;
          reporter_id?: string | null;
          reporter_key: string;
          resolved_at?: string | null;
        };
        Update: {
          created_at?: string;
          id?: never;
          note?: string;
          post_id?: string;
          reason?: string;
          reporter_id?: string | null;
          reporter_key?: string;
          resolved_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "feed_post_reports_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "feed_posts";
            referencedColumns: ["id"];
          },
        ];
      };
      feed_posts: {
        Row: {
          author_id: string | null;
          body: string;
          category_code: string | null;
          deleted_at: string | null;
          edited_at: string | null;
          hidden_at: string | null;
          hidden_by: string | null;
          hidden_reason: string | null;
          id: string;
          kind: string;
          lang: string;
          like_count: number;
          nonce: string;
          offer_price_agorot: number | null;
          offer_until: string | null;
          profile_id: string;
          published_at: string;
          report_count: number;
          short_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          body?: string;
          category_code?: string | null;
          deleted_at?: string | null;
          edited_at?: string | null;
          hidden_at?: string | null;
          hidden_by?: string | null;
          hidden_reason?: string | null;
          id?: string;
          kind: string;
          lang: string;
          like_count?: number;
          nonce: string;
          offer_price_agorot?: number | null;
          offer_until?: string | null;
          profile_id: string;
          published_at?: string;
          report_count?: number;
          short_id: string;
          status?: string;
        };
        Update: {
          author_id?: string | null;
          body?: string;
          category_code?: string | null;
          deleted_at?: string | null;
          edited_at?: string | null;
          hidden_at?: string | null;
          hidden_by?: string | null;
          hidden_reason?: string | null;
          id?: string;
          kind?: string;
          lang?: string;
          like_count?: number;
          nonce?: string;
          offer_price_agorot?: number | null;
          offer_until?: string | null;
          profile_id?: string;
          published_at?: string;
          report_count?: number;
          short_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "feed_posts_category_code_fkey";
            columns: ["category_code"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "feed_posts_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      news_asset_refs: {
        Row: {
          asset_id: string;
          news_id: string;
          snapshot: boolean;
        };
        ComputedFields: never;
        Insert: {
          asset_id: string;
          news_id: string;
          snapshot: boolean;
        };
        Update: {
          asset_id?: string;
          news_id?: string;
          snapshot?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "news_asset_refs_asset_id_fkey";
            columns: ["asset_id"];
            isOneToOne: false;
            referencedRelation: "news_assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "news_asset_refs_news_id_fkey";
            columns: ["news_id"];
            isOneToOne: false;
            referencedRelation: "news_posts";
            referencedColumns: ["id"];
          },
        ];
      };
      news_assets: {
        Row: {
          byte_size: number | null;
          created_at: string;
          height: number | null;
          id: string;
          news_id: string | null;
          object_path: string;
          status: string;
          width: number | null;
        };
        ComputedFields: never;
        Insert: {
          byte_size?: number | null;
          created_at?: string;
          height?: number | null;
          id: string;
          news_id?: string | null;
          object_path: string;
          status?: string;
          width?: number | null;
        };
        Update: {
          byte_size?: number | null;
          created_at?: string;
          height?: number | null;
          id?: string;
          news_id?: string | null;
          object_path?: string;
          status?: string;
          width?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "news_assets_news_id_fkey";
            columns: ["news_id"];
            isOneToOne: false;
            referencedRelation: "news_posts";
            referencedColumns: ["id"];
          },
        ];
      };
      news_posts: {
        Row: {
          body: string;
          body_he: string;
          created_at: string;
          document_he: Json | null;
          document_ru: Json | null;
          id: string;
          is_placeholder: boolean;
          revision: number;
          title: string;
          title_he: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          body_he?: string;
          created_at?: string;
          document_he?: Json | null;
          document_ru?: Json | null;
          id: string;
          is_placeholder?: boolean;
          revision?: number;
          title: string;
          title_he?: string;
          updated_at?: string;
        };
        Update: {
          body?: string;
          body_he?: string;
          created_at?: string;
          document_he?: Json | null;
          document_ru?: Json | null;
          id?: string;
          is_placeholder?: boolean;
          revision?: number;
          title?: string;
          title_he?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      owner_alerts: {
        Row: {
          attempts: number;
          created_at: string;
          id: number;
          kind: string;
          lease_until: string | null;
          payload: NonNullable<Json>;
          sent_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          created_at?: string;
          id?: never;
          kind: string;
          lease_until?: string | null;
          payload?: NonNullable<Json>;
          sent_at?: string | null;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          id?: never;
          kind?: string;
          lease_until?: string | null;
          payload?: NonNullable<Json>;
          sent_at?: string | null;
        };
        Relationships: [];
      };
      owner_digest_log: {
        Row: {
          claimed_at: string;
          day: string;
          sent_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          claimed_at?: string;
          day: string;
          sent_at?: string | null;
        };
        Update: {
          claimed_at?: string;
          day?: string;
          sent_at?: string | null;
        };
        Relationships: [];
      };
      photo_albums: {
        Row: {
          created_at: string;
          id: string;
          profile_id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          profile_id: string;
          title: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          profile_id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photo_albums_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      product_assets: {
        Row: {
          byte_size: number;
          created_at: string;
          height: number;
          id: string;
          object_path: string;
          profile_id: string;
          width: number;
        };
        ComputedFields: never;
        Insert: {
          byte_size: number;
          created_at?: string;
          height: number;
          id: string;
          object_path: string;
          profile_id: string;
          width: number;
        };
        Update: {
          byte_size?: number;
          created_at?: string;
          height?: number;
          id?: string;
          object_path?: string;
          profile_id?: string;
          width?: number;
        };
        Relationships: [
          {
            foreignKeyName: "product_assets_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profile_assets: {
        Row: {
          byte_size: number;
          created_at: string;
          height: number;
          id: string;
          kind: string;
          mime_type: string;
          object_path: string;
          profile_id: string;
          width: number;
        };
        ComputedFields: never;
        Insert: {
          byte_size: number;
          created_at?: string;
          height: number;
          id?: string;
          kind: string;
          mime_type?: string;
          object_path: string;
          profile_id: string;
          width: number;
        };
        Update: {
          byte_size?: number;
          created_at?: string;
          height?: number;
          id?: string;
          kind?: string;
          mime_type?: string;
          object_path?: string;
          profile_id?: string;
          width?: number;
        };
        Relationships: [
          {
            foreignKeyName: "profile_assets_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profile_products: {
        Row: {
          asset_id: string;
          description: string;
          id: string;
          name: string;
          position: number;
          price_agorot: number;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          asset_id: string;
          description?: string;
          id?: string;
          name: string;
          position: number;
          price_agorot: number;
          profile_id: string;
        };
        Update: {
          asset_id?: string;
          description?: string;
          id?: string;
          name?: string;
          position?: number;
          price_agorot?: number;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profile_products_asset_id_profile_id_fkey";
            columns: ["asset_id", "profile_id"];
            isOneToOne: false;
            referencedRelation: "product_assets";
            referencedColumns: ["id", "profile_id"];
          },
          {
            foreignKeyName: "profile_products_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profile_publications: {
        Row: {
          moderated_at: string | null;
          moderation_blocked: boolean;
          profile_id: string;
          published_revision: number | null;
          published_slug: string | null;
        };
        ComputedFields: never;
        Insert: {
          moderated_at?: string | null;
          moderation_blocked?: boolean;
          profile_id: string;
          published_revision?: number | null;
          published_slug?: string | null;
        };
        Update: {
          moderated_at?: string | null;
          moderation_blocked?: boolean;
          profile_id?: string;
          published_revision?: number | null;
          published_slug?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "profile_publications_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "profile_publications_published_slug_fkey";
            columns: ["published_slug"];
            isOneToOne: true;
            referencedRelation: "published_profiles";
            referencedColumns: ["slug"];
          },
        ];
      };
      profile_reminders: {
        Row: {
          attempts: number;
          closed_at: string | null;
          created_at: string;
          delivered_at: string | null;
          email: string;
          last_attempt_at: string | null;
          lease_token: string | null;
          lease_until: string | null;
          locale: string;
          name: string;
          profile_id: string;
          provider_payload: Json | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          closed_at?: string | null;
          created_at?: string;
          delivered_at?: string | null;
          email: string;
          last_attempt_at?: string | null;
          lease_token?: string | null;
          lease_until?: string | null;
          locale: string;
          name?: string;
          profile_id: string;
          provider_payload?: Json | null;
          user_id: string;
        };
        Update: {
          attempts?: number;
          closed_at?: string | null;
          created_at?: string;
          delivered_at?: string | null;
          email?: string;
          last_attempt_at?: string | null;
          lease_token?: string | null;
          lease_until?: string | null;
          locale?: string;
          name?: string;
          profile_id?: string;
          provider_payload?: Json | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profile_reminders_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profile_reviews: {
        Row: {
          announced_at: string | null;
          author_id: string;
          body: string;
          created_at: string;
          deleted_at: string | null;
          edited_at: string | null;
          id: string;
          moderated_at: string | null;
          moderated_by: string | null;
          moderation_reason: string | null;
          profile_id: string;
          rating: number;
          reply: string | null;
          reply_at: string | null;
          reply_edited_at: string | null;
          service_date: string | null;
          status: string;
          updated_at: string;
          verified_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          announced_at?: string | null;
          author_id: string;
          body?: string;
          created_at?: string;
          deleted_at?: string | null;
          edited_at?: string | null;
          id?: string;
          moderated_at?: string | null;
          moderated_by?: string | null;
          moderation_reason?: string | null;
          profile_id: string;
          rating: number;
          reply?: string | null;
          reply_at?: string | null;
          reply_edited_at?: string | null;
          service_date?: string | null;
          status?: string;
          updated_at?: string;
          verified_at?: string | null;
        };
        Update: {
          announced_at?: string | null;
          author_id?: string;
          body?: string;
          created_at?: string;
          deleted_at?: string | null;
          edited_at?: string | null;
          id?: string;
          moderated_at?: string | null;
          moderated_by?: string | null;
          moderation_reason?: string | null;
          profile_id?: string;
          rating?: number;
          reply?: string | null;
          reply_at?: string | null;
          reply_edited_at?: string | null;
          service_date?: string | null;
          status?: string;
          updated_at?: string;
          verified_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "profile_reviews_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profile_slug_redirects: {
        Row: {
          created_at: string;
          old_slug: string;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          old_slug: string;
          profile_id: string;
        };
        Update: {
          created_at?: string;
          old_slug?: string;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profile_slug_redirects_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profile_works: {
        Row: {
          asset_id: string;
          caption: string;
          position: number;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          asset_id: string;
          caption?: string;
          position: number;
          profile_id: string;
        };
        Update: {
          asset_id?: string;
          caption?: string;
          position?: number;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profile_works_asset_id_fkey";
            columns: ["asset_id"];
            isOneToOne: true;
            referencedRelation: "work_assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "profile_works_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_asset_id: string | null;
          by_appointment: boolean;
          category_code: string | null;
          city_code: string | null;
          cover_asset_id: string | null;
          created_at: string;
          created_by_admin: boolean;
          description: string;
          description_extra: string;
          display_name: string;
          extra_category_codes: string[];
          first_published_at: string | null;
          id: string;
          onboarding_step: number;
          owner_id: string;
          phone: string | null;
          products_revision: number;
          revision: number;
          service_city_codes: string[];
          service_country: boolean;
          service_region_codes: string[];
          slug: string;
          theme_color: string;
          updated_at: string;
          whatsapp: string | null;
          working_hours: Json | null;
          works_revision: number;
        };
        ComputedFields: never;
        Insert: {
          avatar_asset_id?: string | null;
          by_appointment?: boolean;
          category_code?: string | null;
          city_code?: string | null;
          cover_asset_id?: string | null;
          created_at?: string;
          created_by_admin?: boolean;
          description?: string;
          description_extra?: string;
          display_name?: string;
          extra_category_codes?: string[];
          first_published_at?: string | null;
          id?: string;
          onboarding_step?: number;
          owner_id?: string;
          phone?: string | null;
          products_revision?: number;
          revision?: number;
          service_city_codes?: string[];
          service_country?: boolean;
          service_region_codes?: string[];
          slug: string;
          theme_color?: string;
          updated_at?: string;
          whatsapp?: string | null;
          working_hours?: Json | null;
          works_revision?: number;
        };
        Update: {
          avatar_asset_id?: string | null;
          by_appointment?: boolean;
          category_code?: string | null;
          city_code?: string | null;
          cover_asset_id?: string | null;
          created_at?: string;
          created_by_admin?: boolean;
          description?: string;
          description_extra?: string;
          display_name?: string;
          extra_category_codes?: string[];
          first_published_at?: string | null;
          id?: string;
          onboarding_step?: number;
          owner_id?: string;
          phone?: string | null;
          products_revision?: number;
          revision?: number;
          service_city_codes?: string[];
          service_country?: boolean;
          service_region_codes?: string[];
          slug?: string;
          theme_color?: string;
          updated_at?: string;
          whatsapp?: string | null;
          working_hours?: Json | null;
          works_revision?: number;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_avatar_asset_id_fkey";
            columns: ["avatar_asset_id"];
            isOneToOne: false;
            referencedRelation: "profile_assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "profiles_category_code_fkey";
            columns: ["category_code"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "profiles_city_code_fkey";
            columns: ["city_code"];
            isOneToOne: false;
            referencedRelation: "cities";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "profiles_cover_asset_id_fkey";
            columns: ["cover_asset_id"];
            isOneToOne: false;
            referencedRelation: "profile_assets";
            referencedColumns: ["id"];
          },
        ];
      };
      published_news: {
        Row: {
          body: string;
          body_he: string;
          document_he: Json | null;
          document_ru: Json | null;
          id: string;
          published_at: string;
          title: string;
          title_he: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          body_he?: string;
          document_he?: Json | null;
          document_ru?: Json | null;
          id: string;
          published_at?: string;
          title: string;
          title_he?: string;
          updated_at?: string;
        };
        Update: {
          body?: string;
          body_he?: string;
          document_he?: Json | null;
          document_ru?: Json | null;
          id?: string;
          published_at?: string;
          title?: string;
          title_he?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "published_news_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "news_posts";
            referencedColumns: ["id"];
          },
        ];
      };
      published_products: {
        Row: {
          asset_id: string;
          description: string;
          id: string;
          name: string;
          position: number;
          price_agorot: number;
          profile_slug: string;
        };
        ComputedFields: never;
        Insert: {
          asset_id: string;
          description: string;
          id: string;
          name: string;
          position: number;
          price_agorot: number;
          profile_slug: string;
        };
        Update: {
          asset_id?: string;
          description?: string;
          id?: string;
          name?: string;
          position?: number;
          price_agorot?: number;
          profile_slug?: string;
        };
        Relationships: [
          {
            foreignKeyName: "published_products_asset_id_fkey";
            columns: ["asset_id"];
            isOneToOne: false;
            referencedRelation: "product_assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "published_products_profile_slug_fkey";
            columns: ["profile_slug"];
            isOneToOne: false;
            referencedRelation: "published_profiles";
            referencedColumns: ["slug"];
          },
        ];
      };
      published_profiles: {
        Row: {
          avatar_asset_id: string | null;
          by_appointment: boolean;
          category_code: string;
          city_code: string | null;
          cover_asset_id: string | null;
          description: string;
          description_extra: string;
          display_name: string;
          extra_category_codes: string[];
          phone: string | null;
          published_at: string;
          rating_count: number;
          rating_sum: number;
          search_document: string;
          search_head: string;
          service_city_codes: string[];
          service_country: boolean;
          service_region_codes: string[];
          slug: string;
          theme_color: string;
          whatsapp: string | null;
          working_hours: Json | null;
        };
        ComputedFields: never;
        Insert: {
          avatar_asset_id?: string | null;
          by_appointment?: boolean;
          category_code: string;
          city_code?: string | null;
          cover_asset_id?: string | null;
          description: string;
          description_extra?: string;
          display_name: string;
          extra_category_codes?: string[];
          phone?: string | null;
          published_at?: string;
          rating_count?: number;
          rating_sum?: number;
          search_document?: string;
          search_head?: string;
          service_city_codes?: string[];
          service_country?: boolean;
          service_region_codes?: string[];
          slug: string;
          theme_color: string;
          whatsapp?: string | null;
          working_hours?: Json | null;
        };
        Update: {
          avatar_asset_id?: string | null;
          by_appointment?: boolean;
          category_code?: string;
          city_code?: string | null;
          cover_asset_id?: string | null;
          description?: string;
          description_extra?: string;
          display_name?: string;
          extra_category_codes?: string[];
          phone?: string | null;
          published_at?: string;
          rating_count?: number;
          rating_sum?: number;
          search_document?: string;
          search_head?: string;
          service_city_codes?: string[];
          service_country?: boolean;
          service_region_codes?: string[];
          slug?: string;
          theme_color?: string;
          whatsapp?: string | null;
          working_hours?: Json | null;
        };
        Relationships: [
          {
            foreignKeyName: "published_profiles_avatar_asset_id_fkey";
            columns: ["avatar_asset_id"];
            isOneToOne: false;
            referencedRelation: "profile_assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "published_profiles_category_code_fkey";
            columns: ["category_code"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "published_profiles_city_code_fkey";
            columns: ["city_code"];
            isOneToOne: false;
            referencedRelation: "cities";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "published_profiles_cover_asset_id_fkey";
            columns: ["cover_asset_id"];
            isOneToOne: false;
            referencedRelation: "profile_assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "published_profiles_slug_fkey";
            columns: ["slug"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["slug"];
          },
        ];
      };
      published_works: {
        Row: {
          asset_id: string;
          caption: string;
          duration_seconds: number | null;
          height: number;
          kind: string;
          position: number;
          profile_slug: string;
          width: number;
        };
        ComputedFields: never;
        Insert: {
          asset_id: string;
          caption: string;
          duration_seconds?: number | null;
          height: number;
          kind: string;
          position: number;
          profile_slug: string;
          width: number;
        };
        Update: {
          asset_id?: string;
          caption?: string;
          duration_seconds?: number | null;
          height?: number;
          kind?: string;
          position?: number;
          profile_slug?: string;
          width?: number;
        };
        Relationships: [
          {
            foreignKeyName: "published_works_asset_id_fkey";
            columns: ["asset_id"];
            isOneToOne: true;
            referencedRelation: "work_assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "published_works_profile_slug_fkey";
            columns: ["profile_slug"];
            isOneToOne: false;
            referencedRelation: "published_profiles";
            referencedColumns: ["slug"];
          },
        ];
      };
      qa_answers: {
        Row: {
          author_id: string | null;
          author_kind: string;
          body: string;
          created_at: string;
          id: string;
          profile_id: string | null;
          published_at: string | null;
          question_id: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          author_kind: string;
          body: string;
          created_at?: string;
          id?: string;
          profile_id?: string | null;
          published_at?: string | null;
          question_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          author_id?: string | null;
          author_kind?: string;
          body?: string;
          created_at?: string;
          id?: string;
          profile_id?: string | null;
          published_at?: string | null;
          question_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "qa_answers_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "qa_answers_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "qa_questions";
            referencedColumns: ["id"];
          },
        ];
      };
      qa_question_emails: {
        Row: {
          answer_id: string | null;
          attempts: number;
          created_at: string;
          id: number;
          kind: string;
          lease_until: string | null;
          question_id: string;
          sent_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          answer_id?: string | null;
          attempts?: number;
          created_at?: string;
          id?: never;
          kind: string;
          lease_until?: string | null;
          question_id: string;
          sent_at?: string | null;
        };
        Update: {
          answer_id?: string | null;
          attempts?: number;
          created_at?: string;
          id?: never;
          kind?: string;
          lease_until?: string | null;
          question_id?: string;
          sent_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "qa_question_emails_answer_id_fkey";
            columns: ["answer_id"];
            isOneToOne: false;
            referencedRelation: "qa_answers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "qa_question_emails_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "qa_questions";
            referencedColumns: ["id"];
          },
        ];
      };
      qa_questions: {
        Row: {
          answer_count: number;
          asked_by_team: boolean;
          author_id: string | null;
          body: string;
          category_code: string | null;
          city_code: string | null;
          created_at: string;
          has_team_answer: boolean;
          id: string;
          locale: string;
          published_at: string | null;
          section: string;
          slug: string;
          status: string;
          title: string;
          topic: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          answer_count?: number;
          asked_by_team?: boolean;
          author_id?: string | null;
          body?: string;
          category_code?: string | null;
          city_code?: string | null;
          created_at?: string;
          has_team_answer?: boolean;
          id?: string;
          locale: string;
          published_at?: string | null;
          section?: string;
          slug: string;
          status?: string;
          title: string;
          topic?: string | null;
          updated_at?: string;
        };
        Update: {
          answer_count?: number;
          asked_by_team?: boolean;
          author_id?: string | null;
          body?: string;
          category_code?: string | null;
          city_code?: string | null;
          created_at?: string;
          has_team_answer?: boolean;
          id?: string;
          locale?: string;
          published_at?: string | null;
          section?: string;
          slug?: string;
          status?: string;
          title?: string;
          topic?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "qa_questions_category_code_fkey";
            columns: ["category_code"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "qa_questions_city_code_fkey";
            columns: ["city_code"];
            isOneToOne: false;
            referencedRelation: "cities";
            referencedColumns: ["code"];
          },
        ];
      };
      question_notices: {
        Row: {
          attempts: number;
          created_at: string;
          id: number;
          lease_until: string | null;
          question_id: string;
          sent_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          created_at?: string;
          id?: never;
          lease_until?: string | null;
          question_id: string;
          sent_at?: string | null;
          user_id: string;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          id?: never;
          lease_until?: string | null;
          question_id?: string;
          sent_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "question_notices_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "qa_questions";
            referencedColumns: ["id"];
          },
        ];
      };
      referral_attributions: {
        Row: {
          created_at: string;
          link_id: string;
          source: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          link_id: string;
          source: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          link_id?: string;
          source?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "referral_attributions_link_id_fkey";
            columns: ["link_id"];
            isOneToOne: false;
            referencedRelation: "referral_links";
            referencedColumns: ["id"];
          },
        ];
      };
      referral_clicks: {
        Row: {
          created_at: string;
          link_id: string;
          visitor: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          link_id: string;
          visitor: string;
        };
        Update: {
          created_at?: string;
          link_id?: string;
          visitor?: string;
        };
        Relationships: [
          {
            foreignKeyName: "referral_clicks_link_id_fkey";
            columns: ["link_id"];
            isOneToOne: false;
            referencedRelation: "referral_links";
            referencedColumns: ["id"];
          },
        ];
      };
      referral_events: {
        Row: {
          created_at: string;
          id: number;
          kind: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          kind: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: never;
          kind?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      referral_links: {
        Row: {
          active: boolean;
          code: string;
          created_at: string;
          id: string;
          name: string;
          note: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          code: string;
          created_at?: string;
          id?: string;
          name: string;
          note?: string;
        };
        Update: {
          active?: boolean;
          code?: string;
          created_at?: string;
          id?: string;
          name?: string;
          note?: string;
        };
        Relationships: [];
      };
      review_notices: {
        Row: {
          attempts: number;
          created_at: string;
          id: number;
          kind: string;
          lease_until: string | null;
          review_id: string;
          sent_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          created_at?: string;
          id?: never;
          kind: string;
          lease_until?: string | null;
          review_id: string;
          sent_at?: string | null;
          user_id: string;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          id?: never;
          kind?: string;
          lease_until?: string | null;
          review_id?: string;
          sent_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "review_notices_review_id_fkey";
            columns: ["review_id"];
            isOneToOne: false;
            referencedRelation: "profile_reviews";
            referencedColumns: ["id"];
          },
        ];
      };
      review_reports: {
        Row: {
          created_at: string;
          id: number;
          note: string;
          reason: string;
          reporter_id: string;
          resolved_at: string | null;
          review_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          note?: string;
          reason: string;
          reporter_id: string;
          resolved_at?: string | null;
          review_id: string;
        };
        Update: {
          created_at?: string;
          id?: never;
          note?: string;
          reason?: string;
          reporter_id?: string;
          resolved_at?: string | null;
          review_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "review_reports_review_id_fkey";
            columns: ["review_id"];
            isOneToOne: false;
            referencedRelation: "profile_reviews";
            referencedColumns: ["id"];
          },
        ];
      };
      review_settings: {
        Row: {
          enabled: boolean;
          id: boolean;
          mean_min_reviews: number;
          min_votes: number;
          neutral_mean: number;
          reputation_days: number;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          enabled?: boolean;
          id?: boolean;
          mean_min_reviews?: number;
          min_votes?: number;
          neutral_mean?: number;
          reputation_days?: number;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          enabled?: boolean;
          id?: boolean;
          mean_min_reviews?: number;
          min_votes?: number;
          neutral_mean?: number;
          reputation_days?: number;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      service_regions: {
        Row: {
          code: string;
          name_he: string;
          name_ru: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          name_he: string;
          name_ru: string;
        };
        Update: {
          code?: string;
          name_he?: string;
          name_ru?: string;
        };
        Relationships: [];
      };
      site_banners: {
        Row: {
          active: boolean;
          body_he: string;
          body_ru: string;
          button_he: string;
          button_ru: string;
          code: string;
          created_at: string;
          ends_on: string | null;
          icon: string;
          id: string;
          image_he: string;
          image_ru: string;
          show_feed: boolean;
          show_sides: boolean;
          starts_on: string | null;
          title_he: string;
          title_ru: string;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          body_he: string;
          body_ru: string;
          button_he?: string;
          button_ru?: string;
          code?: string;
          created_at?: string;
          ends_on?: string | null;
          icon?: string;
          id?: string;
          image_he?: string;
          image_ru?: string;
          show_feed?: boolean;
          show_sides?: boolean;
          starts_on?: string | null;
          title_he: string;
          title_ru: string;
          url?: string;
        };
        Update: {
          active?: boolean;
          body_he?: string;
          body_ru?: string;
          button_he?: string;
          button_ru?: string;
          code?: string;
          created_at?: string;
          ends_on?: string | null;
          icon?: string;
          id?: string;
          image_he?: string;
          image_ru?: string;
          show_feed?: boolean;
          show_sides?: boolean;
          starts_on?: string | null;
          title_he?: string;
          title_ru?: string;
          url?: string;
        };
        Relationships: [];
      };
      site_themes: {
        Row: {
          ends_on: string | null;
          mode: string;
          settings: NonNullable<Json>;
          starts_on: string | null;
          theme: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          ends_on?: string | null;
          mode?: string;
          settings?: NonNullable<Json>;
          starts_on?: string | null;
          theme: string;
          updated_at?: string;
        };
        Update: {
          ends_on?: string | null;
          mode?: string;
          settings?: NonNullable<Json>;
          starts_on?: string | null;
          theme?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      telegram_link_tokens: {
        Row: {
          expires_at: string;
          token: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          expires_at: string;
          token: string;
          user_id: string;
        };
        Update: {
          expires_at?: string;
          token?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      telegram_links: {
        Row: {
          chat_id: number;
          linked_at: string;
          questions: boolean;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          chat_id: number;
          linked_at?: string;
          questions?: boolean;
          user_id: string;
        };
        Update: {
          chat_id?: number;
          linked_at?: string;
          questions?: boolean;
          user_id?: string;
        };
        Relationships: [];
      };
      telegram_notifications: {
        Row: {
          attempts: number;
          created_at: string;
          id: number;
          lease_until: string | null;
          sent_at: string | null;
          thread_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          created_at?: string;
          id?: never;
          lease_until?: string | null;
          sent_at?: string | null;
          thread_id: string;
          user_id: string;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          id?: never;
          lease_until?: string | null;
          sent_at?: string | null;
          thread_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "telegram_notifications_thread_id_fkey";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "chat_threads";
            referencedColumns: ["id"];
          },
        ];
      };
      user_consents: {
        Row: {
          created_at: string;
          granted: boolean;
          id: number;
          kind: string;
          locale: string;
          policy_version: string;
          source: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          granted: boolean;
          id?: never;
          kind: string;
          locale: string;
          policy_version: string;
          source: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          granted?: boolean;
          id?: never;
          kind?: string;
          locale?: string;
          policy_version?: string;
          source?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      weekly_report_runs: {
        Row: {
          queued_at: string;
          reports: number;
          week_start: string;
        };
        ComputedFields: never;
        Insert: {
          queued_at?: string;
          reports?: number;
          week_start: string;
        };
        Update: {
          queued_at?: string;
          reports?: number;
          week_start?: string;
        };
        Relationships: [];
      };
      weekly_reports: {
        Row: {
          attempts: number;
          closed_at: string | null;
          created_at: string;
          delivered_at: string | null;
          email: string | null;
          id: string;
          last_attempt_at: string | null;
          lease_token: string | null;
          lease_until: string | null;
          locale: string;
          message_id: number | null;
          profile_id: string;
          provider_payload: Json | null;
          stats: NonNullable<Json>;
          user_id: string;
          week_start: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          closed_at?: string | null;
          created_at?: string;
          delivered_at?: string | null;
          email?: string | null;
          id?: string;
          last_attempt_at?: string | null;
          lease_token?: string | null;
          lease_until?: string | null;
          locale: string;
          message_id?: number | null;
          profile_id: string;
          provider_payload?: Json | null;
          stats: NonNullable<Json>;
          user_id: string;
          week_start: string;
        };
        Update: {
          attempts?: number;
          closed_at?: string | null;
          created_at?: string;
          delivered_at?: string | null;
          email?: string | null;
          id?: string;
          last_attempt_at?: string | null;
          lease_token?: string | null;
          lease_until?: string | null;
          locale?: string;
          message_id?: number | null;
          profile_id?: string;
          provider_payload?: Json | null;
          stats?: NonNullable<Json>;
          user_id?: string;
          week_start?: string;
        };
        Relationships: [
          {
            foreignKeyName: "weekly_reports_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      work_assets: {
        Row: {
          album_id: string | null;
          byte_size: number;
          created_at: string;
          duration_seconds: number | null;
          height: number;
          id: string;
          kind: string;
          object_path: string;
          profile_id: string;
          width: number;
        };
        ComputedFields: never;
        Insert: {
          album_id?: string | null;
          byte_size: number;
          created_at?: string;
          duration_seconds?: number | null;
          height: number;
          id: string;
          kind: string;
          object_path: string;
          profile_id: string;
          width: number;
        };
        Update: {
          album_id?: string | null;
          byte_size?: number;
          created_at?: string;
          duration_seconds?: number | null;
          height?: number;
          id?: string;
          kind?: string;
          object_path?: string;
          profile_id?: string;
          width?: number;
        };
        Relationships: [
          {
            foreignKeyName: "work_assets_album_id_fkey";
            columns: ["album_id"];
            isOneToOne: false;
            referencedRelation: "photo_albums";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "work_assets_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_terms: {
        Args: {
          lang: string;
          marketing: boolean;
          origin: string;
          version: string;
        };
        Returns: undefined;
      };
      active_banners: {
        Args: Record<PropertyKey, never>;
        Returns: {
          body_he: string;
          body_ru: string;
          button_he: string;
          button_ru: string;
          code: string;
          icon: string;
          image_he: string;
          image_ru: string;
          show_feed: boolean;
          show_sides: boolean;
          shown_since: string;
          title_he: string;
          title_ru: string;
          url: string;
        }[];
      };
      active_site_theme: {
        Args: Record<PropertyKey, never>;
        Returns: {
          settings: Json;
          theme: string;
        }[];
      };
      admin_allow_publication: {
        Args: { target_profile_id: string };
        Returns: undefined;
      };
      admin_assign_referral: {
        Args: { account_email: string; target_link: string };
        Returns: string;
      };
      admin_banned_users: {
        Args: { target_users: string[] };
        Returns: string[];
      };
      admin_banner_stats: {
        Args: Record<PropertyKey, never>;
        Returns: {
          banner_id: string;
          clicked: number;
          closed: number;
          shown: number;
        }[];
      };
      admin_begin_news_upload: {
        Args: {
          asset_id: string;
          expected_revision: number;
          target_news_id: string;
        };
        Returns: number;
      };
      admin_create_profile: { Args: { target_owner: string }; Returns: string };
      admin_dismiss_feed_reports: {
        Args: { target_post: string };
        Returns: undefined;
      };
      admin_feed_posts: {
        Args: { filter?: string; page_number?: number };
        Returns: {
          body: string;
          display_name: string;
          hidden_reason: string;
          id: string;
          kind: string;
          lang: string;
          last_reason: string;
          like_count: number;
          media: Json;
          open_reports: number;
          owner_id: string;
          profile_slug: string;
          published_at: string;
          report_count: number;
          short_id: string;
          status: string;
        }[];
      };
      admin_finish_news_upload: {
        Args: {
          asset_id: string;
          image_bytes: number;
          image_height: number;
          image_width: number;
        };
        Returns: undefined;
      };
      admin_hide_feed_post: {
        Args: { reason: string; target_post: string };
        Returns: undefined;
      };
      admin_manage_news: {
        Args: {
          expected_revision: number;
          operation: string;
          target_news_id: string;
        };
        Returns: undefined;
      };
      admin_moderate_review: {
        Args: { decision: string; reason?: string; target_review: string };
        Returns: undefined;
      };
      admin_referral_accounts: {
        Args: { target_link: string };
        Returns: {
          blocked: boolean;
          display_name: string;
          email: string;
          email_confirmed_at: string;
          first_published_at: string;
          linked_at: string;
          page_created_at: string;
          phone: string;
          profile_id: string;
          profile_name: string;
          profile_slug: string;
          published: boolean;
          registered_at: string;
          source: string;
          user_id: string;
        }[];
      };
      admin_referral_activity: {
        Args: { max_rows?: number; target_link: string };
        Returns: {
          email: string;
          happened_at: string;
          kind: string;
          profile_slug: string;
          user_id: string;
        }[];
      };
      admin_referral_links: {
        Args: { period_end?: string; period_start?: string };
        Returns: {
          accounts: number;
          active: boolean;
          clicks: number;
          code: string;
          confirmed: number;
          created_at: string;
          ever_published: number;
          link_id: string;
          name: string;
          note: string;
          published_now: number;
          with_page: number;
        }[];
      };
      admin_restore_feed_post: {
        Args: { target_post: string };
        Returns: undefined;
      };
      admin_reviews: {
        Args: { filter?: string; page_number?: number; stars?: number };
        Returns: {
          author_email: string;
          author_name: string;
          body: string;
          created_at: string;
          display_name: string;
          edited_at: string;
          id: string;
          moderated: boolean;
          moderation_reason: string;
          page_visible: boolean;
          profile_slug: string;
          rating: number;
          reply: string;
          reports: Json;
          service_date: string;
          status: string;
        }[];
      };
      admin_save_category: {
        Args: {
          category_active: boolean;
          category_name_he: string;
          category_name_ru: string;
          expected_revision: number;
          target_code: string;
        };
        Returns: number;
      };
      admin_save_news_bilingual: {
        Args: {
          expected_revision: number;
          news_body_he: string;
          news_body_ru: string;
          news_title_he: string;
          news_title_ru: string;
          publish_now?: boolean;
          target_news_id: string;
        };
        Returns: number;
      };
      admin_save_news_document: {
        Args: {
          expected_revision: number;
          news_document_he: Json;
          news_document_ru: Json;
          news_title_he: string;
          news_title_ru: string;
          publish_now?: boolean;
          target_news_id: string;
        };
        Returns: number;
      };
      admin_save_referral_link: {
        Args: {
          is_active: boolean;
          link_code: string;
          link_name: string;
          link_note: string;
          target_link?: string;
        };
        Returns: string;
      };
      admin_search_accounts: {
        Args: { list_status?: string; search_text?: string };
        Returns: {
          display_name: string;
          email: string;
          profile_id: string;
          profile_slug: string;
          registered_at: string;
          user_id: string;
        }[];
      };
      admin_search_profiles: {
        Args: { list_status?: string; search_text?: string };
        Returns: {
          blocked: boolean;
          display_name: string;
          profile_id: string;
          published: boolean;
          slug: string;
        }[];
      };
      admin_search_users: {
        Args: {
          list_status?: string;
          page_limit?: number;
          page_offset?: number;
          search_text?: string;
        };
        Returns: {
          account_name: string;
          email: string;
          last_sign_in_at: string;
          profile_id: string;
          profile_name: string;
          profile_updated_at: string;
          registered_at: string;
          slug: string;
          status: string;
          total_count: number;
          user_id: string;
        }[];
      };
      admin_set_reviews_enabled: {
        Args: { turn_on: boolean };
        Returns: undefined;
      };
      admin_set_staff_role: {
        Args: { new_role: string; target_user: string };
        Returns: string;
      };
      admin_staff_roles: {
        Args: { target_users: string[] };
        Returns: {
          role: string;
          user_id: string;
        }[];
      };
      admin_team_mark_read: {
        Args: { message_id: number; target_thread: string };
        Returns: undefined;
      };
      admin_team_reply: {
        Args: {
          message_body: string;
          request_nonce: string;
          target_thread: string;
        };
        Returns: number;
      };
      admin_team_threads: {
        Args: { page_number?: number };
        Returns: {
          id: string;
          last_body: string;
          master_name: string;
          profile_slug: string;
          unread_count: number;
          updated_at: string;
        }[];
      };
      admin_unassign_referral: {
        Args: { target_user: string };
        Returns: undefined;
      };
      admin_unpublish_profile: {
        Args: { target_profile_id: string };
        Returns: undefined;
      };
      admin_user_counts: {
        Args: { search_text?: string };
        Returns: {
          status: string;
          total: number;
        }[];
      };
      admin_weekly_report_preview: {
        Args: { target_slug: string };
        Returns: Json;
      };
      attach_profile_work: {
        Args: {
          expected_revision: number;
          new_caption?: string;
          target_album?: string;
          target_asset_id: string;
        };
        Returns: number;
      };
      catalog_boost_days: {
        Args: {
          category: string;
          city: string;
          mean: number;
          min_votes: number;
          p: Omit<
            Database["public"]["Tables"]["published_profiles"]["Row"],
            Database["public"]["Tables"]["published_profiles"]["ComputedFields"]
          >;
          reputation_days: number;
        };
        Returns: number;
      };
      catalog_search_correction: {
        Args: { search_text: string };
        Returns: string;
      };
      catalog_search_patterns: {
        Args: { search_text: string };
        Returns: string[];
      };
      catalog_search_text: { Args: { value: string }; Returns: string };
      catalog_search_words: {
        Args: { search_text: string };
        Returns: string[];
      };
      change_profile_work: {
        Args: {
          expected_revision: number;
          new_caption?: string;
          remove_work?: boolean;
          target_asset_id: string;
        };
        Returns: number;
      };
      change_wall_photo: {
        Args: {
          new_caption?: string;
          remove_photo?: boolean;
          target_media: string;
        };
        Returns: undefined;
      };
      chat_email_is_current: {
        Args: { claim_token: string; job_id: string };
        Returns: boolean;
      };
      chat_peer_avatars: {
        Args: { target_threads: string[] };
        Returns: {
          asset_id: string;
          thread_id: string;
        }[];
      };
      chat_peer_identities: {
        Args: { target_threads: string[] };
        Returns: {
          avatar_url: string;
          label: string;
          thread_id: string;
        }[];
      };
      chat_unread_count: { Args: Record<PropertyKey, never>; Returns: number };
      claim_chat_email: {
        Args: Record<PropertyKey, never>;
        Returns: {
          claim_token: string;
          customer_name: string;
          job_id: string;
          locale: string;
          provider_payload: Json;
          recipient_email: string;
          thread_id: string;
        }[];
      };
      claim_feed_media_trash: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      claim_news_asset_cleanup: {
        Args: Record<PropertyKey, never>;
        Returns: {
          byte_size: number | null;
          created_at: string;
          height: number | null;
          id: string;
          news_id: string | null;
          object_path: string;
          status: string;
          width: number | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "news_assets";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      claim_owner_alerts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          id: number;
          kind: string;
          payload: Json;
        }[];
      };
      claim_owner_digest: { Args: { send_hour?: number }; Returns: string };
      claim_profile_reminder: {
        Args: { daily_limit?: number; min_age_days?: number };
        Returns: {
          claim_token: string;
          job_id: string;
          locale: string;
          name: string;
          provider_payload: Json;
          recipient_email: string;
        }[];
      };
      claim_qa_question_emails: {
        Args: Record<PropertyKey, never>;
        Returns: {
          has_answers: boolean;
          id: number;
          kind: string;
          locale: string;
          recipient_email: string;
          slug: string;
          title: string;
        }[];
      };
      claim_question_notices: {
        Args: Record<PropertyKey, never>;
        Returns: {
          chat_id: number;
          locale: string;
          notice_ids: number[];
          questions: Json;
        }[];
      };
      claim_referral: { Args: { referral_code: string }; Returns: boolean };
      claim_review_notices: {
        Args: { by_telegram: boolean };
        Returns: {
          author_name: string;
          body: string;
          chat_id: number;
          id: number;
          kind: string;
          locale: string;
          master_name: string;
          rating: number;
          recipient_email: string;
          slug: string;
        }[];
      };
      claim_telegram_notifications: {
        Args: Record<PropertyKey, never>;
        Returns: {
          body: string;
          chat_id: number;
          id: number;
          locale: string;
          sender_name: string;
          thread_id: string;
        }[];
      };
      claim_weekly_report: {
        Args: Record<PropertyKey, never>;
        Returns: {
          claim_token: string;
          job_id: string;
          locale: string;
          provider_payload: Json;
          recipient_email: string;
          stats: Json;
        }[];
      };
      create_feed_post: {
        Args: {
          media_ids: string[];
          post_body: string;
          post_kind: string;
          post_lang: string;
          price_agorot: number;
          request_nonce: string;
          until_date: string;
        };
        Returns: string;
      };
      create_telegram_link_token: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      delete_feed_post: { Args: { target_post: string }; Returns: undefined };
      delete_photo_album: {
        Args: { target_album: string };
        Returns: undefined;
      };
      delete_review: { Args: { target_review: string }; Returns: undefined };
      delete_review_reply: {
        Args: { target_review: string };
        Returns: undefined;
      };
      feed_media_access: {
        Args: { target_media: string };
        Returns: {
          kind: string;
          object_path: string;
          public_file: boolean;
        }[];
      };
      feed_nearby: {
        Args: {
          after_tier?: number;
          before_at?: string;
          before_id?: string;
          kind_filter: string;
          page_size?: number;
          place: string;
        };
        Returns: {
          avatar_asset_id: string;
          body: string;
          category_code: string;
          display_name: string;
          edited_at: string;
          id: string;
          kind: string;
          lang: string;
          like_count: number;
          liked: boolean;
          media: Json;
          offer_price_agorot: number;
          offer_until: string;
          profile_slug: string;
          published_at: string;
          short_id: string;
          theme_color: string;
          tier: number;
        }[];
      };
      feed_post: {
        Args: { post_code: string; target_slug: string };
        Returns: {
          avatar_asset_id: string;
          body: string;
          category_code: string;
          display_name: string;
          edited_at: string;
          id: string;
          kind: string;
          lang: string;
          like_count: number;
          liked: boolean;
          media: Json;
          offer_price_agorot: number;
          offer_until: string;
          profile_slug: string;
          published_at: string;
          short_id: string;
          theme_color: string;
        }[];
      };
      feed_profile_posts: {
        Args: {
          before_at?: string;
          before_id?: string;
          page_size?: number;
          target_slug: string;
        };
        Returns: {
          avatar_asset_id: string;
          body: string;
          category_code: string;
          display_name: string;
          edited_at: string;
          id: string;
          kind: string;
          lang: string;
          like_count: number;
          liked: boolean;
          media: Json;
          offer_price_agorot: number;
          offer_until: string;
          profile_slug: string;
          published_at: string;
          short_id: string;
          theme_color: string;
        }[];
      };
      finish_chat_email: {
        Args: { claim_token: string; delivered: boolean; job_id: string };
        Returns: undefined;
      };
      finish_owner_alert: { Args: { alert_id: number }; Returns: undefined };
      finish_owner_digest: {
        Args: { delivered: boolean; digest_day: string };
        Returns: undefined;
      };
      finish_profile_reminder: {
        Args: { claim_token: string; delivered: boolean; job_id: string };
        Returns: undefined;
      };
      finish_qa_question_email: {
        Args: { email_id: number };
        Returns: undefined;
      };
      finish_question_notices: {
        Args: { notice_ids: number[] };
        Returns: undefined;
      };
      finish_review_notice: { Args: { notice_id: number }; Returns: undefined };
      finish_telegram_notification: {
        Args: { notification_id: number };
        Returns: undefined;
      };
      finish_weekly_report: {
        Args: { claim_token: string; delivered: boolean; job_id: string };
        Returns: undefined;
      };
      list_chat_threads: {
        Args: { page_number?: number };
        Returns: {
          blocked_by_me: boolean;
          blocked_by_other: boolean;
          id: string;
          is_professional: boolean;
          label: string;
          last_body: string;
          unread_count: number;
          updated_at: string;
        }[];
      };
      mark_chat_read: {
        Args: { message_id: number; target_thread: string };
        Returns: undefined;
      };
      move_photo: {
        Args: { target_album?: string; target_asset: string };
        Returns: undefined;
      };
      own_category_questions: {
        Args: { question_locale: string };
        Returns: {
          answer_count: number;
          published_at: string;
          slug: string;
          title: string;
        }[];
      };
      own_feed_posts: {
        Args: { page_size?: number };
        Returns: {
          body: string;
          edited_at: string;
          hidden_reason: string;
          id: string;
          kind: string;
          lang: string;
          like_count: number;
          media: Json;
          offer_price_agorot: number;
          offer_until: string;
          opened: number;
          published_at: string;
          short_id: string;
          shown: number;
          status: string;
        }[];
      };
      own_photos: { Args: Record<PropertyKey, never>; Returns: Json };
      owner_digest: { Args: { digest_day: string }; Returns: Json };
      prepare_account_deletion: {
        Args: { target: string };
        Returns: undefined;
      };
      prepare_chat_email: {
        Args: { claim_token: string; frozen_payload: Json; job_id: string };
        Returns: Json;
      };
      prepare_profile_reminder: {
        Args: { claim_token: string; frozen_payload: Json; job_id: string };
        Returns: Json;
      };
      prepare_weekly_report: {
        Args: { claim_token: string; frozen_payload: Json; job_id: string };
        Returns: Json;
      };
      profile_pending_sections: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      profile_photos: { Args: { target_slug: string }; Returns: Json };
      profile_reminder_count: {
        Args: { min_age_days?: number };
        Returns: number;
      };
      profile_review_list: {
        Args: {
          before_at?: string;
          before_id?: string;
          page_size?: number;
          target_slug: string;
        };
        Returns: Json;
      };
      profile_review_page: {
        Args: { page_size?: number; target_slug: string };
        Returns: Json;
      };
      publish_profile: {
        Args: { expected_revision: number };
        Returns: undefined;
      };
      qa_answer_user_names: {
        Args: { answer_ids: string[] };
        Returns: {
          id: string;
          user_name: string;
        }[];
      };
      qa_public_answers: {
        Args: { target_question: string };
        Returns: {
          author_kind: string;
          body: string;
          id: string;
          master_avatar: string;
          master_category: string;
          master_city: string;
          master_name: string;
          master_slug: string;
          master_tone: string;
          published_at: string;
          user_name: string;
        }[];
      };
      queue_weekly_reports: {
        Args: { at_time?: string; send_hour?: number };
        Returns: number;
      };
      record_banner_event: {
        Args: { action: string; banner_code: string };
        Returns: undefined;
      };
      record_browser_event: {
        Args: {
          action: string;
          category_used?: boolean;
          city_used?: boolean;
          language: string;
          query_used?: boolean;
        };
        Returns: undefined;
      };
      record_catalog_impressions: {
        Args: { target_slugs: string[] };
        Returns: undefined;
      };
      record_catalog_search: {
        Args: {
          category?: string;
          category_used: boolean;
          city?: string;
          city_used: boolean;
          language: string;
          query_used: boolean;
        };
        Returns: undefined;
      };
      record_post_events: {
        Args: { action: string; post_codes: string[] };
        Returns: undefined;
      };
      record_profile_contact: {
        Args: { action: string; language: string; target_slug: string };
        Returns: undefined;
      };
      record_profile_view: {
        Args: { language: string; target_slug: string };
        Returns: undefined;
      };
      record_referral_click: {
        Args: { referral_code: string; visitor_id: string };
        Returns: boolean;
      };
      remove_product: {
        Args: { expected_revision: number; target_product_id: string };
        Returns: number;
      };
      reorder_profile_works: {
        Args: { asset_ids: string[]; expected_revision: number };
        Returns: number;
      };
      report_feed_post: {
        Args: {
          report_note: string;
          report_reason: string;
          target_post: string;
        };
        Returns: undefined;
      };
      report_feed_post_guest: {
        Args: {
          guest_key: string;
          report_note: string;
          report_reason: string;
          target_post: string;
        };
        Returns: undefined;
      };
      report_review: {
        Args: {
          report_note?: string;
          report_reason: string;
          target_review: string;
        };
        Returns: undefined;
      };
      requeue_feed_media_trash: {
        Args: { paths: string[] };
        Returns: undefined;
      };
      resolve_profile_slug: { Args: { old_slug: string }; Returns: string };
      review_config: {
        Args: Record<PropertyKey, never>;
        Returns: {
          enabled: boolean;
          mean: number;
          min_votes: number;
          rated: boolean;
          reputation_days: number;
        }[];
      };
      save_account_identity: {
        Args: {
          change_avatar?: boolean;
          expected_revision: number;
          new_display_name?: string;
          target_avatar?: string;
        };
        Returns: number;
      };
      save_photo_album: {
        Args: { album_title: string; target_album?: string };
        Returns: string;
      };
      save_product: {
        Args: {
          expected_revision: number;
          product_description: string;
          product_name: string;
          product_price: number;
          target_asset_id: string;
          target_product_id: string;
        };
        Returns: number;
      };
      save_profile_section: {
        Args: { changes: Json; expected_revision: number; section: string };
        Returns: number;
      };
      save_review: {
        Args: {
          review_body: string;
          served_on?: string;
          stars: number;
          target_slug: string;
        };
        Returns: Json;
      };
      save_review_reply: {
        Args: { reply_body: string; target_review: string };
        Returns: Json;
      };
      search_catalog: {
        Args: { category?: string; city?: string; search_text?: string };
        Returns: {
          avatar_asset_id: string | null;
          by_appointment: boolean;
          category_code: string;
          city_code: string | null;
          cover_asset_id: string | null;
          description: string;
          description_extra: string;
          display_name: string;
          extra_category_codes: string[];
          phone: string | null;
          published_at: string;
          rating_count: number;
          rating_sum: number;
          search_document: string;
          search_head: string;
          service_city_codes: string[];
          service_country: boolean;
          service_region_codes: string[];
          slug: string;
          theme_color: string;
          whatsapp: string | null;
          working_hours: Json | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "published_profiles";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      search_catalog_ranked: {
        Args: {
          category?: string;
          city?: string;
          near_city?: string;
          order_by?: string;
          search_text?: string;
        };
        Returns: {
          avatar_asset_id: string | null;
          by_appointment: boolean;
          category_code: string;
          city_code: string | null;
          cover_asset_id: string | null;
          description: string;
          description_extra: string;
          display_name: string;
          extra_category_codes: string[];
          phone: string | null;
          published_at: string;
          rating_count: number;
          rating_sum: number;
          search_document: string;
          search_head: string;
          service_city_codes: string[];
          service_country: boolean;
          service_region_codes: string[];
          slug: string;
          theme_color: string;
          whatsapp: string | null;
          working_hours: Json | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "published_profiles";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      send_chat_message: {
        Args: {
          message_body: string;
          request_nonce: string;
          target_product?: string;
          target_thread: string;
        };
        Returns: number;
      };
      set_chat_background: {
        Args: { background: string; target_thread: string };
        Returns: undefined;
      };
      set_chat_blocked: {
        Args: { blocked: boolean; target_thread: string };
        Returns: undefined;
      };
      set_marketing_consent: {
        Args: { granted: boolean; lang: string; version: string };
        Returns: undefined;
      };
      set_telegram_question_notices: {
        Args: { enabled: boolean };
        Returns: undefined;
      };
      start_chat: {
        Args: {
          customer_name: string;
          message_body: string;
          profile_slug: string;
          request_nonce: string;
          target_product?: string;
        };
        Returns: string;
      };
      submit_answer: {
        Args: { answer_body: string; target_question: string };
        Returns: undefined;
      };
      submit_question: {
        Args: {
          proposed_slug: string;
          question_body: string;
          question_category?: string;
          question_locale: string;
          question_section: string;
          question_title: string;
        };
        Returns: string;
      };
      telegram_link_chat: {
        Args: { chat: number; link_token: string };
        Returns: boolean;
      };
      telegram_link_status: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      telegram_question_notices: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      telegram_unlink_chat: { Args: { chat: number }; Returns: boolean };
      toggle_feed_like: { Args: { target_post: string }; Returns: boolean };
      unlink_telegram: { Args: Record<PropertyKey, never>; Returns: undefined };
      unpublish_profile: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      update_feed_post: {
        Args: {
          post_body: string;
          price_agorot: number;
          target_post: string;
          until_date: string;
        };
        Returns: undefined;
      };
      weighted_rating: {
        Args: { c: number; m: number; total: number; votes: number };
        Returns: number;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
